/** Trung vị của một dãy số; null khi dãy rỗng. */
export function median(values) {
  const sorted = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (sorted.length === 0) return null;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export const UNLABELLED = 'Chưa đặt nhãn';
/** Nhãn của một request: nhãn người dùng đặt, nếu không có thì nhãn DB_PROFILE_LABEL của backend. */
export const entryLabel = (entry) => entry.label || entry.profileLabel || UNLABELLED;
export const labelsOf = (entries) => [...new Set(entries.map(entryLabel))];

/**
 * Gộp các lần gọi Stored Procedure THÀNH CÔNG của một nhãn phiên đo: số lần gọi và trung vị thời gian gọi SP (ms, đo tại backend).
 * Trả { bySp: Map(sp -> { count, medianMs }), sources: Set, requests }.
 */
export function summarizeLabel(entries, label) {
  const durations = new Map();
  const sources = new Set();
  let requests = 0;
  for (const entry of entries) {
    if (entryLabel(entry) !== label) continue;
    requests += 1;
    if (entry.source) sources.add(entry.source);
    for (const call of entry.calls ?? []) {
      if (call.status !== 'success') continue;
      const list = durations.get(call.sp) ?? [];
      list.push(call.durationMs);
      durations.set(call.sp, list);
    }
  }
  const bySp = new Map([...durations].map(([sp, list]) => [sp, { count: list.length, medianMs: median(list) }]));
  return { bySp, sources, requests };
}

/** Bảng đối chiếu hai nhãn: một dòng cho mỗi SP xuất hiện ở ít nhất một bên. */
export function compareLabels(entries, labelA, labelB) {
  const a = summarizeLabel(entries, labelA);
  const b = summarizeLabel(entries, labelB);
  const names = [...new Set([...a.bySp.keys(), ...b.bySp.keys()])].sort();
  const rows = names.map((sp) => {
    const left = a.bySp.get(sp) ?? null;
    const right = b.bySp.get(sp) ?? null;
    return { sp, a: left, b: right, deltaMs: left && right ? Math.round((right.medianMs - left.medianMs) * 100) / 100 : null };
  });
  return { rows, a, b };
}
