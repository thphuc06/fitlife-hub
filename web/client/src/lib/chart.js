/**
 * Vạch chia trục "đẹp": bước là 1, 2, 2.5 hoặc 5 nhân lũy thừa của 10, bắt đầu từ 0.
 * Trả { ticks, top } với top là vạch cao nhất (>= max). Dùng chung cho mọi biểu đồ cột.
 */
export function niceTicks(max, target = 4) {
  if (!Number.isFinite(max) || max <= 0) return { ticks: [0, 1], top: 1 };
  const rough = max / target;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= rough);
  const count = Math.ceil(max / step - 1e-9);
  const ticks = Array.from({ length: count + 1 }, (_, i) => Math.round(i * step * 1e6) / 1e6);
  return { ticks, top: ticks[ticks.length - 1] };
}

/** Chọn bước hiển thị nhãn trục hoành để các nhãn không chồng nhau. */
export function labelStride(count, innerWidth, minLabelWidth = 34) {
  if (count <= 0 || innerWidth <= 0) return 1;
  return Math.max(1, Math.ceil((count * minLabelWidth) / innerWidth));
}

/** Tổng các chuỗi của một cột (biểu đồ cột chồng). */
export const stackTotal = (values, series) => series.reduce((sum, s) => sum + (Number(values[s.key]) || 0), 0);

/** Phân trang trên tập kết quả đã tải về (không phải phân trang phía máy chủ). */
export function pageSlice(rows, page, size) {
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const current = Math.min(Math.max(1, page), pages);
  const start = (current - 1) * size;
  return { rows: rows.slice(start, start + size), page: current, pages, from: rows.length ? start + 1 : 0, to: Math.min(rows.length, start + size), total: rows.length };
}
