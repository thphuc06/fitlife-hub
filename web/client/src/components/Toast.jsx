import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const counter = useRef(0);

  const dismiss = useCallback((id) => setItems((list) => list.filter((item) => item.id !== id)), []);
  const notify = useCallback(({ tone = 'info', title, body, duration = 6500 }) => {
    const id = ++counter.current;
    setItems((list) => [...list.slice(-2), { id, tone, title, body }]);
    if (duration) window.setTimeout(() => dismiss(id), duration);
  }, [dismiss]);

  const value = useMemo(() => ({ notify }), [notify]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toasts" role="region" aria-label="Thông báo" aria-live="polite">
        {items.map((item) => (
          <div key={item.id} className={`toast toast--${item.tone}`} role={item.tone === 'error' ? 'alert' : 'status'}>
            <div>
              <p className="toast__title">{item.title}</p>
              {item.body && <p className="toast__body">{item.body}</p>}
            </div>
            <button type="button" className="toast__close" onClick={() => dismiss(item.id)} aria-label="Đóng thông báo">
              <svg width="14" height="14" viewBox="0 0 18 18" aria-hidden="true"><path d="M3 3l12 12M15 3L3 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
