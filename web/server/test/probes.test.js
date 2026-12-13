import test from 'node:test';
import assert from 'node:assert/strict';
import { createGateway } from '../src/database/gateway.js';
import { createPreviewDriver } from '../src/database/previewDriver.js';
import { PROCEDURES } from '../src/database/procedures.js';
import { compareShape, expectedShapes, readProbes } from '../scripts/lib/readProbes.js';

const FULL_IDS = { branchId: 'CN01', memberId: 1001, trainerId: 'NV0003', package: { MaHD: 1, STT: 1 }, invoiceId: 1 };

test('công cụ kiểm tra cơ sở dữ liệu chỉ gọi Stored Procedure đọc', () => {
  const probes = readProbes('2026-12-09T10:00:00', FULL_IDS);
  assert.ok(probes.length >= 20);
  for (const probe of probes) assert.equal(PROCEDURES[probe.sp].kind, 'read', probe.sp);
  const writes = Object.entries(PROCEDURES).filter(([, s]) => s.kind === 'write').map(([name]) => name);
  assert.equal(probes.some((p) => writes.includes(p.sp)), false);
});

test('mọi Stored Procedure đọc trong danh mục đều có lời gọi kiểm tra', () => {
  const covered = new Set(readProbes('2026-12-09T10:00:00', FULL_IDS).map((p) => p.sp));
  const reads = Object.entries(PROCEDURES).filter(([, s]) => s.kind === 'read').map(([name]) => name);
  assert.deepEqual(reads.filter((name) => !covered.has(name)), []);
});

test('thiếu danh tính thì bỏ lời gọi tương ứng, không gọi với tham số bịa', () => {
  const names = readProbes('2026-12-09T10:00:00', {}).map((p) => p.sp);
  assert.equal(names.includes('usp_XemHangVaGoi'), false);
  assert.equal(names.includes('usp_LichDayHLV'), false);
  assert.equal(names.includes('usp_TyLeLapDay'), false);
  assert.ok(names.includes('usp_PhanBoHang'));
});

test('hình dạng mong đợi có đủ cột cho mọi result set của các SP đọc', async () => {
  const shapes = await expectedShapes();
  for (const [sp, columns] of shapes) {
    assert.equal(columns.length, PROCEDURES[sp].resultSets.length, sp);
    for (const set of columns) assert.ok(Array.isArray(set) && set.length > 0, `${sp} thiếu hình dạng`);
  }
  assert.deepEqual(shapes.get('usp_NhacGiaHan').map((c) => c.length), [5, 3]);
});

test('đối chiếu hình dạng: thiếu cột là lệch, thừa cột thì chỉ ghi nhận', () => {
  const expected = [['MaHV', 'HoTen'], ['MaHD']];
  assert.equal(compareShape(expected, [['MaHV', 'HoTen', 'Email'], ['MaHD']])[0].verdict, 'ok');
  assert.deepEqual(compareShape(expected, [['MaHV', 'HoTen', 'Email'], ['MaHD']])[0].extra, ['Email']);
  assert.deepEqual(compareShape(expected, [['MaHV'], ['MaHD']])[0], { index: 0, verdict: 'missing_columns', missing: ['HoTen'], extra: [] });
  assert.equal(compareShape(expected, [['MaHV', 'HoTen']])[1].verdict, 'missing_result_set');
  assert.equal(compareShape(expected, [['MaHV', 'HoTen'], null])[1].verdict, 'no_rows_no_metadata');
});

test('gateway trả tên cột từ metadata của driver, kể cả khi result set rỗng', async () => {
  const preview = createPreviewDriver({ clock: () => '2026-12-09T10:00:00' });
  const driver = { source: 'sqlserver', execute: async () => ({ returnValue: 0, recordsets: [[]], columns: [['TenHang', 'SoHoiVien', 'TyLePhanBo']] }) };
  assert.deepEqual((await createGateway({ driver }).call('usp_PhanBoHang', {})).columns, [['TenHang', 'SoHoiVien', 'TyLePhanBo']]);
  assert.deepEqual((await createGateway({ driver: preview }).call('usp_PhanBoHang', {})).columns, [['TenHang', 'SoHoiVien', 'TyLePhanBo']]);
  assert.deepEqual((await createGateway({ driver: preview }).call('usp_BaoCaoDieuChuyen', { Nam: 2020, Thang: 1 })).columns, [null]);
});
