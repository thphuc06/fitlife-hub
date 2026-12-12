/**
 * Định dạng hiển thị tiếng Việt. Ngày giờ từ API là chuỗi không múi giờ
 * ('YYYY-MM-DD', 'HH:mm', 'YYYY-MM-DDTHH:mm:ss') và được giữ nguyên giá trị trên đồng hồ của SQL Server:
 * không có phép chuyển múi giờ nào ở frontend.
 */
const WEEKDAYS = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
const WEEKDAYS_SHORT = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const numberFormat = new Intl.NumberFormat('vi-VN');

const parts = (dateString) => dateString.slice(0, 10).split('-').map(Number);
const utcDay = (dateString) => {
  const [y, m, d] = parts(dateString);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
};

export const weekdayName = (dateString) => WEEKDAYS[utcDay(dateString)];
export const weekdayShort = (dateString) => WEEKDAYS_SHORT[utcDay(dateString)];

export function formatDate(dateString) {
  if (!dateString) return '';
  const [y, m, d] = parts(dateString);
  return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
}

export function formatDayMonth(dateString) {
  const [, m, d] = parts(dateString);
  return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`;
}

export const formatLongDate = (dateString) => `${weekdayName(dateString)}, ${formatDate(dateString)}`;
export const formatTime = (value) => (value ? (value.includes('T') ? value.slice(11, 16) : value.slice(0, 5)) : '');
export const formatDateTime = (naive) => (naive ? `${formatDate(naive)} ${formatTime(naive)}` : '');

export const formatNumber = (n) => numberFormat.format(n);
export const formatMoney = (n) => `${numberFormat.format(Math.round(n))} đ`;
export const formatPercent = (rate) => `${numberFormat.format(Math.round(rate * 1000) / 10)}%`;

export function addDays(dateString, days) {
  const [y, m, d] = parts(dateString);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export function relativeDay(dateString, today) {
  if (!today) return null;
  if (dateString === today) return 'Hôm nay';
  if (dateString === addDays(today, 1)) return 'Ngày mai';
  return null;
}

/** Ngày hôm nay theo đồng hồ của trình duyệt — chỉ dùng làm giá trị mặc định cho bộ lọc. */
export function browserToday() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

const compactFormat = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });
const percentFormat = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });

/** Tiền rút gọn cho trục biểu đồ và nhãn hẹp: 1,2 tỷ · 350 tr · 85 nghìn. Giá trị đầy đủ luôn có trong bảng. */
export function formatCompactMoney(n) {
  const abs = Math.abs(n);
  if (abs >= 1e9) return `${compactFormat.format(n / 1e9)} tỷ`;
  if (abs >= 1e6) return `${compactFormat.format(n / 1e6)} tr`;
  if (abs >= 1e3) return `${compactFormat.format(n / 1e3)} nghìn`;
  return numberFormat.format(n);
}

/** Giá trị đã ở đơn vị phần trăm (ví dụ 105 hoặc 84.12), không nhân thêm 100. */
export const formatPercentValue = (value) => (value == null ? '' : `${percentFormat.format(value)}%`);
export const formatDecimal = (value, digits = 2) => (value == null ? '' : new Intl.NumberFormat('vi-VN', { maximumFractionDigits: digits }).format(value));

/** Thứ Hai của tuần chứa ngày đã cho (tuần bắt đầu từ thứ Hai). */
export function mondayOf(dateString) {
  return addDays(dateString, -((utcDay(dateString) + 6) % 7));
}

export const formatHour = (hour) => `${String(hour).padStart(2, '0')}:00`;
