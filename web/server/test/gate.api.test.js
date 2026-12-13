import test from 'node:test';
import assert from 'node:assert/strict';
import { client, previewApp } from './helpers.js';
import { gatesForBranch } from '../src/services/gateLayout.js';
import { buildPreviewState } from '../src/database/fixtures/previewData.js';

// Đồng hồ cố định: 10:00 thứ Tư 09/12/2026.
const lastCall = (spied, name) => spied.calls.filter((x) => x.name === name).at(-1);

test('cửa kiểm soát không cho truy cập ẩn danh và cần mã CSRF cho thao tác ghi', async () => {
  const { app } = previewApp();
  const anonymous = await client(app);
  assert.equal((await anonymous.get('/api/demo/gate/options')).status, 401);
  assert.equal((await anonymous.post('/api/demo/gate/check-in', { memberId: 1001, gateId: 'CN01G1' })).status, 401);
  const manager = await client(app);
  await manager.signIn('manager', { branchId: 'CN01' });
  assert.equal((await manager.agent.post('/api/demo/gate/check-in').send({ memberId: 1001, gateId: 'CN01G1' })).status, 403);
});

test('tùy chọn: mẫu mã cửa của seed và danh bạ chi nhánh cho phiên vận hành', async () => {
  const { app } = previewApp();
  const manager = await client(app);
  await manager.signIn('manager', { branchId: 'CN03' });
  const options = (await manager.get('/api/demo/gate/options')).body.data;
  assert.equal(options.defaultBranchId, 'CN03');
  assert.equal(options.branches.length, 12);
  assert.equal(options.gateIdSource, 'seed_pattern');
  assert.deepEqual(options.zones.map((z) => `${z.letter}:${z.gates.join('')}`), ['G:12', 'Y:1', 'S:1']);
  assert.equal('selfOnly' in options, false);
});

// BE-4: sql/05_seed/seed.sql chỉ tạo cửa Spa ở chi nhánh số chẵn; chi nhánh số lẻ chỉ có G1, G2, Y1.
test('BE-4: danh sách cửa theo từng chi nhánh khớp seed, chi nhánh số lẻ không có cửa Spa', async () => {
  const { app } = previewApp();
  const manager = await client(app);
  await manager.signIn('manager', { branchId: 'CN01' });
  const { branches } = (await manager.get('/api/demo/gate/options')).body.data;
  const keysOf = (id) => branches.find((b) => b.id === id).gates.map((g) => g.key);
  assert.deepEqual(keysOf('CN01'), ['G1', 'G2', 'Y1']);
  assert.deepEqual(keysOf('CN02'), ['G1', 'G2', 'Y1', 'S1']);
  assert.deepEqual(keysOf('CN04'), ['G1', 'G2', 'Y1', 'S1']);
  for (const b of branches) {
    const n = Number(b.id.slice(2));
    assert.equal(keysOf(b.id).includes('S1'), n % 2 === 0, b.id);
  }
  assert.deepEqual(branches.find((b) => b.id === 'CN04').gates.at(-1), { key: 'S1', zone: 'Spa', number: 1 });
});

test('BE-4: cửa của dữ liệu minh họa theo cùng bố trí; mã chi nhánh sai mẫu không có cửa Spa', () => {
  const state = buildPreviewState('2026-12-09T10:00:00');
  const spaGates = state.gates.filter((g) => g.Khu === 'Spa').map((g) => g.MaCua);
  assert.deepEqual(spaGates, ['CN02S1', 'CN04S1', 'CN06S1', 'CN08S1', 'CN10S1', 'CN12S1']);
  assert.equal(state.gates.some((g) => g.MaCua === 'CN01S1'), false);
  assert.equal(state.gates.length, 12 * 3 + 6);
  assert.equal(state.gates.find((g) => g.MaCua === 'CN02S1').TrangThaiHoatDong, 'Ngừng');
  assert.equal(state.gates.find((g) => g.MaCua === 'CN04S1').TrangThaiHoatDong, 'Hoạt động');
  // Lượt check-in Spa của dữ liệu minh họa chỉ ở chi nhánh có cửa Spa.
  assert.equal(state.checkIns.filter((c) => c.Khu === 'Spa').every((c) => Number(c.MaCN.slice(2)) % 2 === 0), true);
  assert.deepEqual(gatesForBranch('cn99x').map((g) => g.key), ['G1', 'G2', 'Y1']);
});

test('check-in được chấp nhận khi gói còn hạn trùng khu của cửa; check-out đóng lượt đang mở; lịch sử của hội viên thấy lượt mới', async () => {
  const { app, spied } = previewApp();
  const operator = await client(app);
  await operator.signIn('manager', { branchId: 'CN04' });
  // CN04S1: cửa Spa đang hoạt động ở chi nhánh số chẵn; 1004 có gói Spa còn hạn.
  const opened = await operator.post('/api/demo/gate/check-in', { memberId: '1004', gateId: 'cn04s1' });
  assert.equal(opened.status, 201);
  assert.deepEqual(opened.body.data, { memberId: 1004, gateId: 'CN04S1', opened: true });
  assert.deepEqual(lastCall(spied, 'usp_CheckIn').params, { MaHV: 1004, MaCua: 'CN04S1' });

  const member = await client(app);
  await member.signIn('member', { memberId: 1004 });
  const visits = (await member.get('/api/member/check-ins')).body.data.visits;
  assert.equal(visits[0].enteredAt, '2026-12-09T10:00:00');
  assert.equal(visits[0].leftAt, null);
  assert.equal(visits[0].zone, 'Spa');
});

test('check-in bị từ chối: sai khu so với gói, cửa không tồn tại, cửa ngừng hoạt động, hội viên không tồn tại', async () => {
  const { app } = previewApp();
  const c = await client(app);
  await c.signIn('trainer', { employeeId: 'NV0003' });
  // CN01S1 không tồn tại theo seed (CN01 là chi nhánh số lẻ); CN02S1 ngừng hoạt động trong dữ liệu minh họa.
  for (const body of [{ memberId: 1004, gateId: 'CN01G1' }, { memberId: 1004, gateId: 'CN99S1' }, { memberId: 1004, gateId: 'CN01S1' }, { memberId: 1004, gateId: 'CN02S1' }, { memberId: 999999, gateId: 'CN01G1' }]) {
    const res = await c.post('/api/demo/gate/check-in', body);
    assert.equal(res.status, 409, JSON.stringify(body));
    assert.equal(res.body.status, 'rejected');
    assert.match(res.body.message, /không trả về lý do cụ thể/);
    assert.equal(res.body.details.conditions.length, 2);
  }
});

test('BE-4: kịch bản demo cửa Spa: CN01S1 bị từ chối và không ghi lượt; CN04S1 hợp lệ; sai khu bị từ chối ở chi nhánh có Spa', async () => {
  const { app, spied } = previewApp();
  const c = await client(app);
  await c.signIn('manager', { branchId: 'CN04' });
  const member = await client(app);
  await member.signIn('member', { memberId: 1004 });
  const visitsBefore = (await member.get('/api/member/check-ins')).body.data.visits.length;

  const missing = await c.post('/api/demo/gate/check-in', { memberId: 1004, gateId: 'CN01S1' });
  assert.equal(missing.status, 409);
  assert.equal(missing.body.status, 'rejected');
  assert.deepEqual(lastCall(spied, 'usp_CheckIn').params, { MaHV: 1004, MaCua: 'CN01S1' });
  assert.equal((await member.get('/api/member/check-ins')).body.data.visits.length, visitsBefore);

  // Gói Gym của 1001 không cho vào cửa Spa; gói Spa của 1004 không cho vào cửa Gym, kể cả ở chi nhánh có Spa.
  assert.equal((await c.post('/api/demo/gate/check-in', { memberId: 1001, gateId: 'CN04S1' })).status, 409);
  assert.equal((await c.post('/api/demo/gate/check-in', { memberId: 1004, gateId: 'CN04G1' })).status, 409);

  const ok = await c.post('/api/demo/gate/check-in', { memberId: 1004, gateId: 'CN04S1' });
  assert.equal(ok.status, 201);
  const visits = (await member.get('/api/member/check-ins')).body.data.visits;
  assert.equal(visits.length, visitsBefore + 1);
  assert.equal(visits[0].zone, 'Spa');
  assert.equal(visits[0].branchName, 'FitLife Quận 7');
});

test('check-out: thành công một lần cho lượt đang mở, lần lặp lại bị từ chối', async () => {
  const { app, spied } = previewApp();
  const c = await client(app);
  await c.signIn('manager', { branchId: 'CN01' });
  await c.post('/api/demo/gate/check-in', { memberId: 1002, gateId: 'CN03Y1' });
  // Preview dùng đồng hồ cố định nên lượt vừa tạo có giờ vào bằng "bây giờ"; SP yêu cầu giờ vào trước thời điểm hiện tại.
  assert.equal((await c.post('/api/demo/gate/check-out', { memberId: 1002 })).status, 409);
  // 1101 có lượt mở từ 06:50 cùng ngày
  const out = await c.post('/api/demo/gate/check-out', { memberId: 1101 });
  assert.equal(out.status, 200);
  assert.deepEqual(out.body.data, { memberId: 1101, closed: true });
  assert.deepEqual(lastCall(spied, 'usp_CheckOut').params, { MaHV: 1101 });
  const again = await c.post('/api/demo/gate/check-out', { memberId: 1101 });
  assert.equal(again.status, 409);
  assert.equal(again.body.details.conditions.length, 1);
});

test('hội viên không dùng được công cụ mô phỏng: không tự ghi lượt ra vào cho mình', async () => {
  const { app, spied } = previewApp();
  const member = await client(app);
  await member.signIn('member', { memberId: 1001 });
  const before = spied.calls.length;
  assert.equal((await member.get('/api/demo/gate/options')).status, 403);
  assert.equal((await member.post('/api/demo/gate/check-in', { memberId: 1001, gateId: 'CN01G2' })).status, 403);
  assert.equal((await member.post('/api/demo/gate/check-out', { memberId: 1001 })).status, 403);
  assert.equal(spied.calls.slice(before).filter((x) => x.name === 'usp_CheckIn' || x.name === 'usp_CheckOut').length, 0);
  assert.equal((await member.get('/api/session')).body.data.demoTools.gate, false);
});

test('công cụ mô phỏng tắt bằng cấu hình backend: mọi vai trò bị chặn và không gọi SP', async () => {
  const { app, spied } = previewApp({ config: { DEMO_TOOLS_ENABLED: 'false' } });
  const manager = await client(app);
  await manager.signIn('manager', { branchId: 'CN01' });
  assert.equal((await manager.get('/api/session')).body.data.demoTools.gate, false);
  const before = spied.calls.length;
  const res = await manager.post('/api/demo/gate/check-in', { memberId: 1001, gateId: 'CN01G1' });
  assert.equal(res.status, 403);
  assert.match(res.body.message, /DEMO_TOOLS_ENABLED/);
  assert.equal((await manager.get('/api/demo/gate/options')).status, 403);
  assert.equal(spied.calls.slice(before).filter((x) => x.name === 'usp_CheckIn' || x.name === 'usp_CheckOut').length, 0);
});

test('mặc định của công cụ mô phỏng: bật ở Preview Mode, tắt ở Database Mode cho tới khi bật tường minh', async () => {
  const { loadConfig } = await import('../src/config/env.js');
  assert.equal(loadConfig({ DATA_MODE: 'preview' }).demoToolsEnabled, true);
  assert.equal(loadConfig({ DATA_MODE: 'database' }).demoToolsEnabled, false);
  assert.equal(loadConfig({ DATA_MODE: 'database', DEMO_TOOLS_ENABLED: 'true' }).demoToolsEnabled, true);
  const { app } = previewApp();
  for (const [role, body] of [['trainer', { employeeId: 'NV0003' }], ['manager', { branchId: 'CN01' }]]) {
    const c = await client(app);
    await c.signIn(role, body);
    assert.equal((await c.get('/api/session')).body.data.demoTools.gate, true, role);
  }
});

test('thiếu hoặc sai định dạng mã hội viên, mã cửa: 400 và không gọi SP', async () => {
  const { app, spied } = previewApp();
  const c = await client(app);
  await c.signIn('manager', { branchId: 'CN01' });
  const before = spied.calls.length;
  for (const body of [{}, { memberId: 1001 }, { gateId: 'CN01G1' }, { memberId: 'abc', gateId: 'CN01G1' }, { memberId: 1001, gateId: 'CUA-01' }, { memberId: 1001, gateId: 'CN01G12' }, { memberId: 0, gateId: 'CN01G1' }]) {
    assert.equal((await c.post('/api/demo/gate/check-in', body)).status, 400, JSON.stringify(body));
  }
  assert.equal((await c.post('/api/demo/gate/check-out', {})).status, 400);
  assert.equal(spied.calls.slice(before).filter((x) => x.name === 'usp_CheckIn' || x.name === 'usp_CheckOut').length, 0);
});

test('Inspector của cửa kiểm soát không chứa mã hội viên hay mã cửa', async () => {
  const { app } = previewApp();
  const c = await client(app);
  await c.signIn('manager', { branchId: 'CN01' });
  const csrf = (await c.get('/api/session')).body.data.csrfToken;
  const res = await c.agent.post('/api/demo/gate/check-in').set('X-CSRF-Token', csrf).set('X-FLH-Inspector', '1').send({ memberId: 1003, gateId: 'CN01G1' });
  assert.equal(res.status, 201);
  const meta = JSON.stringify(res.body.meta);
  assert.match(meta, /usp_CheckIn/);
  assert.doesNotMatch(meta, /1003|CN01G1/);
});
