import test from 'node:test';
import assert from 'node:assert/strict';
import { bodyOf, dateString, optionalOneOf, optionalText, packageKey, positiveInt, requiredText, score, timeString } from '../src/http/validate.js';

const rejects = (fn, field) => assert.throws(fn, (err) => err.status === 'validation_error' && err.httpStatus === 400 && err.details.fields[0].field === field && typeof err.message === 'string' && err.message.length > 0);

test('mã số: nhận số nguyên dương và chuỗi chữ số, từ chối phần còn lại', () => {
  assert.equal(positiveInt(1001, 'id'), 1001);
  assert.equal(positiveInt('1001', 'id'), 1001);
  assert.equal(positiveInt(' 42 ', 'id'), 42);
  for (const bad of [undefined, null, '', 'abc', '12a', '-5', 0, -1, 1.5, 2147483648, '99999999999', true, {}, []]) rejects(() => positiveInt(bad, 'id'), 'id');
});

test('ngày và giờ: đúng định dạng và là giá trị có thật', () => {
  assert.equal(dateString('2026-12-13', 'date'), '2026-12-13');
  for (const bad of [undefined, '', '13/12/2026', '2026-02-30', '2026-13-01', 20261213]) rejects(() => dateString(bad, 'date'), 'date');
  assert.equal(timeString('07:00', 'time'), '07:00');
  assert.equal(timeString('23:59', 'time'), '23:59');
  for (const bad of [undefined, '', '7h', '24:00', '7:00', '07:60', 700]) rejects(() => timeString(bad, 'time'), 'time');
});

test('mã gói có dạng MaHD-STT', () => {
  assert.equal(packageKey('90001-1'), '90001-1');
  for (const bad of [undefined, '', '90001', '90001-', 'a-1', '90001-1; DROP', 5]) rejects(() => packageKey(bad), 'package');
});

test('điểm đánh giá là số nguyên JSON từ 1 đến 5', () => {
  assert.equal(score(1), 1);
  assert.equal(score(5), 5);
  for (const bad of [undefined, null, 0, 6, 4.5, '4', NaN]) rejects(() => score(bad), 'score');
});

test('chuỗi tùy chọn và bắt buộc', () => {
  assert.equal(optionalText(undefined, 'comment', 500, 'dài'), null);
  assert.equal(optionalText('   ', 'comment', 500, 'dài'), null);
  assert.equal(optionalText('  Buổi tập tốt  ', 'comment', 500, 'dài'), 'Buổi tập tốt');
  assert.equal(optionalText('x'.repeat(500), 'comment', 500, 'dài').length, 500);
  rejects(() => optionalText('x'.repeat(501), 'comment', 500, 'dài'), 'comment');
  rejects(() => optionalText(12, 'comment', 500, 'dài'), 'comment');
  assert.equal(requiredText(' NV0003 ', 'employeeId', 6, { missing: 'thiếu', tooLong: 'dài' }), 'NV0003');
  for (const bad of [undefined, null, '', '   ', 7, 'NV00031']) rejects(() => requiredText(bad, 'employeeId', 6, { missing: 'thiếu', tooLong: 'dài' }), 'employeeId');
});

test('giá trị thuộc danh sách; bỏ trống nghĩa là không lọc', () => {
  const methods = ['Tiền mặt', 'VNPay', 'Thẻ'];
  assert.equal(optionalOneOf(undefined, methods, 'method', 'sai'), undefined);
  assert.equal(optionalOneOf('', methods, 'method', 'sai'), undefined);
  assert.equal(optionalOneOf('Thẻ', methods, 'method', 'sai'), 'Thẻ');
  rejects(() => optionalOneOf('Bitcoin', methods, 'method', 'sai'), 'method');
});

test('body không phải đối tượng được coi là rỗng', () => {
  assert.deepEqual(bodyOf({ body: undefined }), {});
  assert.deepEqual(bodyOf({ body: [1, 2] }), {});
  assert.deepEqual(bodyOf({ body: 'x' }), {});
  assert.deepEqual(bodyOf({ body: { a: 1 } }), { a: 1 });
});
