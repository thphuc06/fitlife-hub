/**
 * Kiểm tra một cơ sở dữ liệu trước khi demo ở Database Mode:  npm run db:check  (chạy từ thư mục web/)
 *
 * CHỈ ĐỌC. Các bước: cấu hình, kết nối, đồng hồ và múi giờ, rồi gọi các Stored Procedure đọc đại diện và đối chiếu
 * tên cột của từng result set với hình dạng mà giao diện đang dùng. Không gọi Stored Procedure ghi, không truy vấn
 * bảng nghiệp vụ, không chạy script của nhóm (01_create.sql, 09_measure.sql ...).
 *
 * Tùy chọn trong web/.env (không bắt buộc): DB_CHECK_MEMBER_ID, DB_CHECK_TRAINER_ID, DB_CHECK_BRANCH_ID.
 * Thiếu mã hội viên hoặc mã HLV thì nhóm lời gọi tương ứng được ghi là "bỏ qua", không bị coi là đạt.
 */
import { loadEnvFile, loadConfig } from '../src/config/env.js';
import { createMssqlDriver } from '../src/database/mssqlDriver.js';
import { createGateway } from '../src/database/gateway.js';
import { localNaiveNow, naiveToMs } from '../src/database/serialize.js';
import { compareShape, expectedShapes, readProbes } from './lib/readProbes.js';

loadEnvFile();
const config = loadConfig({ ...process.env, DATA_MODE: 'database' });
const line = (status, text) => console.log(`${status.padEnd(8)}${text}`);

/** Diễn giải lỗi kết nối thường gặp. Không in mật khẩu hay connection string. */
function explain(err) {
  const code = err.driverCode ?? err.code ?? err.originalError?.code ?? '';
  const number = err.sqlNumber ?? err.number ?? err.originalError?.number;
  const text = `${err.internalMessage ?? ''} ${err.message ?? ''} ${err.originalError?.message ?? ''}`;
  if (number === 18456 || code === 'ELOGIN') return 'Đăng nhập bị từ chối: kiểm tra DB_USER và DB_PASSWORD trong web/.env (mật khẩu trùng với MSSQL_SA_PASSWORD lúc tạo container).';
  if (number === 4060) return `Không mở được cơ sở dữ liệu "${config.db.database}": kiểm tra DB_NAME, và đã chạy các script của nhóm trên máy chủ này chưa.`;
  if (number === 2812) return 'Thiếu Stored Procedure: cơ sở dữ liệu chưa chạy sql/06_procedures.sql hoặc đang ở phiên bản cũ.';
  if (/self[- ]signed|certificate/i.test(text)) return 'Lỗi chứng chỉ: SQL Server trong Docker dùng chứng chỉ tự ký, đặt DB_TRUST_SERVER_CERT=true.';
  if (code === 'ESOCKET' || /ECONNREFUSED|ENOTFOUND|EHOSTUNREACH/.test(text)) return `Không tới được ${config.db.server}:${config.db.port}: container SQL Server chưa chạy (docker ps), sai DB_SERVER/DB_PORT, hoặc cổng chưa được publish.`;
  if (code === 'ETIMEOUT' || err.category === 'timeout') return 'Hết thời gian chờ: máy chủ đang khởi động hoặc quá tải; thử lại sau vài giây, hoặc tăng DB_CONNECTION_TIMEOUT_MS / DB_REQUEST_TIMEOUT_MS.';
  return `Lỗi ${err.category ?? code ?? err.name}${number ? ` (SQL ${number})` : ''}.`;
}

if (config.missingDb.length > 0) {
  line('LỖI', `Thiếu cấu hình trong web/.env: ${config.missingDb.join(', ')}. Sao chép web/.env.example thành web/.env rồi điền giá trị.`);
  process.exit(1);
}
if (/^(your_password_here|changeme|password)$/i.test(config.db.password ?? '')) line('CẢNH BÁO', 'DB_PASSWORD có vẻ vẫn là giá trị mẫu của .env.example.');

const driver = createMssqlDriver(config);
const { call } = createGateway({ driver });
const summary = { ok: 0, mismatch: 0, failed: 0, skipped: 0 };

try {
  console.log(`Cơ sở dữ liệu: ${config.db.database} tại ${config.db.server}:${config.db.port} (người dùng ${config.db.user}). Chỉ đọc.\n`);

  // 1. Kết nối và đồng hồ
  let now = localNaiveNow();
  try {
    const server = await driver.serverClock();
    line('đạt', 'Kết nối và đăng nhập');
    if (server) {
      const local = localNaiveNow();
      const diffMinutes = Math.round((naiveToMs(server.now) - naiveToMs(local)) / 60000);
      now = server.now;
      line(Math.abs(diffMinutes) <= 2 ? 'đạt' : 'CẢNH BÁO', `Đồng hồ SQL Server ${server.now} (${server.tzOffset}), máy này ${local}${Math.abs(diffMinutes) <= 2 ? '' : `: lệch ${diffMinutes} phút. Lệch khoảng -420 phút nghĩa là container chạy giờ UTC; xem README mục "Múi giờ".`}`);
    } else {
      line('bỏ qua', 'Đồng hồ SQL Server (DB_CLOCK_QUERY=false): website sẽ dùng đồng hồ của backend.');
    }
  } catch (err) {
    line('LỖI', explain(err));
    throw Object.assign(new Error('stop'), { reported: true });
  }

  // 2. Danh tính dùng cho các lời gọi có tham số
  const ids = { branchId: process.env.DB_CHECK_BRANCH_ID || null, memberId: Number(process.env.DB_CHECK_MEMBER_ID) || null, trainerId: process.env.DB_CHECK_TRAINER_ID || null, package: null, invoiceId: null };
  if (!ids.branchId) {
    const year = Number(now.slice(0, 4));
    const branches = await call('usp_SoSanhDoanhThu', { Nam: year, ThangTu: 1, ThangDen: 12 }).catch(() => null);
    ids.branchId = branches?.recordsets[0]?.[0]?.MaCN?.trim() ?? null;
  }
  if (ids.memberId) {
    const overview = await call('usp_XemHangVaGoi', { MaHV: ids.memberId }).catch(() => null);
    const pt = overview?.recordsets[1]?.find((p) => p.SoBuoiConLai != null && p.SoBuoiConLai > 0);
    if (pt) ids.package = { MaHD: pt.MaHD, STT: pt.STT };
    if (overview && overview.recordsets[0].length === 0) line('CẢNH BÁO', `DB_CHECK_MEMBER_ID=${ids.memberId}: không có hội viên này trong kết quả của usp_XemHangVaGoi.`);
    const invoices = await call('usp_TraCuuHoaDon', { TuNgay: `${Number(now.slice(0, 4)) - 1}-01-01`, DenNgay: now.slice(0, 10), MaHV: ids.memberId }).catch(() => null);
    ids.invoiceId = invoices?.recordsets[0]?.[0]?.MaHD ?? null;
  }
  console.log(`\nDanh tính kiểm tra: chi nhánh ${ids.branchId ?? 'không có'}, hội viên ${ids.memberId ?? 'chưa đặt DB_CHECK_MEMBER_ID'}, HLV ${ids.trainerId ?? 'chưa đặt DB_CHECK_TRAINER_ID'}\n`);

  // 3. Stored Procedure đọc và hình dạng kết quả
  const shapes = await expectedShapes();
  const planned = new Set(readProbes(now, { branchId: 'x', memberId: 1, trainerId: 'x', package: { MaHD: 1, STT: 1 }, invoiceId: 1 }).map((p) => p.sp));
  const probes = readProbes(now, ids);
  for (const probe of probes) {
    try {
      const result = await call(probe.sp, probe.params);
      const verdicts = compareShape(shapes.get(probe.sp), result.columns);
      const bad = verdicts.filter((v) => v.verdict === 'missing_columns' || v.verdict === 'missing_result_set');
      const rows = result.recordsets.map((r) => r.length).join(' + ');
      if (bad.length) {
        summary.mismatch += 1;
        line('LỆCH', `${probe.sp}: ${bad.map((v) => `result set ${v.index + 1} thiếu ${v.missing.join(', ')}`).join('; ')}`);
      } else {
        summary.ok += 1;
        const extra = verdicts.flatMap((v) => v.extra ?? []);
        line('đạt', `${probe.sp}: ${result.recordsets.length} result set, ${rows} dòng, ${result.durationMs} ms${extra.length ? ` (cột website chưa dùng: ${extra.join(', ')})` : ''}`);
      }
    } catch (err) {
      summary.failed += 1;
      line('LỖI', `${probe.sp}: ${explain(err)}`);
    }
    planned.delete(probe.sp);
  }
  for (const sp of planned) { summary.skipped += 1; line('bỏ qua', `${sp}: thiếu danh tính hoặc dữ liệu để gọi`); }

  console.log(`\nKết quả: ${summary.ok} đạt, ${summary.mismatch} lệch hình dạng, ${summary.failed} lỗi, ${summary.skipped} bỏ qua.`);
  console.log('Thời gian là thời gian gọi qua driver đo tại máy này, không phải thời gian thực thi nội bộ của SQL Server.');
  console.log('Các Stored Procedure ghi (đặt, hủy, đổi lịch, đánh giá, ghi kết quả, check-in, check-out) không được gọi ở đây; xem npm run test:integration.');
  if (summary.mismatch + summary.failed > 0) process.exitCode = 1;
} catch (err) {
  if (!err.reported) line('LỖI', explain(err));
  process.exitCode = 1;
} finally {
  await driver.close();
}
