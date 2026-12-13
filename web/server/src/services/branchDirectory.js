const TTL_MS = 10 * 60000;

/**
 * Danh bạ chi nhánh (mã -> tên).
 * Không có SP tra cứu chi nhánh trong phạm vi hiện tại, nên danh bạ lấy từ usp_SoSanhDoanhThu:
 * SP này luôn trả đủ mọi chi nhánh kèm TenCN. Backend chỉ giữ lại MaCN và TenCN, lưu tạm 10 phút.
 * Khi Phúc bổ sung SP tra cứu chi nhánh, chỉ cần thay phần thân hàm load().
 */
export function createBranchDirectory({ call }) {
  let cached = null;

  async function load(ctx) {
    const year = new Date().getFullYear();
    const result = await call('usp_SoSanhDoanhThu', { Nam: year, ThangTu: 1, ThangDen: 12 }, ctx);
    const rows = result.recordsets[0] || [];
    return rows
      .map((row) => ({ id: String(row.MaCN).trim(), name: row.TenCN }))
      .sort((a, b) => a.id.localeCompare(b.id));
  }

  async function list(ctx) {
    if (cached && Date.now() - cached.at < TTL_MS) return cached.items;
    const items = await load(ctx);
    cached = { at: Date.now(), items };
    return items;
  }

  /** Bản đồ mã -> tên; trả Map rỗng nếu không tra được, để nơi gọi hiển thị mã thay cho tên. */
  async function names(ctx) {
    try {
      return new Map((await list(ctx)).map((b) => [b.id, b.name]));
    } catch {
      return new Map();
    }
  }

  return { list, names };
}
