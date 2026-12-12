import test from 'node:test';
import assert from 'node:assert/strict';
import { createPreviewDriver } from '../src/database/previewDriver.js';
import { createGateway } from '../src/database/gateway.js';
import { createTrainerService } from '../src/services/trainerService.js';
import { createMemberService } from '../src/services/memberService.js';
import { PROCEDURES } from '../src/database/procedures.js';

const user = { employeeId: 'NV0003' };
const date = '2026-12-09';
function setup(initial = `${date}T10:00:00`) {
  let now = initial;
  const driver = createPreviewDriver({ clock: () => now });
  const gateway = createGateway({ driver });
  const calls = [];
  const call = (name, params, ctx) => { calls.push({ name, params }); return gateway.call(name, params, ctx); };
  const clock = { now: async () => ({ now, source: 'fixture' }) };
  const branchDirectory = { names: async () => new Map([['CN01', 'FitLife Quận 1']]) };
  const member = createMemberService({ call, clock, branchDirectory });
  const invalidated = [];
  const trainer = createTrainerService({ call, clock, branchDirectory, onCancellation: (id) => { invalidated.push(id); member.invalidateOwnership(id); } });
  return { driver, call, calls, trainer, member, invalidated, setNow: (v) => { now = v; } };
}
const rowAt = (day, hour) => day.sessions.find(s => s.startTime === hour);
const profile = async (s) => (await s.member.getProfile(null, { memberId: 1001 })).packages.find(p => p.isPT);
const report = async (s) => (await s.call('usp_HieuSuatHLV', { Nam: 2026, Thang: 12 })).recordsets[0].find(r => r.MaHLV === user.employeeId && r.MaCN === 'CN01');

for (const [name, now, late] of [
  ['trên 12 giờ', '2026-12-08T22:59:59', false],
  ['đúng 12 giờ', '2026-12-08T23:00:00', false],
  ['dưới 12 giờ', '2026-12-09T10:00:00', true],
]) {
  test(`HLV hủy lịch ${name}: đúng điều kiện, báo cáo, giữ chỗ`, async () => {
    const s = setup();
    s.setNow(now);
    const target = rowAt(await s.trainer.getDay(null, user, date), '11:00');
    assert.equal(target.hint.canCancel, true);
    assert.equal(target.hint.lateCancellation, late);
    const before = await report(s);
    const res = await s.trainer.cancel(null, user, target.id, date);
    assert.deepEqual(res, { appointmentId: target.id, status: 'Đã hủy' });
    assert.deepEqual(s.calls.filter(x => x.name === 'usp_HuyLichPT').at(-1).params, { MaLichHen: target.id, BenHuy: 'HLV' });
    const stored = s.driver.state.appointments.find(a => a.MaLichHen === target.id);
    assert.equal(stored.GiuChoHLV, 1);
    assert.equal(stored.ThoiDiemHuy, now);
    assert.equal(stored.BenHuy, 'HLV');
    assert.deepEqual(s.invalidated, [target.memberId]);
    const after = await report(s);
    assert.equal(after.HLVHuy, before.HLVHuy + 1);
    assert.equal(after.HuyMuon, before.HuyMuon + Number(late));
    assert.ok(!(await s.trainer.getDay(null, user, date)).sessions.some(a => a.id === target.id));
    const history = await s.member.getHistory(null, { memberId: target.memberId });
    assert.equal(history.sessions.find(a => a.id === target.id).cancelledBy, 'HLV');
  });
}

test('HLV khác và ngày sai bị chặn trước khi gọi SP ghi', async () => {
  const s = setup();
  const target = rowAt(await s.trainer.getDay(null, user, date), '11:00');
  await assert.rejects(s.trainer.cancel(null, { employeeId: 'NV0008' }, target.id, date), { status: 'not_found' });
  await assert.rejects(s.trainer.cancel(null, user, target.id, '2026-12-10'), { status: 'not_found' });
  assert.equal(s.calls.some(x => x.name === 'usp_HuyLichPT'), false);
});

test('đã đến giờ hoặc đã qua giờ: SP RETURN 1; không thay đổi dữ liệu', async () => {
  const s = setup();
  const target = rowAt(await s.trainer.getDay(null, user, date), '11:00');
  for (const now of [`${date}T11:00:00`, `${date}T11:01:00`]) {
    s.setNow(now);
    await assert.rejects(s.trainer.cancel(null, user, target.id, date), { status: 'rejected' });
  }
  assert.equal(s.driver.state.appointments.find(a => a.MaLichHen === target.id).TrangThai, 'Đã đặt');
  assert.deepEqual(s.invalidated, []);
});

test('lịch đã có kết quả không thể hủy; ghi kết quả cũ vẫn hoạt động', async () => {
  const s = setup();
  const target = rowAt(await s.trainer.getDay(null, user, date), '08:00');
  await s.trainer.recordResult(null, user, target.id, 'absent');
  await assert.rejects(s.trainer.cancel(null, user, target.id, date), { status: 'rejected' });
  assert.equal(s.calls.some(x => x.name === 'usp_HuyLichPT'), false);
});

test('hủy HLV trả buổi cho hội viên, nhưng không mở lại suất cho đặt/đổi lịch', async () => {
  const s = setup();
  const before = await profile(s);
  const target = (await s.member.getUpcoming(null, { memberId: 1001 })).appointments[0];
  const another = (await s.member.getUpcoming(null, { memberId: 1001 })).appointments[1];
  await s.trainer.cancel(null, user, target.id, target.date);
  assert.equal((await profile(s)).bookableSessions, before.bookableSessions + 1);
  assert.ok(!(await s.member.getUpcoming(null, { memberId: 1001 })).appointments.some(a => a.id === target.id));
  const slots = await s.member.getSlots(null, { memberId: 1001 }, before.key);
  assert.ok(!slots.slots.some(a => a.date === target.date && a.startTime === target.time));
  await assert.rejects(s.member.book(null, { memberId: 1001 }, { packageKey: before.key, date: target.date, time: target.time }), { status: 'rejected' });
  await assert.rejects(s.member.reschedule(null, { memberId: 1001 }, another.id, { date: target.date, time: target.time }), { status: 'rejected' });
  assert.ok((await s.member.getUpcoming(null, { memberId: 1001 })).appointments.some(a => a.id === another.id));
  await assert.rejects(s.trainer.cancel(null, user, target.id, target.date), { status: 'not_found' });
  // Hội viên vẫn có quyền hủy đúng hạn; lượt này không giữ chỗ.
  await s.member.cancel(null, { memberId: 1001 }, another.id);
  const stored = s.driver.state.appointments.find(a => a.MaLichHen === another.id);
  assert.equal(stored.GiuChoHLV, 0);
  assert.equal(stored.BenHuy, 'Hội viên');
  assert.equal(Object.keys(PROCEDURES).length, 27);
});
