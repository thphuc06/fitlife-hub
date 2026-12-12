import { localNaiveNow, naiveToMs, msToNaive } from '../database/serialize.js';

const TTL_MS = 60000;

/**
 * Đồng hồ dùng cho GỢI Ý trên giao diện (còn bao lâu tới giờ tập, gói đã bắt đầu chưa).
 * Quy tắc nghiệp vụ luôn do Stored Procedure quyết định theo SYSDATETIME() của SQL Server.
 *
 * source:
 *  - 'sqlserver': lấy từ máy chủ CSDL (một câu SELECT chẩn đoán, lưu độ lệch trong 60 giây)
 *  - 'fixture'  : Preview Mode
 *  - 'backend'  : không đọc được đồng hồ CSDL, dùng giờ của tiến trình Node — chỉ là ước lượng
 */
export function createClock({ driver }) {
  let cached = null;

  async function now() {
    const local = localNaiveNow();
    if (cached && Date.now() - cached.at < TTL_MS) {
      return { now: msToNaive(naiveToMs(local) + cached.offsetMs), source: cached.source, tzOffset: cached.tzOffset };
    }
    try {
      const server = await driver.serverClock();
      if (server?.now) {
        cached = { at: Date.now(), offsetMs: naiveToMs(server.now) - naiveToMs(local), source: driver.source, tzOffset: server.tzOffset ?? null };
        return { now: server.now, source: cached.source, tzOffset: cached.tzOffset };
      }
    } catch {
      // bỏ qua: rơi về đồng hồ backend
    }
    return { now: local, source: 'backend', tzOffset: null };
  }

  return { now };
}
