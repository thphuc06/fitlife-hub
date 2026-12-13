process.env.TZ = 'Asia/Ho_Chi_Minh';
import test from 'node:test';
import assert from 'node:assert/strict';
import { previewApp, client } from './helpers.js';

/*
 * Các kiểm thử này chạy trên adapter Preview (dữ liệu minh họa) với đồng hồ cố định.
 * Chúng kiểm tra tầng API: session, vai trò, CSRF, quyền sở hữu, ánh xạ RETURN/OUTPUT, phong bì phản hồi.
 * Chúng KHÔNG chứng minh Stored Procedure thật trên SQL Server hoạt động đúng.
 */

test('chưa chọn danh tính thì không vào được API hội viên', async () => {
  const { app } = previewApp();
  const c = await client(app);
  const res = await c.get('/api/member/profile');
  assert.equal(res.status, 401);
  assert.equal(res.body.status, 'unauthorized');
});

test('thao tác ghi thiếu mã CSRF hoặc sai nguồn bị chặn', async () => {
  const { app } = previewApp();
  const c = await client(app);
  const noToken = await c.agent.post('/api/session/member').send({ memberId: 1001 });
  assert.equal(noToken.status, 403);
  const badOrigin = await c.post('/api/session/member', { memberId: 1001 }).set('Origin', 'http://evil.example');
  assert.equal(badOrigin.status, 403);
  const sameOrigin = await c.post('/api/session/member', { memberId: 1001 }).set('Origin', 'http://127.0.0.1').set('Host', '127.0.0.1');
  assert.equal(sameOrigin.status, 200);
});

test('mã hội viên không tồn tại: result set rỗng được coi là không tìm thấy, không phải thành công', async () => {
  const { app } = previewApp();
  const c = await client(app);
  const res = await c.signIn('member', { memberId: 424242 });
  assert.equal(res.status, 404);
  assert.equal(res.body.status, 'not_found');
  assert.equal((await c.post('/api/session/member', { memberId: 'abc' })).status, 400);
});

test('mỗi vai trò chỉ dùng được API của khu vực mình; API không tồn tại trả 404', async () => {
  const { app } = previewApp();
  const trainer = await client(app);
  assert.equal((await trainer.signIn('trainer', { employeeId: 'nv0003' })).body.data.user.name, 'Đặng Hoàng Long');
  assert.equal((await trainer.get('/api/member/profile')).status, 403);
  assert.equal((await trainer.get('/api/management/inventory')).status, 403);
  assert.equal((await trainer.get('/api/trainer/schedule')).status, 200);

  const manager = await client(app);
  const signed = await manager.signIn('manager', { branchId: 'CN03' });
  assert.equal(signed.body.data.user.branchName, 'FitLife Quận 5');
  assert.equal((await manager.get('/api/member/invoices?from=2026-01-01&to=2026-12-31')).status, 403);
  assert.equal((await manager.get('/api/trainer/schedule')).status, 403);
  assert.equal((await manager.get('/api/management/inventory')).status, 200);
  assert.equal((await manager.get('/api/management/revenue')).status, 404);

  const member = await client(app);
  await member.signIn('member', { memberId: 1001 });
  assert.equal((await member.get('/api/trainer/schedule')).status, 403);
  assert.equal((await member.get('/api/management/inventory')).status, 403);
});

test('HLV không thấy trong báo cáo: không kết luận là không tồn tại; mã cấu hình ở backend được chấp nhận', async () => {
  const { app } = previewApp({ config: { DEMO_TRAINER_IDS: 'NV0099' } });
  const c = await client(app);
  const unknown = await c.signIn('trainer', { employeeId: 'NV0050' });
  assert.equal(unknown.status, 404);
  assert.match(unknown.body.message, /không khẳng định mã không tồn tại/);
  const configured = await c.signIn('trainer', { employeeId: 'NV0099' });
  assert.equal(configured.status, 200);
  assert.equal(configured.body.data.user.verifiedBy, 'config');
  assert.equal(configured.body.data.user.name, null);
});

test('hồ sơ hội viên: hai result set, hạng cao nhất không có hạng kế tiếp, gói không phải PT có số buổi là null', async () => {
  const { app } = previewApp();
  const silver = await client(app);
  await silver.signIn('member', { memberId: 1001 });
  const profile = (await silver.get('/api/member/profile')).body.data;
  assert.equal(profile.member.tier, 'Silver');
  assert.equal(profile.member.nextTier, 'Gold');
  assert.equal(profile.member.nextTierThreshold, profile.member.spend12m + profile.member.amountToNextTier);
  const gym = profile.packages.find((p) => !p.isPT);
  assert.equal(gym.bookableSessions, null);
  assert.equal(typeof profile.packages.find((p) => p.isPT).bookableSessions, 'number');

  const platinum = await client(app);
  await platinum.signIn('member', { memberId: 1003 });
  const top = (await platinum.get('/api/member/profile')).body.data.member;
  assert.deepEqual([top.tier, top.nextTier, top.amountToNextTier, top.nextTierThreshold], ['Platinum', null, null, null]);

  const spa = await client(app);
  await spa.signIn('member', { memberId: 1004 });
  const statuses = (await spa.get('/api/member/profile')).body.data.packages.map((p) => p.status);
  assert.deepEqual(statuses.sort(), ['active', 'upcoming']);
});

test('quyền sở hữu: không xem suất, hủy, đổi lịch hay xem hóa đơn của hội viên khác', async () => {
  const { app, spied } = previewApp();
  const other = await client(app);
  await other.signIn('member', { memberId: 1002 });
  const theirAppointment = (await other.get('/api/member/pt/appointments')).body.data.appointments[0].id;

  const me = await client(app);
  await me.signIn('member', { memberId: 1001 });
  spied.calls.length = 0;

  assert.equal((await me.get('/api/member/pt/slots?package=90012-1')).status, 404);
  assert.equal(spied.names().includes('usp_XemSuatTrong'), false, 'không gọi usp_XemSuatTrong cho gói không thuộc hội viên');

  assert.equal((await me.post(`/api/member/pt/appointments/${theirAppointment}/cancel`)).status, 404);
  assert.equal(spied.names().includes('usp_HuyLichPT'), false, 'không gọi usp_HuyLichPT khi lịch không thuộc hội viên');

  assert.equal((await me.get(`/api/member/pt/appointments/${theirAppointment}/reschedule-options`)).status, 404);
  assert.equal((await me.post(`/api/member/pt/appointments/${theirAppointment}/reschedule`, { date: '2026-12-12', time: '09:00' })).status, 404);
  assert.equal(spied.names().includes('usp_DoiLichPT'), false);

  const theirInvoice = await me.get('/api/member/invoices/90011?date=2026-05-23');
  assert.equal(theirInvoice.status, 404);
  assert.equal(spied.names().includes('usp_XemChiTietHoaDon'), false, 'không gọi usp_XemChiTietHoaDon cho hóa đơn của người khác');

  // lịch của người kia vẫn nguyên
  assert.equal((await other.get('/api/member/pt/appointments')).body.data.appointments.some((a) => a.id === theirAppointment), true);
});

test('định danh và bên hủy do client gửi lên bị bỏ qua: backend dùng session và gán Hội viên', async () => {
  const { app, spied } = previewApp();
  const me = await client(app);
  await me.signIn('member', { memberId: 1001 });
  const mine = (await me.get('/api/member/pt/appointments')).body.data.appointments.at(-1);
  spied.calls.length = 0;

  const res = await me.post(`/api/member/pt/appointments/${mine.id}/cancel`, { benHuy: 'Hệ thống', BenHuy: 'Hệ thống', memberId: 1002, MaHV: 1002, role: 'manager' });
  assert.equal(res.status, 200);
  const cancelCall = spied.calls.find((c) => c.name === 'usp_HuyLichPT');
  assert.equal(cancelCall.params.BenHuy, 'Hội viên');
  assert.equal(spied.calls.find((c) => c.name === 'usp_LichPTSapToi').params.MaHV, 1001);

  spied.calls.length = 0;
  await me.get('/api/member/invoices?from=2026-01-01&to=2026-12-31&memberId=1002&MaHV=1002');
  assert.equal(spied.calls.find((c) => c.name === 'usp_TraCuuHoaDon').params.MaHV, 1001, 'MaHV luôn lấy từ session, không bao giờ NULL');
});

test('hủy lịch còn dưới 12 giờ: SP trả RETURN 1, API trả rejected kèm điều kiện cần kiểm tra', async () => {
  const { app } = previewApp(); // 10:00; hội viên 1002 có lịch 13:00 cùng ngày
  const c = await client(app);
  await c.signIn('member', { memberId: 1002 });
  const soon = (await c.get('/api/member/pt/appointments')).body.data.appointments[0];
  assert.equal(soon.hint.changeWindowOpen, false);
  const res = await c.post(`/api/member/pt/appointments/${soon.id}/cancel`);
  assert.equal(res.status, 409);
  assert.equal(res.body.status, 'rejected');
  assert.equal(res.body.ok, false);
  assert.ok(res.body.details.conditions.length >= 2);
  assert.match(res.body.message, /không trả về lý do cụ thể/);
});

test('đặt lịch: OUTPUT @MaLichHen về client; đặt lại cùng suất bị từ chối; dữ liệu liên quan thay đổi', async () => {
  const { app } = previewApp();
  const c = await client(app);
  await c.signIn('member', { memberId: 1001 });
  const before = (await c.get('/api/member/profile')).body.data.packages.find((p) => p.isPT);
  const slots = (await c.get(`/api/member/pt/slots?package=${before.key}`)).body.data.slots;
  assert.ok(slots.length > 0);
  assert.equal(slots[0].branchName, 'FitLife Quận 1');
  assert.match(slots[0].startTime, /^\d{2}:00$/);

  const booked = await c.post('/api/member/pt/appointments', { package: before.key, date: slots[0].date, time: slots[0].startTime });
  assert.equal(booked.status, 201);
  assert.equal(typeof booked.body.data.appointmentId, 'number');

  const again = await c.post('/api/member/pt/appointments', { package: before.key, date: slots[0].date, time: slots[0].startTime });
  assert.equal(again.status, 409);
  assert.equal(again.body.status, 'rejected');

  const after = (await c.get('/api/member/profile')).body.data.packages.find((p) => p.isPT);
  assert.equal(after.bookableSessions, before.bookableSessions - 1);
  assert.ok((await c.get('/api/member/pt/appointments')).body.data.appointments.some((a) => a.id === booked.body.data.appointmentId));

  assert.equal((await c.post('/api/member/pt/appointments', { package: before.key, date: '13/12/2026', time: '7h' })).status, 400);
});

test('đổi lịch: một gói PT thì có suất đã kiểm tra; hai gói PT thì chỉ nhận ngày giờ mong muốn', async () => {
  const { app, spied } = previewApp();
  const one = await client(app);
  await one.signIn('member', { memberId: 1001 });
  const mine = (await one.get('/api/member/pt/appointments')).body.data.appointments[0];
  const options = (await one.get(`/api/member/pt/appointments/${mine.id}/reschedule-options`)).body.data;
  assert.equal(options.mode, 'verified');
  assert.ok(options.slots.length > 0);

  const moved = await one.post(`/api/member/pt/appointments/${mine.id}/reschedule`, { date: options.slots[0].date, time: options.slots[0].startTime });
  assert.equal(moved.status, 200);
  assert.notEqual(moved.body.data.appointmentId, mine.id);
  assert.equal(spied.calls.filter((c) => c.name === 'usp_HuyLichPT' || c.name === 'usp_DatLichPT').length, 0, 'đổi lịch chỉ gọi usp_DoiLichPT, không tách thành hủy rồi đặt');

  const two = await client(app);
  await two.signIn('member', { memberId: 1003 });
  const ambiguous = (await two.get('/api/member/pt/appointments')).body.data.appointments[0];
  spied.calls.length = 0;
  const unverified = (await two.get(`/api/member/pt/appointments/${ambiguous.id}/reschedule-options`)).body.data;
  assert.equal(unverified.mode, 'unverified');
  assert.equal(unverified.reason, 'multiple_candidate_packages');
  assert.equal('slots' in unverified, false);
  assert.equal(spied.names().includes('usp_XemSuatTrong'), false, 'không lấy suất trống từ một gói chưa xác định');
});

test('đổi lịch thất bại thì lịch cũ được giữ nguyên', async () => {
  const { app } = previewApp();
  const c = await client(app);
  await c.signIn('member', { memberId: 1001 });
  const mine = (await c.get('/api/member/pt/appointments')).body.data.appointments[0];
  const res = await c.post(`/api/member/pt/appointments/${mine.id}/reschedule`, { date: '2026-12-10', time: '23:00' });
  assert.equal(res.status, 409);
  assert.match(res.body.message, /giữ nguyên/);
  assert.ok((await c.get('/api/member/pt/appointments')).body.data.appointments.some((a) => a.id === mine.id && a.status === 'Đã đặt'));
});

test('đánh giá: kiểm tra đầu vào, ghi một lần, lần hai bị từ chối', async () => {
  const { app } = previewApp();
  const c = await client(app);
  await c.signIn('member', { memberId: 1001 });
  const history = (await c.get('/api/member/pt/history')).body.data.sessions;
  const target = history.find((s) => s.reviewHint);
  assert.ok(target, 'có buổi đủ điều kiện sơ bộ để đánh giá');
  assert.equal(history.some((s) => s.status === 'Đã hủy' && s.cancelledBy === 'HLV'), true);

  assert.equal((await c.post(`/api/member/pt/appointments/${target.id}/review`, { score: 6 })).status, 400);
  assert.equal((await c.post(`/api/member/pt/appointments/${target.id}/review`, { score: 4, comment: 'x'.repeat(501) })).status, 400);
  assert.equal((await c.post(`/api/member/pt/appointments/${target.id}/review`, { score: 5, comment: 'Buổi tập tốt' })).status, 200);
  const second = await c.post(`/api/member/pt/appointments/${target.id}/review`, { score: 3 });
  assert.equal(second.status, 409);
  assert.equal((await c.get('/api/member/pt/history')).body.data.sessions.find((s) => s.id === target.id).rating, 5);
});

test('check-in và hóa đơn: giới hạn của SP được nêu rõ; chi tiết hóa đơn sau khi kiểm tra quyền sở hữu', async () => {
  const { app } = previewApp();
  const c = await client(app);
  await c.signIn('member', { memberId: 1001 });

  const visits = (await c.get('/api/member/check-ins')).body.data;
  assert.equal(visits.limit, 50);
  assert.ok(visits.visits.length <= 50);
  assert.match(visits.visits[0].enteredAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/);

  const list = (await c.get('/api/member/invoices?from=2026-01-01&to=2026-12-31')).body.data;
  assert.equal(list.limit, 100);
  assert.equal(list.mayHaveMore, false);
  assert.ok(list.invoices.length >= 3);
  const invoice = list.invoices.find((i) => i.id === 91001);
  const detail = (await c.get(`/api/member/invoices/${invoice.id}?date=${invoice.issuedAt.slice(0, 10)}`)).body.data;
  assert.equal(detail.lines.length, 2);
  assert.equal(detail.lines.reduce((s, l) => s + l.amountPaid, 0), detail.invoice.total);

  assert.equal((await c.get('/api/member/invoices?from=2026-12-31&to=2026-01-01')).status, 400);
  assert.equal((await c.get('/api/member/invoices?from=2026-01-01&to=2026-12-31&method=Bitcoin')).status, 400);
  assert.equal((await c.get('/api/member/invoices?from=2026-01-01&to=2026-12-31&method=' + encodeURIComponent('Tiền mặt'))).body.data.invoices.every((i) => i.paymentMethod === 'Tiền mặt'), true);
});

test('Performance Inspector: chỉ có khi backend bật và client yêu cầu; liệt kê từng lần gọi SP, không có tham số', async () => {
  const { app } = previewApp();
  const c = await client(app);
  await c.signIn('member', { memberId: 1001 });
  const plain = await c.get('/api/member/profile');
  assert.equal('inspector' in plain.body.meta, false);

  const mine = (await c.get('/api/member/pt/appointments')).body.data.appointments[0];
  const inspected = await c.get(`/api/member/pt/appointments/${mine.id}/reschedule-options`).set('X-FLH-Inspector', '1');
  const inspector = inspected.body.meta.inspector;
  assert.deepEqual(inspector.calls.map((x) => x.sp), ['usp_LichPTSapToi', 'usp_XemHangVaGoi', 'usp_XemSuatTrong', 'usp_SoSanhDoanhThu']);
  assert.equal(inspector.source, 'fixture');
  assert.equal(inspector.profileLabel, 'Kiểm thử');
  assert.equal(JSON.stringify(inspector).includes('1001'), false);
  assert.equal(typeof inspector.serverMs, 'number');

  const off = previewApp({ config: { INSPECTOR_ENABLED: 'false' } });
  const d = await client(off.app);
  await d.signIn('member', { memberId: 1001 });
  assert.equal('inspector' in (await d.get('/api/member/profile').set('X-FLH-Inspector', '1')).body.meta, false);
});

test('Database Mode thiếu cấu hình: trả 503 rõ ràng, không rơi ngầm sang dữ liệu mẫu', async () => {
  const { loadConfig } = await import('../src/config/env.js');
  const { createApp } = await import('../src/app.js');
  const { createMssqlDriver } = await import('../src/database/mssqlDriver.js');
  const config = loadConfig({ DATA_MODE: 'database', LOG_REQUESTS: 'false', DB_PASSWORD: 'your_password_here' });
  const app = createApp({ config, driver: createMssqlDriver(config) });
  const c = await client(app);
  const res = await c.signIn('member', { memberId: 1 });
  assert.equal(res.status, 503);
  assert.equal(res.body.status, 'system_error');
  // Lời nhắn trên giao diện dùng ngôn ngữ thường; tên các biến cấu hình còn thiếu nằm trong details để tra theo mã lỗi.
  assert.equal(res.body.details.code, 'db_not_configured');
  assert.ok(res.body.details.missing.includes('DB_SERVER'));
  assert.doesNotMatch(res.body.message, /DB_|\.env|Preview/);
  assert.equal(JSON.stringify(res.body).includes('your_password_here'), false);
});

test('đặt lịch đồng thời: lỗi trùng khóa của SQL Server trên suất của HLV thành lời từ chối rõ nghĩa, không phải lỗi hệ thống', async () => {
  const { createApp } = await import('../src/app.js');
  const { createPreviewDriver } = await import('../src/database/previewDriver.js');
  const { testConfig } = await import('./helpers.js');
  const base = createPreviewDriver({ clock: () => '2026-12-09T10:00:00' });
  // Mô phỏng đúng thông báo của SQL Server khi chỉ mục duy nhất chặn yêu cầu đến sau (lỗi 2601).
  const driver = {
    ...base, source: base.source, serverClock: () => base.serverClock(),
    async execute(name, spec, params) {
      if (name === 'usp_DatLichPT') {
        throw Object.assign(new Error("Cannot insert duplicate key row in object 'dbo.LICH_HEN_PT' with unique index 'UX_LICH_HEN_PT_HLV_GiuCho'. The duplicate key value is (NV0003, 2026-12-13, 18:00:00)."), { number: 2601 });
      }
      return base.execute(name, spec, params);
    },
  };
  const c = await client(createApp({ config: testConfig(), driver }));
  await c.signIn('member', { memberId: 1001 });
  const pkg = (await c.get('/api/member/profile')).body.data.packages.find((p) => p.isPT);
  const slots = (await c.get(`/api/member/pt/slots?package=${pkg.key}`)).body.data.slots;
  const res = await c.post('/api/member/pt/appointments', { package: pkg.key, date: slots[0].date, time: slots[0].startTime });
  assert.equal(res.status, 409);
  assert.equal(res.body.status, 'rejected');
  assert.match(res.body.message, /vừa có người khác đặt/);
  assert.equal(res.body.details.reason, 'slot_taken');
  assert.equal(JSON.stringify(res.body).includes('UX_LICH_HEN_PT_HLV_GiuCho'), false, 'không lộ tên đối tượng của cơ sở dữ liệu');
  assert.equal(JSON.stringify(res.body).includes('NV0003, 2026'), false, 'không lộ giá trị khóa');
});

test('tài khoản mẫu: Preview Mode trả tài khoản của dữ liệu mẫu; Database Mode chỉ trả mã do người chạy demo khai báo', async () => {
  const { createApp } = await import('../src/app.js');
  const { loadConfig } = await import('../src/config/env.js');
  const { createPreviewDriver } = await import('../src/database/previewDriver.js');
  const preview = (await (await client(previewApp().app)).get('/api/session')).body.data;
  assert.deepEqual(preview.sampleAccounts.members.map((m) => m.id), ['1001', '1002', '1003', '1004']);
  assert.equal('previewIdentities' in preview, false);

  const dbConfig = (extra) => loadConfig({ DATA_MODE: 'database', SESSION_SECRET: 'test-secret-test-secret-test-secret', LOG_REQUESTS: 'false', ...extra });
  const driver = createPreviewDriver({ clock: () => '2026-12-09T10:00:00' });
  const bare = (await (await client(createApp({ config: dbConfig(), driver }))).get('/api/session')).body.data;
  assert.equal(bare.mode, 'database');
  assert.deepEqual(bare.sampleAccounts, { members: [], trainers: [] });

  const configured = (await (await client(createApp({ config: dbConfig({ DEMO_SAMPLE_MEMBERS: '2051: Gold có gói PT, 77', DEMO_SAMPLE_TRAINERS: 'nv0012:Dạy tại CN01' }), driver }))).get('/api/session')).body.data;
  assert.deepEqual(configured.sampleAccounts.members, [{ id: '2051', note: 'Gold có gói PT' }, { id: '77', note: '' }]);
  assert.deepEqual(configured.sampleAccounts.trainers, [{ id: 'NV0012', note: 'Dạy tại CN01' }]);
});
