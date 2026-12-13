/** Sơ đồ route của toàn bộ website. */
export const PATHS = {
  home: '/',
  access: '/dang-nhap',
  tiers: '/hang-thanh-vien',
  gateSimulator: '/cong-cu-mo-phong/cua-kiem-soat',
  member: {
    root: '/hoi-vien',
    packages: '/hoi-vien/goi-tap',
    schedule: '/hoi-vien/lich-pt',
    booking: '/hoi-vien/lich-pt/dat-lich',
    history: '/hoi-vien/lich-su',
    invoices: '/hoi-vien/hoa-don',
  },
  trainer: { root: '/hlv', earnings: '/hlv/thu-nhap' },
  management: { root: '/quan-ly' },
};

/** Đường dẫn của các phiên bản trước, được chuyển hướng để liên kết cũ không hỏng. */
export const LEGACY_PATHS = { '/truy-cap': '/dang-nhap', '/demo/the-thanh-vien': '/hang-thanh-vien', '/demo/cua-kiem-soat': '/cong-cu-mo-phong/cua-kiem-soat' };

export const HOME_BY_ROLE = { member: PATHS.member.root, trainer: PATHS.trainer.root, manager: PATHS.management.root };

/**
 * Bảy nhóm báo cáo của khu vực quản lý, xếp theo ba cụm điều hướng.
 * summary: một dòng cho người quản lý biết nhóm trả lời câu hỏi gì.
 */
export const MANAGEMENT_SECTIONS = [
  { slug: 'doanh-thu', name: 'Doanh thu', group: 'Kinh doanh', summary: 'Doanh thu theo tháng của chi nhánh và vị trí so với các chi nhánh khác' },
  { slug: 'ban-hang', name: 'Hiệu quả bán hàng', group: 'Kinh doanh', summary: 'Sản phẩm bán chạy của chi nhánh và các gói dịch vụ dẫn đầu doanh thu' },
  { slug: 'van-hanh', name: 'Lưu lượng hội viên', group: 'Vận hành', summary: 'Lượt đến tập, khung giờ cao điểm và mức sử dụng sức chứa' },
  { slug: 'ton-kho', name: 'Tồn kho', group: 'Vận hành', summary: 'Số lượng hiện có và mức tồn tối thiểu của từng sản phẩm' },
  { slug: 'hoi-vien', name: 'Hội viên & hạng thành viên', group: 'Hội viên & nhân sự', summary: 'Cơ cấu hạng, gói sắp hết hạn và hội viên lâu chưa đến tập' },
  { slug: 'dich-vu-pt', name: 'Dịch vụ PT', group: 'Hội viên & nhân sự', summary: 'Thu nhập PT và hiệu suất huấn luyện viên theo tháng' },
  { slug: 'nhan-su', name: 'Nhân sự', group: 'Hội viên & nhân sự', summary: 'Lịch sử điều chuyển nhân sự giữa các chi nhánh' },
];
