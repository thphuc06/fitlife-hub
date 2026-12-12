import test from 'node:test';
import assert from 'node:assert/strict';
import { client, previewApp, testConfig } from './helpers.js';
import { createApp } from '../src/app.js';
import { createPreviewDriver } from '../src/database/previewDriver.js';

// Đồng hồ cố định: 10:00 thứ Tư 09/12/2026. Quản lý chọn chi nhánh CN01.
async function managerClient(branchId = 'CN01') {
  const ctx = previewApp();
  const c = await client(ctx.app);
  await c.signIn('manager', { branchId });
  return { ...ctx, c };
}
const lastCall = (spied, name) => spied.calls.filter((x) => x.name === name).at(-1);
const utcDate = (d) => d.toISOString().slice(0, 10);

test('check-in trong ngày: chi nhánh lấy từ phiên; gộp theo giờ khớp với các dòng chi tiết', async () => {
  const { c, spied } = await managerClient();
  const res = await c.get('/api/management/operations/check-ins?date=2026-12-08&branchId=CN09&MaCN=CN09');
  assert.equal(res.status, 200);
  const { scope, rows, byHour, totals } = res.body.data;
  assert.deepEqual(scope, { type: 'branch', branchId: 'CN01', branchName: 'FitLife Quận 1' });
  assert.equal(lastCall(spied, 'usp_CheckInTrongNgay').params.MaCN, 'CN01');
  assert.equal(utcDate(lastCall(spied, 'usp_CheckInTrongNgay').params.Ngay), '2026-12-08');
  assert.ok(rows.length > 0);
  assert.equal(byHour.reduce((s, h) => s + h.visits, 0), rows.reduce((s, r) => s + r.visits, 0));
  assert.equal(byHour.reduce((s, h) => s + h.members, 0), rows.length);
  assert.equal(totals.visits, rows.reduce((s, r) => s + r.visits, 0));
  assert.deepEqual(byHour.map((h) => h.hour), [...byHour.map((h) => h.hour)].sort((a, b) => a - b));
});

test('tỷ lệ lấp đầy: giữ nguyên giá trị vượt 100%, không cắt; ngày tương lai không có dòng', async () => {
  const { c } = await managerClient();
  const res = await c.get('/api/management/operations/occupancy?date=2026-12-08');
  const { hours, peak } = res.body.data;
  assert.equal(hours.length, 17);
  assert.ok(peak.ratePercent > 100);
  assert.equal(Math.max(...hours.map((h) => h.ratePercent)), peak.ratePercent);
  assert.ok(hours.every((h) => typeof h.ratePercent === 'number' && Number.isInteger(h.present)));
  const today = (await c.get('/api/management/operations/occupancy?date=2026-12-09')).body.data.hours;
  assert.deepEqual(today.map((h) => h.hour), [5, 6, 7, 8, 9, 10]); // tới giờ hiện tại của đồng hồ
  const future = await c.get('/api/management/operations/occupancy?date=2026-12-20');
  assert.equal(future.status, 200);
  assert.deepEqual(future.body.data.hours, []);
  assert.equal(future.body.data.peak, null);
});

test('doanh thu chi nhánh: tách ba cấp tháng, quý, năm từ một result set trộn; không cộng trùng', async () => {
  const { c } = await managerClient();
  const res = await c.get('/api/management/revenue/branch?year=2026');
  const { months, quarters, total, scope } = res.body.data;
  assert.equal(scope.type, 'branch');
  assert.deepEqual(months.map((m) => m.month), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  assert.deepEqual(quarters.map((q) => q.quarter), [1, 2, 3, 4]);
  assert.ok(quarters.every((q) => q.month === null));
  assert.equal(total.month, null);
  assert.equal(total.quarter, null);
  const sum = (rows, key) => rows.reduce((s, r) => s + r[key], 0);
  assert.equal(sum(months, 'revenue'), total.revenue);
  assert.equal(sum(quarters, 'revenue'), total.revenue);
  assert.equal(sum(months.filter((m) => m.quarter === 2), 'revenue'), quarters[1].revenue);
  assert.ok(months.every((m) => m.revenue === m.packageRevenue + m.productRevenue));
});

test('doanh thu chi nhánh: năm không có dữ liệu trả rỗng và total = null, không phải số 0', async () => {
  const { c } = await managerClient();
  const res = await c.get('/api/management/revenue/branch?year=2019');
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.data.months, []);
  assert.equal(res.body.data.total, null);
});

test('so sánh doanh thu: toàn hệ thống, đủ chi nhánh, xếp hạng và tỷ trọng từ SP', async () => {
  const { c, spied } = await managerClient();
  const res = await c.get('/api/management/revenue/comparison?year=2026&fromMonth=1&toMonth=6');
  const { scope, branches, systemTotal, currentBranchId } = res.body.data;
  assert.deepEqual(scope, { type: 'system' });
  assert.equal(branches.length, 12);
  assert.equal(currentBranchId, 'CN01');
  assert.deepEqual(lastCall(spied, 'usp_SoSanhDoanhThu').params, { Nam: 2026, ThangTu: 1, ThangDen: 6 });
  assert.equal(branches.reduce((s, b) => s + b.revenue, 0), systemTotal);
  assert.deepEqual(branches.map((b) => b.rank), [...branches.map((b) => b.rank)].sort((a, b) => a - b));
  const empty = (await c.get('/api/management/revenue/comparison?year=2019&fromMonth=1&toMonth=12')).body.data;
  assert.equal(empty.systemTotal, 0);
  assert.ok(empty.branches.every((b) => b.revenue === 0 && b.sharePercent === null)); // TyTrong NULL được giữ nguyên
});

test('sản phẩm bán chạy: ngày kết thúc tính cả ngày cuối nên @Den được cộng một ngày; tối đa 10 dòng', async () => {
  const { c, spied } = await managerClient();
  const res = await c.get('/api/management/sales/top-products?from=2026-11-01&to=2026-11-30');
  const { products, limit, from, to } = res.body.data;
  const call = lastCall(spied, 'usp_SanPhamBanChay');
  assert.equal(utcDate(call.params.Tu), '2026-11-01');
  assert.equal(utcDate(call.params.Den), '2026-12-01');
  assert.equal(call.params.MaCN, 'CN01');
  assert.deepEqual([from, to, limit], ['2026-11-01', '2026-11-30', 10]);
  assert.equal(products.length, 10);
  assert.deepEqual(products.map((p) => p.quantity), [...products.map((p) => p.quantity)].sort((a, b) => b - a));
  assert.deepEqual(Object.keys(products[0]).sort(), ['name', 'productId', 'quantity', 'revenue']);
});

test('gói doanh thu cao và phân bổ hạng: toàn hệ thống, không tham số', async () => {
  const { c, spied } = await managerClient();
  const packages = (await c.get('/api/management/sales/top-packages')).body.data;
  assert.deepEqual(lastCall(spied, 'usp_GoiDoanhThuCao').params, {});
  assert.equal(packages.scope.type, 'system');
  assert.equal(packages.packages.length, 5);
  assert.equal(packages.windowMonths, 6);
  assert.deepEqual(packages.packages.map((p) => p.revenue), [...packages.packages.map((p) => p.revenue)].sort((a, b) => b - a));

  const tiers = (await c.get('/api/management/members/tier-distribution')).body.data;
  assert.deepEqual(tiers.tiers.map((t) => t.tier), ['Silver', 'Gold', 'Platinum']);
  assert.equal(tiers.totalMembers, tiers.tiers.reduce((s, t) => s + t.members, 0));
  assert.ok(Math.abs(tiers.tiers.reduce((s, t) => s + t.sharePercent, 0) - 100) < 0.05);
});

test('nhắc gia hạn: giữ đủ hai result set thành hai nhóm riêng', async () => {
  const { c } = await managerClient();
  const res = await c.get('/api/management/members/renewal-reminders');
  const { expiring, inactive, scope, clock } = res.body.data;
  assert.equal(scope.type, 'system');
  assert.equal(expiring.length, 14);
  assert.equal(inactive.length, 9);
  assert.deepEqual(Object.keys(expiring[0]).sort(), ['daysLeft', 'endDate', 'memberId', 'name', 'packageType', 'phone']);
  assert.deepEqual(Object.keys(inactive[0]).sort(), ['memberId', 'name', 'phone']);
  assert.ok(expiring.every((e) => e.daysLeft >= 0 && e.daysLeft <= 7));
  assert.deepEqual(expiring.map((e) => e.endDate), [...expiring.map((e) => e.endDate)].sort());
  assert.equal(clock.source, 'fixture');
});

test('tồn kho: theo chi nhánh của phiên; cờ dưới ngưỡng lấy từ CanhBao của SP', async () => {
  const { c, spied } = await managerClient('CN04');
  const res = await c.get('/api/management/inventory');
  const { items, belowMinCount, scope } = res.body.data;
  assert.equal(scope.branchId, 'CN04');
  assert.equal(lastCall(spied, 'usp_BaoCaoTonKho').params.MaCN, 'CN04');
  assert.ok(items.length > 0);
  assert.equal(belowMinCount, items.filter((i) => i.belowMin).length);
  assert.ok(items.every((i) => i.belowMin === (i.stock < i.minStock)));
});

test('hoa hồng, hiệu suất HLV, điều chuyển: tham số năm và tháng; tháng không có điều chuyển trả rỗng', async () => {
  const { c, spied } = await managerClient();
  const commission = (await c.get('/api/management/pt/commission?year=2026&month=11')).body.data;
  assert.deepEqual(lastCall(spied, 'usp_HoaHongPT').params, { Nam: 2026, Thang: 11 });
  assert.equal(commission.scope.type, 'system');
  assert.equal(commission.rows.filter((r) => r.trainerId === 'NV0010').length, 2); // HLV điều chuyển: mỗi chi nhánh một dòng
  assert.ok(commission.rows.every((r) => typeof r.commission === 'number' && r.branchName));

  const performance = (await c.get('/api/management/pt/trainer-performance?year=2026&month=11')).body.data;
  assert.ok(performance.rows.some((r) => r.avgRating === null)); // NULL khi chưa có đánh giá: không đổi thành 0
  assert.deepEqual(Object.keys(performance.rows[0]).sort(), ['absent', 'avgRating', 'branchId', 'branchName', 'completed', 'lateCancelled', 'trainerCancelled', 'trainerId', 'trainerName']);

  const none = (await c.get('/api/management/staff/transfers?year=2026&month=11')).body.data;
  assert.deepEqual(none.rows, []);
  const some = (await c.get('/api/management/staff/transfers?year=2026&month=6')).body.data; // 180 ngày trước 09/12/2026 là 12/06/2026
  assert.equal(some.rows.length, 4);
  assert.equal(some.rows[0].effectiveDate, '2026-06-12');
  assert.equal(some.rows[0].fromBranchName, 'FitLife Quận 1');
});

test('tham số sai bị chặn trước khi gọi SP: ngày, năm, tháng, khoảng tháng, khoảng ngày', async () => {
  const { c, spied } = await managerClient();
  const before = spied.calls.length;
  const bad = [
    '/api/management/operations/check-ins', '/api/management/operations/check-ins?date=2026-02-30', '/api/management/operations/occupancy?date=hom-nay',
    '/api/management/revenue/branch', '/api/management/revenue/branch?year=26', '/api/management/revenue/branch?year=2026;DROP',
    '/api/management/revenue/comparison?year=2026&fromMonth=0&toMonth=6', '/api/management/revenue/comparison?year=2026&fromMonth=1&toMonth=13',
    '/api/management/revenue/comparison?year=2026&fromMonth=7&toMonth=3', '/api/management/sales/top-products?from=2026-11-30&to=2026-11-01',
    '/api/management/sales/top-products?from=2026-11-01', '/api/management/pt/commission?year=2026', '/api/management/pt/commission?year=2026&month=13',
    '/api/management/pt/trainer-performance?month=11', '/api/management/staff/transfers?year=2026&month=0',
  ];
  for (const url of bad) {
    const res = await c.get(url);
    assert.equal(res.status, 400, url);
    assert.equal(res.body.status, 'validation_error', url);
  }
  assert.equal(spied.calls.length, before);
});

test('đổi chi nhánh bằng phiên: báo cáo theo chi nhánh đổi theo; chi nhánh không có trong danh bạ bị từ chối', async () => {
  const { c, spied } = await managerClient('CN01');
  assert.equal((await c.signIn('manager', { branchId: 'CN07' })).status, 200);
  await c.get('/api/management/inventory');
  assert.equal(lastCall(spied, 'usp_BaoCaoTonKho').params.MaCN, 'CN07');
  assert.equal((await c.signIn('manager', { branchId: 'CN99' })).status, 404);
  assert.equal((await c.signIn('manager', { branchId: 'ABCD' })).status, 400);
});

test('12 báo cáo đều trả 200 với scope đúng loại và Inspector ghi đúng tên SP', async () => {
  const { c } = await managerClient();
  const reports = [
    ['/api/management/operations/check-ins?date=2026-12-08', 'usp_CheckInTrongNgay', 'branch'], ['/api/management/operations/occupancy?date=2026-12-08', 'usp_TyLeLapDay', 'branch'],
    ['/api/management/revenue/branch?year=2026', 'usp_DoanhThuChiNhanh', 'branch'], ['/api/management/revenue/comparison?year=2026&fromMonth=1&toMonth=12', 'usp_SoSanhDoanhThu', 'system'],
    ['/api/management/sales/top-products?from=2026-11-01&to=2026-11-30', 'usp_SanPhamBanChay', 'branch'], ['/api/management/sales/top-packages', 'usp_GoiDoanhThuCao', 'system'],
    ['/api/management/members/tier-distribution', 'usp_PhanBoHang', 'system'], ['/api/management/members/renewal-reminders', 'usp_NhacGiaHan', 'system'],
    ['/api/management/inventory', 'usp_BaoCaoTonKho', 'branch'], ['/api/management/pt/commission?year=2026&month=11', 'usp_HoaHongPT', 'system'],
    ['/api/management/pt/trainer-performance?year=2026&month=11', 'usp_HieuSuatHLV', 'system'], ['/api/management/staff/transfers?year=2026&month=6', 'usp_BaoCaoDieuChuyen', 'system'],
  ];
  for (const [url, sp, scope] of reports) {
    const res = await c.agent.get(url).set('X-FLH-Inspector', '1');
    assert.equal(res.status, 200, url);
    assert.equal(res.body.data.scope.type, scope, url);
    const calls = res.body.meta.inspector.calls;
    assert.ok(calls.some((x) => x.sp === sp && x.status === 'success'), url);
    assert.ok(calls.every((x) => !('params' in x) && !('data' in x)), url);
  }
  // usp_NhacGiaHan: Inspector ghi số dòng của từng result set
  const reminders = await c.agent.get('/api/management/members/renewal-reminders').set('X-FLH-Inspector', '1');
  assert.deepEqual(reminders.body.meta.inspector.calls.find((x) => x.sp === 'usp_NhacGiaHan').rows, [14, 9]);
});

test('lỗi cơ sở dữ liệu ở báo cáo: trả lỗi hệ thống, không rò rỉ chi tiết, không thay bằng dữ liệu mẫu', async () => {
  const base = createPreviewDriver({ clock: () => '2026-12-09T10:00:00' });
  const broken = {
    ...base, source: 'sqlserver',
    async execute(name, spec, params) {
      if (name === 'usp_TyLeLapDay') throw Object.assign(new Error('Divide by zero error encountered.'), { number: 8134, code: 'EREQUEST' });
      if (name === 'usp_BaoCaoTonKho') throw Object.assign(new Error('Failed to connect to db-host:1433 - password=abc'), { code: 'ESOCKET' });
      return base.execute(name, spec, params);
    },
    serverClock: () => base.serverClock(),
  };
  const c = await client(createApp({ config: testConfig(), driver: broken }));
  await c.signIn('manager', { branchId: 'CN01' });
  const divide = await c.get('/api/management/operations/occupancy?date=2026-12-08');
  assert.equal(divide.status, 500);
  assert.equal(divide.body.data, null);
  assert.doesNotMatch(JSON.stringify(divide.body), /Divide by zero/);
  const down = await c.get('/api/management/inventory');
  assert.equal(down.status, 503);
  assert.doesNotMatch(JSON.stringify(down.body), /db-host|password/);
});
