import { rejected } from '../http/errors.js';
import { GATE_ZONES, gatesForBranch } from './gateLayout.js';

/**
 * Công cụ mô phỏng cửa kiểm soát. Gọi usp_CheckIn và usp_CheckOut: hai SP này GHI THẬT vào LUOT_CHECK_IN và không
 * hoàn tác được, nên ở Database Mode công cụ phải được bật tường minh và chỉ dùng trên cơ sở dữ liệu cá nhân.
 * Người dùng công cụ đóng vai thiết bị tại cửa và nhập mã hội viên; quyền truy cập do route kiểm soát.
 */
export function createGateService({ call, branchDirectory }) {

  return {
    async getOptions(ctx, user) {
      let branches = [];
      try { branches = await branchDirectory.list(ctx); } catch { branches = []; }
      return {
        defaultBranchId: user.role === 'manager' ? user.branchId : (user.branchIds?.[0] ?? null),
        // Mỗi chi nhánh kèm các cửa có theo seed: chi nhánh số lẻ không có cửa Spa (xem gateLayout.js).
        branches: branches.map((b) => ({ ...b, gates: gatesForBranch(b.id) })),
        // Mẫu mã cửa của sql/05_seed/seed.sql: MaCN + chữ cái đầu của khu + số thứ tự. Không phải danh sách đọc từ CSDL.
        zones: GATE_ZONES,
        gateIdSource: 'seed_pattern',
      };
    },

    async checkIn(ctx, user, { memberId, gateId }) {
      const MaHV = memberId;
      const result = await call('usp_CheckIn', { MaHV, MaCua: gateId }, ctx);
      if (result.returnValue !== 0) {
        throw rejected('Cửa không mở: yêu cầu check-in bị từ chối. Hệ thống không trả về lý do cụ thể.', {
          conditions: [
            'Mã cửa tồn tại, cửa và chi nhánh đang ở trạng thái Hoạt động',
            'Hội viên có gói còn hạn trong hôm nay với loại gói trùng khu của cửa (Gym, Yoga hoặc Spa)',
          ],
          nextStep: 'Kiểm tra lại mã hội viên, mã cửa và gói của hội viên.',
        });
      }
      return { memberId: MaHV, gateId, opened: true };
    },

    async checkOut(ctx, user, { memberId }) {
      const MaHV = memberId;
      const result = await call('usp_CheckOut', { MaHV }, ctx);
      if (result.returnValue !== 0) {
        throw rejected('Không ghi được giờ ra. Hệ thống không trả về lý do cụ thể.', {
          conditions: ['Hội viên có một lượt check-in chưa ghi giờ ra'],
          nextStep: 'Thực hiện check-in trước, hoặc kiểm tra lại mã hội viên.',
        });
      }
      return { memberId: MaHV, closed: true };
    },
  };
}
