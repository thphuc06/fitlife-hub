import { validationError } from '../http/errors.js';
import { addDays, naiveToMs } from '../database/serialize.js';

const DAY = 86400000;
const num = (value) => (value == null ? null : Number(value));
const trim = (value) => String(value ?? '').trim();

/**
 * 12 báo cáo quản lý. Cả 12 Stored Procedure đều chỉ đọc, mã trả về luôn 0 và không nhận định danh người gọi.
 * Phạm vi dữ liệu do tham số @MaCN (lấy từ chi nhánh của phiên) hoặc do chính SP cố định (toàn hệ thống);
 * mỗi phản hồi kèm `scope` để giao diện ghi đúng phạm vi. Backend không tính thêm chỉ số nào ngoài
 * các phép gộp trình bày được ghi chú tại chỗ.
 */
export function createManagementService({ call, clock, branchDirectory }) {
  const branchScope = (user) => ({ type: 'branch', branchId: user.branchId, branchName: user.branchName });
  const systemScope = () => ({ type: 'system' });
  const withBranchName = (names) => (id) => names.get(id) ?? null;

  return {
    /* ---------- Vận hành ---------- */
    async getCheckIns(ctx, user, date) {
      const result = await call('usp_CheckInTrongNgay', { MaCN: user.branchId, Ngay: date }, ctx);
      const rows = (result.recordsets[0] || []).map((r) => ({ hour: r.Gio, memberId: r.MaHV, memberName: r.HoTen, visits: r.SoLuot }));
      // Gộp theo giờ để vẽ biểu đồ: cộng SoLuot và đếm số dòng (mỗi dòng là một hội viên trong giờ đó).
      const byHourMap = new Map();
      for (const r of rows) {
        const h = byHourMap.get(r.hour) ?? { hour: r.hour, visits: 0, members: 0 };
        h.visits += r.visits; h.members += 1;
        byHourMap.set(r.hour, h);
      }
      return {
        scope: branchScope(user), date,
        byHour: [...byHourMap.values()].sort((a, b) => a.hour - b.hour),
        totals: { visits: rows.reduce((s, r) => s + r.visits, 0), members: new Set(rows.map((r) => r.memberId)).size },
        rows,
      };
    },

    async getOccupancy(ctx, user, date) {
      const result = await call('usp_TyLeLapDay', { MaCN: user.branchId, Ngay: date }, ctx);
      // TyLeLapDay là phần trăm số hội viên có mặt trong giờ so với SucChua của chi nhánh; có thể vượt 100, giữ nguyên.
      const hours = (result.recordsets[0] || []).map((r) => ({ hour: r.Gio, present: r.SoHoiVienCoMat, ratePercent: num(r.TyLeLapDay) }));
      const peak = hours.reduce((best, h) => (best == null || h.ratePercent > best.ratePercent ? h : best), null);
      return { scope: branchScope(user), date, hours, peak, clock: await clock.now() };
    },

    /* ---------- Doanh thu ---------- */
    async getBranchRevenue(ctx, user, year) {
      const result = await call('usp_DoanhThuChiNhanh', { MaCN: user.branchId, Nam: year }, ctx);
      // SP dùng GROUPING SETS: một result set trộn ba cấp (tháng, quý, năm) và không có ORDER BY.
      // Tách theo NULL của Quy và Thang; không cộng các cấp với nhau.
      const view = (r) => ({ quarter: r.Quy ?? null, month: r.Thang ?? null, invoices: r.SoHoaDon, revenue: num(r.DoanhThu), packageRevenue: num(r.DoanhThuGoi), productRevenue: num(r.DoanhThuSanPham) });
      const rows = result.recordsets[0] || [];
      return {
        scope: branchScope(user), year,
        months: rows.filter((r) => r.Thang != null).map(view).sort((a, b) => a.month - b.month),
        quarters: rows.filter((r) => r.Thang == null && r.Quy != null).map(view).sort((a, b) => a.quarter - b.quarter),
        total: rows.filter((r) => r.Thang == null && r.Quy == null).map(view)[0] ?? null,
      };
    },

    async getRevenueComparison(ctx, user, { year, fromMonth, toMonth }) {
      if (fromMonth > toMonth) throw validationError('Tháng bắt đầu phải nhỏ hơn hoặc bằng tháng kết thúc.', { fields: [{ field: 'fromMonth', message: 'Tháng bắt đầu phải nhỏ hơn hoặc bằng tháng kết thúc.' }] });
      const result = await call('usp_SoSanhDoanhThu', { Nam: year, ThangTu: fromMonth, ThangDen: toMonth }, ctx);
      const rows = result.recordsets[0] || [];
      return {
        scope: systemScope(), year, fromMonth, toMonth,
        systemTotal: rows.length ? num(rows[0].TongHeThong) : null,
        branches: rows.map((r) => ({ branchId: trim(r.MaCN), branchName: r.TenCN, revenue: num(r.DoanhThu), rank: Number(r.Hang), sharePercent: num(r.TyTrong) })),
        currentBranchId: user.branchId,
      };
    },

    /* ---------- Hiệu quả bán hàng ---------- */
    async getTopProducts(ctx, user, { from, to }) {
      if (from > to) throw validationError('Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.', { fields: [{ field: 'from', message: 'Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.' }] });
      // @Den của SP là cận trên KHÔNG bao gồm (ThoiDiemLap < @Den). Giao diện chọn khoảng tính cả ngày cuối nên cộng một ngày.
      const result = await call('usp_SanPhamBanChay', { MaCN: user.branchId, Tu: from, Den: addDays(to, 1) }, ctx);
      return {
        scope: branchScope(user), from, to, limit: 10, rankedBy: 'quantity',
        products: (result.recordsets[0] || []).map((r) => ({ productId: trim(r.MaSP), name: r.TenSP, quantity: r.SoLuongBan, revenue: num(r.DoanhThu) })),
      };
    },

    async getTopPackages(ctx) {
      const result = await call('usp_GoiDoanhThuCao', {}, ctx);
      return {
        scope: systemScope(), limit: 5, rankedBy: 'revenue', windowMonths: 6,
        packages: (result.recordsets[0] || []).map((r) => ({ packageId: trim(r.MaGoi), name: r.TenGoi, type: r.LoaiGoi, sales: r.SoLuotBan, revenue: num(r.DoanhThu) })),
      };
    },

    /* ---------- Hội viên và Loyalty ---------- */
    async getTierDistribution(ctx) {
      const result = await call('usp_PhanBoHang', {}, ctx);
      const tiers = (result.recordsets[0] || []).map((r) => ({ tier: r.TenHang, members: r.SoHoiVien, sharePercent: num(r.TyLePhanBo) }));
      return { scope: systemScope(), tiers, totalMembers: tiers.reduce((s, t) => s + t.members, 0) };
    },

    async getRenewalReminders(ctx) {
      const result = await call('usp_NhacGiaHan', {}, ctx);
      const time = await clock.now();
      const today = time.now.slice(0, 10);
      // Result set 1: gói hết hạn trong 7 ngày tới, chưa có gói cùng loại nối tiếp. Result set 2: còn gói hiệu lực nhưng 30 ngày không check-in.
      // Hai tập là hai nhóm đối tượng khác nhau, không gộp. SP không có ORDER BY: sắp xếp ở đây chỉ để dễ đọc.
      const expiring = (result.recordsets[0] || []).map((r) => ({
        memberId: r.MaHV, name: r.HoTen, phone: trim(r.SoDienThoai), packageType: r.LoaiGoi, endDate: r.NgayHetHan,
        daysLeft: Math.round((naiveToMs(r.NgayHetHan) - naiveToMs(today)) / DAY), // gợi ý tính theo đồng hồ ở trường clock
      })).sort((a, b) => a.endDate.localeCompare(b.endDate) || a.memberId - b.memberId);
      const inactive = (result.recordsets[1] || []).map((r) => ({ memberId: r.MaHV, name: r.HoTen, phone: trim(r.SoDienThoai) })).sort((a, b) => a.memberId - b.memberId);
      return { scope: systemScope(), expiring, inactive, clock: time };
    },

    /* ---------- Tồn kho ---------- */
    async getInventory(ctx, user) {
      const result = await call('usp_BaoCaoTonKho', { MaCN: user.branchId }, ctx);
      const items = (result.recordsets[0] || []).map((r) => ({ productId: trim(r.MaSP), name: r.TenSP, stock: r.SoLuongTon, minStock: r.NguongTonToiThieu, belowMin: Number(r.CanhBao) === 1 }));
      return { scope: branchScope(user), items, belowMinCount: items.filter((i) => i.belowMin).length };
    },

    /* ---------- Dịch vụ PT ---------- */
    async getCommission(ctx, user, { year, month }) {
      const result = await call('usp_HoaHongPT', { Nam: year, Thang: month }, ctx);
      const name = withBranchName(await branchDirectory.names(ctx));
      return {
        scope: systemScope(), year, month, currentBranchId: user.branchId,
        rows: (result.recordsets[0] || []).map((r) => ({ trainerId: trim(r.MaHLV), trainerName: r.HoTen, branchId: trim(r.MaCN), branchName: name(trim(r.MaCN)), completedSessions: r.SoBuoiHoanThanh, commission: num(r.HoaHong) })),
      };
    },

    async getTrainerPerformance(ctx, user, { year, month }) {
      const result = await call('usp_HieuSuatHLV', { Nam: year, Thang: month }, ctx);
      const name = withBranchName(await branchDirectory.names(ctx));
      return {
        scope: systemScope(), year, month, currentBranchId: user.branchId,
        rows: (result.recordsets[0] || []).map((r) => ({
          branchId: trim(r.MaCN), branchName: name(trim(r.MaCN)), trainerId: trim(r.MaHLV), trainerName: r.HoTen,
          completed: r.BuoiDay, absent: r.VangMat, trainerCancelled: r.HLVHuy, lateCancelled: r.HuyMuon, avgRating: num(r.DiemDanhGiaTB),
        })),
      };
    },

    /* ---------- Nhân sự ---------- */
    async getTransfers(ctx, user, { year, month }) {
      const result = await call('usp_BaoCaoDieuChuyen', { Nam: year, Thang: month }, ctx);
      const name = withBranchName(await branchDirectory.names(ctx));
      return {
        scope: systemScope(), year, month,
        rows: (result.recordsets[0] || []).map((r) => ({
          employeeId: trim(r.MaNV), name: r.HoTen, effectiveDate: r.NgayHieuLuc,
          fromBranchId: trim(r.ChiNhanhTruoc), fromBranchName: name(trim(r.ChiNhanhTruoc)), toBranchId: trim(r.ChiNhanhMoi), toBranchName: name(trim(r.ChiNhanhMoi)),
        })),
      };
    },
  };
}
