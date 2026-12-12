import { notFound, rejected, validationError } from '../http/errors.js';
import { SpError } from '../database/errors.js';
import { addDays, naiveToMs } from '../database/serialize.js';

const HOUR = 3600000;
const DAY = 24 * HOUR;
const PT_TYPE = 'PT 1-1';
const MEMBER_AS_CANCELLER = 'Hội viên'; // backend gán cứng; không bao giờ nhận từ client
const OWNERSHIP_TTL_MS = 20000;

/**
 * Thông điệp cho RETURN 1. Stored Procedure không cho biết điều kiện nào không thỏa,
 * nên thông điệp chỉ nêu các điều kiện cần kiểm tra lại, không khẳng định một nguyên nhân.
 */
const REJECTIONS = {
  book: {
    message: 'Yêu cầu đặt lịch không được hệ thống chấp nhận. Hệ thống không trả về lý do cụ thể.',
    conditions: [
      'Suất còn trống và HLV còn nhận lịch ở khung giờ đó',
      'Gói PT còn buổi có thể đặt và còn hạn vào ngày tập',
      'Gói tập nền (Gym hoặc Yoga) còn hạn vào ngày tập',
      'Giờ tập cách thời điểm hiện tại từ 2 giờ đến 14 ngày',
      'Bạn chưa có lịch khác trùng ngày giờ',
    ],
    nextStep: 'Tải lại danh sách suất trống rồi chọn lại.',
  },
  cancel: {
    message: 'Yêu cầu hủy lịch không được hệ thống chấp nhận. Hệ thống không trả về lý do cụ thể.',
    conditions: ['Lịch đang ở trạng thái Đã đặt', 'Còn ít nhất 12 giờ trước giờ tập'],
    nextStep: 'Tải lại lịch PT để xem trạng thái mới nhất.',
  },
  reschedule: {
    message: 'Yêu cầu đổi lịch không được hệ thống chấp nhận. Lịch hiện tại của bạn được giữ nguyên.',
    conditions: [
      'Lịch cũ đang ở trạng thái Đã đặt và còn ít nhất 12 giờ trước giờ tập',
      'Suất mới còn trống, thuộc ca nhận lịch của HLV phụ trách gói',
      'Suất mới cách thời điểm hiện tại từ 2 giờ đến 14 ngày và nằm trong hạn gói',
      'Bạn chưa có lịch khác trùng ngày giờ mới',
    ],
    nextStep: 'Chọn một ngày giờ khác hoặc tải lại lịch PT.',
  },
  review: {
    message: 'Đánh giá không được hệ thống ghi nhận. Hệ thống không trả về lý do cụ thể.',
    conditions: ['Buổi tập ở trạng thái Đã hoàn thành', 'Buổi tập chưa được đánh giá', 'Trong vòng 7 ngày kể từ ngày tập'],
    nextStep: 'Tải lại lịch sử buổi tập để xem trạng thái mới nhất.',
  },
};

const reject = (key) => rejected(REJECTIONS[key].message, { conditions: REJECTIONS[key].conditions, nextStep: REJECTIONS[key].nextStep });

function parsePackageKey(key) {
  const match = /^(\d{1,10})-(\d{1,3})$/.exec(String(key || ''));
  if (!match) throw validationError('Mã gói không hợp lệ.');
  return { MaHD: Number(match[1]), STT: Number(match[2]) };
}

/** Lỗi trùng khóa khi đặt lịch: tên chỉ mục cho biết chính xác trường hợp nào (sql/02_constraints.sql). */
function mapBookingError(err) {
  if (!(err instanceof SpError)) return err;
  if (err.category === 'duplicate_key') {
    if (err.objectName === 'UX_LICH_HEN_PT_HLV_GiuCho') return rejected('Suất này vừa có người khác đặt. Hãy chọn một suất khác.', { reason: 'slot_taken', code: err.sqlNumber });
    if (err.objectName === 'UX_LICH_HEN_PT_HV_Slot') return rejected('Bạn đã có một lịch khác trùng ngày giờ này.', { reason: 'member_conflict', code: err.sqlNumber });
    return rejected('Yêu cầu không được chấp nhận vì trùng với một lịch đã có. Hãy tải lại danh sách suất trống.', { reason: 'duplicate', code: err.sqlNumber });
  }
  if (err.category === 'constraint' && err.objectName === 'CK_LHPT_HanDat') {
    return rejected('Giờ tập phải cách thời điểm đặt từ 2 giờ đến 14 ngày.', { reason: 'booking_window', code: 547 });
  }
  return err;
}

export function createMemberService({ call, clock, branchDirectory }) {
  const ownership = new Map(); // memberId -> { at, packages }

  function mapProfile(recordsets, today) {
    const m = recordsets[0]?.[0];
    if (!m) return null;
    const spend = Number(m.TongChiTieu12Thang);
    const amountToNext = m.CanChiTieuThem == null ? null : Number(m.CanChiTieuThem);
    const member = {
      id: m.MaHV,
      name: m.HoTen,
      tier: m.TenHang,
      loyaltyPoints: m.DiemLoyaltyHienCo,
      spend12m: spend,
      nextTier: m.HangKeTiep ?? null,
      amountToNextTier: amountToNext,
      // Ngưỡng hạng kế tiếp = chi tiêu 12 tháng + số còn thiếu. Ngưỡng của hạng hiện tại không có trong dữ liệu.
      nextTierThreshold: amountToNext == null ? null : spend + amountToNext,
    };
    const packages = (recordsets[1] || []).map((p) => ({
      key: `${p.MaHD}-${p.STT}`,
      name: p.TenGoi,
      type: p.LoaiGoi,
      isPT: p.LoaiGoi === PT_TYPE,
      startDate: p.NgayBatDau,
      endDate: p.NgayHetHan,
      status: p.NgayBatDau > today ? 'upcoming' : 'active',
      daysLeft: Math.round((naiveToMs(p.NgayHetHan) - naiveToMs(today)) / DAY),
      // NULL với gói không phải PT. Là số buổi còn có thể đặt, không phải số buổi chưa tập.
      bookableSessions: p.SoBuoiConLai ?? null,
    }));
    return { member, packages };
  }

  async function loadProfile(ctx, user) {
    const result = await call('usp_XemHangVaGoi', { MaHV: user.memberId }, ctx);
    const time = await clock.now();
    const profile = mapProfile(result.recordsets, time.now.slice(0, 10));
    if (!profile) throw notFound('Không tìm thấy hội viên của phiên làm việc này.');
    ownership.set(user.memberId, { at: Date.now(), packages: profile.packages });
    return { ...profile, clock: time };
  }

  /** Gói của chính hội viên đang đăng nhập; dùng lại kết quả vừa đọc trong 20 giây để không gọi SP lặp. */
  async function ownedPackages(ctx, user, { fresh = false } = {}) {
    const cached = ownership.get(user.memberId);
    if (!fresh && cached && Date.now() - cached.at < OWNERSHIP_TTL_MS) return cached.packages;
    return (await loadProfile(ctx, user)).packages;
  }

  async function requireOwnedPtPackage(ctx, user, key) {
    parsePackageKey(key);
    const pkg = (await ownedPackages(ctx, user)).find((p) => p.key === key);
    if (!pkg || !pkg.isPT) throw notFound('Không tìm thấy gói PT này trong các gói còn hạn của bạn.');
    return pkg;
  }

  function appointmentView(row, now) {
    const startsAt = `${row.NgayTap}T${row.GioBatDau}:00`;
    const hoursUntilStart = (naiveToMs(startsAt) - naiveToMs(now)) / HOUR;
    return {
      id: row.MaLichHen,
      date: row.NgayTap,
      time: row.GioBatDau,
      startsAt,
      branchName: row.TenCN,
      trainerName: row.HLV,
      status: row.TrangThai,
      // Gợi ý tính từ đồng hồ; Stored Procedure mới là nơi quyết định.
      hint: { started: hoursUntilStart <= 0, changeWindowOpen: hoursUntilStart >= 12, hoursUntilStart: Math.round(hoursUntilStart * 10) / 10 },
    };
  }

  async function loadUpcoming(ctx, user) {
    const result = await call('usp_LichPTSapToi', { MaHV: user.memberId }, ctx);
    return result.recordsets[0] || [];
  }

  /** Kiểm tra quyền sở hữu lịch hẹn: mã phải nằm trong lịch sắp tới của chính hội viên, đọc ngay trước thao tác. */
  async function requireOwnedAppointment(ctx, user, appointmentId) {
    const row = (await loadUpcoming(ctx, user)).find((r) => r.MaLichHen === appointmentId);
    if (!row) throw notFound('Không tìm thấy lịch hẹn này trong các lịch sắp tới của bạn.');
    return row;
  }

  function slotView(row, branchNames) {
    const branchId = String(row.MaCN).trim();
    return { date: row.NgayTap, startTime: row.GioBatDau, endTime: row.GioKetThuc, branchId, branchName: branchNames.get(branchId) ?? null };
  }

  return {
    getProfile: loadProfile,
    invalidateOwnership(memberId) { ownership.delete(memberId); },

    async getUpcoming(ctx, user) {
      const rows = await loadUpcoming(ctx, user);
      const time = await clock.now();
      return { appointments: rows.map((r) => appointmentView(r, time.now)), clock: time };
    },

    async getSlots(ctx, user, packageKey) {
      const pkg = await requireOwnedPtPackage(ctx, user, packageKey);
      const { MaHD, STT } = parsePackageKey(packageKey);
      const result = await call('usp_XemSuatTrong', { MaHD, STT }, ctx);
      const branchNames = await branchDirectory.names(ctx);
      return { package: pkg, slots: (result.recordsets[0] || []).map((r) => slotView(r, branchNames)) };
    },

    async book(ctx, user, { packageKey, date, time }) {
      const { MaHD, STT } = parsePackageKey(packageKey);
      let result;
      try {
        // usp_DatLichPT tự kiểm tra gói thuộc @MaHV; @MaHV lấy từ session.
        result = await call('usp_DatLichPT', { MaHD, STT, MaHV: user.memberId, NgayTap: date, GioBatDau: time }, ctx);
      } catch (err) {
        throw mapBookingError(err);
      }
      ownership.delete(user.memberId);
      if (result.returnValue !== 0 || result.output.MaLichHen == null) throw reject('book');
      return { appointmentId: result.output.MaLichHen };
    },

    async cancel(ctx, user, appointmentId) {
      await requireOwnedAppointment(ctx, user, appointmentId);
      const result = await call('usp_HuyLichPT', { MaLichHen: appointmentId, BenHuy: MEMBER_AS_CANCELLER }, ctx);
      ownership.delete(user.memberId);
      if (result.returnValue !== 0) throw reject('cancel');
      return { appointmentId };
    },

    /**
     * Lựa chọn khi đổi lịch. usp_DoiLichPT luôn dùng gói của lịch cũ, nhưng usp_LichPTSapToi không trả gói.
     * Gói của lịch hẹn chắc chắn nằm trong các gói PT còn hạn có khoảng hiệu lực chứa ngày tập
     * (vì ngày tập >= hôm nay và phải nằm trong hạn gói). Chỉ khi tập ứng viên có đúng MỘT gói thì mới
     * xác định được gói và mới hiển thị suất trống. Ngược lại, hội viên gửi ngày giờ mong muốn và SP kiểm tra.
     */
    async getRescheduleOptions(ctx, user, appointmentId) {
      const row = await requireOwnedAppointment(ctx, user, appointmentId);
      const time = await clock.now();
      const appointment = appointmentView(row, time.now);
      const packages = await ownedPackages(ctx, user, { fresh: true });
      const candidates = packages.filter((p) => p.isPT && p.startDate <= row.NgayTap && p.endDate >= row.NgayTap);

      if (candidates.length !== 1) {
        return {
          appointment, mode: 'unverified', clock: time,
          reason: candidates.length === 0 ? 'no_candidate_package' : 'multiple_candidate_packages',
          candidateCount: candidates.length,
          dateRange: { min: time.now.slice(0, 10), max: addDays(time.now.slice(0, 10), 14) },
        };
      }

      const { MaHD, STT } = parsePackageKey(candidates[0].key);
      const result = await call('usp_XemSuatTrong', { MaHD, STT }, ctx);
      const branchNames = await branchDirectory.names(ctx);
      return { appointment, mode: 'verified', clock: time, package: candidates[0], slots: (result.recordsets[0] || []).map((r) => slotView(r, branchNames)) };
    },

    async reschedule(ctx, user, appointmentId, { date, time }) {
      await requireOwnedAppointment(ctx, user, appointmentId);
      let result;
      try {
        // Một lời gọi duy nhất: SP hủy lịch cũ và đặt lịch mới trong cùng giao dịch.
        result = await call('usp_DoiLichPT', { MaLichCu: appointmentId, NgayTapMoi: date, GioMoi: time }, ctx);
      } catch (err) {
        throw mapBookingError(err);
      }
      ownership.delete(user.memberId);
      if (result.returnValue !== 0 || result.output.MaLichMoi == null) throw reject('reschedule');
      return { previousAppointmentId: appointmentId, appointmentId: result.output.MaLichMoi };
    },

    async getHistory(ctx, user) {
      const result = await call('usp_LichSuBuoiPT', { MaHV: user.memberId }, ctx);
      const time = await clock.now();
      const today = time.now.slice(0, 10);
      const earliest = addDays(today, -7);
      const sessions = (result.recordsets[0] || []).map((r) => ({
        id: r.MaLichHen,
        date: r.NgayTap,
        time: r.GioBatDau,
        branchName: r.TenCN,
        trainerName: r.HLV,
        status: r.TrangThai,
        cancelledBy: r.BenHuy ?? null,
        rating: r.DiemDanhGia ?? null,
        // Gợi ý hiển thị nút đánh giá; usp_DanhGiaBuoiPT quyết định cuối cùng.
        reviewHint: r.TrangThai === 'Đã hoàn thành' && r.DiemDanhGia == null && r.NgayTap >= earliest && r.NgayTap <= today,
      }));
      return { sessions, clock: time };
    },

    async review(ctx, user, appointmentId, { score, comment }) {
      let result;
      try {
        // usp_DanhGiaBuoiPT tự kiểm tra lịch thuộc @MaHV; @MaHV lấy từ session.
        result = await call('usp_DanhGiaBuoiPT', { MaLichHen: appointmentId, MaHV: user.memberId, Diem: score, NhanXet: comment || null }, ctx);
      } catch (err) {
        if (err instanceof SpError && err.category === 'constraint' && err.objectName === 'CK_LHPT_DanhGia') {
          throw rejected('Đánh giá không thỏa ràng buộc của hệ thống: điểm từ 1 đến 5, cho buổi đã hoàn thành, trong 7 ngày kể từ ngày tập.', { code: 547 });
        }
        throw err;
      }
      if (result.returnValue !== 0) throw reject('review');
      return { appointmentId, score };
    },

    async getCheckIns(ctx, user) {
      const result = await call('usp_LichSuCheckIn', { MaHV: user.memberId }, ctx);
      const visits = (result.recordsets[0] || []).map((r) => ({ enteredAt: r.ThoiGianVao, leftAt: r.ThoiGianRa ?? null, branchName: r.TenCN, zone: r.Khu }));
      return { visits, limit: 50 };
    },

    async getInvoices(ctx, user, { from, to, method }) {
      if (from > to) throw validationError('Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.');
      // @MaHV luôn lấy từ session. Truyền NULL sẽ khiến SP trả hóa đơn của mọi hội viên.
      const result = await call('usp_TraCuuHoaDon', { TuNgay: from, DenNgay: to, MaHV: user.memberId, PhuongThuc: method || null }, ctx);
      const rows = result.recordsets[0] || [];
      const branchNames = await branchDirectory.names(ctx);
      return {
        invoices: rows.map((r) => invoiceView(r, branchNames)),
        range: { from, to },
        limit: 100,
        // SP dùng TOP (100) và không trả tổng số: đủ 100 dòng nghĩa là có thể còn hóa đơn cũ hơn trong khoảng.
        mayHaveMore: rows.length >= 100,
      };
    },

    async getInvoiceDetail(ctx, user, invoiceId, issuedDate) {
      // Kiểm tra quyền sở hữu: hóa đơn phải xuất hiện khi tra cứu theo chính hội viên của session trong ngày lập.
      const owned = await call('usp_TraCuuHoaDon', { TuNgay: issuedDate, DenNgay: issuedDate, MaHV: user.memberId }, ctx);
      const header = (owned.recordsets[0] || []).find((r) => r.MaHD === invoiceId);
      if (!header) throw notFound('Không tìm thấy hóa đơn này trong các hóa đơn của bạn.');

      const detail = await call('usp_XemChiTietHoaDon', { MaHD: invoiceId }, ctx);
      const branchNames = await branchDirectory.names(ctx);
      const lines = (detail.recordsets[0] || []).map((l) => ({
        line: l.STT, kind: l.LoaiDong, name: l.Ten, unitPrice: Number(l.DonGia), quantity: l.SoLuong, amountPaid: Number(l.GiaTriThucTra),
      }));
      return {
        invoice: invoiceView(header, branchNames),
        lines,
        // Phép cộng trình bày trên các dòng đã trả về; không phải số liệu lấy thêm từ CSDL.
        listTotal: lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0),
      };
    },
  };
}

function invoiceView(row, branchNames) {
  const branchId = String(row.MaCN).trim();
  return {
    id: row.MaHD,
    issuedAt: row.ThoiDiemLap,
    branchId,
    branchName: branchNames.get(branchId) ?? null,
    discountRate: Number(row.TyLeGiamGia),
    total: Number(row.TongTienThanhToan),
    paymentMethod: row.PhuongThucThanhToan,
  };
}
