import { Router } from 'express';
import { asyncHandler, sendOk } from '../http/respond.js';
import { requireRole } from '../middleware/security.js';
import { validationError } from '../http/errors.js';
import { bodyOf, dateString, positiveInt, yearParam, monthParam } from '../http/validate.js';

const RESULTS = ['completed', 'absent'];

/** Trainer Portal. Mã huấn luyện viên luôn lấy từ phiên (req.session.user.employeeId), không nhận từ trình duyệt. */
export function trainerRoutes({ trainer }) {
  const router = Router();
  router.use(requireRole('trainer'));

  const user = (req) => req.session.user;
  const ctx = (res) => res.locals.ctx;

  // Lịch dạy một ngày; thiếu `date` thì dùng ngày hiện tại theo đồng hồ của cơ sở dữ liệu.
  router.get('/schedule', asyncHandler(async (req, res) => {
    const date = req.query.date ? dateString(req.query.date, 'date') : null;
    sendOk(req, res, await trainer.getDay(ctx(res), user(req), date));
  }));

  router.get('/schedule/week', asyncHandler(async (req, res) => {
    const start = dateString(req.query.start, 'start', 'Thiếu ngày đầu tuần.');
    sendOk(req, res, await trainer.getWeek(ctx(res), user(req), start));
  }));

  router.get('/earnings', asyncHandler(async (req, res) => {
    const period = { year: yearParam(req.query.year), month: monthParam(req.query.month) };
    sendOk(req, res, await trainer.getEarnings(ctx(res), user(req), period));
  }));

  router.post('/appointments/:id/cancel', asyncHandler(async (req, res) => {
    const id = positiveInt(req.params.id, 'id');
    const date = dateString(bodyOf(req).date, 'date');
    const data = await trainer.cancel(ctx(res), user(req), id, date);
    sendOk(req, res, data, { message: 'Đã hủy lịch PT.' });
  }));

  router.post('/appointments/:id/result', asyncHandler(async (req, res) => {
    const id = positiveInt(req.params.id, 'id');
    const result = bodyOf(req).result;
    if (!RESULTS.includes(result)) throw validationError('Kết quả phải là Đã hoàn thành hoặc Vắng mặt.', { fields: [{ field: 'result', message: 'Kết quả phải là Đã hoàn thành hoặc Vắng mặt.' }] });
    const data = await trainer.recordResult(ctx(res), user(req), id, result);
    sendOk(req, res, data, { message: `Đã ghi ${data.status}.` });
  }));

  return router;
}
