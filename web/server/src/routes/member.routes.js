import { Router } from 'express';
import { asyncHandler, sendOk } from '../http/respond.js';
import { requireRole } from '../middleware/security.js';
import { bodyOf, dateString, optionalOneOf, optionalText, packageKey, positiveInt, score, timeString } from '../http/validate.js';

const PAYMENT_METHODS = ['Tiền mặt', 'VNPay', 'Thẻ'];

const idParam = (req) => positiveInt(req.params.id, 'id');
const bookBody = (req) => { const b = bodyOf(req); return { package: packageKey(b.package), date: dateString(b.date, 'date'), time: timeString(b.time, 'time') }; };
const rescheduleBody = (req) => { const b = bodyOf(req); return { date: dateString(b.date, 'date'), time: timeString(b.time, 'time') }; };
const reviewBody = (req) => { const b = bodyOf(req); return { score: score(b.score), comment: optionalText(b.comment, 'comment', 500, 'Nhận xét dài tối đa 500 ký tự.') }; };
const invoiceQuery = (req) => ({
  from: dateString(req.query.from, 'from'),
  to: dateString(req.query.to, 'to'),
  method: optionalOneOf(req.query.method, PAYMENT_METHODS, 'method', 'Phương thức thanh toán không hợp lệ.'),
});

/**
 * Member Portal. Mọi route lấy mã hội viên từ session (req.session.user.memberId).
 * Body và query không có trường nào mang mã hội viên, vai trò hay bên hủy lịch.
 */
export function memberRoutes({ member }) {
  const router = Router();
  router.use(requireRole('member'));

  const user = (req) => req.session.user;
  const ctx = (res) => res.locals.ctx;

  router.get('/profile', asyncHandler(async (req, res) => {
    sendOk(req, res, await member.getProfile(ctx(res), user(req)));
  }));

  router.get('/pt/appointments', asyncHandler(async (req, res) => {
    sendOk(req, res, await member.getUpcoming(ctx(res), user(req)));
  }));

  router.get('/pt/slots', asyncHandler(async (req, res) => {
    const key = packageKey(req.query.package);
    sendOk(req, res, await member.getSlots(ctx(res), user(req), key));
  }));

  router.post('/pt/appointments', asyncHandler(async (req, res) => {
    const body = bookBody(req);
    const data = await member.book(ctx(res), user(req), { packageKey: body.package, date: body.date, time: body.time });
    sendOk(req, res, data, { message: 'Đã đặt lịch PT.', httpStatus: 201 });
  }));

  router.post('/pt/appointments/:id/cancel', asyncHandler(async (req, res) => {
    const id = idParam(req);
    sendOk(req, res, await member.cancel(ctx(res), user(req), id), { message: 'Đã hủy lịch PT.' });
  }));

  router.get('/pt/appointments/:id/reschedule-options', asyncHandler(async (req, res) => {
    const id = idParam(req);
    sendOk(req, res, await member.getRescheduleOptions(ctx(res), user(req), id));
  }));

  router.post('/pt/appointments/:id/reschedule', asyncHandler(async (req, res) => {
    const id = idParam(req);
    const body = rescheduleBody(req);
    sendOk(req, res, await member.reschedule(ctx(res), user(req), id, body), { message: 'Đã đổi lịch PT.' });
  }));

  router.post('/pt/appointments/:id/review', asyncHandler(async (req, res) => {
    const id = idParam(req);
    const body = reviewBody(req);
    sendOk(req, res, await member.review(ctx(res), user(req), id, body), { message: 'Đã ghi nhận đánh giá.' });
  }));

  router.get('/pt/history', asyncHandler(async (req, res) => {
    sendOk(req, res, await member.getHistory(ctx(res), user(req)));
  }));

  router.get('/check-ins', asyncHandler(async (req, res) => {
    sendOk(req, res, await member.getCheckIns(ctx(res), user(req)));
  }));

  router.get('/invoices', asyncHandler(async (req, res) => {
    const query = invoiceQuery(req);
    sendOk(req, res, await member.getInvoices(ctx(res), user(req), query));
  }));

  router.get('/invoices/:id', asyncHandler(async (req, res) => {
    const id = idParam(req);
    const issuedDate = dateString(req.query.date, 'date');
    sendOk(req, res, await member.getInvoiceDetail(ctx(res), user(req), id, issuedDate));
  }));

  return router;
}
