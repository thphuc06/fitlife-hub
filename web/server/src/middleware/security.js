import crypto from 'node:crypto';
import { forbidden, unauthorized } from '../http/errors.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export function ensureCsrfToken(req) {
  if (!req.session.csrfToken) req.session.csrfToken = crypto.randomBytes(24).toString('hex');
  return req.session.csrfToken;
}

/**
 * Bảo vệ thao tác ghi:
 * 1. Nếu trình duyệt gửi header Origin thì host của Origin phải trùng host của request hoặc nằm trong ALLOWED_ORIGINS.
 * 2. Token CSRF trong session phải khớp header X-CSRF-Token.
 * Backend không bật CORS: mặc định chỉ phục vụ cùng nguồn (qua proxy của Vite hoặc bản build tĩnh).
 */
export function csrfProtection(config) {
  return (req, res, next) => {
    if (SAFE_METHODS.has(req.method)) return next();

    const origin = req.get('origin');
    if (origin) {
      let originHost = null;
      try { originHost = new URL(origin).host; } catch { originHost = null; }
      const allowed = originHost === req.get('host') || config.allowedOrigins.includes(origin);
      if (!allowed) return next(forbidden('Yêu cầu đến từ một nguồn không được phép.'));
    }

    const sent = req.get('x-csrf-token');
    const expected = req.session?.csrfToken;
    if (!sent || !expected || sent.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sent), Buffer.from(expected))) {
      return next(forbidden('Thiếu hoặc sai mã xác nhận phiên. Hãy tải lại trang rồi thử lại.'));
    }
    next();
  };
}

/** Chỉ cho phép vai trò đã lưu trong session. Không đọc vai trò hay định danh từ client. */
export function requireRole(...roles) {
  return (req, res, next) => {
    const user = req.session?.user;
    if (!user) return next(unauthorized());
    if (!roles.includes(user.role)) return next(forbidden());
    next();
  };
}
