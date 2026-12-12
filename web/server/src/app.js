import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import session from 'express-session';
import { WEB_ROOT } from './config/env.js';
import { createGateway } from './database/gateway.js';
import { createClock } from './services/clock.js';
import { createBranchDirectory } from './services/branchDirectory.js';
import { createAuthService } from './services/authService.js';
import { createMemberService } from './services/memberService.js';
import { createTrainerService } from './services/trainerService.js';
import { createManagementService } from './services/managementService.js';
import { createGateService } from './services/gateService.js';
import { requestContext, requestLog, securityHeaders } from './middleware/context.js';
import { csrfProtection } from './middleware/security.js';
import { errorHandler } from './middleware/errorHandler.js';
import { sessionRoutes } from './routes/session.routes.js';
import { memberRoutes } from './routes/member.routes.js';
import { metaRoutes } from './routes/meta.routes.js';
import { trainerRoutes } from './routes/trainer.routes.js';
import { managementRoutes } from './routes/management.routes.js';
import { gateRoutes } from './routes/gate.routes.js';
import { sendError } from './http/respond.js';

/**
 * Dựng ứng dụng Express. driver được truyền vào để cùng một ứng dụng chạy với SQL Server thật,
 * với Preview Mode hoặc với driver giả trong kiểm thử.
 */
export function createApp({ config, driver }) {
  const app = express();
  const gateway = createGateway({ driver });
  const clock = createClock({ driver });
  const branchDirectory = createBranchDirectory({ call: gateway.call });
  const auth = createAuthService({ call: gateway.call, branchDirectory, config });
  const member = createMemberService({ call: gateway.call, clock, branchDirectory });
  const trainer = createTrainerService({ call: gateway.call, clock, branchDirectory, onCancellation: member.invalidateOwnership });
  const management = createManagementService({ call: gateway.call, clock, branchDirectory });
  const gate = createGateService({ call: gateway.call, branchDirectory });

  app.locals.config = config;
  app.locals.gateway = gateway;
  app.disable('x-powered-by');

  const api = express.Router();
  api.use(securityHeaders);
  api.use(requestContext);
  api.use(express.json({ limit: '20kb' }));
  api.use(session({
    name: 'flh.sid',
    secret: config.sessionSecret,
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: { httpOnly: true, sameSite: 'lax', secure: config.cookieSecure, maxAge: config.sessionMinutes * 60000 },
  }));
  api.use(requestLog(config));
  api.use(csrfProtection(config));

  api.use('/session', sessionRoutes({ auth, branchDirectory, config }));
  api.use('/meta', metaRoutes({ clock, config, driver }));
  api.use('/member', memberRoutes({ member }));
  api.use('/trainer', trainerRoutes({ trainer }));
  api.use('/management', managementRoutes({ management }));
  api.use('/demo/gate', gateRoutes({ gate, config }));
  api.use((req, res) => sendError(req, res, { status: 'not_found', httpStatus: 404, message: 'Không có API này.' }));
  api.use(errorHandler);

  app.use('/api', api);

  // Bản build của frontend (npm run build) được phục vụ cùng nguồn với API.
  const dist = path.join(WEB_ROOT, 'client', 'dist');
  if (fs.existsSync(path.join(dist, 'index.html'))) {
    app.use(express.static(dist, { index: false, maxAge: '1h' }));
    app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  return app;
}
