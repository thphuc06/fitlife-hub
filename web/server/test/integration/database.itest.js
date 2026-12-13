/**
 * Kiểm thử tích hợp với SQL Server thật:  npm run test:integration  (chạy từ thư mục web/)
 *
 * Mặc định mọi kiểm thử ở đây bị BỎ QUA. Bật bằng biến môi trường:
 *   DB_INTEGRATION=1            chạy nhóm CHỈ ĐỌC trên cơ sở dữ liệu trong web/.env
 *   DB_INTEGRATION=preview      chạy thử chính bộ kiểm thử này trên dữ liệu minh họa (không chứng minh gì về SQL Server)
 *   DB_INTEGRATION_WRITE=personal-db   cho phép nhóm GHI. Chỉ đặt trên cơ sở dữ liệu cá nhân: các kiểm thử này tạo lượt
 *                                check-in và lịch hẹn thật, không hoàn tác hết được (lịch hẹn bị hủy vẫn còn dòng 'Đã hủy').
 *   DB_CHECK_MEMBER_ID, DB_CHECK_TRAINER_ID, DB_CHECK_BRANCH_ID   danh tính dùng cho các lời gọi có tham số
 *   DB_INTEGRATION_GATE_ID      mã cửa cho kiểm thử check-in (ví dụ CN01G1)
 *
 * Không có kiểm thử nào chạy script của nhóm, xóa dữ liệu, seed lại hay đổi schema.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadEnvFile, loadConfig } from '../../src/config/env.js';
import { createGateway } from '../../src/database/gateway.js';
import { createMssqlDriver } from '../../src/database/mssqlDriver.js';
import { createPreviewDriver } from '../../src/database/previewDriver.js';
import { localNaiveNow } from '../../src/database/serialize.js';
import { compareShape, expectedShapes, readProbes } from '../../scripts/lib/readProbes.js';

loadEnvFile();
const mode = process.env.DB_INTEGRATION ?? '';
const enabled = mode === '1' || mode === 'preview';
const writeEnabled = enabled && process.env.DB_INTEGRATION_WRITE === 'personal-db';
const skipRead = enabled ? false : 'đặt DB_INTEGRATION=1 để chạy trên SQL Server';
const skipWrite = writeEnabled ? false : 'đặt DB_INTEGRATION_WRITE=personal-db trên cơ sở dữ liệu cá nhân';

const previewDefaults = mode === 'preview' ? { member: '1001', trainer: 'NV0003', branch: 'CN01', gate: 'CN01G1' } : {};
const memberId = Number(process.env.DB_CHECK_MEMBER_ID ?? previewDefaults.member) || null;
const trainerId = process.env.DB_CHECK_TRAINER_ID ?? previewDefaults.trainer ?? null;
const gateId = process.env.DB_INTEGRATION_GATE_ID ?? previewDefaults.gate ?? null;

let driver = null;
let call = null;
let now = localNaiveNow();
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

test.before(async () => {
  if (!enabled) return;
  if (mode === 'preview') {
    driver = createPreviewDriver();
  } else {
    const config = loadConfig({ ...process.env, DATA_MODE: 'database' });
    assert.deepEqual(config.missingDb, [], 'web/.env thiếu cấu hình cơ sở dữ liệu');
    driver = createMssqlDriver(config);
  }
  call = createGateway({ driver }).call;
  const clock = await driver.serverClock();
  if (clock) now = clock.now;
});
test.after(async () => { if (driver?.close) await driver.close(); });

test('Stored Procedure đọc: gọi được và đủ các cột giao diện đang dùng', { skip: skipRead }, async (t) => {
  const shapes = await expectedShapes();
  const ids = { branchId: process.env.DB_CHECK_BRANCH_ID ?? previewDefaults.branch ?? null, memberId, trainerId, package: null, invoiceId: null };
  if (!ids.branchId) {
    const branches = await call('usp_SoSanhDoanhThu', { Nam: Number(now.slice(0, 4)), ThangTu: 1, ThangDen: 12 });
    ids.branchId = branches.recordsets[0][0]?.MaCN?.trim() ?? null;
  }
  if (memberId) {
    const overview = await call('usp_XemHangVaGoi', { MaHV: memberId });
    const pt = overview.recordsets[1].find((p) => p.SoBuoiConLai != null && p.SoBuoiConLai > 0);
    if (pt) ids.package = { MaHD: pt.MaHD, STT: pt.STT };
  }
  for (const probe of readProbes(now, ids)) {
    await t.test(probe.sp, async () => {
      const result = await call(probe.sp, probe.params);
      assert.equal(result.returnValue, 0);
      for (const verdict of compareShape(shapes.get(probe.sp), result.columns)) {
        assert.ok(verdict.verdict !== 'missing_columns' && verdict.verdict !== 'missing_result_set', `result set ${verdict.index + 1} thiếu cột: ${(verdict.missing ?? []).join(', ')}`);
      }
    });
  }
});

test('ngày và giờ đi qua driver không bị dịch múi giờ', { skip: skipRead || (trainerId ? false : 'cần DB_CHECK_TRAINER_ID') }, async () => {
  const day = now.slice(0, 10);
  const result = await call('usp_LichDayHLV', { MaHLV: trainerId, Ngay: day });
  for (const row of result.recordsets[0]) {
    assert.equal(row.NgayTap, day, 'NgayTap phải đúng ngày đã hỏi');
    assert.match(row.GioBatDau, /^\d{2}:00$/, 'GioBatDau là giờ chẵn dạng HH:mm');
  }
});

test('GHI: check-in rồi check-out một hội viên', { skip: skipWrite || (memberId && gateId ? false : 'cần DB_CHECK_MEMBER_ID và DB_INTEGRATION_GATE_ID') }, async () => {
  const entered = await call('usp_CheckIn', { MaHV: memberId, MaCua: gateId });
  assert.ok([0, 1].includes(entered.returnValue), 'usp_CheckIn trả RETURN 0 hoặc 1');
  if (entered.returnValue !== 0) return; // bị từ chối hợp lệ (ví dụ hội viên không có gói đúng khu): không còn gì để kiểm
  await sleep(1500); // usp_CheckOut chỉ đóng lượt có giờ vào sớm hơn hiện tại
  const left = await call('usp_CheckOut', { MaHV: memberId });
  assert.equal(left.returnValue, 0, 'lượt vừa mở phải đóng được');
});

test('GHI, tương tranh: hai yêu cầu đặt cùng một suất chỉ một yêu cầu thành công', { skip: skipWrite || (memberId ? false : 'cần DB_CHECK_MEMBER_ID có gói PT còn buổi') }, async (t) => {
  const overview = await call('usp_XemHangVaGoi', { MaHV: memberId });
  const pt = overview.recordsets[1].find((p) => p.SoBuoiConLai != null && p.SoBuoiConLai > 1);
  if (!pt) return t.skip('hội viên không có gói PT còn ít nhất 2 buổi');
  const slots = (await call('usp_XemSuatTrong', { MaHD: pt.MaHD, STT: pt.STT })).recordsets[0];
  if (slots.length === 0) return t.skip('không còn suất trống');
  const slot = slots[slots.length - 1]; // suất xa nhất, để hủy được không vướng mốc 12 giờ
  const book = () => call('usp_DatLichPT', { MaHD: pt.MaHD, STT: pt.STT, MaHV: memberId, NgayTap: slot.NgayTap, GioBatDau: slot.GioBatDau })
    .then((r) => ({ ok: r.returnValue === 0, id: r.output?.MaLichHen ?? null }), (err) => ({ ok: false, error: err.category ?? err.name }));
  const outcomes = await Promise.all([book(), book()]);
  const won = outcomes.filter((o) => o.ok);
  try {
    assert.equal(won.length, 1, `đúng một yêu cầu được chấp nhận, kết quả: ${JSON.stringify(outcomes)}`);
  } finally {
    for (const o of won) if (o.id != null) await call('usp_HuyLichPT', { MaLichHen: o.id, BenHuy: 'Hội viên' }).catch(() => {});
  }
});
