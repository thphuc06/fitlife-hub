import { Router } from 'express';
import { asyncHandler, sendOk } from '../http/respond.js';
import { requireRole } from '../middleware/security.js';
import { forbidden } from '../http/errors.js';
import { bodyOf, gateId, positiveInt } from '../http/validate.js';

/**
 * Công cụ mô phỏng cửa kiểm soát, dành cho người vận hành buổi demo.
 * Hai lớp kiểm soát: (1) cấu hình DEMO_TOOLS_ENABLED của backend, mặc định chỉ bật ở Preview Mode vì công cụ ghi dữ liệu thật;
 * (2) phiên vận hành: huấn luyện viên hoặc quản lý. Hội viên là đối tượng được ghi nhận lượt ra vào, không tự ghi lượt cho mình.
 */
export function gateRoutes({ gate, config }) {
  const router = Router();
  router.use((req, res, next) => {
    if (!config.demoToolsEnabled) return next(forbidden('Công cụ mô phỏng đang tắt. Bật bằng DEMO_TOOLS_ENABLED=true trong cấu hình của backend.'));
    return next();
  });
  router.use(requireRole('trainer', 'manager'));

  const user = (req) => req.session.user;
  const ctx = (res) => res.locals.ctx;
  const memberIdOf = (req) => positiveInt(bodyOf(req).memberId, 'memberId', { missing: 'Nhập mã hội viên.', invalid: 'Mã hội viên phải là số nguyên lớn hơn 0.' });

  router.get('/options', asyncHandler(async (req, res) => {
    sendOk(req, res, await gate.getOptions(ctx(res), user(req)));
  }));

  router.post('/check-in', asyncHandler(async (req, res) => {
    const body = { memberId: memberIdOf(req), gateId: gateId(bodyOf(req).gateId) };
    sendOk(req, res, await gate.checkIn(ctx(res), user(req), body), { message: 'Cửa mở: đã ghi nhận lượt vào.', httpStatus: 201 });
  }));

  router.post('/check-out', asyncHandler(async (req, res) => {
    sendOk(req, res, await gate.checkOut(ctx(res), user(req), { memberId: memberIdOf(req) }), { message: 'Đã ghi giờ ra cho lượt đang mở gần nhất.' });
  }));

  return router;
}
