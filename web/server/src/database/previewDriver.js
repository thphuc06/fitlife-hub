import { SpError } from './errors.js';
import { addDays, naiveToMs, localNaiveNow, driverToDateString, driverToTimeString } from './serialize.js';
import { buildPreviewState, TIERS } from './fixtures/previewData.js';
import { createReportHandlers } from './fixtures/previewReports.js';

const HOUR = 3600000;
const pad2 = (n) => String(n).padStart(2, '0');
const result = (recordsets = [], returnValue = 0, output = {}) => ({ returnValue, recordsets, output });

/**
 * Adapter Preview Mode: trả dữ liệu minh họa theo đúng hình dạng result set của SP.
 * Chỉ mô phỏng các quy tắc đủ để kiểm tra giao diện và các trạng thái cơ bản.
 * Không thay thế việc kiểm thử Stored Procedure thật trên SQL Server.
 */
export function createPreviewDriver({ clock = () => localNaiveNow() } = {}) {
  const state = buildPreviewState(clock());

  const startMs = (a) => naiveToMs(`${a.NgayTap}T${a.GioBatDau}:00`);
  const bookedCount = (p) => state.appointments.filter((a) => a.MaHD === p.MaHD && a.STT === p.STT && a.TrangThai !== 'Đã hủy').length;
  const findPackage = (MaHD, STT) => state.packages.find((p) => p.MaHD === MaHD && p.STT === STT);

  function slotAllowed(p, NgayTap, GioBatDau, now) {
    if (!p?.pt) return false;
    const trainer = state.trainers[p.pt.MaHLV];
    const hour = Number(GioBatDau.slice(0, 2));
    if (GioBatDau.slice(3, 5) !== '00' || hour < trainer.from || hour >= trainer.from + 8) return false;
    if (new Date(naiveToMs(NgayTap)).getUTCDay() === trainer.dayOff) return false;
    if (NgayTap < p.NgayBatDau || NgayTap > p.NgayHetHan) return false;
    const start = naiveToMs(`${NgayTap}T${GioBatDau}:00`);
    const nowMs = naiveToMs(now);
    if (start < nowMs + 2 * HOUR || start > nowMs + 14 * 24 * HOUR) return false;
    if (state.appointments.some((a) => a.MaHLV === p.pt.MaHLV && a.NgayTap === NgayTap && a.GioBatDau === GioBatDau && a.GiuChoHLV === 1)) return false;
    if (state.appointments.some((a) => a.MaHV === p.MaHV && a.NgayTap === NgayTap && a.GioBatDau === GioBatDau && a.TrangThai !== 'Đã hủy')) return false;
    return true;
  }

  function book(MaHD, STT, MaHV, NgayTap, GioBatDau, now) {
    const p = findPackage(MaHD, STT);
    if (!p?.pt || p.MaHV !== MaHV) return null;
    const hasBase = state.packages.some((b) => b.MaHV === MaHV && b.LoaiGoi === p.pt.ChuyenMon && NgayTap >= b.NgayBatDau && NgayTap <= b.NgayHetHan);
    if (!hasBase || bookedCount(p) >= p.pt.TongSoBuoi || !slotAllowed(p, NgayTap, GioBatDau, now)) return null;
    const appointment = {
      MaLichHen: state.nextId(), MaHD, STT, MaHV, MaHLV: p.pt.MaHLV, MaCN: state.trainers[p.pt.MaHLV].MaCN,
      NgayTap, GioBatDau, TrangThai: 'Đã đặt', BenHuy: null, GiuChoHLV: 1, DiemDanhGia: null, NhanXet: null,
    };
    state.appointments.push(appointment);
    return appointment;
  }

  function cancel(MaLichHen, BenHuy, now) {
    const a = state.appointments.find((x) => x.MaLichHen === MaLichHen);
    if (!a || a.TrangThai !== 'Đã đặt') return false;
    const nowMs = naiveToMs(now);
    const allowed = (BenHuy === 'Hội viên' && nowMs <= startMs(a) - 12 * HOUR) || (BenHuy === 'HLV' && nowMs < startMs(a)) || BenHuy === 'Hệ thống';
    if (!allowed) return false;
    Object.assign(a, { TrangThai: 'Đã hủy', BenHuy, ThoiDiemHuy: now, GiuChoHLV: BenHuy === 'HLV' ? 1 : 0 });
    return true;
  }

  const handlers = {
    usp_XemHangVaGoi({ MaHV }) {
      const m = state.members[MaHV];
      if (!m) return result([[], []]);
      const today = clock().slice(0, 10);
      const next = TIERS.find((t) => t.Nguong > m.TongChiTieu12Thang) ?? null;
      const member = [{
        MaHV, HoTen: m.HoTen, TenHang: m.TenHang, DiemLoyaltyHienCo: m.DiemLoyaltyHienCo, TongChiTieu12Thang: m.TongChiTieu12Thang,
        HangKeTiep: next ? next.TenHang : null, CanChiTieuThem: next ? next.Nguong - m.TongChiTieu12Thang : null,
      }];
      const rows = state.packages
        .filter((p) => p.MaHV === MaHV && p.NgayHetHan >= today)
        .sort((a, b) => a.NgayHetHan.localeCompare(b.NgayHetHan))
        .map((p) => ({ MaHD: p.MaHD, STT: p.STT, TenGoi: p.TenGoi, LoaiGoi: p.LoaiGoi, NgayBatDau: p.NgayBatDau, NgayHetHan: p.NgayHetHan, SoBuoiConLai: p.pt ? p.pt.TongSoBuoi - bookedCount(p) : null }));
      return result([member, rows]);
    },

    usp_LichPTSapToi({ MaHV }) {
      const today = clock().slice(0, 10);
      const rows = state.appointments
        .filter((a) => a.MaHV === MaHV && a.TrangThai === 'Đã đặt' && a.NgayTap >= today)
        .sort((a, b) => startMs(a) - startMs(b))
        .map((a) => ({ MaLichHen: a.MaLichHen, NgayTap: a.NgayTap, GioBatDau: a.GioBatDau, TenCN: state.branchName(a.MaCN), HLV: state.trainers[a.MaHLV].HoTen, TrangThai: a.TrangThai }));
      return result([rows]);
    },

    usp_LichSuBuoiPT({ MaHV }) {
      const rows = state.appointments
        .filter((a) => a.MaHV === MaHV && a.TrangThai !== 'Đã đặt')
        .sort((a, b) => startMs(b) - startMs(a))
        .map((a) => ({ MaLichHen: a.MaLichHen, NgayTap: a.NgayTap, GioBatDau: a.GioBatDau, TenCN: state.branchName(a.MaCN), HLV: state.trainers[a.MaHLV].HoTen, TrangThai: a.TrangThai, BenHuy: a.BenHuy, DiemDanhGia: a.DiemDanhGia }));
      return result([rows]);
    },

    usp_LichSuCheckIn({ MaHV }) {
      const rows = state.checkIns
        .filter((c) => c.MaHV === MaHV)
        .sort((a, b) => b.ThoiGianVao.localeCompare(a.ThoiGianVao))
        .slice(0, 50)
        .map((c) => ({ ThoiGianVao: c.ThoiGianVao, ThoiGianRa: c.ThoiGianRa, TenCN: state.branchName(c.MaCN), Khu: c.Khu }));
      return result([rows]);
    },

    usp_TraCuuHoaDon({ TuNgay, DenNgay, MaHV, MaCN, MaNV, PhuongThuc }) {
      const rows = state.invoices
        .filter((inv) => inv.ThoiDiemLap.slice(0, 10) >= TuNgay && inv.ThoiDiemLap.slice(0, 10) <= DenNgay)
        .filter((inv) => (MaHV == null || inv.MaHV === MaHV) && (MaCN == null || inv.MaCN === MaCN) && (MaNV == null || inv.MaNV === MaNV) && (PhuongThuc == null || inv.PhuongThucThanhToan === PhuongThuc))
        .sort((a, b) => b.ThoiDiemLap.localeCompare(a.ThoiDiemLap))
        .slice(0, 100)
        .map(({ lines, ...header }) => header);
      return result([rows]);
    },

    usp_XemChiTietHoaDon({ MaHD }) {
      const inv = state.invoices.find((x) => x.MaHD === MaHD);
      return result([inv ? inv.lines.map((l) => ({ ...l })) : []]);
    },

    usp_XemSuatTrong({ MaHD, STT }) {
      const p = findPackage(MaHD, STT);
      if (!p?.pt) return result([[]]);
      const now = clock();
      const trainer = state.trainers[p.pt.MaHLV];
      const rows = [];
      for (let offset = 0; offset <= 14; offset += 1) {
        const NgayTap = addDays(now.slice(0, 10), offset);
        for (let hour = trainer.from; hour < trainer.from + 8; hour += 1) {
          const GioBatDau = `${pad2(hour)}:00`;
          if (slotAllowed(p, NgayTap, GioBatDau, now)) rows.push({ NgayTap, GioBatDau, GioKetThuc: `${pad2(hour + 1)}:00`, MaCN: trainer.MaCN });
        }
      }
      return result([rows]);
    },

    usp_DatLichPT({ MaHD, STT, MaHV, NgayTap, GioBatDau }) {
      const created = book(MaHD, STT, MaHV, NgayTap, GioBatDau, clock());
      return result([], created ? 0 : 1, { MaLichHen: created ? created.MaLichHen : null });
    },

    usp_HuyLichPT({ MaLichHen, BenHuy }) {
      return result([], cancel(MaLichHen, BenHuy, clock()) ? 0 : 1);
    },

    usp_DoiLichPT({ MaLichCu, NgayTapMoi, GioMoi }) {
      const old = state.appointments.find((a) => a.MaLichHen === MaLichCu);
      if (!old) return result([], 1, { MaLichMoi: null });
      const snapshot = { ...old };
      const now = clock();
      if (!cancel(MaLichCu, 'Hội viên', now)) return result([], 1, { MaLichMoi: null });
      const created = book(snapshot.MaHD, snapshot.STT, snapshot.MaHV, NgayTapMoi, GioMoi, now);
      if (!created) {
        Object.assign(old, snapshot); // ROLLBACK: giữ nguyên lịch cũ
        return result([], 1, { MaLichMoi: null });
      }
      return result([], 0, { MaLichMoi: created.MaLichHen });
    },

    usp_DanhGiaBuoiPT({ MaLichHen, MaHV, Diem, NhanXet }) {
      if (Diem < 1 || Diem > 5) {
        throw Object.assign(new Error('The UPDATE statement conflicted with the CHECK constraint "CK_LHPT_DanhGia". The conflict occurred in database "FitLifeHub", table "dbo.LICH_HEN_PT".'), { number: 547, code: 'EREQUEST' });
      }
      const today = clock().slice(0, 10);
      const a = state.appointments.find((x) => x.MaLichHen === MaLichHen && x.MaHV === MaHV);
      if (!a || a.TrangThai !== 'Đã hoàn thành' || a.DiemDanhGia != null || a.NgayTap < addDays(today, -7) || a.NgayTap > today) return result([], 1);
      Object.assign(a, { DiemDanhGia: Diem, NhanXet: NhanXet ?? null });
      return result([], 0);
    },

    usp_LichDayHLV({ MaHLV, Ngay }) {
      const rows = state.appointments
        .filter((a) => a.MaHLV === MaHLV && a.NgayTap === Ngay && a.GiuChoHLV === 1 && a.TrangThai !== 'Đã hủy')
        .sort((a, b) => a.GioBatDau.localeCompare(b.GioBatDau))
        .map((a) => ({ MaLichHen: a.MaLichHen, NgayTap: a.NgayTap, GioBatDau: a.GioBatDau, GioKetThuc: `${pad2(Number(a.GioBatDau.slice(0, 2)) + 1)}:00`, MaCN: a.MaCN, MaHV: a.MaHV, HoTen: state.members[a.MaHV].HoTen, TrangThai: a.TrangThai }));
      return result([rows]);
    },

    usp_GhiKetQuaBuoiPT({ MaLichHen, MaHLV, TrangThaiMoi }) {
      const a = state.appointments.find((x) => x.MaLichHen === MaLichHen && x.MaHLV === MaHLV && x.TrangThai === 'Đã đặt');
      if (!a) return result([], 1);
      const nowMs = naiveToMs(clock());
      const start = startMs(a);
      const end = start + HOUR;
      const dayStart = naiveToMs(a.NgayTap);
      let ok = false;
      if (TrangThaiMoi === 'Đã hoàn thành') {
        ok = nowMs >= start && state.checkIns.some((c) => c.MaHV === a.MaHV && c.MaCN === a.MaCN
          && naiveToMs(c.ThoiGianVao) >= dayStart && naiveToMs(c.ThoiGianVao) <= start + 15 * 60000
          && (c.ThoiGianRa == null || naiveToMs(c.ThoiGianRa) >= end));
      } else if (TrangThaiMoi === 'Vắng mặt') {
        ok = nowMs >= start + 15 * 60000;
      }
      if (!ok) return result([], 1);
      a.TrangThai = TrangThaiMoi;
      return result([], 0);
    },

    usp_CheckIn({ MaHV, MaCua }) {
      const today = clock().slice(0, 10);
      const gate = state.gates.find((g) => g.MaCua === String(MaCua).trim() && g.TrangThaiHoatDong === 'Hoạt động');
      const entitled = gate && state.packages.some((p) => p.MaHV === MaHV && p.LoaiGoi === gate.Khu && today >= p.NgayBatDau && today <= p.NgayHetHan);
      if (!entitled) return result([], 1);
      state.checkIns.push({ MaHV, MaCN: gate.MaCN, Khu: gate.Khu, ThoiGianVao: clock(), ThoiGianRa: null });
      return result([], 0);
    },

    usp_CheckOut({ MaHV }) {
      const now = clock();
      const open = state.checkIns.filter((c) => c.MaHV === MaHV && c.ThoiGianRa == null && c.ThoiGianVao < now).sort((a, b) => b.ThoiGianVao.localeCompare(a.ThoiGianVao))[0];
      if (!open) return result([], 1);
      open.ThoiGianRa = now;
      return result([], 0);
    },

    ...createReportHandlers(state, clock),
  };

  return {
    source: 'fixture',
    state,

    async execute(name, spec, params) {
      const handler = handlers[name];
      if (!handler) throw new SpError({ category: 'preview_unsupported', sp: name, internalMessage: `preview has no fixture for ${name}` });
      const args = {};
      for (const p of spec.params) {
        if (p.output) continue;
        const value = params[p.name];
        if (p.sql === 'Date') args[p.name] = driverToDateString(value);
        else if (p.sql === 'Time') args[p.name] = driverToTimeString(value);
        else args[p.name] = value;
      }
      return handler(args);
    },

    async serverClock() {
      return { now: clock(), tzOffset: null };
    },

    async close() {},
  };
}
