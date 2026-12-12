import { addDays, naiveToMs } from '../serialize.js';

/**
 * Dữ liệu minh họa cho 12 báo cáo quản lý ở Preview Mode. KHÔNG phải số liệu của cơ sở dữ liệu FitLifeHub.
 * Số được sinh bằng hàm băm cố định theo tham số, nên cùng tham số luôn cho cùng kết quả.
 * Hình dạng result set bám theo sql/06_procedures.sql; quy tắc chỉ được mô phỏng ở mức đủ để xem giao diện.
 */
const pad2 = (n) => String(n).padStart(2, '0');
const result = (recordsets = [], returnValue = 0, output = {}) => ({ returnValue, recordsets, output });

function rnd(key) {
  let h = 2166136261;
  for (const ch of String(key)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 10000) / 10000;
}

const FAMILY = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Huỳnh', 'Phan', 'Vũ', 'Võ', 'Đặng', 'Bùi', 'Đỗ'];
const MIDDLE = ['Văn', 'Thị', 'Minh', 'Ngọc', 'Quốc', 'Thanh', 'Gia', 'Hữu'];
const GIVEN = ['An', 'Bình', 'Châu', 'Dũng', 'Giang', 'Hà', 'Khoa', 'Linh', 'My', 'Nam', 'Oanh', 'Phong', 'Quân', 'Sơn', 'Trang', 'Uyên', 'Vy', 'Yến'];
const personName = (n) => `${FAMILY[n % FAMILY.length]} ${MIDDLE[(n * 7) % MIDDLE.length]} ${GIVEN[(n * 13) % GIVEN.length]}`;

const PRODUCTS = [
  ['SP001', 'Nước uống thể thao', 20000], ['SP002', 'Nước suối 500 ml', 10000], ['SP003', 'Thanh protein', 45000], ['SP004', 'Whey protein 1 kg', 690000],
  ['SP005', 'Khăn tập', 85000], ['SP006', 'Găng tay tập', 165000], ['SP007', 'Bình lắc', 120000], ['SP008', 'Áo thun tập', 260000],
  ['SP009', 'Thảm yoga', 420000], ['SP010', 'Dây kháng lực', 150000], ['SP011', 'Băng quấn cổ tay', 95000], ['SP012', 'BCAA 300 g', 480000],
  ['SP013', 'Tất thể thao', 60000], ['SP014', 'Túi tập', 350000], ['SP015', 'Creatine 300 g', 390000], ['SP016', 'Con lăn massage', 280000],
  ['SP017', 'Đai lưng tập', 520000], ['SP018', 'Bột điện giải', 180000],
];

const TOP_PACKAGES = [
  ['G012', 'Gym 12 tháng', 'Gym', 1284, 7447200000], ['P030', 'PT Gym 30 buổi', 'PT 1-1', 412, 4449600000], ['G006', 'Gym 6 tháng', 'Gym', 1105, 3536000000],
  ['Y012', 'Yoga 12 tháng', 'Yoga', 366, 2525400000], ['P010', 'PT Gym 10 buổi', 'PT 1-1', 498, 1992000000],
];

export function createReportHandlers(state, clock) {
  const today = () => clock().slice(0, 10);
  const nowHour = () => Number(clock().slice(11, 13));
  const hasBranch = (MaCN) => state.branches.some((b) => b.MaCN === MaCN);

  /** Tháng có số liệu: năm hiện tại tới tháng hiện tại, và trọn năm trước. */
  function monthAvailable(Nam, Thang) {
    const y = Number(today().slice(0, 4)); const m = Number(today().slice(5, 7));
    return (Nam === y && Thang <= m) || Nam === y - 1;
  }
  function monthRevenue(MaCN, Nam, Thang) {
    if (!monthAvailable(Nam, Thang)) return null;
    const key = `${MaCN}-${Nam}-${Thang}`;
    const scale = 0.7 + rnd(`scale-${MaCN}`) * 0.9;
    const DoanhThuGoi = Math.round((240 + rnd(`g-${key}`) * 200) * scale) * 1000000;
    const DoanhThuSanPham = Math.round((24 + rnd(`s-${key}`) * 34) * scale) * 1000000;
    return { SoHoaDon: Math.round((360 + rnd(`n-${key}`) * 240) * scale), DoanhThu: DoanhThuGoi + DoanhThuSanPham, DoanhThuGoi, DoanhThuSanPham };
  }

  const reportTrainers = [
    ...Object.entries(state.trainers).map(([MaHLV, t]) => ({ MaHLV, HoTen: t.HoTen, MaCN: t.MaCN })),
    { MaHLV: 'NV0010', HoTen: 'Trịnh Văn Nam', MaCN: 'CN01' }, { MaHLV: 'NV0010', HoTen: 'Trịnh Văn Nam', MaCN: 'CN02' },
    { MaHLV: 'NV0021', HoTen: 'Lâm Thị Oanh', MaCN: 'CN02' }, { MaHLV: 'NV0034', HoTen: 'Tô Minh Quân', MaCN: 'CN04' },
    { MaHLV: 'NV0047', HoTen: 'Dương Gia Khoa', MaCN: 'CN05' }, { MaHLV: 'NV0058', HoTen: 'Mai Ngọc Trang', MaCN: 'CN07' },
  ];

  return {
    usp_CheckInTrongNgay({ MaCN, Ngay }) {
      if (!hasBranch(MaCN) || Ngay > today()) return result([[]]);
      const map = new Map();
      const add = (Gio, MaHV, HoTen) => {
        const key = `${Gio}|${MaHV}`;
        const row = map.get(key) ?? { Gio, MaHV, HoTen, SoLuot: 0 };
        row.SoLuot += 1;
        map.set(key, row);
      };
      for (let hour = 5; hour <= 21; hour += 1) {
        if (Ngay === today() && hour > nowHour()) break;
        const count = 3 + Math.floor(rnd(`ci-${MaCN}-${Ngay}-${hour}`) * 9) + (hour >= 17 && hour <= 19 ? 6 : 0);
        for (let i = 0; i < count; i += 1) {
          const n = Math.floor(rnd(`ci-${MaCN}-${Ngay}-${hour}-${i}`) * 400);
          add(hour, 2000 + n, personName(n));
        }
      }
      for (const c of state.checkIns) {
        if (c.MaCN === MaCN && c.ThoiGianVao.slice(0, 10) === Ngay) add(Number(c.ThoiGianVao.slice(11, 13)), c.MaHV, state.members[c.MaHV].HoTen);
      }
      return result([[...map.values()].sort((a, b) => a.Gio - b.Gio || a.MaHV - b.MaHV)]);
    },

    usp_TyLeLapDay({ MaCN, Ngay }) {
      if (!hasBranch(MaCN) || Ngay > today()) return result([[]]);
      const capacity = 120;
      const rows = [];
      for (let hour = 5; hour <= 21; hour += 1) {
        if (Ngay === today() && hour > nowHour()) break;
        const peak = Math.max(Math.exp(-((hour - 7) ** 2) / 5), Math.exp(-((hour - 18) ** 2) / 4));
        let present = Math.round(capacity * (0.14 + 0.62 * peak) * (0.8 + rnd(`occ-${MaCN}-${Ngay}-${hour}`) * 0.4));
        if (MaCN === 'CN01' && hour === 18) present = Math.max(present, 126); // minh họa tỷ lệ vượt 100%
        rows.push({ Gio: hour, SoHoiVienCoMat: present, TyLeLapDay: Math.round((present * 10000) / capacity) / 100 });
      }
      return result([rows]);
    },

    usp_DoanhThuChiNhanh({ MaCN, Nam }) {
      if (!hasBranch(MaCN)) return result([[]]);
      const months = [];
      for (let Thang = 1; Thang <= 12; Thang += 1) {
        const r = monthRevenue(MaCN, Nam, Thang);
        if (r) months.push({ Nam, Quy: Math.floor((Thang - 1) / 3) + 1, Thang, ...r });
      }
      if (months.length === 0) return result([[]]);
      const sum = (rows, extra) => rows.reduce((acc, r) => ({ ...acc, SoHoaDon: acc.SoHoaDon + r.SoHoaDon, DoanhThu: acc.DoanhThu + r.DoanhThu, DoanhThuGoi: acc.DoanhThuGoi + r.DoanhThuGoi, DoanhThuSanPham: acc.DoanhThuSanPham + r.DoanhThuSanPham }), { Nam, ...extra, SoHoaDon: 0, DoanhThu: 0, DoanhThuGoi: 0, DoanhThuSanPham: 0 });
      const quarters = [...new Set(months.map((m) => m.Quy))].map((Quy) => sum(months.filter((m) => m.Quy === Quy), { Quy, Thang: null }));
      const year = sum(months, { Quy: null, Thang: null });
      // SP dùng GROUPING SETS và không có ORDER BY: trả ba cấp trộn lẫn để tầng web phải tự tách.
      return result([[year, ...months.slice().reverse(), ...quarters]]);
    },

    usp_SoSanhDoanhThu({ Nam, ThangTu, ThangDen }) {
      const totals = state.branches.map((b) => {
        let DoanhThu = 0;
        for (let Thang = ThangTu; Thang <= ThangDen; Thang += 1) DoanhThu += monthRevenue(b.MaCN, Nam, Thang)?.DoanhThu ?? 0;
        return { MaCN: b.MaCN, TenCN: b.TenCN, DoanhThu };
      }).sort((a, b) => b.DoanhThu - a.DoanhThu);
      const TongHeThong = totals.reduce((s, r) => s + r.DoanhThu, 0);
      let rank = 0;
      const rows = totals.map((r, i) => {
        if (i === 0 || r.DoanhThu !== totals[i - 1].DoanhThu) rank = i + 1;
        return { ...r, Hang: rank, TongHeThong, TyTrong: TongHeThong === 0 ? null : Math.round((r.DoanhThu * 10000) / TongHeThong) / 100 };
      });
      return result([rows]);
    },

    usp_SanPhamBanChay({ MaCN, Tu, Den }) {
      if (!hasBranch(MaCN)) return result([[]]);
      const upper = Den > addDays(today(), 1) ? addDays(today(), 1) : Den; // @Den là cận trên không bao gồm
      const days = Math.round((naiveToMs(upper) - naiveToMs(Tu)) / 86400000);
      if (days <= 0) return result([[]]);
      const rows = PRODUCTS.map(([MaSP, TenSP, price]) => {
        const SoLuongBan = Math.round(Math.min(days, 366) * (0.4 + rnd(`sp-${MaCN}-${MaSP}`) * 3.4));
        return { MaSP, TenSP, SoLuongBan, DoanhThu: Math.round(SoLuongBan * price * 0.97) };
      }).filter((r) => r.SoLuongBan > 0).sort((a, b) => b.SoLuongBan - a.SoLuongBan || b.DoanhThu - a.DoanhThu).slice(0, 10);
      return result([rows]);
    },

    usp_GoiDoanhThuCao() {
      return result([TOP_PACKAGES.map(([MaGoi, TenGoi, LoaiGoi, SoLuotBan, DoanhThu]) => ({ MaGoi, TenGoi, LoaiGoi, SoLuotBan, DoanhThu }))]);
    },

    usp_PhanBoHang() {
      return result([[{ TenHang: 'Silver', SoHoiVien: 8412, TyLePhanBo: 84.12 }, { TenHang: 'Gold', SoHoiVien: 1326, TyLePhanBo: 13.26 }, { TenHang: 'Platinum', SoHoiVien: 262, TyLePhanBo: 2.62 }]]);
    },

    usp_NhacGiaHan() {
      const types = ['Gym', 'Yoga', 'PT 1-1', 'Spa'];
      const expiring = Array.from({ length: 14 }, (_, i) => ({
        MaHV: 3100 + i * 7, HoTen: personName(31 + i * 5), SoDienThoai: `0901${String(100200 + i * 37).padStart(6, '0')}`, LoaiGoi: types[i % 4], NgayHetHan: addDays(today(), i % 8),
      }));
      const inactive = Array.from({ length: 9 }, (_, i) => ({ MaHV: 4200 + i * 11, HoTen: personName(77 + i * 3), SoDienThoai: `0902${String(300400 + i * 53).padStart(6, '0')}` }));
      // Hai result set không có ORDER BY trong SP: giữ thứ tự không sắp xếp.
      return result([[...expiring.slice(5), ...expiring.slice(0, 5)], inactive]);
    },

    usp_BaoCaoTonKho({ MaCN }) {
      if (!hasBranch(MaCN)) return result([[]]);
      const rows = PRODUCTS.map(([MaSP, TenSP], i) => {
        const NguongTonToiThieu = i % 3 === 0 ? 15 : 10;
        const SoLuongTon = Math.floor(rnd(`kho-${MaCN}-${MaSP}`) * 64);
        return { MaCN, MaSP, TenSP, SoLuongTon, NguongTonToiThieu, CanhBao: SoLuongTon < NguongTonToiThieu ? 1 : 0 };
      }).sort((a, b) => b.CanhBao - a.CanhBao || a.TenSP.localeCompare(b.TenSP, 'vi'));
      return result([rows]);
    },

    usp_HoaHongPT({ Nam, Thang }) {
      if (!monthAvailable(Nam, Thang)) return result([[]]);
      const rows = reportTrainers.map((t) => {
        const SoBuoiHoanThanh = 14 + Math.floor(rnd(`hh-${t.MaHLV}-${t.MaCN}-${Nam}-${Thang}`) * 48);
        return { MaHLV: t.MaHLV, HoTen: t.HoTen, MaCN: t.MaCN, SoBuoiHoanThanh, HoaHong: Math.round(SoBuoiHoanThanh * (88000 + rnd(`rate-${t.MaHLV}`) * 64000) * 100) / 100 };
      }).sort((a, b) => a.MaHLV.localeCompare(b.MaHLV) || a.MaCN.localeCompare(b.MaCN));
      return result([rows]);
    },

    usp_HieuSuatHLV({ Nam, Thang }) {
      // Luôn trả các HLV minh họa: Demo Access dùng báo cáo này để kiểm tra mã HLV (xem authService).
      const rows = reportTrainers.map((t) => {
        const key = `hs-${t.MaHLV}-${t.MaCN}-${Nam}-${Thang}`;
        const baseCancelled = Math.floor(rnd(`c-${key}`) * 4);
        const newCancellations = state.appointments.filter((a) => a.MaHLV === t.MaHLV && a.MaCN === t.MaCN
          && a.TrangThai === 'Đã hủy' && a.BenHuy === 'HLV' && a.ThoiDiemHuy
          && a.NgayTap.startsWith(`${Nam}-${pad2(Thang)}-`));
        const late = newCancellations.filter((a) => naiveToMs(a.ThoiDiemHuy) > naiveToMs(`${a.NgayTap}T${a.GioBatDau}:00`) - 12 * 3600000).length;
        const HLVHuy = baseCancelled + newCancellations.length;
        return {
          MaCN: t.MaCN, MaHLV: t.MaHLV, HoTen: t.HoTen,
          BuoiDay: 14 + Math.floor(rnd(`b-${key}`) * 48), VangMat: Math.floor(rnd(`v-${key}`) * 6), HLVHuy, HuyMuon: Math.min(baseCancelled, Math.floor(rnd(`m-${key}`) * 2)) + late,
          DiemDanhGiaTB: t.MaHLV === 'NV0058' ? null : Math.round((3.6 + rnd(`d-${key}`) * 1.4) * 100) / 100,
        };
      }).sort((a, b) => a.MaCN.localeCompare(b.MaCN) || a.MaHLV.localeCompare(b.MaHLV));
      return result([rows]);
    },

    usp_BaoCaoDieuChuyen({ Nam, Thang }) {
      const effective = addDays(today(), -180);
      if (Number(effective.slice(0, 4)) !== Nam || Number(effective.slice(5, 7)) !== Thang) return result([[]]);
      const rows = [['NV0010', 'Trịnh Văn Nam', 'CN01', 'CN02'], ['NV0022', 'Lâm Hữu Dũng', 'CN02', 'CN03'], ['NV0035', 'Tô Thanh Giang', 'CN04', 'CN05'], ['NV0048', 'Dương Thị Linh', 'CN05', 'CN06']]
        .map(([MaNV, HoTen, ChiNhanhTruoc, ChiNhanhMoi]) => ({ MaNV, HoTen, NgayHieuLuc: effective, ChiNhanhTruoc, ChiNhanhMoi }));
      return result([rows]);
    },
  };
}

export { pad2 };
