import { performance } from 'node:perf_hooks';

const round2 = (n) => Math.round(n * 100) / 100;

/**
 * Phong bì phản hồi thống nhất:
 * { ok, status, data, message, details?, meta: { requestId, mode, inspector? } }
 * meta.inspector chỉ xuất hiện khi backend bật INSPECTOR_ENABLED và client yêu cầu bằng header X-FLH-Inspector: 1.
 */
export function buildMeta(req, res) {
  const { config } = req.app.locals;
  const ctx = res.locals.ctx;
  const meta = { requestId: ctx.requestId, mode: config.mode };
  if (config.inspectorEnabled && req.get('x-flh-inspector') === '1') {
    meta.inspector = {
      profileLabel: config.profileLabel || null,
      source: req.app.locals.gateway.source,
      serverMs: round2(performance.now() - ctx.startedAt),
      calls: ctx.inspector.calls,
    };
  }
  return meta;
}

export function sendOk(req, res, data, { message = null, httpStatus = 200 } = {}) {
  res.status(httpStatus).json({ ok: true, status: 'success', data, message, meta: buildMeta(req, res) });
}

export function sendError(req, res, { status, httpStatus, message, details }) {
  res.status(httpStatus).json({ ok: false, status, data: null, message, details, meta: buildMeta(req, res) });
}

export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
