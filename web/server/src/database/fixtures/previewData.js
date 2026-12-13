import { addDays } from '../serialize.js';
import { gatesForBranch } from '../../services/gateLayout.js';

/**
 * Dữ liệu minh họa cho Preview Mode. KHÔNG phải dữ liệu của cơ sở dữ liệu FitLifeHub.
 * Hình dạng từng bản ghi bám theo result set thật của Stored Procedure (xem docs/API_CONTRACT.md).
 * Ngày tháng được dựng tương đối so với thời điểm khởi động để các trạng thái luôn hợp lý.
 */

export const TIERS = [
  { TenHang: 'Silver', Nguong: 0, TyLeGiamGia: 0 },
  { TenHang: 'Gold', Nguong: 10000000, TyLeGiamGia: 0.05 },
  { TenHang: 'Platinum', Nguong: 30000000, TyLeGiamGia: 0.1 },
];

const BRANCH_NAMES = ['Quận 1', 'Quận 3', 'Quận 5', 'Quận 7', 'Quận 10', 'Bình Thạnh', 'Phú Nhuận', 'Tân Bình', 'Gò Vấp', 'Thủ Đức', 'Tân Phú', 'Bình Tân'];

const pad2 = (n) => String(n).padStart(2, '0');

export function buildPreviewState(nowNaive) {
  const today = nowNaive.slice(0, 10);
  const nowHour = Number(nowNaive.slice(11, 13));
  const d = (offset) => addDays(today, offset);

  const branches = BRANCH_NAMES.map((name, i) => ({ MaCN: `CN${pad2(i + 1)}`, TenCN: `FitLife ${name}` }));
  const branchName = (id) => branches.find((b) => b.MaCN === id)?.TenCN ?? id;

  // Ca làm việc: 8 khung liên tiếp, mỗi tuần nghỉ một ngày (0 = Chủ nhật ... 6 = Thứ bảy)
  const trainers = {
    NV0003: { HoTen: 'Đặng Hoàng Long', MaCN: 'CN01', from: 6, dayOff: 0, ChuyenMon: 'Gym' },
    NV0004: { HoTen: 'Vũ Thanh Hải', MaCN: 'CN01', from: 13, dayOff: 1, ChuyenMon: 'Gym' },
    NV0005: { HoTen: 'Bùi Gia Bảo', MaCN: 'CN01', from: 10, dayOff: 3, ChuyenMon: 'Gym' },
    NV0008: { HoTen: 'Hồ Thị Mai', MaCN: 'CN03', from: 6, dayOff: 2, ChuyenMon: 'Yoga' },
  };

  const members = {
    1001: { HoTen: 'Trần Minh Khang', SoDienThoai: '0900001001', home: 'CN01' },
    1002: { HoTen: 'Nguyễn Ngọc Hạnh', SoDienThoai: '0900001002', home: 'CN03' },
    1003: { HoTen: 'Lê Quốc Tuấn', SoDienThoai: '0900001003', home: 'CN01' },
    1004: { HoTen: 'Phạm Thị Lan', SoDienThoai: '0900001004', home: 'CN02' },
  };

  const packages = [
    { MaHD: 90001, STT: 1, MaHV: 1001, TenGoi: 'Gym 6 tháng', LoaiGoi: 'Gym', NgayBatDau: d(-60), NgayHetHan: d(120), DonGia: 3200000 },
    { MaHD: 90002, STT: 1, MaHV: 1001, TenGoi: 'PT Gym 10 buổi', LoaiGoi: 'PT 1-1', NgayBatDau: d(-30), NgayHetHan: d(30), DonGia: 4000000, pt: { TongSoBuoi: 10, MaHLV: 'NV0003', ChuyenMon: 'Gym' } },
    { MaHD: 90011, STT: 1, MaHV: 1002, TenGoi: 'Yoga 12 tháng', LoaiGoi: 'Yoga', NgayBatDau: d(-200), NgayHetHan: d(165), DonGia: 6900000 },
    { MaHD: 90012, STT: 1, MaHV: 1002, TenGoi: 'PT Yoga 20 buổi', LoaiGoi: 'PT 1-1', NgayBatDau: d(-45), NgayHetHan: d(45), DonGia: 8500000, pt: { TongSoBuoi: 20, MaHLV: 'NV0008', ChuyenMon: 'Yoga' } },
    { MaHD: 90021, STT: 1, MaHV: 1003, TenGoi: 'Gym 12 tháng', LoaiGoi: 'Gym', NgayBatDau: d(-100), NgayHetHan: d(265), DonGia: 5800000 },
    { MaHD: 90022, STT: 1, MaHV: 1003, TenGoi: 'PT Gym 30 buổi', LoaiGoi: 'PT 1-1', NgayBatDau: d(-40), NgayHetHan: d(80), DonGia: 10800000, pt: { TongSoBuoi: 30, MaHLV: 'NV0004', ChuyenMon: 'Gym' } },
    { MaHD: 90023, STT: 1, MaHV: 1003, TenGoi: 'PT Gym 50 buổi', LoaiGoi: 'PT 1-1', NgayBatDau: d(-10), NgayHetHan: d(170), DonGia: 17000000, rate: 0.05, pt: { TongSoBuoi: 50, MaHLV: 'NV0005', ChuyenMon: 'Gym' } },
    { MaHD: 90031, STT: 1, MaHV: 1004, TenGoi: 'Spa 3 tháng', LoaiGoi: 'Spa', NgayBatDau: d(-20), NgayHetHan: d(70), DonGia: 2600000 },
    { MaHD: 90032, STT: 1, MaHV: 1004, TenGoi: 'Spa 3 tháng', LoaiGoi: 'Spa', NgayBatDau: d(71), NgayHetHan: d(161), DonGia: 2600000 },
  ];

  let nextAppointmentId = 5001;
  const appointments = [];
  const addAppointment = (pkg, offset, hour, TrangThai, extra = {}) => {
    const trainer = trainers[pkg.pt.MaHLV];
    appointments.push({
      MaLichHen: nextAppointmentId++, MaHD: pkg.MaHD, STT: pkg.STT, MaHV: pkg.MaHV, MaHLV: pkg.pt.MaHLV, MaCN: trainer.MaCN,
      NgayTap: d(offset), GioBatDau: `${pad2(hour)}:00`, TrangThai,
      BenHuy: extra.BenHuy ?? null,
      GiuChoHLV: TrangThai === 'Đã hủy' && extra.BenHuy !== 'HLV' ? 0 : 1,
      DiemDanhGia: extra.Diem ?? null, NhanXet: extra.NhanXet ?? null,
    });
  };
  const pkg = (maHD) => packages.find((p) => p.MaHD === maHD);

  // 1001 — Silver, một gói PT
  addAppointment(pkg(90002), -24, 7, 'Đã hoàn thành', { Diem: 5, NhanXet: 'Rất tốt' });
  addAppointment(pkg(90002), -17, 7, 'Đã hoàn thành', { Diem: 4, NhanXet: 'Tốt' });
  addAppointment(pkg(90002), -12, 8, 'Vắng mặt');
  addAppointment(pkg(90002), -9, 7, 'Đã hủy', { BenHuy: 'HLV' });
  addAppointment(pkg(90002), -5, 9, 'Đã hủy', { BenHuy: 'Hội viên' });
  addAppointment(pkg(90002), -3, 7, 'Đã hoàn thành');
  addAppointment(pkg(90002), -1, 8, 'Đã hoàn thành');
  addAppointment(pkg(90002), 2, 7, 'Đã đặt');
  addAppointment(pkg(90002), 5, 8, 'Đã đặt');

  // 1002 — Gold; một lịch trong vòng 12 giờ tới để thấy quy tắc hủy/đổi
  addAppointment(pkg(90012), -30, 9, 'Đã hoàn thành', { Diem: 5, NhanXet: 'Rất tốt' });
  addAppointment(pkg(90012), -16, 9, 'Đã hoàn thành', { Diem: 3, NhanXet: 'Ổn' });
  addAppointment(pkg(90012), -8, 10, 'Vắng mặt');
  addAppointment(pkg(90012), -2, 9, 'Đã hoàn thành');
  if (nowHour + 3 <= 13) addAppointment(pkg(90012), 0, Math.max(nowHour + 3, 6), 'Đã đặt');
  else addAppointment(pkg(90012), 1, 6, 'Đã đặt');
  addAppointment(pkg(90012), 3, 9, 'Đã đặt');
  addAppointment(pkg(90012), 6, 11, 'Đã đặt');

  // 1003 — Platinum; hai gói PT cùng hiệu lực: không xác định được gói của lịch hẹn nếu chỉ dùng SP hiện có
  addAppointment(pkg(90022), -20, 15, 'Đã hoàn thành', { Diem: 5, NhanXet: 'Rất tốt' });
  addAppointment(pkg(90022), -6, 16, 'Đã hoàn thành');
  addAppointment(pkg(90023), -4, 11, 'Đã hoàn thành', { Diem: 4, NhanXet: 'Tốt' });
  addAppointment(pkg(90022), 2, 17, 'Đã đặt');
  addAppointment(pkg(90023), 4, 11, 'Đã đặt');

  // Hội viên phụ của HLV NV0003: để lịch dạy minh họa có nhiều buổi trong một ngày và đủ các tình huống ghi kết quả.
  const extraNames = { 1101: 'Đỗ Thu Hà', 1102: 'Võ Đức Anh', 1103: 'Huỳnh Bảo Châu', 1104: 'Phan Nhật Minh', 1105: 'Lý Khánh Vy' };
  for (const [id, HoTen] of Object.entries(extraNames)) {
    const MaHV = Number(id);
    members[MaHV] = { HoTen, SoDienThoai: `09000${id}`, home: 'CN01' };
    packages.push({ MaHD: 90100 + (MaHV - 1100) * 2 - 1, STT: 1, MaHV, TenGoi: 'Gym 6 tháng', LoaiGoi: 'Gym', NgayBatDau: d(-50), NgayHetHan: d(130), DonGia: 3200000 });
    packages.push({ MaHD: 90100 + (MaHV - 1100) * 2, STT: 1, MaHV, TenGoi: 'PT Gym 10 buổi', LoaiGoi: 'PT 1-1', NgayBatDau: d(-20), NgayHetHan: d(40), DonGia: 4000000, pt: { TongSoBuoi: 10, MaHLV: 'NV0003', ChuyenMon: 'Gym' } });
  }
  const ptOf = (MaHV) => packages.find((p) => p.MaHV === MaHV && p.pt);
  addAppointment(ptOf(1101), -1, 7, 'Đã hoàn thành', { Diem: 5, NhanXet: 'Rất tốt' });
  addAppointment(ptOf(1102), -1, 9, 'Vắng mặt');
  addAppointment(ptOf(1101), 0, 7, 'Đã đặt'); // đã check-in trước giờ tập, chưa ra: ghi Đã hoàn thành được khi đã tới giờ
  addAppointment(ptOf(1102), 0, 8, 'Đã đặt'); // không có lượt check-in: chỉ ghi Vắng mặt được, sau giờ bắt đầu 15 phút
  addAppointment(ptOf(1103), 0, 9, 'Đã đặt'); // có check-in nhưng ra trước giờ kết thúc: Đã hoàn thành bị từ chối
  addAppointment(ptOf(1104), 0, 11, 'Đã đặt');
  addAppointment(ptOf(1105), 0, 13, 'Đã đặt');
  addAppointment(ptOf(1103), 1, 8, 'Đã đặt');
  addAppointment(ptOf(1104), 1, 10, 'Đã đặt');
  addAppointment(ptOf(1105), 3, 6, 'Đã đặt');

  // Lượt check-in: cách ngày, khớp các buổi PT đã hoàn thành ở mức minh họa
  const checkIns = [];
  const zoneOf = { 1001: 'Gym', 1002: 'Yoga', 1003: 'Gym', 1004: 'Spa' };
  for (const id of [1001, 1002, 1003, 1004]) {
    for (let back = 1; back <= 40; back += id === 1004 ? 4 : 2) {
      const hour = 6 + ((back * 5 + id) % 13);
      const minute = (back * 7 + id) % 60;
      const outTotal = hour * 60 + minute + 65 + ((back * 11) % 40);
      checkIns.push({
        // Lượt ở chi nhánh khác: Spa chỉ có ở chi nhánh số chẵn (seed), nên lượt Spa dùng CN04 thay cho CN05.
        MaHV: id, MaCN: back % 9 === 0 ? (zoneOf[id] === 'Spa' ? 'CN04' : 'CN05') : members[id].home, Khu: zoneOf[id],
        ThoiGianVao: `${d(-back)}T${pad2(hour)}:${pad2(minute)}:00`,
        ThoiGianRa: `${d(-back)}T${pad2(Math.floor(outTotal / 60))}:${pad2(outTotal % 60)}:00`,
      });
    }
  }
  if (nowHour >= 7) {
    // một lượt đang mở trong hôm nay: chưa có giờ ra
    checkIns.push({ MaHV: 1001, MaCN: 'CN01', Khu: 'Gym', ThoiGianVao: `${today}T${pad2(Math.max(nowHour - 1, 6))}:12:00`, ThoiGianRa: null });
  }

  checkIns.push({ MaHV: 1101, MaCN: 'CN01', Khu: 'Gym', ThoiGianVao: `${today}T06:50:00`, ThoiGianRa: null });
  checkIns.push({ MaHV: 1103, MaCN: 'CN01', Khu: 'Gym', ThoiGianVao: `${today}T08:40:00`, ThoiGianRa: `${today}T09:20:00` });

  // Cửa kiểm soát theo bố trí của seed: mã chi nhánh + chữ cái đầu của khu + số thứ tự; Gym 2 cửa, Yoga 1 cửa,
  // Spa 1 cửa và chỉ ở chi nhánh số chẵn. Seed để mọi cửa Hoạt động; riêng CN02S1 được đặt Ngừng trong dữ liệu
  // minh họa để có trường hợp cửa ngừng hoạt động.
  const gates = branches.flatMap((b) => gatesForBranch(b.MaCN).map((g) => ({
    MaCua: `${b.MaCN}${g.key}`, MaCN: b.MaCN, Khu: g.zone, TrangThaiHoatDong: `${b.MaCN}${g.key}` === 'CN02S1' ? 'Ngừng' : 'Hoạt động',
  })));

  // Hóa đơn: mỗi gói một hóa đơn, thêm vài hóa đơn sản phẩm
  const invoices = [];
  const addInvoice = (MaHD, MaHV, MaCN, offset, hour, PhuongThuc, rate, lines) => {
    const built = lines.map((l, i) => ({ STT: i + 1, LoaiDong: l.LoaiDong, Ten: l.Ten, DonGia: l.DonGia, SoLuong: l.SoLuong ?? 1, GiaTriThucTra: Math.round(l.DonGia * (l.SoLuong ?? 1) * (1 - rate)) }));
    invoices.push({
      MaHD, MaHV, MaCN, MaNV: 'NV0012', ThoiDiemLap: `${d(offset)}T${pad2(hour)}:24:00`, TyLeGiamGia: rate,
      TongTienThanhToan: built.reduce((sum, l) => sum + l.GiaTriThucTra, 0), PhuongThucThanhToan: PhuongThuc, lines: built,
    });
  };
  const methods = ['VNPay', 'Thẻ', 'Tiền mặt'];
  packages.forEach((p, i) => {
    // gói gia hạn nối tiếp được mua trước ngày bắt đầu
    const boughtOffset = Math.min(0, Math.round((Date.parse(p.NgayBatDau) - Date.parse(today)) / 86400000));
    addInvoice(p.MaHD, p.MaHV, members[p.MaHV].home, boughtOffset === 0 && p.NgayBatDau > today ? -2 : boughtOffset, 9 + (i % 8), methods[i % 3], p.rate ?? 0, [{ LoaiDong: 'Gói', Ten: p.TenGoi, DonGia: p.DonGia }]);
  });
  addInvoice(91001, 1001, 'CN01', -14, 18, 'Tiền mặt', 0, [{ LoaiDong: 'Sản phẩm', Ten: 'Nước uống thể thao', DonGia: 20000, SoLuong: 2 }, { LoaiDong: 'Sản phẩm', Ten: 'Găng tay tập', DonGia: 165000 }]);
  addInvoice(91002, 1001, 'CN01', -3, 8, 'VNPay', 0, [{ LoaiDong: 'Sản phẩm', Ten: 'Nước uống thể thao', DonGia: 20000 }]);
  addInvoice(91003, 1002, 'CN03', -20, 10, 'Thẻ', 0.05, [{ LoaiDong: 'Sản phẩm', Ten: 'Whey protein', DonGia: 690000 }, { LoaiDong: 'Sản phẩm', Ten: 'Áo thun tập', DonGia: 260000 }]);
  addInvoice(91004, 1003, 'CN01', -7, 19, 'VNPay', 0.1, [{ LoaiDong: 'Sản phẩm', Ten: 'Whey protein', DonGia: 690000, SoLuong: 2 }]);

  // Điểm, chi tiêu 12 tháng và hạng được tính từ chính các hóa đơn minh họa
  for (const id of Object.keys(members).map(Number)) {
    const own = invoices.filter((inv) => inv.MaHV === id);
    const spend = own.reduce((sum, inv) => sum + inv.TongTienThanhToan, 0);
    members[id].TongChiTieu12Thang = spend;
    members[id].DiemLoyaltyHienCo = own.reduce((sum, inv) => sum + Math.floor(inv.TongTienThanhToan / 100000), 0);
    members[id].TenHang = [...TIERS].reverse().find((t) => t.Nguong <= spend).TenHang;
  }

  return { branches, branchName, trainers, members, packages, appointments, checkIns, invoices, gates, nextId: () => nextAppointmentId++ };
}
