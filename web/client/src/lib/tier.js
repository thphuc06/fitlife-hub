/**
 * Hạng thành viên -> chất liệu thẻ. Khóa là giá trị TenHang do usp_XemHangVaGoi trả về.
 * Giá trị lạ (ngoài ba hạng) dùng biến thể trung tính thay vì báo lỗi.
 */
const MATERIALS = {
  Silver: { key: 'silver', material: 'Brushed Silver' },
  Gold: { key: 'gold', material: 'Champagne Gold' },
  Platinum: { key: 'platinum', material: 'Iridescent Titanium' },
};

export const tierStyle = (tierName) => MATERIALS[tierName] ?? { key: 'neutral', material: null };

/**
 * Tiến trình lên hạng = chi tiêu 12 tháng / ngưỡng hạng kế tiếp, TÍNH TỪ 0 đ.
 * Dữ liệu không có ngưỡng của hạng hiện tại, nên đây không phải tỷ lệ đoạn đường giữa hai hạng.
 * Trả null khi không còn hạng kế tiếp (hạng cao nhất).
 */
export function tierProgress(member) {
  if (!member || member.nextTier == null || !member.nextTierThreshold) return null;
  const ratio = Math.min(1, Math.max(0, member.spend12m / member.nextTierThreshold));
  return { ratio, percent: Math.floor(ratio * 100) };
}
