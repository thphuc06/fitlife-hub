/**
 * Các lời gọi Stored Procedure CHỈ ĐỌC dùng để kiểm tra một cơ sở dữ liệu (npm run db:check, npm run test:integration).
 * Không có lời gọi ghi nào ở đây và không có truy vấn trực tiếp vào bảng nghiệp vụ.
 *
 * "Hình dạng mong đợi" của từng result set không được chép tay: nó được lấy từ adapter Preview, tức đúng hình dạng mà
 * giao diện đã được phát triển và kiểm thử. Nhờ vậy một cột bị đổi tên hoặc bị thiếu ở SQL Server sẽ lộ ra ngay.
 */
import { createGateway } from '../../src/database/gateway.js';
import { createPreviewDriver } from '../../src/database/previewDriver.js';
import { PROCEDURES } from '../../src/database/procedures.js';

const pad = (n) => String(n).padStart(2, '0');
const shiftDate = (date, days) => {
  const d = new Date(`${date}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + days);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
};

/**
 * Danh sách lời gọi đọc. `now` là chuỗi không múi giờ YYYY-MM-DDTHH:mm:ss (đồng hồ của cơ sở dữ liệu).
 * `ids`: { branchId, memberId, trainerId, package: { MaHD, STT }, invoiceId }; mục nào thiếu thì lời gọi tương ứng bị bỏ qua.
 */
export function readProbes(now, ids = {}) {
  const today = now.slice(0, 10);
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  const probes = [
    { sp: 'usp_PhanBoHang', params: {} },
    { sp: 'usp_GoiDoanhThuCao', params: {} },
    { sp: 'usp_NhacGiaHan', params: {} },
    { sp: 'usp_SoSanhDoanhThu', params: { Nam: year, ThangTu: 1, ThangDen: month } },
    { sp: 'usp_HoaHongPT', params: { Nam: year, Thang: month } },
    { sp: 'usp_HieuSuatHLV', params: { Nam: year, Thang: month } },
    { sp: 'usp_BaoCaoDieuChuyen', params: { Nam: year, Thang: month } },
  ];
  if (ids.branchId) {
    probes.push(
      { sp: 'usp_DoanhThuChiNhanh', params: { MaCN: ids.branchId, Nam: year } },
      { sp: 'usp_TyLeLapDay', params: { MaCN: ids.branchId, Ngay: shiftDate(today, -1) } },
      { sp: 'usp_CheckInTrongNgay', params: { MaCN: ids.branchId, Ngay: shiftDate(today, -1) } },
      { sp: 'usp_BaoCaoTonKho', params: { MaCN: ids.branchId } },
      { sp: 'usp_SanPhamBanChay', params: { MaCN: ids.branchId, Tu: shiftDate(today, -30), Den: shiftDate(today, 1) } },
    );
  }
  if (ids.memberId) {
    probes.push(
      { sp: 'usp_XemHangVaGoi', params: { MaHV: ids.memberId } },
      { sp: 'usp_LichPTSapToi', params: { MaHV: ids.memberId } },
      { sp: 'usp_LichSuBuoiPT', params: { MaHV: ids.memberId } },
      { sp: 'usp_LichSuCheckIn', params: { MaHV: ids.memberId } },
      { sp: 'usp_TraCuuHoaDon', params: { TuNgay: shiftDate(today, -365), DenNgay: today, MaHV: ids.memberId } },
    );
  }
  if (ids.package) probes.push({ sp: 'usp_XemSuatTrong', params: { MaHD: ids.package.MaHD, STT: ids.package.STT } });
  if (ids.invoiceId) probes.push({ sp: 'usp_XemChiTietHoaDon', params: { MaHD: ids.invoiceId } });
  if (ids.trainerId) probes.push({ sp: 'usp_LichDayHLV', params: { MaHLV: ids.trainerId, Ngay: today } });
  for (const probe of probes) {
    if (PROCEDURES[probe.sp]?.kind !== 'read') throw new Error(`${probe.sp} không phải Stored Procedure đọc`);
  }
  return probes;
}

/** Danh tính có sẵn trong dữ liệu minh họa, đủ để mọi lời gọi đọc trả ít nhất một dòng. */
const PREVIEW_NOW = '2026-12-09T10:00:00';
const PREVIEW_IDS = { branchId: 'CN01', memberId: 1001, trainerId: 'NV0003' };

/**
 * Hình dạng mong đợi: Map(sp -> mảng tên cột của từng result set; null nếu Preview không có dòng nào để suy ra).
 */
export async function expectedShapes() {
  const { call } = createGateway({ driver: createPreviewDriver({ clock: () => PREVIEW_NOW }) });
  const overview = await call('usp_XemHangVaGoi', { MaHV: PREVIEW_IDS.memberId });
  const pt = overview.recordsets[1].find((p) => p.SoBuoiConLai != null && p.SoBuoiConLai > 0) ?? null;
  const invoices = await call('usp_TraCuuHoaDon', { TuNgay: '2025-01-01', DenNgay: '2026-12-09', MaHV: PREVIEW_IDS.memberId });
  const ids = { ...PREVIEW_IDS, package: pt ? { MaHD: pt.MaHD, STT: pt.STT } : null, invoiceId: invoices.recordsets[0][0]?.MaHD ?? null };
  const shapes = new Map();
  for (const probe of readProbes(PREVIEW_NOW, ids)) {
    const params = probe.sp === 'usp_BaoCaoDieuChuyen' ? { Nam: 2026, Thang: 6 } : probe.params; // tháng có điều chuyển trong dữ liệu minh họa
    const result = await call(probe.sp, params);
    shapes.set(probe.sp, result.columns);
  }
  return shapes;
}

/** So tên cột thực tế với mong đợi. Trả { missing, extra } cho từng result set; null khi không so được. */
export function compareShape(expected, actual) {
  if (!expected) return [];
  return expected.map((columns, index) => {
    const got = actual?.[index];
    if (!columns) return { index, verdict: 'unknown_expected' };
    if (got === undefined) return { index, verdict: 'missing_result_set', missing: columns, extra: [] };
    if (got === null) return { index, verdict: 'no_rows_no_metadata' };
    const missing = columns.filter((c) => !got.includes(c));
    const extra = got.filter((c) => !columns.includes(c));
    return { index, verdict: missing.length ? 'missing_columns' : 'ok', missing, extra };
  });
}
