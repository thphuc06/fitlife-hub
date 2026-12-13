import { Link } from 'react-router-dom';

/**
 * Ba cấp nút: primary (một nút cho mỗi vùng thao tác), secondary (viền), quiet (chữ gạch chân).
 * tone="danger" chỉ dùng cho thao tác hủy bỏ không hoàn tác.
 */
export function Button({ variant = 'secondary', tone, size, to, busy = false, children, className = '', ...rest }) {
  const classes = ['btn', `btn--${variant}`, tone ? `btn--${tone}` : '', size ? `btn--${size}` : '', busy ? 'is-busy' : '', className].filter(Boolean).join(' ');
  if (to) return <Link className={classes} to={to} {...rest}>{children}</Link>;
  return (
    <button type="button" className={classes} aria-busy={busy || undefined} disabled={rest.disabled || busy} {...rest}>
      {children}
    </button>
  );
}
