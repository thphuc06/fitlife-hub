process.env.TZ = 'Asia/Ho_Chi_Minh';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isDateString, isTimeString, dateStringToDriver, timeStringToDriver,
  driverToDateString, driverToTimeString, driverToDateTimeString, addDays, naiveToMs,
} from '../src/database/serialize.js';

test('ngày không lệch khi đi qua driver ở múi giờ +07', () => {
  const sent = dateStringToDriver('2026-12-13');
  assert.equal(sent.toISOString(), '2026-12-13T00:00:00.000Z'); // tedious (useUTC) đọc các thành phần UTC
  assert.equal(driverToDateString(sent), '2026-12-13');
  // Giá trị tedious trả về cho DATE '2026-12-13' là Date.UTC(2026, 11, 13)
  assert.equal(driverToDateString(new Date(Date.UTC(2026, 11, 13))), '2026-12-13');
});

test('18:00 vẫn là 18:00, không thành 01:00', () => {
  const sent = timeStringToDriver('18:00');
  assert.equal(sent.getUTCHours(), 18);
  assert.equal(driverToTimeString(new Date(Date.UTC(1970, 0, 1, 18, 0, 0))), '18:00');
  assert.equal(driverToTimeString(new Date(Date.UTC(1970, 0, 1, 5, 0, 0))), '05:00');
});

test('DATETIME2 giữ nguyên giờ trên đồng hồ của SQL Server', () => {
  assert.equal(driverToDateTimeString(new Date(Date.UTC(2026, 11, 13, 23, 30, 5))), '2026-12-13T23:30:05');
  assert.equal(driverToDateTimeString(null), null);
});

test('kiểm tra định dạng ngày giờ', () => {
  assert.equal(isDateString('2026-02-29'), false);
  assert.equal(isDateString('2028-02-29'), true);
  assert.equal(isDateString('13/12/2026'), false);
  assert.equal(isTimeString('24:00'), false);
  assert.equal(isTimeString('07:30'), true);
});

test('cộng ngày qua ranh giới tháng và năm', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
  assert.equal(naiveToMs('2026-12-13T18:00:00') - naiveToMs('2026-12-13T06:00:00'), 12 * 3600000);
});
