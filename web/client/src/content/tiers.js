/**
 * Quy định hạng thành viên dùng cho trang giới thiệu và trang chủ.
 *
 * Nguồn đã đối chiếu:
 *   - Báo cáo của nhóm: quy trình QT-BH-02 (giảm giá theo hạng), QT-BH-05 (tích điểm, cập nhật hạng), QT-BH-06 (xét hạng định kỳ);
 *     ràng buộc BR-BH-13, BR-BH-20 đến BR-BH-29.
 *   - Ngưỡng chi tiêu và tỷ lệ giảm giá: dữ liệu của bảng HANG trong sql/05_seed/seed.sql
 *     (Silver 0 đ, 0%; Gold 10.000.000 đ, 5%; Platinum 30.000.000 đ, 10%).
 *
 * Đây là nội dung giới thiệu do người phát triển duy trì, KHÔNG đọc từ cơ sở dữ liệu khi chạy: không Stored Procedure nào trong
 * phạm vi website trả bảng HANG. Nếu nhóm đổi dữ liệu bảng HANG thì phải cập nhật file này.
 * Hạng, điểm và tiến trình của từng hội viên trong khu vực Hội viên vẫn lấy từ usp_XemHangVaGoi.
 */
export const TIER_WINDOW_MONTHS = 12;
export const POINT_UNIT = 100000;

export const TIERS = [
  {
    name: 'Silver',
    threshold: 0,
    discountPercent: 0,
    condition: 'Hạng khởi đầu của mọi hội viên mới.',
    benefits: ['Tích 1 điểm Loyalty cho mỗi 100.000 đ thanh toán'],
  },
  {
    name: 'Gold',
    threshold: 10000000,
    discountPercent: 5,
    condition: 'Tổng chi tiêu trong 12 tháng gần nhất đạt từ 10.000.000 đ.',
    benefits: ['Giảm 5% trên tổng tiền của mỗi hóa đơn', 'Tích 1 điểm Loyalty cho mỗi 100.000 đ thanh toán'],
  },
  {
    name: 'Platinum',
    threshold: 30000000,
    discountPercent: 10,
    condition: 'Tổng chi tiêu trong 12 tháng gần nhất đạt từ 30.000.000 đ.',
    benefits: ['Giảm 10% trên tổng tiền của mỗi hóa đơn', 'Tích 1 điểm Loyalty cho mỗi 100.000 đ thanh toán'],
  },
];

/** Cách xét hạng, viết cho hội viên. Mỗi mục ứng với một quy định trong báo cáo của nhóm. */
export const TIER_RULES = [
  { title: 'Tính trên 12 tháng gần nhất', body: 'Chi tiêu xét hạng là tổng số tiền bạn đã thanh toán cho các hóa đơn trong 12 tháng gần nhất, gồm cả gói tập và sản phẩm.' },
  { title: 'Lên hạng ngay khi đạt ngưỡng', body: 'Mỗi lần thanh toán, chi tiêu của bạn được cộng ngay. Đạt ngưỡng của hạng nào, bạn lên hạng đó mà không cần chờ.' },
  { title: 'Hạng được rà lại mỗi ngày', body: 'Hóa đơn cũ hơn 12 tháng không còn được tính. Khi đó hạng của bạn có thể giữ nguyên hoặc thay đổi theo mức chi tiêu mới.' },
  { title: 'Ưu đãi theo hạng lúc thanh toán', body: 'Mỗi hóa đơn áp dụng một mức giảm theo hạng của bạn tại thời điểm thanh toán. Hóa đơn đã thanh toán không thay đổi khi hạng thay đổi.' },
];

export const POINT_RULES = [
  'Mỗi 100.000 đ trong số tiền thanh toán của một hóa đơn được tính 1 điểm.',
  'Phần lẻ dưới 100.000 đ của một hóa đơn không cộng dồn sang hóa đơn khác.',
  'Điểm hiện dùng để ghi nhận mức độ gắn bó của bạn; điểm chưa dùng để thanh toán hay đổi quà.',
];
