import { Router } from 'express';
import { asyncHandler, sendOk } from '../http/respond.js';
import { requireRole } from '../middleware/security.js';

export function metaRoutes({ clock, config, driver }) {
  const router = Router();

  /** Kiểm tra sống. ?deep=1 thử kết nối CSDL và đọc đồng hồ máy chủ; không trả thông tin kết nối. */
  router.get('/health', asyncHandler(async (req, res) => {
    const data = { service: 'fitlife-hub-server', mode: config.mode, database: config.mode === 'preview' ? 'fixture' : config.missingDb.length ? 'not_configured' : 'configured' };
    if (req.query.deep === '1' && data.database === 'configured') {
      try {
        const server = await driver.serverClock();
        data.database = 'reachable';
        data.serverClock = server;
      } catch {
        data.database = 'unreachable';
      }
    }
    sendOk(req, res, data);
  }));

  router.get('/clock', requireRole('member', 'trainer', 'manager'), asyncHandler(async (req, res) => {
    sendOk(req, res, await clock.now());
  }));

  return router;
}
