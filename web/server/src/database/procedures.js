/**
 * Danh mục Stored Procedure mà backend được phép gọi (allowlist).
 * Nguồn: sql/06_procedures.sql tại commit 4f9237a — 24 SP bắt buộc và 3 SP hỗ trợ đã duyệt.
 * Gateway từ chối mọi tên không có trong danh mục này. Không có đường nào để client truyền tên SP.
 *
 * Mỗi tham số: { name, sql, length?, scale?, optional?, output? }.
 * Mỗi result set khai báo các cột ngày giờ để gateway chuyển về chuỗi không múi giờ.
 */

const int = (name, extra = {}) => ({ name, sql: 'Int', ...extra });
const tinyInt = (name, extra = {}) => ({ name, sql: 'TinyInt', ...extra });
const smallInt = (name, extra = {}) => ({ name, sql: 'SmallInt', ...extra });
const char = (name, length, extra = {}) => ({ name, sql: 'Char', length, ...extra });
const nvarchar = (name, length, extra = {}) => ({ name, sql: 'NVarChar', length, ...extra });
const date = (name, extra = {}) => ({ name, sql: 'Date', ...extra });
const time = (name, extra = {}) => ({ name, sql: 'Time', scale: 0, ...extra });

const rs = (name, cols = {}) => ({ name, dates: cols.dates || [], times: cols.times || [], datetimes: cols.datetimes || [] });

export const PROCEDURES = Object.freeze({
  /* ---------- Hội viên: đọc ---------- */
  usp_XemHangVaGoi: {
    kind: 'read', group: 'member',
    params: [int('MaHV')],
    resultSets: [rs('HoiVien'), rs('GoiConHan', { dates: ['NgayBatDau', 'NgayHetHan'] })],
  },
  usp_LichPTSapToi: {
    kind: 'read', group: 'member',
    params: [int('MaHV')],
    resultSets: [rs('LichSapToi', { dates: ['NgayTap'], times: ['GioBatDau'] })],
  },
  usp_LichSuBuoiPT: {
    kind: 'read', group: 'member',
    params: [int('MaHV')],
    resultSets: [rs('LichSu', { dates: ['NgayTap'], times: ['GioBatDau'] })],
  },
  usp_LichSuCheckIn: {
    kind: 'read', group: 'member',
    params: [int('MaHV')],
    resultSets: [rs('LuotCheckIn', { datetimes: ['ThoiGianVao', 'ThoiGianRa'] })],
  },
  usp_TraCuuHoaDon: {
    kind: 'read', group: 'member',
    params: [
      date('TuNgay'), date('DenNgay'),
      int('MaHV', { optional: true }), char('MaCN', 4, { optional: true }),
      char('MaNV', 6, { optional: true }), nvarchar('PhuongThuc', 10, { optional: true }),
    ],
    resultSets: [rs('HoaDon', { datetimes: ['ThoiDiemLap'] })],
  },
  usp_XemChiTietHoaDon: {
    kind: 'read', group: 'member-support',
    params: [int('MaHD')],
    resultSets: [rs('DongHoaDon')],
  },
  usp_XemSuatTrong: {
    kind: 'read', group: 'member',
    params: [int('MaHD'), tinyInt('STT')],
    resultSets: [rs('SuatTrong', { dates: ['NgayTap'], times: ['GioBatDau', 'GioKetThuc'] })],
  },

  /* ---------- Hội viên: ghi (RETURN 0 = thành công, 1 = bị từ chối) ---------- */
  usp_DatLichPT: {
    kind: 'write', group: 'member',
    params: [int('MaHD'), tinyInt('STT'), int('MaHV'), date('NgayTap'), time('GioBatDau'), int('MaLichHen', { output: true })],
    resultSets: [],
  },
  usp_HuyLichPT: {
    kind: 'write', group: 'member',
    params: [int('MaLichHen'), nvarchar('BenHuy', 10)],
    resultSets: [],
  },
  usp_DoiLichPT: {
    kind: 'write', group: 'member',
    params: [int('MaLichCu'), date('NgayTapMoi'), time('GioMoi'), int('MaLichMoi', { output: true })],
    resultSets: [],
  },
  usp_DanhGiaBuoiPT: {
    kind: 'write', group: 'member',
    params: [int('MaLichHen'), int('MaHV'), tinyInt('Diem'), nvarchar('NhanXet', 500, { optional: true })],
    resultSets: [],
  },

  /* ---------- Huấn luyện viên ---------- */
  usp_LichDayHLV: {
    kind: 'read', group: 'trainer',
    params: [char('MaHLV', 6), date('Ngay')],
    resultSets: [rs('LichDay', { dates: ['NgayTap'], times: ['GioBatDau', 'GioKetThuc'] })],
  },
  usp_GhiKetQuaBuoiPT: {
    kind: 'write', group: 'trainer',
    params: [int('MaLichHen'), char('MaHLV', 6), nvarchar('TrangThaiMoi', 30)],
    resultSets: [],
  },

  /* ---------- Quản lý (đều là SP đọc) ---------- */
  usp_CheckInTrongNgay: { kind: 'read', group: 'management', params: [char('MaCN', 4), date('Ngay')], resultSets: [rs('CheckInTheoGio')] },
  usp_TyLeLapDay: { kind: 'read', group: 'management', params: [char('MaCN', 4), date('Ngay')], resultSets: [rs('LapDayTheoGio')] },
  usp_DoanhThuChiNhanh: { kind: 'read', group: 'management', params: [char('MaCN', 4), smallInt('Nam')], resultSets: [rs('DoanhThu')] },
  usp_SoSanhDoanhThu: { kind: 'read', group: 'management', params: [smallInt('Nam'), tinyInt('ThangTu'), tinyInt('ThangDen')], resultSets: [rs('SoSanh')] },
  usp_SanPhamBanChay: { kind: 'read', group: 'management', params: [char('MaCN', 4), date('Tu'), date('Den')], resultSets: [rs('SanPham')] },
  usp_GoiDoanhThuCao: { kind: 'read', group: 'management', params: [], resultSets: [rs('Goi')] },
  usp_PhanBoHang: { kind: 'read', group: 'management', params: [], resultSets: [rs('Hang')] },
  usp_BaoCaoTonKho: { kind: 'read', group: 'management', params: [char('MaCN', 4)], resultSets: [rs('TonKho')] },
  usp_HoaHongPT: { kind: 'read', group: 'management', params: [smallInt('Nam'), tinyInt('Thang')], resultSets: [rs('HoaHong')] },
  usp_HieuSuatHLV: { kind: 'read', group: 'management', params: [smallInt('Nam'), tinyInt('Thang')], resultSets: [rs('HieuSuat')] },
  usp_NhacGiaHan: { kind: 'read', group: 'management', params: [], resultSets: [rs('SapHetHan', { dates: ['NgayHetHan'] }), rs('LauChuaQuayLai')] },
  usp_BaoCaoDieuChuyen: { kind: 'read', group: 'management', params: [smallInt('Nam'), tinyInt('Thang')], resultSets: [rs('DieuChuyen', { dates: ['NgayHieuLuc'] })] },

  /* ---------- Hỗ trợ demo học thuật (Batch B: Mô phỏng cửa kiểm soát) ---------- */
  usp_CheckIn: { kind: 'write', group: 'demo-gate', params: [int('MaHV'), char('MaCua', 6)], resultSets: [] },
  usp_CheckOut: { kind: 'write', group: 'demo-gate', params: [int('MaHV')], resultSets: [] },
});

export const PROCEDURE_NAMES = Object.freeze(Object.keys(PROCEDURES));
