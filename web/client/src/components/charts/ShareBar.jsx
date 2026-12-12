/**
 * Một thanh chia phần (cơ cấu của một tổng). segments: [{ key, name, value, color, detail }]
 * Các đoạn tách nhau bằng khe 2px; chú giải bên dưới ghi tên và số liệu của từng đoạn.
 */
export function ShareBar({ segments, ariaLabel }) {
  const visible = segments.filter((s) => s.value > 0);
  return (
    <figure className="sharebar">
      <div className="sharebar__bar" role="img" aria-label={ariaLabel}>
        {visible.map((s) => <span key={s.key} className="sharebar__segment" style={{ flexGrow: s.value, background: s.color }} title={`${s.name}: ${s.detail}`} />)}
      </div>
      <ul className="sharebar__legend">
        {segments.map((s) => (
          <li key={s.key}>
            <span className="chart__swatch" style={{ background: s.color }} aria-hidden="true" />
            <span className="sharebar__name">{s.name}</span>
            <span className="sharebar__detail tabular">{s.detail}</span>
          </li>
        ))}
      </ul>
    </figure>
  );
}
