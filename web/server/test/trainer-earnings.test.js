import test from 'node:test';
import assert from 'node:assert/strict';
import { createTrainerService } from '../src/services/trainerService.js';
import { createPreviewDriver } from '../src/database/previewDriver.js';
import { createGateway } from '../src/database/gateway.js';
import { monthParam, yearParam } from '../src/http/validate.js';
import { requireRole } from '../src/middleware/security.js';

const period = { year: 2026, month: 12 };
const own = { employeeId: 'NV0003' };
const names = new Map([['CN01', 'FitLife Quận 1']]);
const records = [
  { MaHLV: 'NV0003 ', HoTen: 'A', MaCN: 'CN01 ', SoBuoiHoanThanh: 4, HoaHong: '111.11' },
  { MaHLV: 'NV0008', HoTen: 'B', MaCN: 'CN01', SoBuoiHoanThanh: 40, HoaHong: 9000000 },
  { MaHLV: 'NV0003', HoTen: 'A', MaCN: 'CN02', SoBuoiHoanThanh: 6, HoaHong: '222.22' },
];
function fixture(rows = records) {
  const calls = [];
  const trainer = createTrainerService({ call: async (name, params) => { calls.push({ name, params }); return { recordsets: [rows] }; }, branchDirectory: { names: async () => names } });
  return { trainer, calls };
}
test('thu nhập PT: lọc chính chủ trước khi tổng hợp, hỗ trợ nhiều chi nhánh và số lẻ', async () => {
  const { trainer, calls } = fixture();
  const data = await trainer.getEarnings(null, own, period);
  assert.deepEqual(calls, [{ name: 'usp_HoaHongPT', params: { Nam: 2026, Thang: 12 } }]);
  assert.deepEqual(data, { ...period, rows: [
    { branchId: 'CN01', branchName: 'FitLife Quận 1', completedSessions: 4, commission: 111.11 },
    { branchId: 'CN02', branchName: null, completedSessions: 6, commission: 222.22 },
  ], totals: { completedSessions: 10, commission: 333.33 } });
  assert.ok(!JSON.stringify(data).includes('9000000'));
});
test('đổi HLV: không trả thu nhập của tài khoản trước, không lọc theo chi nhánh hiện tại', async () => {
  const { trainer } = fixture();
  const other = await trainer.getEarnings(null, { employeeId: 'NV0008', branchId: 'CN99' }, period);
  assert.equal(other.rows.length, 1);
  assert.deepEqual(other.totals, { completedSessions: 40, commission: 9000000 });
});
test('không có dòng của HLV hoặc tháng không có dữ liệu: trả rỗng, tổng bằng 0', async () => {
  for (const [rows, user] of [[records, { employeeId: 'NV9999' }], [[], own]]) {
    const data = await fixture(rows).trainer.getEarnings(null, user, period);
    assert.deepEqual(data.rows, []);
    assert.deepEqual(data.totals, { completedSessions: 0, commission: 0 });
  }
});
test('lỗi SP không bị nuốt hoặc đổi thành dữ liệu rỗng', async () => {
  const error = new Error('DB unavailable');
  const trainer = createTrainerService({ call: async () => { throw error; } });
  await assert.rejects(trainer.getEarnings(null, own, period), error);
});
test('Preview Gateway: kết quả HLV khớp các dòng chính chủ của báo cáo chung', async () => {
  const driver = createPreviewDriver({ clock: () => '2026-12-09T10:00:00' });
  const gateway = createGateway({ driver });
  const call = (name, params, ctx) => gateway.call(name, params, ctx);
  const trainer = createTrainerService({ call, branchDirectory: { names: async () => names } });
  const expected = (await call('usp_HoaHongPT', { Nam: 2026, Thang: 12 })).recordsets[0].filter(r => r.MaHLV === 'NV0010');
  assert.equal(expected.length, 2);
  const result = await trainer.getEarnings(null, { employeeId: 'NV0010' }, period);
  assert.deepEqual(result.rows.map(r => r.commission), expected.map(r => r.HoaHong));
  assert.equal(result.totals.completedSessions, expected.reduce((s, r) => s + r.SoBuoiHoanThanh, 0));
  assert.deepEqual((await trainer.getEarnings(null, own, { year: 2024, month: 12 })).rows, []);
});
test('validation kỳ và middleware vai trò của endpoint', () => {
  assert.equal(yearParam('2026'), 2026); assert.equal(monthParam('12'), 12);
  for (const invalid of [undefined, '0', '13', '1.5', ['12']]) assert.throws(() => monthParam(invalid));
  for (const invalid of [undefined, '1999', '2101', ['2026']]) assert.throws(() => yearParam(invalid));
  const guard = requireRole('trainer');
  for (const [user, status] of [[null, 'unauthorized'], [{ role: 'member' }, 'forbidden'], [{ role: 'manager' }, 'forbidden'], [{ role: 'trainer' }, undefined]]) {
    let called = false;
    guard({ session: { user } }, {}, (error) => { called = true; assert.equal(error?.status, status); });
    assert.equal(called, true);
  }
});
