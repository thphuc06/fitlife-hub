import { useEffect, useRef, useState } from 'react';
import { labelStride, niceTicks, stackTotal } from '../../lib/chart.js';

const MARGIN = { top: 22, right: 14, bottom: 30, left: 54 };
const MAX_BAR = 24;

function useWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    const apply = () => setWidth(Math.round(node.getBoundingClientRect().width));
    apply();
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(apply) : null;
    observer?.observe(node);
    return () => observer?.disconnect();
  }, []);
  return [ref, width];
}

/** Đỉnh bo 4px, chân vuông: cột mọc từ đường cơ sở. */
function topRounded(x, y, w, h, r) {
  const radius = Math.max(0, Math.min(r, h, w / 2));
  return `M${x},${y + h}V${y + radius}Q${x},${y} ${x + radius},${y}H${x + w - radius}Q${x + w},${y} ${x + w},${y + radius}V${y + h}Z`;
}

/**
 * Biểu đồ cột (một chuỗi hoặc cột chồng nhiều chuỗi), một trục tung bắt đầu từ 0.
 * data:   [{ key, label, tooltipLabel?, values: { [seriesKey]: number } }]
 * series: [{ key, name, color }]
 * Bảng dữ liệu đi kèm biểu đồ là dạng đọc được bằng trình đọc màn hình; biểu đồ là hình minh họa (role="img").
 */
export function ColumnChart({ data, series, yFormat = String, valueFormat = String, height = 250, reference, ariaLabel, totalLabel = 'Tổng' }) {
  const [ref, width] = useWidth();
  const [active, setActive] = useState(null);
  const stacked = series.length > 1;
  const totals = data.map((d) => stackTotal(d.values, series));
  const dataMax = Math.max(0, ...totals, reference?.value ?? 0);
  const { ticks, top } = niceTicks(dataMax);
  const innerW = Math.max(0, width - MARGIN.left - MARGIN.right);
  const innerH = height - MARGIN.top - MARGIN.bottom;
  const band = data.length ? innerW / data.length : 0;
  const barW = Math.max(3, Math.min(MAX_BAR, band - 4));
  const y = (value) => MARGIN.top + innerH - (value / top) * innerH;
  const stride = labelStride(data.length, innerW);
  const maxIndex = totals.indexOf(Math.max(...totals));
  const activeDatum = active == null ? null : data[active];

  return (
    <figure className="chart">
      {(stacked || reference) && (
        <ul className="chart__legend" aria-label="Chú giải">
          {stacked && series.map((s) => <li key={s.key}><span className="chart__swatch" style={{ background: s.color }} aria-hidden="true" />{s.name}</li>)}
          {/* Tên của đường tham chiếu nằm ở chú giải, không nằm trong vùng vẽ, để không bao giờ đè lên nhãn của cột */}
          {reference && <li><span className="chart__refswatch" aria-hidden="true" />{reference.label}</li>}
        </ul>
      )}
      <div className="chart__plot" ref={ref} style={{ height }} onPointerLeave={() => setActive(null)}>
        {width > 0 && (
          <svg width={width} height={height} role="img" aria-label={ariaLabel}>
            {ticks.map((t) => (
              <g key={t}>
                <line className="chart__grid" x1={MARGIN.left} x2={width - MARGIN.right} y1={y(t)} y2={y(t)} />
                <text className="chart__tick" x={MARGIN.left - 8} y={y(t)} dy="0.32em" textAnchor="end">{yFormat(t)}</text>
              </g>
            ))}
            {data.map((d, i) => {
              const cx = MARGIN.left + band * i + band / 2;
              const x = cx - barW / 2;
              let cursor = 0;
              const drawn = series.filter((s) => (Number(d.values[s.key]) || 0) > 0);
              return (
                <g key={d.key}>
                  {active === i && <rect className="chart__band" x={MARGIN.left + band * i} y={MARGIN.top} width={band} height={innerH} />}
                  {drawn.map((s, index) => {
                    const value = Number(d.values[s.key]);
                    const y0 = y(cursor);
                    const y1 = y(cursor + value);
                    cursor += value;
                    const isTop = index === drawn.length - 1;
                    // Khe 2px màu nền giữa các đoạn chồng: tách bằng khoảng trống, không vẽ viền.
                    const gap = index > 0 ? 2 : 0;
                    const h = Math.max(0, y0 - y1 - gap);
                    return isTop
                      ? <path key={s.key} className="chart__mark" d={topRounded(x, y1, barW, h, 4)} fill={s.color} />
                      : <rect key={s.key} className="chart__mark" x={x} y={y1} width={barW} height={h} fill={s.color} />;
                  })}
                  {i === maxIndex && totals[i] > 0 && active == null && (
                    <text className="chart__value" x={cx} y={y(totals[i]) - 6} textAnchor="middle">{valueFormat(totals[i])}</text>
                  )}
                  {i % stride === 0 && <text className="chart__tick" x={cx} y={height - 9} textAnchor="middle">{d.label}</text>}
                  <rect className="chart__hit" x={MARGIN.left + band * i} y={MARGIN.top} width={band} height={innerH + MARGIN.bottom} onPointerEnter={() => setActive(i)} onPointerDown={() => setActive(i)} />
                </g>
              );
            })}
            {reference && (
              <g>
                <line className="chart__reference" x1={MARGIN.left} x2={width - MARGIN.right} y1={y(reference.value)} y2={y(reference.value)} />
              </g>
            )}
            <line className="chart__axis" x1={MARGIN.left} x2={width - MARGIN.right} y1={y(0)} y2={y(0)} />
          </svg>
        )}
        {activeDatum && (
          <div className="chart__tip" role="status" style={{ left: Math.min(Math.max(MARGIN.left + band * active + band / 2, 96), Math.max(96, width - 96)) }}>
            <p className="chart__tiptitle">{activeDatum.tooltipLabel ?? activeDatum.label}</p>
            {series.map((s) => (
              <p key={s.key} className="chart__tiprow">
                {stacked && <span className="chart__swatch" style={{ background: s.color }} aria-hidden="true" />}
                <span>{s.name}</span>
                <strong>{activeDatum.values[s.key] == null ? 'không có' : valueFormat(activeDatum.values[s.key])}</strong>
              </p>
            ))}
            {stacked && <p className="chart__tiprow chart__tiprow--total"><span>{totalLabel}</span><strong>{valueFormat(totals[active])}</strong></p>}
          </div>
        )}
      </div>
    </figure>
  );
}
