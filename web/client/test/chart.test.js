import test from 'node:test';
import assert from 'node:assert/strict';
import { labelStride, niceTicks, pageSlice, stackTotal } from '../src/lib/chart.js';
import { formatCompactMoney, formatDecimal, formatHour, formatPercentValue, mondayOf } from '../src/lib/format.js';

test('vạch chia trục bắt đầu từ 0 và phủ hết giá trị lớn nhất', () => {
  const { ticks, top } = niceTicks(730000000);
  assert.equal(ticks[0], 0);
  assert.ok(top >= 730000000);
  const steps = ticks.slice(1).map((t, i) => t - ticks[i]);
  assert.ok(steps.every((s) => Math.abs(s - steps[0]) < 1e-6), 'các vạch cách đều');
});

test('trục vẫn hợp lệ khi không có giá trị dương', () => {
  assert.deepEqual(niceTicks(0), { ticks: [0, 1], top: 1 });
  assert.deepEqual(niceTicks(Number.NaN), { ticks: [0, 1], top: 1 });
});

test('tỷ lệ lấp đầy trên 100% không bị cắt: trục cao hơn giá trị', () => {
  assert.ok(niceTicks(105).top >= 105);
  assert.ok(niceTicks(260.5).top >= 260.5);
});

test('nhãn trục hoành thưa dần khi biểu đồ hẹp', () => {
  assert.equal(labelStride(12, 800), 1);
  assert.equal(labelStride(12, 220), 2);
  assert.equal(labelStride(0, 300), 1);
});

test('tổng cột chồng bỏ qua giá trị thiếu', () => {
  const series = [{ key: 'packages' }, { key: 'products' }];
  assert.equal(stackTotal({ packages: 500, products: 80 }, series), 580);
  assert.equal(stackTotal({ packages: 500, products: null }, series), 500);
});

test('phân trang chỉ cắt trên các dòng đã tải và kẹp số trang', () => {
  const rows = Array.from({ length: 23 }, (_, i) => i + 1);
  assert.deepEqual(pageSlice(rows, 1, 10), { rows: rows.slice(0, 10), page: 1, pages: 3, from: 1, to: 10, total: 23 });
  assert.equal(pageSlice(rows, 3, 10).rows.length, 3);
  assert.equal(pageSlice(rows, 99, 10).page, 3);
  assert.deepEqual(pageSlice([], 1, 10), { rows: [], page: 1, pages: 1, from: 0, to: 0, total: 0 });
});

test('số tiền rút gọn giữ đúng bậc độ lớn', () => {
  assert.equal(formatCompactMoney(7447200000), '7,4 tỷ');
  assert.equal(formatCompactMoney(618000000), '618 tr');
  assert.equal(formatCompactMoney(0), '0');
});

test('phần trăm và số thập phân: null là không có dữ liệu, không phải 0', () => {
  assert.equal(formatPercentValue(null), '');
  assert.equal(formatPercentValue(0), '0%');
  assert.equal(formatPercentValue(105), '105%');
  assert.equal(formatPercentValue(46.67), '46,67%');
  assert.equal(formatDecimal(null), '');
  assert.equal(formatDecimal(4.155), '4,16');
});

test('đầu tuần là thứ Hai, không dịch múi giờ', () => {
  assert.equal(mondayOf('2026-12-11'), '2026-12-07');
  assert.equal(mondayOf('2026-12-07'), '2026-12-07');
  assert.equal(mondayOf('2026-12-13'), '2026-12-07');
  assert.equal(mondayOf('2027-01-01'), '2026-12-28');
  assert.equal(formatHour(5), '05:00');
});
