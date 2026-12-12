import test from 'node:test';
import assert from 'node:assert/strict';
import { client, previewApp } from './helpers.js';
import { createApp } from '../src/app.js';
import { testConfig } from './helpers.js';
import { createPreviewDriver } from '../src/database/previewDriver.js';

// Đồng hồ cố định của bộ kiểm thử: 10:00 thứ Tư 09/12/2026. HLV NV0003 có 5 buổi trong ngày này (07, 08, 09, 11, 13 giờ).
async function trainerClient(options) {
  const ctx = previewApp(options);
  const c = await client(ctx.app);
  await c.signIn('trainer', { employeeId: 'NV0003' });
  return { ...ctx, c };
}

test('lịch dạy một ngày: đúng HLV của phiên, đủ trường SP trả về, sắp theo giờ', async () => {
  const { c, spied } = await trainerClient();
  const res = await c.get('/api/trainer/schedule?date=2026-12-09');
  assert.equal(res.status, 200);
  const { sessions, date, clock } = res.body.data;
  assert.equal(date, '2026-12-09');
  assert.equal(clock.source, 'fixture');
  assert.deepEqual(sessions.map((s) => s.startTime), ['07:00', '08:00', '09:00', '11:00', '13:00']);
  assert.deepEqual(Object.keys(sessions[0]).sort(), ['branchId', 'branchName', 'date', 'endTime', 'hint', 'id', 'memberId', 'memberName', 'startTime', 'status']);
  assert.equal(sessions[0].endTime, '08:00');
  assert.equal(sessions[0].branchName, 'FitLife Quận 1');
  // gợi ý theo đồng hồ 10:00: buổi 09:00 đã qua 15 phút, buổi 11:00 chưa bắt đầu
  assert.deepEqual(sessions[2].hint, { awaitingResult: true, started: true, absentWindowOpen: true, canCancel: false, lateCancellation: false });
  assert.deepEqual(sessions[3].hint, { awaitingResult: true, started: false, absentWindowOpen: false, canCancel: true, lateCancellation: true });
  const call = spied.calls.find((x) => x.name === 'usp_LichDayHLV');
  assert.equal(call.params.MaHLV, 'NV0003');
});

test('mã HLV gửi từ trình duyệt bị bỏ qua; thiếu ngày thì dùng ngày của đồng hồ cơ sở dữ liệu', async () => {
  const { c, spied } = await trainerClient();
  const res = await c.get('/api/trainer/schedule?employeeId=NV0008&MaHLV=NV0008');
  assert.equal(res.body.data.date, '2026-12-09');
  assert.ok(spied.calls.filter((x) => x.name === 'usp_LichDayHLV').every((x) => x.params.MaHLV === 'NV0003'));
  assert.equal((await c.get('/api/trainer/schedule?date=09/12/2026')).status, 400);
});

test('ngày không có buổi nào trả danh sách rỗng, không phải lỗi', async () => {
  const { c } = await trainerClient();
  const res = await c.get('/api/trainer/schedule?date=2026-12-13'); // Chủ nhật
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.data.sessions, []);
});

test('lịch tuần: đúng 7 lời gọi SP tuần tự cho 7 ngày liên tiếp', async () => {
  const { c, spied } = await trainerClient();
  const before = spied.calls.length;
  const res = await c.get('/api/trainer/schedule/week?start=2026-12-07');
  assert.equal(res.status, 200);
  const { days, start, end, spCalls } = res.body.data;
  assert.equal(start, '2026-12-07');
  assert.equal(end, '2026-12-13');
  assert.equal(spCalls, 7);
  assert.deepEqual(days.map((d) => d.date), ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13']);
  assert.equal(days[2].sessions.length, 5);
  assert.equal(days[6].sessions.length, 0);
  assert.equal(spied.calls.slice(before).filter((x) => x.name === 'usp_LichDayHLV').length, 7);
  assert.equal((await c.get('/api/trainer/schedule/week')).status, 400);
});

test('lịch tuần: một ngày lỗi không làm mất các ngày khác; cả tuần lỗi thì trả lỗi hệ thống', async () => {
  const base = createPreviewDriver({ clock: () => '2026-12-09T10:00:00' });
  let failAll = false;
  const flaky = {
    ...base, source: base.source,
    async execute(name, spec, params) {
      if (name === 'usp_LichDayHLV' && (failAll || params.Ngay.getUTCDate() === 10)) throw Object.assign(new Error('Timeout: Request failed to complete in 15000ms'), { code: 'ETIMEOUT' });
      return base.execute(name, spec, params);
    },
    serverClock: () => base.serverClock(),
  };
  const c = await client(createApp({ config: testConfig(), driver: flaky }));
  await c.signIn('trainer', { employeeId: 'NV0003' });
  const partial = await c.get('/api/trainer/schedule/week?start=2026-12-07');
  assert.equal(partial.status, 200);
  assert.deepEqual(partial.body.data.days.map((d) => d.failed), [false, false, false, true, false, false, false]);
  failAll = true;
  const all = await c.get('/api/trainer/schedule/week?start=2026-12-07');
  assert.equal(all.status, 504);
  assert.equal(all.body.status, 'system_error');
  assert.doesNotMatch(JSON.stringify(all.body), /ETIMEOUT|15000ms/);
});

test('ghi Đã hoàn thành: được chấp nhận khi đã tới giờ và có lượt check-in khớp; lịch được cập nhật', async () => {
  const { c, spied } = await trainerClient();
  const sessions = (await c.get('/api/trainer/schedule?date=2026-12-09')).body.data.sessions;
  const res = await c.post(`/api/trainer/appointments/${sessions[0].id}/result`, { result: 'completed', employeeId: 'NV0008' });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.status, 'Đã hoàn thành');
  const call = spied.calls.find((x) => x.name === 'usp_GhiKetQuaBuoiPT');
  assert.deepEqual(call.params, { MaLichHen: sessions[0].id, MaHLV: 'NV0003', TrangThaiMoi: 'Đã hoàn thành' });
  const after = (await c.get('/api/trainer/schedule?date=2026-12-09')).body.data.sessions;
  assert.equal(after[0].status, 'Đã hoàn thành');
  assert.equal(after[0].hint.awaitingResult, false);
});

test('ghi Đã hoàn thành bị từ chối khi không có check-in khớp hoặc hội viên ra sớm; thông điệp chỉ nêu điều kiện', async () => {
  const { c } = await trainerClient();
  const sessions = (await c.get('/api/trainer/schedule?date=2026-12-09')).body.data.sessions;
  for (const index of [1, 2]) { // 08:00 không check-in; 09:00 ra trước giờ kết thúc
    const res = await c.post(`/api/trainer/appointments/${sessions[index].id}/result`, { result: 'completed' });
    assert.equal(res.status, 409);
    assert.equal(res.body.status, 'rejected');
    assert.match(res.body.message, /không trả về lý do cụ thể/);
    assert.equal(res.body.details.conditions.length, 4);
  }
  const after = (await c.get('/api/trainer/schedule?date=2026-12-09')).body.data.sessions;
  assert.equal(after[1].status, 'Đã đặt');
  assert.equal(after[2].status, 'Đã đặt');
});

test('ghi Vắng mặt: chỉ sau giờ bắt đầu 15 phút; buổi chưa tới giờ bị từ chối; không ghi lại buổi đã có kết quả', async () => {
  const { c } = await trainerClient();
  const sessions = (await c.get('/api/trainer/schedule?date=2026-12-09')).body.data.sessions;
  assert.equal((await c.post(`/api/trainer/appointments/${sessions[1].id}/result`, { result: 'absent' })).status, 200);
  const future = await c.post(`/api/trainer/appointments/${sessions[3].id}/result`, { result: 'absent' });
  assert.equal(future.status, 409);
  assert.equal(future.body.details.conditions.length, 2);
  const again = await c.post(`/api/trainer/appointments/${sessions[1].id}/result`, { result: 'completed' });
  assert.equal(again.status, 409);
});

test('giá trị kết quả ngoài hai lựa chọn của SP và mã lịch sai bị chặn trước khi gọi SP', async () => {
  const { c, spied } = await trainerClient();
  for (const body of [{}, { result: 'Đã hủy' }, { result: 'cancelled' }, { result: 'Đã hoàn thành' }]) {
    assert.equal((await c.post('/api/trainer/appointments/5001/result', body)).status, 400);
  }
  assert.equal((await c.post('/api/trainer/appointments/abc/result', { result: 'absent' })).status, 400);
  assert.equal(spied.names().includes('usp_GhiKetQuaBuoiPT'), false);
});

test('HLV không ghi được kết quả cho lịch của HLV khác; hội viên và quản lý không gọi được API của HLV', async () => {
  const { app, spied } = previewApp();
  const other = await client(app);
  await other.signIn('trainer', { employeeId: 'NV0008' });
  const mine = await client(app);
  await mine.signIn('trainer', { employeeId: 'NV0003' });
  const target = (await mine.get('/api/trainer/schedule?date=2026-12-09')).body.data.sessions[1];
  const res = await other.post(`/api/trainer/appointments/${target.id}/result`, { result: 'absent' });
  assert.equal(res.status, 409);
  assert.equal(spied.calls.filter((x) => x.name === 'usp_GhiKetQuaBuoiPT').at(-1).params.MaHLV, 'NV0008');
  assert.equal((await mine.get('/api/trainer/schedule?date=2026-12-09')).body.data.sessions[1].status, 'Đã đặt');

  const member = await client(app);
  await member.signIn('member', { memberId: 1101 });
  assert.equal((await member.post(`/api/trainer/appointments/${target.id}/result`, { result: 'completed' })).status, 403);
  const anonymous = await client(app);
  assert.equal((await anonymous.get('/api/trainer/schedule')).status, 401);
});

test('thao tác ghi của HLV cần mã CSRF', async () => {
  const { c } = await trainerClient();
  const res = await c.agent.post('/api/trainer/appointments/5001/result').send({ result: 'absent' });
  assert.equal(res.status, 403);
});

test('HLV hủy lịch: vai trò, CSRF, ngày và mã phiên; client không thể chọn bên hủy', async () => {
  const { app, c, spied } = await trainerClient();
  const date = '2026-12-09';
  const target = (await c.get(`/api/trainer/schedule?date=${date}`)).body.data.sessions[3];
  const url = `/api/trainer/appointments/${target.id}/cancel`;
  const other = await client(app);
  await other.signIn('trainer', { employeeId: 'NV0008' });
  assert.equal((await other.post(url, { date, MaHLV: 'NV0003' })).status, 404);
  assert.equal((await c.post(url, {})).status, 400);
  assert.equal((await c.agent.post(url).send({ date })).status, 403);
  const member = await client(app);
  await member.signIn('member', { memberId: 1001 });
  assert.equal((await member.post(url, { date })).status, 403);
  assert.equal(spied.calls.filter(x => x.name === 'usp_HuyLichPT').length, 0);
  const ok = await c.post(url, { date, BenHuy: 'Hệ thống', employeeId: 'NV0008' });
  assert.equal(ok.status, 200);
  assert.deepEqual(spied.calls.filter(x => x.name === 'usp_HuyLichPT').at(-1).params, { MaLichHen: target.id, BenHuy: 'HLV' });
  assert.equal((await c.post(url, { date })).status, 404);
});

test('thu nhập PT HTTP: chỉ chính chủ, không chấp nhận giả mạo mã, kỳ hợp lệ, chặn vai trò khác', async () => {
  const { c, app, spied } = await trainerClient();
  const path = '/api/trainer/earnings?year=2026&month=12';
  const res = await c.get(path);
  assert.equal(res.status, 200);
  assert.ok(res.body.data.rows.length > 0);
  assert.deepEqual((await c.get(`${path}&employeeId=NV0008`)).body.data, res.body.data);
  const other = await client(app);
  await other.signIn('trainer', { employeeId: 'NV0008' });
  const otherRes = await other.get(path);
  assert.equal(otherRes.status, 200);
  assert.notDeepEqual(otherRes.body.data.rows, res.body.data.rows);
  assert.equal((await c.get('/api/trainer/earnings?year=2026&month=13')).status, 400);
  assert.equal((await c.get('/api/trainer/earnings?year=2026')).status, 400);
  const anonymous = await client(app);
  assert.equal((await anonymous.get(path)).status, 401);
  const member = await client(app);
  await member.signIn('member', { memberId: 1001 });
  assert.equal((await member.get(path)).status, 403);
  const manager = await client(app);
  await manager.signIn('manager', { branchId: 'CN01' });
  assert.equal((await manager.get(path)).status, 403);
  assert.ok(spied.calls.filter(x => x.name === 'usp_HoaHongPT').every(x => x.params.Nam === 2026 && x.params.Thang === 12));
});
