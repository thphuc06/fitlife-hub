/**
 * Chuyển đổi ngày giờ giữa chuỗi "ngây thơ" (không múi giờ) và đối tượng Date của driver.
 *
 * Driver tedious chạy với useUTC = true: DATE, TIME, DATETIME2 được đọc bằng Date.UTC(...)
 * và được ghi bằng các thành phần getUTC*(). Vì vậy mọi giá trị ngày giờ của SQL Server được
 * giữ nguyên "giờ trên đồng hồ" nếu phía Node luôn dùng thành phần UTC của Date.
 * API chỉ trao đổi chuỗi: 'YYYY-MM-DD', 'HH:mm', 'YYYY-MM-DDTHH:mm:ss' — không có hậu tố Z.
 */

const pad = (n, width = 2) => String(n).padStart(width, '0');

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^(\d{2}):(\d{2})(?::(\d{2}))?$/;

export function isDateString(value) {
  if (typeof value !== 'string') return false;
  const m = DATE_RE.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const probe = new Date(Date.UTC(y, mo - 1, d));
  return probe.getUTCFullYear() === y && probe.getUTCMonth() === mo - 1 && probe.getUTCDate() === d;
}

export function isTimeString(value) {
  if (typeof value !== 'string') return false;
  const m = TIME_RE.exec(value);
  if (!m) return false;
  return Number(m[1]) <= 23 && Number(m[2]) <= 59 && Number(m[3] || 0) <= 59;
}

/** 'YYYY-MM-DD' -> Date tại 00:00 UTC, đúng dạng driver cần cho tham số DATE. */
export function dateStringToDriver(value) {
  const m = DATE_RE.exec(value);
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
}

/** 'HH:mm' hoặc 'HH:mm:ss' -> Date ngày 1970-01-01 UTC, đúng dạng driver cần cho tham số TIME. */
export function timeStringToDriver(value) {
  const m = TIME_RE.exec(value);
  return new Date(Date.UTC(1970, 0, 1, Number(m[1]), Number(m[2]), Number(m[3] || 0)));
}

export function driverToDateString(value) {
  if (value == null) return null;
  if (typeof value === 'string') return value.slice(0, 10);
  return `${value.getUTCFullYear()}-${pad(value.getUTCMonth() + 1)}-${pad(value.getUTCDate())}`;
}

export function driverToTimeString(value) {
  if (value == null) return null;
  if (typeof value === 'string') return value.slice(0, 5);
  return `${pad(value.getUTCHours())}:${pad(value.getUTCMinutes())}`;
}

export function driverToDateTimeString(value) {
  if (value == null) return null;
  if (typeof value === 'string') return value.slice(0, 19).replace(' ', 'T');
  return `${driverToDateString(value)}T${pad(value.getUTCHours())}:${pad(value.getUTCMinutes())}:${pad(value.getUTCSeconds())}`;
}

/** Thời điểm hiện tại của tiến trình Node theo giờ địa phương, dạng chuỗi ngây thơ. */
export function localNaiveNow(now = new Date()) {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
}

/** Chuỗi ngây thơ -> số mili giây trên một trục chung (coi như UTC) để so sánh, cộng trừ. */
export function naiveToMs(value) {
  const [datePart, timePart = '00:00:00'] = value.split('T');
  const [y, mo, d] = datePart.split('-').map(Number);
  const [h, mi, s = 0] = timePart.split(':').map(Number);
  return Date.UTC(y, mo - 1, d, h, mi, s);
}

export function msToNaive(ms) {
  return driverToDateTimeString(new Date(ms));
}

export function addDays(dateString, days) {
  return driverToDateString(new Date(naiveToMs(dateString) + days * 86400000));
}
