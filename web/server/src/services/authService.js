import { notFound, validationError } from '../http/errors.js';

const TRAINER_LOOKBACK_MONTHS = 3;

/**
 * Demo Access: chọn danh tính để trình diễn, không có mật khẩu và không phải cơ chế xác thực thật.
 * Danh tính được kiểm tra bằng Stored Procedure hiện có; cơ sở dữ liệu không có bảng tài khoản.
 */
export function createAuthService({ call, branchDirectory, config }) {
  async function verifyMember(ctx, memberId) {
    const result = await call('usp_XemHangVaGoi', { MaHV: memberId }, ctx);
    const row = result.recordsets[0]?.[0];
    if (!row) throw notFound('Không tìm thấy hội viên với mã này.');
    return { role: 'member', memberId: row.MaHV, name: row.HoTen };
  }

  /**
   * HLV: không có SP tra cứu nhân viên theo mã. Backend dò mã trong kết quả usp_HieuSuatHLV
   * của tháng hiện tại và hai tháng trước. Không thấy trong báo cáo KHÔNG có nghĩa là mã không tồn tại,
   * nên có thêm danh sách mã demo cấu hình ở backend (DEMO_TRAINER_IDS).
   */
  async function verifyTrainer(ctx, rawId) {
    const employeeId = String(rawId || '').trim().toUpperCase();
    if (!/^NV\d{4}$/.test(employeeId)) throw validationError('Mã nhân viên có dạng NV kèm 4 chữ số, ví dụ NV0002.');

    const cursor = new Date();
    for (let i = 0; i < TRAINER_LOOKBACK_MONTHS; i += 1) {
      const result = await call('usp_HieuSuatHLV', { Nam: cursor.getFullYear(), Thang: cursor.getMonth() + 1 }, ctx);
      const rows = (result.recordsets[0] || []).filter((r) => String(r.MaHLV).trim() === employeeId);
      if (rows.length > 0) {
        return {
          role: 'trainer', employeeId, name: rows[0].HoTen,
          branchIds: [...new Set(rows.map((r) => String(r.MaCN).trim()))],
          verifiedBy: 'usp_HieuSuatHLV',
        };
      }
      cursor.setDate(1);
      cursor.setMonth(cursor.getMonth() - 1);
    }

    if (config.demoTrainerIds.includes(employeeId)) {
      return { role: 'trainer', employeeId, name: null, branchIds: [], verifiedBy: 'config' };
    }
    throw notFound(
      'Chưa xác minh được mã này là huấn luyện viên bằng dữ liệu hiện có: mã không xuất hiện trong báo cáo hiệu suất HLV của 3 tháng gần nhất. ' +
      'Điều này không khẳng định mã không tồn tại. Có thể khai báo mã trong biến DEMO_TRAINER_IDS của backend.',
    );
  }

  /** Quản lý: không SP nào nhận định danh người quản lý, nên danh tính demo là chi nhánh được chọn. */
  async function verifyManager(ctx, rawId) {
    const branchId = String(rawId || '').trim().toUpperCase();
    if (!/^CN\d{2}$/.test(branchId)) throw validationError('Mã chi nhánh có dạng CN kèm 2 chữ số, ví dụ CN01.');
    const branch = (await branchDirectory.list(ctx)).find((b) => b.id === branchId);
    if (!branch) throw notFound('Không tìm thấy chi nhánh với mã này.');
    return { role: 'manager', branchId: branch.id, branchName: branch.name };
  }

  return { verifyMember, verifyTrainer, verifyManager };
}
