/**
 * Dấu nhận diện FitLife Hub: hai thanh nghiêng 12° — thanh trên dài, thanh dưới ngắn —
 * gợi nét chữ F và hai nhịp chuyển động. Góc nghiêng này lặp lại trong toàn bộ giao diện.
 */
export function Mark({ size = 24, className = '', title }) {
  return (
    <svg className={`mark ${className}`} width={size * (28 / 22)} height={size} viewBox="0 0 28 22" role={title ? 'img' : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      <path className="mark__top" d="M6.2 1H27l-2.4 8H3.8z" />
      <path className="mark__bottom" d="M3 12.4h13.6l-2.4 8H.6z" />
    </svg>
  );
}

export function Wordmark({ size = 22, className = '' }) {
  return (
    <span className={`wordmark ${className}`} style={{ '--wm': `${size}px` }}>
      <Mark size={size} />
      <span className="wordmark__text" aria-label="FitLife Hub">
        <span aria-hidden="true">FITLIFE</span>
        <span className="wordmark__hub" aria-hidden="true">HUB</span>
      </span>
    </span>
  );
}
