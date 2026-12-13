import { rejected, notFound } from '../http/errors.js';
import { SpError } from '../database/errors.js';
import { addDays, naiveToMs } from '../database/serialize.js';

const RESULT_LABEL = { completed: 'Đã hoàn thành', absent: 'Vắng mặt' };

/**
 * Thông điệp khi usp_GhiKetQuaBuoiPT trả RETURN 1. SP không cho biết điều kiện nào không thỏa,
 * nên thông điệp liệt kê các điều kiện của đúng hành động vừa gửi, không khẳng định một nguyên nhân.
 */
const REJECTIONS = {
  completed: {
    message: 'Chưa ghi được Đã hoàn thành. Hệ thống không trả về lý do cụ thể.',
    conditions: [
      'Buổi tập thuộc lịch dạy của bạn và đang ở trạng thái Đã đặt',
      'Đã tới giờ bắt đầu của buổi tập',
      'Hội viên có lượt check-in tại đúng chi nhánh trong ngày tập, giờ vào không muộn hơn 15 phút sau giờ bắt đầu',
      'Lượt check-in đó chưa có giờ ra, hoặc giờ ra không sớm hơn giờ kết thúc buổi tập',
    ],
    nextStep: 'Tải lại lịch dạy. Nếu hội viên không đến, ghi Vắng mặt sau giờ bắt đầu 15 phút.',
  },
  absent: {
    message: 'Chưa ghi được Vắng mặt. Hệ thống không trả về lý do cụ thể.',
    conditions: ['Buổi tập thuộc lịch dạy của bạn và đang ở trạng thái Đã đặt', 'Đã qua giờ bắt đầu ít nhất 15 phút'],
    nextStep: 'Tải lại lịch dạy rồi thử lại sau thời điểm cho phép.',
  },
};

export function createTrainerService({ call, clock, branchDirectory, onCancellation = () => {} }) {
  function sessionView(row, now, branchNames) {
    const startsAt = `${row.NgayTap}T${row.GioBatDau}:00`;
    const minutesSinceStart = (naiveToMs(now) - naiveToMs(startsAt)) / 60000;
    const booked = row.TrangThai === 'Đã đặt';
    const branchId = String(row.MaCN).trim();
    return {
      id: row.MaLichHen,
      date: row.NgayTap,
      startTime: row.GioBatDau,
      endTime: row.GioKetThuc,
      branchId,
      branchName: branchNames.get(branchId) ?? null,
      memberId: row.MaHV,
      memberName: row.HoTen,
      status: row.TrangThai,
      // Gợi ý tính từ đồng hồ; usp_GhiKetQuaBuoiPT mới là nơi quyết định (kể cả điều kiện check-in mà HLV không xem được).
      hint: { awaitingResult: booked, started: minutesSinceStart >= 0, absentWindowOpen: minutesSinceStart >= 15, canCancel: booked && minutesSinceStart < 0, lateCancellation: booked && minutesSinceStart < 0 && minutesSinceStart > -720 },
    };
  }

  async function loadDay(ctx, user, date, now, branchNames) {
    // usp_LichDayHLV chỉ nhận một ngày; @MaHLV luôn lấy từ phiên.
    const result = await call('usp_LichDayHLV', { MaHLV: user.employeeId, Ngay: date }, ctx);
    return (result.recordsets[0] || []).map((row) => sessionView(row, now, branchNames));
  }

  return {
    async getDay(ctx, user, date) {
      const time = await clock.now();
      const day = date || time.now.slice(0, 10);
      const branchNames = await branchDirectory.names(ctx);
      return { date: day, sessions: await loadDay(ctx, user, day, time.now, branchNames), clock: time };
    },

    /**
     * Bảy ngày liên tiếp bắt đầu từ `start`. SP không hỗ trợ khoảng ngày nên backend gọi tuần tự 7 lần
     * trong một request (Inspector hiển thị đủ 7 lời gọi). Một ngày lỗi không làm mất các ngày khác;
     * nếu cả 7 ngày đều lỗi thì trả lỗi của ngày đầu tiên.
     */
    async getWeek(ctx, user, start) {
      const time = await clock.now();
      const branchNames = await branchDirectory.names(ctx);
      const days = [];
      let firstError = null;
      for (let i = 0; i < 7; i += 1) {
        const date = addDays(start, i);
        try {
          days.push({ date, sessions: await loadDay(ctx, user, date, time.now, branchNames), failed: false });
        } catch (err) {
          if (!(err instanceof SpError)) throw err;
          firstError = firstError ?? err;
          days.push({ date, sessions: [], failed: true });
        }
      }
      if (firstError && days.every((d) => d.failed)) throw firstError;
      return { start, end: addDays(start, 6), days, spCalls: 7, clock: time };
    },

    /** Thu nhập từ PT: chỉ trả dòng của HLV trong phiên, không đưa dữ liệu của người khác xuống client. */
    async getEarnings(ctx, user, { year, month }) {
      const employeeId = String(user.employeeId).trim();
      const result = await call('usp_HoaHongPT', { Nam: year, Thang: month }, ctx);
      const owned = (result.recordsets[0] || []).filter((r) => String(r.MaHLV).trim() === employeeId);
      const names = owned.length ? await branchDirectory.names(ctx) : new Map();
      const rows = owned.map((r) => {
        const branchId = String(r.MaCN).trim();
        return { branchId, branchName: names.get(branchId) ?? null, completedSessions: Number(r.SoBuoiHoanThanh), commission: Number(r.HoaHong) };
      });
      return { year, month, rows, totals: {
        completedSessions: rows.reduce((s, r) => s + r.completedSessions, 0),
        commission: rows.reduce((s, r) => s + Math.round(r.commission * 100), 0) / 100,
      } };
    },

    async cancel(ctx, user, appointmentId, date) {
      // SP hủy không nhận mã HLV; đọc lịch chính chủ theo ngày ngay trước khi ghi.
      const owned = await call('usp_LichDayHLV', { MaHLV: user.employeeId, Ngay: date }, ctx);
      const row = (owned.recordsets[0] || []).find((r) => r.MaLichHen === appointmentId && r.NgayTap === date);
      if (!row) throw notFound('Không tìm thấy lịch hẹn này trong lịch dạy của bạn.');
      if (row.TrangThai !== 'Đã đặt') throw rejected('Chỉ có thể hủy buổi tập đang ở trạng thái Đã đặt.');
      // Không chặn theo đồng hồ backend: SQL Server quyết định thời điểm hợp lệ.
      const outcome = await call('usp_HuyLichPT', { MaLichHen: appointmentId, BenHuy: 'HLV' }, ctx);
      if (outcome.returnValue !== 0) throw rejected('Không thể hủy lịch này. Hãy kiểm tra trạng thái và giờ bắt đầu của buổi tập.', {
        conditions: ['Lịch đang ở trạng thái Đã đặt', 'Chưa đến giờ bắt đầu buổi tập'],
        nextStep: 'Tải lại lịch dạy để xem thông tin mới nhất.',
      });
      onCancellation(row.MaHV);
      return { appointmentId, status: 'Đã hủy' };
    },

    async recordResult(ctx, user, appointmentId, result) {
      // SP tự kiểm tra lịch thuộc @MaHLV; @MaHLV lấy từ phiên nên HLV không ghi được lịch của người khác.
      const outcome = await call('usp_GhiKetQuaBuoiPT', { MaLichHen: appointmentId, MaHLV: user.employeeId, TrangThaiMoi: RESULT_LABEL[result] }, ctx);
      if (outcome.returnValue !== 0) {
        const r = REJECTIONS[result];
        throw rejected(r.message, { conditions: r.conditions, nextStep: r.nextStep });
      }
      return { appointmentId, status: RESULT_LABEL[result] };
    },
  };
}
