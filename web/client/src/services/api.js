import { inspectorStore } from './inspectorStore.js';

let csrfToken = null;
const sessionExpiredListeners = new Set();

export const setCsrfToken = (token) => { csrfToken = token; };
export const onSessionExpired = (fn) => { sessionExpiredListeners.add(fn); return () => sessionExpiredListeners.delete(fn); };

/**
 * Lỗi của tầng API. status là trạng thái nghiệp vụ do backend trả về:
 * not_found | rejected | business_error | validation_error | unauthorized | forbidden | not_implemented | system_error,
 * hoặc network_error khi không tới được backend.
 */
export class ApiError extends Error {
  constructor({ status, message, details, httpStatus }) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details ?? null;
    this.httpStatus = httpStatus ?? 0;
  }
}

async function request(method, path, body) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (method !== 'GET' && csrfToken) headers['X-CSRF-Token'] = csrfToken;
  if (inspectorStore.isEnabled()) headers['X-FLH-Inspector'] = '1';

  const startedAt = performance.now();
  let response;
  try {
    response = await fetch(`/api${path}`, { method, headers, credentials: 'same-origin', body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    inspectorStore.record({ method, path, httpStatus: 0, status: 'network_error', latencyMs: performance.now() - startedAt, inspector: null });
    throw new ApiError({ status: 'network_error', message: 'Không kết nối được tới hệ thống. Kiểm tra kết nối rồi thử lại.' });
  }

  let payload = null;
  try { payload = await response.json(); } catch { payload = null; }
  // API latency: từ lúc trình duyệt gửi request đến lúc đọc xong phản hồi.
  const latencyMs = performance.now() - startedAt;

  if (!payload || typeof payload.ok !== 'boolean') {
    inspectorStore.record({ method, path, httpStatus: response.status, status: 'system_error', latencyMs, inspector: null });
    throw new ApiError({ status: 'system_error', httpStatus: response.status, message: 'Hệ thống phản hồi không đúng định dạng. Vui lòng thử lại.' });
  }

  inspectorStore.record({ method, path, httpStatus: response.status, status: payload.status, latencyMs, inspector: payload.meta?.inspector });

  if (!payload.ok) {
    if (payload.status === 'unauthorized') sessionExpiredListeners.forEach((fn) => fn());
    throw new ApiError({ status: payload.status, message: payload.message, details: payload.details, httpStatus: response.status });
  }
  return payload;
}

export const api = {
  get: (path) => request('GET', path),
  post: (path, body = {}) => request('POST', path, body),
  delete: (path) => request('DELETE', path),
};
