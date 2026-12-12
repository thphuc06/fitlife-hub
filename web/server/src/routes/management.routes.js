import { Router } from 'express';
import { asyncHandler, sendOk } from '../http/respond.js';
import { requireRole } from '../middleware/security.js';
import { dateString, monthParam, yearParam } from '../http/validate.js';

/**
 * Management Portal: 12 báo cáo chỉ đọc. Mã chi nhánh luôn lấy từ phiên (req.session.user.branchId);
 * không route nào nhận mã chi nhánh từ query hay body. Đổi chi nhánh bằng POST /api/session/manager.
 */
export function managementRoutes({ management }) {
  const router = Router();
  router.use(requireRole('manager'));

  const user = (req) => req.session.user;
  const ctx = (res) => res.locals.ctx;
  const period = (req) => ({ year: yearParam(req.query.year), month: monthParam(req.query.month) });
  const report = (path, handler) => router.get(path, asyncHandler(async (req, res) => sendOk(req, res, await handler(req, res))));

  report('/operations/check-ins', (req, res) => management.getCheckIns(ctx(res), user(req), dateString(req.query.date, 'date')));
  report('/operations/occupancy', (req, res) => management.getOccupancy(ctx(res), user(req), dateString(req.query.date, 'date')));
  report('/revenue/branch', (req, res) => management.getBranchRevenue(ctx(res), user(req), yearParam(req.query.year)));
  report('/revenue/comparison', (req, res) => management.getRevenueComparison(ctx(res), user(req), { year: yearParam(req.query.year), fromMonth: monthParam(req.query.fromMonth, 'fromMonth'), toMonth: monthParam(req.query.toMonth, 'toMonth') }));
  report('/sales/top-products', (req, res) => management.getTopProducts(ctx(res), user(req), { from: dateString(req.query.from, 'from'), to: dateString(req.query.to, 'to') }));
  report('/sales/top-packages', (req, res) => management.getTopPackages(ctx(res)));
  report('/members/tier-distribution', (req, res) => management.getTierDistribution(ctx(res)));
  report('/members/renewal-reminders', (req, res) => management.getRenewalReminders(ctx(res)));
  report('/inventory', (req, res) => management.getInventory(ctx(res), user(req)));
  report('/pt/commission', (req, res) => management.getCommission(ctx(res), user(req), period(req)));
  report('/pt/trainer-performance', (req, res) => management.getTrainerPerformance(ctx(res), user(req), period(req)));
  report('/staff/transfers', (req, res) => management.getTransfers(ctx(res), user(req), period(req)));

  return router;
}
