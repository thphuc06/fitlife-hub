import { useRef } from 'react';
import { formatDate, formatLongDate, weekdayShort } from '../lib/format.js';

/**
 * Ô chọn ngày hiển thị theo kiểu Việt Nam (thứ, ngày/tháng/năm) ở mọi trình duyệt.
 * Ô chọn ngày gốc của trình duyệt hiển thị theo ngôn ngữ của máy (có nơi là tháng/ngày/năm), dễ nhầm 11/12 với 12/11.
 * Ở đây ô gốc vẫn làm việc (bàn phím, lịch chọn ngày của hệ điều hành) nhưng trong suốt; phần nhìn thấy là chữ do website định dạng.
 */
export function DateField({ label, value, onChange, min, max, hideLabel = false }) {
  const input = useRef(null);
  const openPicker = () => {
    const el = input.current;
    if (!el || typeof el.showPicker !== 'function') return;
    try { el.showPicker(); } catch { /* trình duyệt chỉ cho mở lịch sau thao tác của người dùng: bỏ qua, ô vẫn nhập được bằng bàn phím */ }
  };
  return (
    <label className="field field--inline datefield">
      <span className={hideLabel ? 'visually-hidden' : 'field__label'}>{label}</span>
      <span className="datefield__control">
        <span className="datefield__text tabular" aria-hidden="true">{value ? `${weekdayShort(value)}, ${formatDate(value)}` : 'Chọn ngày'}</span>
        <svg className="datefield__icon" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><rect x="3" y="4.5" width="14" height="12" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.5" /><path d="M3 8.5h14M7 2.75v3.500M13 2.750v3.500" fill="none" stroke="currentColor" strokeWidth="1.500" strokeLinecap="round" /></svg>
        <input ref={input} className="datefield__native" type="date" value={value ?? ''} min={min} max={max} aria-label={value ? `${label}: ${formatLongDate(value)}` : label} onClick={openPicker} onChange={(event) => event.target.value && onChange(event.target.value)} />
      </span>
    </label>
  );
}
