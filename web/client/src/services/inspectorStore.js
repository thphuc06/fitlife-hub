/**
 * Nhật ký Performance Inspector. Chỉ giữ số đo (tên SP, thời gian, số dòng, mã trả về, trạng thái);
 * không giữ tham số, kết quả, mã phiên hay dữ liệu cá nhân. Nhật ký và nhãn phiên đo được lưu trong trình duyệt
 * (localStorage) để còn đối chiếu được sau khi tải lại trang hoặc khởi động lại backend với một cơ sở dữ liệu khác.
 */
const MAX_ENTRIES = 200;
const KEY_ON = 'flh.inspector.on';
const KEY_LABEL = 'flh.inspector.label';
const KEY_ENTRIES = 'flh.inspector.entries';

const read = (storage, key, fallback) => { try { const v = storage.getItem(key); return v == null ? fallback : v; } catch { return fallback; } };
const write = (storage, key, value) => { try { storage.setItem(key, value); } catch { /* bộ nhớ trình duyệt không khả dụng: chạy tiếp, chỉ mất tính lưu lại */ } };
const hasWindow = typeof window !== 'undefined';
const session = hasWindow ? window.sessionStorage : null;
const local = hasWindow ? window.localStorage : null;

function loadEntries() {
  try {
    const parsed = JSON.parse(read(local, KEY_ENTRIES, '[]'));
    return Array.isArray(parsed) ? parsed.slice(0, MAX_ENTRIES) : [];
  } catch { return []; }
}

let state = { enabled: read(session, KEY_ON, '0') === '1', open: false, label: read(local, KEY_LABEL, ''), entries: hasWindow ? loadEntries() : [] };
const listeners = new Set();
const emit = () => listeners.forEach((fn) => fn());
const set = (patch) => { state = { ...state, ...patch }; emit(); };
const saveEntries = (entries) => write(local, KEY_ENTRIES, JSON.stringify(entries));

/** Bỏ query string và thay mã số trong đường dẫn bằng :id để không lộ giá trị tham số. */
export const maskPath = (path) => path.split('?')[0].replace(/\/\d+(?=\/|$)/g, '/:id');

export const inspectorStore = {
  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  getSnapshot: () => state,
  isEnabled: () => state.enabled,
  setEnabled(enabled) {
    write(session, KEY_ON, enabled ? '1' : '0');
    set({ enabled, open: enabled ? state.open : false });
  },
  setOpen: (open) => set({ open }),
  /** Nhãn phiên đo do người dùng đặt; gắn vào các request được ghi từ lúc đặt. */
  setLabel(label) {
    const clean = String(label ?? '').slice(0, 40);
    write(local, KEY_LABEL, clean);
    set({ label: clean });
  },
  clear() { saveEntries([]); set({ entries: [] }); },
  record({ method, path, httpStatus, status, latencyMs, inspector }) {
    if (!state.enabled) return;
    const entry = {
      id: `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
      at: new Date().toLocaleTimeString('vi-VN', { hour12: false }),
      recordedAt: new Date().toISOString(),
      label: state.label.trim() || null,
      method, path: maskPath(path), httpStatus, status,
      latencyMs: Math.round(latencyMs * 10) / 10,
      serverMs: inspector?.serverMs ?? null,
      source: inspector?.source ?? null,
      profileLabel: inspector?.profileLabel ?? null,
      calls: inspector?.calls ?? [],
      measured: Boolean(inspector),
    };
    const entries = [entry, ...state.entries].slice(0, MAX_ENTRIES);
    saveEntries(entries);
    set({ entries });
  },
};
