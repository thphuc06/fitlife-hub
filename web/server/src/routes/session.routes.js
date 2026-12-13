import { Router } from 'express';
import { asyncHandler, sendOk } from '../http/respond.js';
import { ensureCsrfToken } from '../middleware/security.js';
import { bodyOf, positiveInt, requiredText } from '../http/validate.js';

const memberBody = (req) => ({ memberId: positiveInt(bodyOf(req).memberId, 'memberId', { missing: 'Nhập mã hội viên.', invalid: 'Mã hội viên phải là số nguyên lớn hơn 0.' }) });
const trainerBody = (req) => ({ employeeId: requiredText(bodyOf(req).employeeId, 'employeeId', 6, { missing: 'Nhập mã nhân viên.', tooLong: 'Mã nhân viên dài tối đa 6 ký tự.' }) });
const managerBody = (req) => ({ branchId: requiredText(bodyOf(req).branchId, 'branchId', 4, { missing: 'Chọn một chi nhánh.', tooLong: 'Mã chi nhánh dài tối đa 4 ký tự.' }) });

const PREVIEW_SAMPLES = {
  members: [{ id: '1001', note: 'Silver, có gói PT' }, { id: '1002', note: 'Gold, có gói PT' }, { id: '1003', note: 'Platinum, hai gói PT' }, { id: '1004', note: 'Silver, chưa có gói PT' }],
  trainers: [{ id: 'NV0003', note: 'Nhiều buổi dạy hôm nay' }, { id: 'NV0008', note: 'Lịch thưa' }],
};

function regenerate(req) {
  return new Promise((resolve, reject) => req.session.regenerate((err) => (err ? reject(err) : resolve())));
}

export function sessionRoutes({ auth, branchDirectory, config }) {
  const router = Router();

  const describe = (req) => ({
    user: req.session.user ?? null,
    csrfToken: ensureCsrfToken(req),
    mode: config.mode,
    inspectorAvailable: config.inspectorEnabled,
    profileLabel: config.profileLabel || null,
    sessionMinutes: config.sessionMinutes,
    // Tài khoản mẫu của trang đăng nhập. Preview Mode: các tài khoản của dữ liệu mẫu. Database Mode: chỉ những mã
    // người chạy demo tự khai báo (DEMO_SAMPLE_MEMBERS, DEMO_SAMPLE_TRAINERS); mặc định rỗng, không lộ dữ liệu mẫu.
    sampleAccounts: config.mode === 'preview' ? PREVIEW_SAMPLES : { members: config.sampleMembers, trainers: config.sampleTrainers },
    // Công cụ mô phỏng chỉ dành cho phiên vận hành (huấn luyện viên, quản lý) khi cấu hình cho phép.
    demoTools: { gate: config.demoToolsEnabled && ['trainer', 'manager'].includes(req.session.user?.role) },
  });

  async function signIn(req, res, user) {
    await regenerate(req); // đổi mã phiên khi đổi danh tính
    req.session.user = user;
    sendOk(req, res, describe(req));
  }

  router.get('/', (req, res) => sendOk(req, res, describe(req)));

  router.get('/branches', asyncHandler(async (req, res) => {
    sendOk(req, res, { branches: await branchDirectory.list(res.locals.ctx) });
  }));

  router.post('/member', asyncHandler(async (req, res) => {
    const { memberId } = memberBody(req);
    await signIn(req, res, await auth.verifyMember(res.locals.ctx, memberId));
  }));

  router.post('/trainer', asyncHandler(async (req, res) => {
    const { employeeId } = trainerBody(req);
    await signIn(req, res, await auth.verifyTrainer(res.locals.ctx, employeeId));
  }));

  router.post('/manager', asyncHandler(async (req, res) => {
    const { branchId } = managerBody(req);
    await signIn(req, res, await auth.verifyManager(res.locals.ctx, branchId));
  }));

  router.delete('/', asyncHandler(async (req, res) => {
    await regenerate(req);
    sendOk(req, res, describe(req));
  }));

  return router;
}
