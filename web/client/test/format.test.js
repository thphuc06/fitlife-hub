import test from 'node:test';
import assert from 'node:assert/strict';
import { addDays, formatDate, formatDateTime, formatDayMonth, formatLongDate, formatMoney, formatPercent, formatTime, relativeDay, weekdayName, weekdayShort } from '../src/lib/format.js';

test('ngày giữ nguyên giá trị, không dịch múi giờ', () => {
  assert.equal(formatDate('2026-12-13'), '13/12/2026');
  assert.equal(formatDayMonth('2026-01-05'), '05/01');
  assert.equal(formatDate(''), '');
});

test('thứ trong tuần tính theo lịch, không phụ thuộc múi giờ của máy', () => {
  assert.equal(weekdayName('2026-12-13'), 'Chủ nhật');
  assert.equal(weekdayName('2026-12-14'), 'Thứ Hai');
  assert.equal(weekdayShort('2026-12-12'), 'T7');
  assert.equal(formatLongDate('2026-12-15'), 'Thứ Ba, 15/12/2026');
});

test('giờ 18:00 vẫn là 18:00 ở cả dạng TIME và DATETIME2', () => {
  assert.equal(formatTime('18:00'), '18:00');
  assert.equal(formatTime('18:00:00'), '18:00');
  assert.equal(formatTime('2026-12-08T18:00:00'), '18:00');
  assert.equal(formatDateTime('2026-12-08T08:24:00'), '08/12/2026 08:24');
  assert.equal(formatTime(null), '');
});

test('tiền và tỷ lệ theo cách viết tiếng Việt', () => {
  assert.equal(formatMoney(7425000), '7.425.000 đ');
  assert.equal(formatMoney(0), '0 đ');
  assert.equal(formatPercent(0), '0%');
  assert.equal(formatPercent(0.05), '5%');
  assert.equal(formatPercent(0.125), '12,5%');
});

test('cộng ngày qua ranh giới tháng và năm', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
});

test('nhãn Hôm nay và Ngày mai chỉ có khi biết ngày hiện tại', () => {
  assert.equal(relativeDay('2026-12-11', '2026-12-11'), 'Hôm nay');
  assert.equal(relativeDay('2026-12-12', '2026-12-11'), 'Ngày mai');
  assert.equal(relativeDay('2026-12-13', '2026-12-11'), null);
  assert.equal(relativeDay('2026-12-11', null), null);
});
