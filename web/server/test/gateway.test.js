process.env.TZ = 'Asia/Ho_Chi_Minh';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGateway } from '../src/database/gateway.js';
import { GatewayUsageError, SpError } from '../src/database/errors.js';
import { PROCEDURE_NAMES } from '../src/database/procedures.js';

function fakeDriver(respond) {
  const seen = [];
  return { seen, source: 'fake', async execute(name, spec, params) { seen.push({ name, params }); return respond(name, params); } };
}

test('danh mục có đúng 27 SP: 24 bắt buộc và 3 hỗ trợ', () => {
  assert.equal(PROCEDURE_NAMES.length, 27);
  for (const name of ['usp_XemChiTietHoaDon', 'usp_CheckIn', 'usp_CheckOut']) assert.ok(PROCEDURE_NAMES.includes(name));
});

test('từ chối SP ngoài danh mục và tham số lạ', async () => {
  const { call } = createGateway({ driver: fakeDriver(() => ({ returnValue: 0, recordsets: [] })) });
  await assert.rejects(call('usp_ThanhToan', {}), (e) => e instanceof GatewayUsageError && e.code === 'procedure_not_allowed');
  await assert.rejects(call('sp_executesql', { stmt: 'SELECT 1' }), GatewayUsageError);
  await assert.rejects(call('usp_HuyLichPT', { MaLichHen: 1, BenHuy: 'Hội viên', MaHV: 9 }), (e) => e.code === 'unexpected_parameter');
});

test('kiểm tra kiểu tham số trước khi gọi', async () => {
  const driver = fakeDriver(() => ({ returnValue: 0, recordsets: [[]] }));
  const { call } = createGateway({ driver });
  await assert.rejects(call('usp_XemHangVaGoi', {}), (e) => e.code === 'missing_parameter');
  await assert.rejects(call('usp_XemHangVaGoi', { MaHV: '12abc' }), (e) => e.code === 'invalid_parameter');
  await assert.rejects(call('usp_XemSuatTrong', { MaHD: 1, STT: 300 }), (e) => e.code === 'invalid_parameter');
  await assert.rejects(call('usp_LichDayHLV', { MaHLV: "NV01'; --", Ngay: '2026-12-13' }), (e) => e.code === 'invalid_parameter');
  await assert.rejects(call('usp_DatLichPT', { MaHD: 1, STT: 1, MaHV: 1, NgayTap: '13/12/2026', GioBatDau: '18:00' }), (e) => e.code === 'invalid_parameter');
  assert.equal(driver.seen.length, 0, 'driver không được gọi khi tham số sai');
});

test('tham số DATE, TIME tới driver đúng thành phần UTC; tham số tùy chọn thành NULL', async () => {
  const driver = fakeDriver(() => ({ returnValue: 0, recordsets: [], output: { MaLichHen: 77 } }));
  const { call } = createGateway({ driver });
  await call('usp_DatLichPT', { MaHD: 5, STT: 1, MaHV: 9, NgayTap: '2026-12-13', GioBatDau: '18:00' });
  const sent = driver.seen[0].params;
  assert.equal(sent.NgayTap.toISOString(), '2026-12-13T00:00:00.000Z');
  assert.equal(sent.GioBatDau.getUTCHours(), 18);
  assert.equal('MaLichHen' in sent, false, 'tham số OUTPUT không được truyền như đầu vào');

  await call('usp_TraCuuHoaDon', { TuNgay: '2026-12-01', DenNgay: '2026-12-13', MaHV: 9 });
  assert.equal(driver.seen[1].params.MaCN, null);
  assert.equal(driver.seen[1].params.PhuongThuc, null);
});

test('nhiều result set, ngày giờ từ driver về chuỗi không múi giờ', async () => {
  const driver = fakeDriver(() => ({
    returnValue: 0,
    recordsets: [
      [{ MaHV: 9, HoTen: 'A', TenHang: 'Gold' }],
      [{ MaHD: 1, STT: 1, NgayBatDau: new Date(Date.UTC(2026, 10, 1)), NgayHetHan: new Date(Date.UTC(2027, 4, 1)), SoBuoiConLai: null }],
    ],
  }));
  const ctx = { inspector: { calls: [] } };
  const result = await createGateway({ driver }).call('usp_XemHangVaGoi', { MaHV: 9 }, ctx);
  assert.equal(result.recordsets.length, 2);
  assert.equal(result.recordsets[1][0].NgayBatDau, '2026-11-01');
  assert.equal(result.recordsets[1][0].NgayHetHan, '2027-05-01');
  assert.deepEqual(ctx.inspector.calls[0].rows, [1, 1]);
  assert.equal(ctx.inspector.calls[0].resultSets, 2);
});

test('TIME(0) và DATETIME2(0) của lịch và check-in', async () => {
  const driver = fakeDriver((name) => name === 'usp_LichPTSapToi'
    ? { returnValue: 0, recordsets: [[{ MaLichHen: 3, NgayTap: new Date(Date.UTC(2026, 11, 13)), GioBatDau: new Date(Date.UTC(1970, 0, 1, 18, 0, 0)) }]] }
    : { returnValue: 0, recordsets: [[{ ThoiGianVao: new Date(Date.UTC(2026, 11, 13, 17, 48, 0)), ThoiGianRa: null }]] });
  const { call } = createGateway({ driver });
  const upcoming = await call('usp_LichPTSapToi', { MaHV: 1 });
  assert.deepEqual([upcoming.recordsets[0][0].NgayTap, upcoming.recordsets[0][0].GioBatDau], ['2026-12-13', '18:00']);
  const visits = await call('usp_LichSuCheckIn', { MaHV: 1 });
  assert.deepEqual(visits.recordsets[0][0], { ThoiGianVao: '2026-12-13T17:48:00', ThoiGianRa: null });
});

test('RETURN 0 và RETURN 1 của SP ghi; output parameter', async () => {
  const ok = createGateway({ driver: fakeDriver(() => ({ returnValue: 0, recordsets: [], output: { MaLichHen: 4321 } })) });
  const ctx = { inspector: { calls: [] } };
  const done = await ok.call('usp_DatLichPT', { MaHD: 1, STT: 1, MaHV: 1, NgayTap: '2026-12-13', GioBatDau: '18:00' }, ctx);
  assert.equal(done.returnValue, 0);
  assert.equal(done.output.MaLichHen, 4321);
  assert.equal(ctx.inspector.calls[0].status, 'success');

  const no = createGateway({ driver: fakeDriver(() => ({ returnValue: 1, recordsets: [], output: { MaLichHen: null } })) });
  const ctx2 = { inspector: { calls: [] } };
  const refused = await no.call('usp_DatLichPT', { MaHD: 1, STT: 1, MaHV: 1, NgayTap: '2026-12-13', GioBatDau: '18:00' }, ctx2);
  assert.equal(refused.returnValue, 1, 'RETURN 1 không phải exception');
  assert.equal(ctx2.inspector.calls[0].status, 'rejected');
  assert.equal(ctx2.inspector.calls[0].returnValue, 1);
});

test('bản ghi đo không chứa giá trị tham số hay dữ liệu trả về', async () => {
  const ctx = { inspector: { calls: [] } };
  await createGateway({ driver: fakeDriver(() => ({ returnValue: 0, recordsets: [[{ SoDienThoai: '0900000001' }], []] })) }).call('usp_NhacGiaHan', {}, ctx);
  const metric = ctx.inspector.calls[0];
  assert.deepEqual(Object.keys(metric).sort(), ['durationMs', 'errorCode', 'kind', 'resultSets', 'returnValue', 'rows', 'source', 'sp', 'status']);
  assert.equal(JSON.stringify(metric).includes('0900000001'), false);
  assert.equal(typeof metric.durationMs, 'number');
});

test('phân loại lỗi: THROW của SP và trigger, trùng khóa, ràng buộc, timeout, mất kết nối', async () => {
  const failing = (err) => createGateway({ driver: fakeDriver(() => { throw err; }) });
  const args = ['usp_DatLichPT', { MaHD: 1, STT: 1, MaHV: 1, NgayTap: '2026-12-13', GioBatDau: '18:00' }];
  const expectCategory = async (err, category, check = () => true) => {
    const ctx = { inspector: { calls: [] } };
    await assert.rejects(failing(err).call(...args, ctx), (e) => e instanceof SpError && e.category === category && check(e, ctx));
  };

  await expectCategory(Object.assign(new Error('Lịch PT không thỏa điều kiện đặt lịch (BR-PT-08..14, 18, 42; RB-VL-03).'), { number: 51023 }), 'business',
    (e, ctx) => e.businessMessage.startsWith('Lịch PT không thỏa') && ctx.inspector.calls[0].status === 'business_error' && ctx.inspector.calls[0].errorCode === 51023);

  // Trigger ROLLBACK rồi THROW: lỗi nghiệp vụ có thể nằm trong precedingErrors
  await expectCategory(Object.assign(new Error('The transaction ended in the trigger.'), { number: 3609, precedingErrors: [Object.assign(new Error('Không có lượt check-in khớp buổi tập nên không ghi Đã hoàn thành (BR-PT-26).'), { number: 51025 })] }), 'business', (e) => e.sqlNumber === 51025);

  await expectCategory(Object.assign(new Error("Cannot insert duplicate key row in object 'dbo.LICH_HEN_PT' with unique index 'UX_LICH_HEN_PT_HLV_GiuCho'. The duplicate key value is (NV0003, 2026-12-13, 18:00:00)."), { number: 2601 }), 'duplicate_key', (e) => e.objectName === 'UX_LICH_HEN_PT_HLV_GiuCho');

  await expectCategory(Object.assign(new Error('The UPDATE statement conflicted with the CHECK constraint "CK_LHPT_DanhGia". The conflict occurred in database "FitLifeHub".'), { number: 547 }), 'constraint', (e) => e.objectName === 'CK_LHPT_DanhGia');

  await expectCategory(Object.assign(new Error('Timeout: Request failed to complete in 15000ms'), { code: 'ETIMEOUT' }), 'timeout');
  await expectCategory(Object.assign(new Error('Failed to connect to localhost:1433'), { code: 'ESOCKET' }), 'unavailable');
  await expectCategory(Object.assign(new Error('Login failed for user'), { code: 'ELOGIN' }), 'unavailable', (e) => !('password' in e));
  await expectCategory(Object.assign(new Error('Transaction was deadlocked'), { number: 1205 }), 'deadlock');
  await expectCategory(new Error('boom'), 'system');
});
