/**
 * Bố trí cửa kiểm soát theo sql/05_seed/seed.sql (mục chi nhánh, tiện ích và cửa):
 * - mọi chi nhánh có tiện ích Gym và Yoga; chi nhánh số chẵn có Spa, chi nhánh số lẻ có Sauna;
 * - cửa chỉ được tạo cho Gym (2 cửa), Yoga (1 cửa) và Spa (1 cửa), mã cửa = MaCN + chữ cái đầu của khu + số thứ tự.
 * Vì vậy chi nhánh số lẻ (CN01, CN03, ...) không có cửa Spa.
 *
 * Website không đọc bảng CUA_KIEM_SOAT (không có Stored Procedure nào trả danh sách cửa), nên danh sách này chỉ là gợi ý
 * cho giao diện. usp_CheckIn vẫn là nơi quyết định: mã cửa không tồn tại hoặc cửa ngừng hoạt động đều bị từ chối.
 */
export const GATE_ZONES = Object.freeze([
  { letter: 'G', name: 'Gym', gates: [1, 2], branches: 'all' },
  { letter: 'Y', name: 'Yoga', gates: [1], branches: 'all' },
  { letter: 'S', name: 'Spa', gates: [1], branches: 'even' },
]);

/** Số thứ tự của chi nhánh trong mã CNxx; null nếu mã không đúng mẫu. */
export function branchNumber(branchId) {
  const match = /^CN(\d{2})$/.exec(String(branchId ?? '').trim().toUpperCase());
  return match ? Number(match[1]) : null;
}

/** Khu có cửa tại chi nhánh này theo seed. Mã chi nhánh sai mẫu thì chỉ còn các khu có ở mọi chi nhánh. */
export function zonesForBranch(branchId) {
  const n = branchNumber(branchId);
  return GATE_ZONES.filter((z) => z.branches === 'all' || (z.branches === 'even' && n != null && n % 2 === 0));
}

/** Các cửa của một chi nhánh theo seed: [{ key: 'G1', zone: 'Gym', number: 1 }, ...]. */
export function gatesForBranch(branchId) {
  return zonesForBranch(branchId).flatMap((z) => z.gates.map((number) => ({ key: `${z.letter}${number}`, zone: z.name, number })));
}
