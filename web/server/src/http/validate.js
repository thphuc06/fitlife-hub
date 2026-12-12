import { validationError } from './errors.js';
import { isDateString } from '../database/serialize.js';

/**
 * Kiểm tra dữ liệu request. Mỗi hàm trả giá trị đã chuẩn hóa hoặc ném validation_error (HTTP 400)
 * kèm details.fields = [{ field, message }]. Chỉ đọc đúng các trường được khai báo; trường lạ bị bỏ qua.
 * Viết tay thay cho thư viện vì nhu cầu chỉ gồm vài kiểu: mã số, ngày, giờ, mã gói, điểm, chuỗi ngắn.
 */
const MAX_INT = 2147483647;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const PACKAGE_KEY = /^\d{1,10}-\d{1,3}$/;

function fail(field, message) {
  throw validationError(message, { fields: [{ field, message }] });
}

/** Body JSON phải là một đối tượng; giá trị khác được coi như đối tượng rỗng. */
export const bodyOf = (req) => (req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {});

/** Số nguyên dương trong miền INT của SQL Server. Nhận số hoặc chuỗi chỉ gồm chữ số (tham số trên URL). */
export function positiveInt(value, field, messages = {}) {
  const invalid = messages.invalid || 'Mã không hợp lệ.';
  if (value === undefined || value === null || value === '') fail(field, messages.missing || invalid);
  const n = typeof value === 'number' ? value : typeof value === 'string' && /^\d{1,10}$/.test(value.trim()) ? Number(value.trim()) : NaN;
  if (!Number.isInteger(n) || n < 1 || n > MAX_INT) fail(field, invalid);
  return n;
}

export function dateString(value, field, missing = 'Thiếu ngày.') {
  if (value === undefined || value === null || value === '') fail(field, missing);
  if (typeof value !== 'string' || !isDateString(value)) fail(field, 'Ngày phải có dạng YYYY-MM-DD và là ngày có thật.');
  return value;
}

export function timeString(value, field, missing = 'Thiếu giờ.') {
  if (value === undefined || value === null || value === '') fail(field, missing);
  if (typeof value !== 'string' || !TIME.test(value)) fail(field, 'Giờ phải có dạng HH:mm.');
  return value;
}

export function packageKey(value, field = 'package') {
  if (value === undefined || value === null || value === '') fail(field, 'Chọn một gói PT.');
  if (typeof value !== 'string' || !PACKAGE_KEY.test(value)) fail(field, 'Mã gói không hợp lệ.');
  return value;
}

/** Điểm đánh giá: phải là số nguyên JSON từ 1 đến 5 (không nhận chuỗi). */
export function score(value, field = 'score') {
  if (value === undefined || value === null) fail(field, 'Chọn điểm đánh giá.');
  if (typeof value !== 'number' || Number.isNaN(value)) fail(field, 'Điểm đánh giá phải là số.');
  if (!Number.isInteger(value)) fail(field, 'Điểm đánh giá phải là số nguyên.');
  if (value < 1 || value > 5) fail(field, 'Điểm đánh giá từ 1 đến 5.');
  return value;
}

/** Chuỗi tùy chọn: bỏ trống trả null; cắt khoảng trắng hai đầu; giới hạn độ dài. */
export function optionalText(value, field, max, tooLong) {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') fail(field, 'Nội dung phải là văn bản.');
  const text = value.trim();
  if (text.length > max) fail(field, tooLong);
  return text === '' ? null : text;
}

/** Chuỗi bắt buộc, đã cắt khoảng trắng, không rỗng, không dài quá max. */
export function requiredText(value, field, max, messages) {
  if (value === undefined || value === null) fail(field, messages.missing);
  if (typeof value !== 'string') fail(field, messages.missing);
  const text = value.trim();
  if (text === '') fail(field, messages.missing);
  if (text.length > max) fail(field, messages.tooLong);
  return text;
}

/** Giá trị tùy chọn thuộc một danh sách cho trước. */
export function optionalOneOf(value, allowed, field, message) {
  if (value === undefined || value === null || value === '') return undefined;
  if (!allowed.includes(value)) fail(field, message);
  return value;
}

/** Số nguyên trong một khoảng (năm, tháng). Nhận số hoặc chuỗi chữ số. */
export function intInRange(value, field, min, max, messages) {
  if (value === undefined || value === null || value === '') fail(field, messages.missing);
  const n = typeof value === 'number' ? value : typeof value === 'string' && /^\d{1,4}$/.test(value.trim()) ? Number(value.trim()) : NaN;
  if (!Number.isInteger(n) || n < min || n > max) fail(field, messages.invalid);
  return n;
}

export const yearParam = (value, field = 'year') => intInRange(value, field, 2000, 2100, { missing: 'Chọn năm.', invalid: 'Năm phải trong khoảng 2000 đến 2100.' });
export const monthParam = (value, field = 'month') => intInRange(value, field, 1, 12, { missing: 'Chọn tháng.', invalid: 'Tháng phải từ 1 đến 12.' });

/** Mã cửa kiểm soát CHAR(6) theo mẫu của seed: mã chi nhánh (CN + 2 chữ số) + một chữ cái của khu + một chữ số. */
export function gateId(value, field = 'gateId') {
  if (value === undefined || value === null || value === '') fail(field, 'Nhập mã cửa.');
  const text = typeof value === 'string' ? value.trim().toUpperCase() : '';
  if (!/^CN\d{2}[A-Z]\d$/.test(text)) fail(field, 'Mã cửa gồm 6 ký tự: mã chi nhánh, một chữ cái của khu và một chữ số, ví dụ CN01G1.');
  return text;
}
