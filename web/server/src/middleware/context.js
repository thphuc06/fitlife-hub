import crypto from 'node:crypto';
import { performance } from 'node:perf_hooks';

/** Ngữ cảnh của một request: nơi gateway ghi các lần gọi SP để Performance Inspector đọc. */
export function requestContext(req, res, next) {
  res.locals.ctx = {
    requestId: crypto.randomBytes(4).toString('hex'),
    startedAt: performance.now(),
    inspector: { calls: [] },
  };
  next();
}

/** Log một dòng cho mỗi request API. Không ghi body, query hay dữ liệu cá nhân. */
export function requestLog(config) {
  return (req, res, next) => {
    if (!config.logRequests) return next();
    res.on('finish', () => {
      const ctx = res.locals.ctx;
      const ms = Math.round(performance.now() - ctx.startedAt);
      const role = req.session?.user?.role ?? '-';
      const sps = ctx.inspector.calls.map((c) => `${c.sp}:${c.status}`).join(',') || '-';
      // Đường dẫn không kèm query; mã số trong đường dẫn được che để log không chứa định danh.
      const route = req.originalUrl.split('?')[0].replace(/\/\d+(?=\/|$)/g, '/:id');
      console.log(`[api] ${ctx.requestId} ${req.method} ${route} ${res.statusCode} ${ms}ms role=${role} sp=${sps}`);
    });
    next();
  };
}

export function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('Cache-Control', 'no-store');
  next();
}
