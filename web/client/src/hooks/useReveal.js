import { useEffect } from 'react';

/**
 * Hiện dần các khối [data-reveal] khi chúng đi vào khung nhìn.
 * An toàn theo mặc định: nội dung luôn hiển thị nếu JavaScript lỗi, trình duyệt không có IntersectionObserver,
 * hoặc người dùng chọn giảm chuyển động. Lớp reveal-ready chỉ được gắn khi hiệu ứng chắc chắn chạy được.
 */
export function useReveal(rootRef) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver === 'undefined') return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const items = [...root.querySelectorAll('[data-reveal]')];
    if (items.length === 0) return undefined;
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('is-in');
        observer.unobserve(entry.target);
      }
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.08 });
    root.classList.add('reveal-ready');
    items.forEach((item) => observer.observe(item));
    return () => { observer.disconnect(); root.classList.remove('reveal-ready'); items.forEach((item) => item.classList.remove('is-in')); };
  }, [rootRef]);
}
