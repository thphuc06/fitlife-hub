/**
 * Lựa chọn cửa của công cụ mô phỏng cửa kiểm soát.
 * Danh sách cửa của từng chi nhánh do backend trả về (GET /api/demo/gate/options, trường branches[].gates),
 * theo bố trí của sql/05_seed/seed.sql: chi nhánh số lẻ không có cửa Spa.
 */

/** Các lựa chọn "Khu và cửa" của một chi nhánh: [{ value: 'G1', label: 'Gym, cửa 1' }, ...]. */
export function gateChoices(branches, branchId) {
  const branch = (branches ?? []).find((b) => b.id === branchId);
  return (branch?.gates ?? []).map((g) => ({ value: g.key, label: `${g.zone}, cửa ${g.number}` }));
}

/**
 * Giữ cửa đang chọn nếu chi nhánh mới vẫn có cửa đó; nếu không (ví dụ đang chọn Spa rồi chuyển sang chi nhánh số lẻ)
 * thì chuyển về cửa đầu tiên của chi nhánh mới. Chi nhánh không có lựa chọn nào thì giữ nguyên.
 */
export function reconcileGateKey(currentKey, choices) {
  if (!choices || choices.length === 0) return currentKey;
  return choices.some((c) => c.value === currentKey) ? currentKey : choices[0].value;
}
