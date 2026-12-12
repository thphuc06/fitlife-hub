import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TIERS, TIER_WINDOW_MONTHS, POINT_UNIT, TIER_RULES, POINT_RULES } from '../src/content/tiers.js';
import { PATHS, LEGACY_PATHS, MANAGEMENT_SECTIONS } from '../src/routes/paths.js';

const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');

function sourceFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return sourceFiles(full);
    return /\.(jsx?|css)$/.test(name) ? [full] : [];
  });
}

/** Bỏ chú thích trong mã nguồn: phần kiểm tra chỉ quan tâm tới chữ người dùng nhìn thấy. */
function withoutComments(text) {
  return text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
}

// ---------- Nội dung hạng thành viên ----------

test('ba hạng đúng tên, đúng thứ tự, ngưỡng tăng dần và hạng khởi đầu không yêu cầu chi tiêu', () => {
  assert.deepEqual(TIERS.map((t) => t.name), ['Silver', 'Gold', 'Platinum']);
  assert.equal(TIERS[0].threshold, 0);
  assert.equal(TIERS[0].discountPercent, 0);
  for (let i = 1; i < TIERS.length; i += 1) {
    assert.ok(TIERS[i].threshold > TIERS[i - 1].threshold, 'ngưỡng chi tiêu tăng dần');
    assert.ok(TIERS[i].discountPercent > TIERS[i - 1].discountPercent, 'tỷ lệ giảm tăng dần');
  }
});

test('số liệu hạng khớp bảng HANG trong dữ liệu khởi tạo của nhóm (seed.sql)', () => {
  // Nguồn: sql/05_seed/seed.sql, bảng HANG (TenHang, NguongChiTieuToiThieu, TyLeGiamGia). Nếu nhóm đổi seed, cập nhật content/tiers.js cùng lúc.
  assert.deepEqual(TIERS.map((t) => [t.name, t.threshold, t.discountPercent]), [['Silver', 0, 0], ['Gold', 10000000, 5], ['Platinum', 30000000, 10]]);
  assert.equal(TIER_WINDOW_MONTHS, 12);
  assert.equal(POINT_UNIT, 100000);
});

test('quyền lợi chỉ gồm những gì đồ án định nghĩa: giảm giá hóa đơn theo hạng và tích điểm', () => {
  const text = JSON.stringify({ TIERS, TIER_RULES, POINT_RULES }).toLowerCase();
  for (const banned of ['voucher', 'vip', 'ưu tiên', 'khuyến mãi', 'promotion', 'đổi điểm lấy', 'quà tặng', 'miễn phí']) {
    assert.equal(text.includes(banned), false, `nội dung hạng không được nhắc tới "${banned}"`);
  }
  for (const tier of TIERS) {
    assert.ok(tier.benefits.length >= 1);
    assert.ok(tier.benefits.every((b) => /giảm|điểm/i.test(b)), 'mỗi quyền lợi là giảm giá hoặc tích điểm');
  }
  assert.equal(TIERS[0].benefits.some((b) => /giảm/i.test(b)), false, 'Silver không có giảm giá');
});

// ---------- Đường dẫn ----------

test('đường dẫn cũ chuyển sang đường dẫn mới đang tồn tại', () => {
  const current = new Set(Object.values(PATHS));
  assert.deepEqual(LEGACY_PATHS, { '/truy-cap': '/dang-nhap', '/demo/the-thanh-vien': '/hang-thanh-vien', '/demo/cua-kiem-soat': '/cong-cu-mo-phong/cua-kiem-soat' });
  for (const [from, to] of Object.entries(LEGACY_PATHS)) {
    assert.ok(current.has(to), `${to} phải là một đường dẫn hiện có`);
    assert.equal(current.has(from), false, `${from} không còn là đường dẫn chính`);
  }
});

test('khu vực quản lý có đủ bảy nhóm báo cáo, không có công cụ mô phỏng trong danh sách báo cáo', () => {
  assert.deepEqual(MANAGEMENT_SECTIONS.map((s) => s.slug).sort(), ['ban-hang', 'dich-vu-pt', 'doanh-thu', 'hoi-vien', 'nhan-su', 'ton-kho', 'van-hanh']);
  assert.ok(MANAGEMENT_SECTIONS.every((s) => s.name && s.group && s.summary));
  assert.equal(JSON.stringify(MANAGEMENT_SECTIONS).toLowerCase().includes('mô phỏng'), false);
});

// ---------- Rà soát chữ trên giao diện ----------

const UI_FILES = sourceFiles(SRC).filter((f) => /\.jsx?$/.test(f));
// Performance Inspector là công cụ kỹ thuật của người trình bày: được phép dùng thuật ngữ kỹ thuật.
const CUSTOMER_FILES = UI_FILES.filter((f) => !/features[\\/]demo[\\/]Inspector/.test(f) && !/lib[\\/]inspector/.test(f));

test('không còn thông báo phát triển cũ hoặc thuật ngữ đã thay thế trên giao diện', () => {
  const banned = [
    'đang hoàn thiện', 'Đang hoàn thiện', 'Sẵn sàng', 'Cổng thành viên', 'Vào cổng thành viên', 'Cổng truy cập demo', 'Chọn lối vào',
    'Đổi danh tính', 'danh tính', 'Vào khu vực hội viên', 'Vào khu vực huấn luyện viên', 'Vào khu vực quản lý',
    'Trình diễn ba khu vực', 'Ba chất liệu', 'demo học thuật', 'Không phải dịch vụ thương mại', 'Cần chọn danh tính',
    'Đây không phải đăng nhập bằng mật khẩu', 'Dữ liệu do cơ sở dữ liệu trả về', 'Website không viết SQL', 'Nguồn: usp_', 'TẬP NGHIÊM TÚC', 'Tập nghiêm túc',
  ];
  const hits = [];
  for (const file of CUSTOMER_FILES) {
    const text = withoutComments(readFileSync(file, 'utf8'));
    for (const phrase of banned) if (text.includes(phrase)) hits.push(`${path.relative(SRC, file)}: "${phrase}"`);
  }
  assert.deepEqual(hits, []);
});

test('giao diện khách hàng không nhắc tới Stored Procedure, SQL Server hay chế độ dữ liệu', () => {
  const technical = [/usp_[A-Za-z]+/, /Stored Procedure/, /SQL Server/, /Preview Mode/, /Database Mode/, /result set/i, /fixture/i];
  // Các tệp chỉ chứa tên trường kỹ thuật (khóa truy vấn, hằng số), không phải chữ hiển thị
  const allow = [/hooks[\\/]/, /services[\\/]/, /features[\\/]member[\\/]AppointmentDialogs\.jsx$/];
  const hits = [];
  for (const file of CUSTOMER_FILES.filter((f) => !allow.some((a) => a.test(f)))) {
    const text = withoutComments(readFileSync(file, 'utf8'));
    for (const pattern of technical) if (pattern.test(text)) hits.push(`${path.relative(SRC, file)}: ${pattern}`);
  }
  assert.deepEqual(hits, []);
});

test('không có lời kêu gọi "Đăng ký": hệ thống không hỗ trợ tạo tài khoản mới', () => {
  const hits = CUSTOMER_FILES.filter((f) => /[Đđ]ăng ký/.test(withoutComments(readFileSync(f, 'utf8')))).map((f) => path.relative(SRC, f));
  assert.deepEqual(hits, []);
});

test('tên chất liệu thẻ chỉ còn trong mã nguồn thiết kế, không được hiển thị', () => {
  const materials = /Brushed Silver|Champagne Gold|Iridescent Titanium/;
  const hits = CUSTOMER_FILES.filter((f) => !/lib[\\/]tier\.js$/.test(f) && materials.test(withoutComments(readFileSync(f, 'utf8')))).map((f) => path.relative(SRC, f));
  assert.deepEqual(hits, []);
  const usesMaterialField = UI_FILES.filter((f) => /\.material\b/.test(withoutComments(readFileSync(f, 'utf8')))).map((f) => path.relative(SRC, f));
  assert.deepEqual(usesMaterialField, [], 'không thành phần nào đọc trường material để hiển thị');
});

test('khẩu hiệu mới có mặt trên trang chủ', () => {
  const landing = readFileSync(path.join(SRC, 'features', 'public', 'LandingPage.jsx'), 'utf8');
  assert.match(landing, /Mỗi chuyển động, một bước tiến\./);
  assert.match(landing, /Một bước tiến\./);
  const footer = readFileSync(path.join(SRC, 'features', 'public', 'PublicChrome.jsx'), 'utf8');
  assert.match(footer, /Mỗi chuyển động, một bước tiến\./);
  assert.doesNotMatch(landing, /Tập hôm nay|Việc của bạn chỉ là đến tập|tại mọi chi nhánh/);
});

test('mọi hiệu ứng tôn trọng prefers-reduced-motion', () => {
  const base = readFileSync(path.join(SRC, 'styles', 'base.css'), 'utf8');
  assert.match(base, /prefers-reduced-motion:\s*reduce/);
  const reveal = readFileSync(path.join(SRC, 'hooks', 'useReveal.js'), 'utf8');
  assert.match(reveal, /prefers-reduced-motion/);
});
