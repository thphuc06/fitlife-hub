import { useEffect, useId, useRef } from 'react';

/** Hộp thoại dùng phần tử <dialog> gốc: tự giữ focus, đóng bằng Esc. Trên điện thoại hiển thị dạng tấm trượt từ dưới. */
export function Dialog({ open, onClose, title, children, footer, wide = false }) {
  const ref = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={`dialog ${wide ? 'dialog--wide' : ''}`}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => { if (event.target === ref.current) onClose(); }}
    >
      {open && (
        <div className="dialog__panel">
          <header className="dialog__head">
            <h2 id={titleId} className="section-title">{title}</h2>
            <button type="button" className="dialog__close" onClick={onClose} aria-label="Đóng hộp thoại">
              <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M3 3l12 12M15 3L3 15" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
            </button>
          </header>
          <div className="dialog__body">{children}</div>
          {footer && <footer className="dialog__foot">{footer}</footer>}
        </div>
      )}
    </dialog>
  );
}
