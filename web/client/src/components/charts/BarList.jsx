/**
 * Thanh ngang xếp hạng: nhãn bên trái, thanh mảnh, một con số ở đầu thanh.
 * rows: [{ key, label, sub?, value, mark? }]  — mark là nhãn chữ cho dòng được nhấn (không chỉ dùng màu).
 * Thứ tự dòng do nơi gọi quyết định (thường là đúng thứ tự Stored Procedure trả về).
 */
export function BarList({ rows, valueFormat = String, ariaLabel, ranked = false }) {
  const max = Math.max(0, ...rows.map((r) => r.value));
  return (
    <ol className={`barlist ${ranked ? 'barlist--ranked' : ''}`} aria-label={ariaLabel}>
      {rows.map((row, index) => (
        <li key={row.key} className={`barlist__row ${row.mark ? 'is-marked' : ''}`}>
          {ranked && <span className="barlist__rank numeric" aria-hidden="true">{row.rank ?? index + 1}</span>}
          <span className="barlist__label">
            <span className="barlist__name">{row.label}</span>
            {row.sub && <span className="barlist__sub">{row.sub}</span>}
            {row.mark && <span className="tag tag--neutral barlist__mark">{row.mark}</span>}
          </span>
          <span className="barlist__track">
            <span className="barlist__bar" style={{ '--p': max > 0 ? row.value / max : 0 }} aria-hidden="true" />
            <span className="barlist__value tabular">{valueFormat(row.value)}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}
