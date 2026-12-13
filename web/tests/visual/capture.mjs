/**
 * Chụp màn hình và kiểm tra responsive bằng Chrome đã cài trên máy (playwright-core, không tải trình duyệt).
 *
 *   1. Chạy ứng dụng ở Preview Mode:  INSPECTOR_ENABLED=true npm run start:preview   (sau khi npm run build)
 *   2. Ở terminal khác:               npm run shots
 *
 * Đây là kiểm thử bằng Chromium với viewport mô phỏng. Nó KHÔNG thay cho kiểm thử trên Safari
 * hay trên iPhone, iPad thật. Ảnh chụp ở Preview Mode là ảnh của dữ liệu minh họa.
 * Biến môi trường: BASE_URL (mặc định http://127.0.0.1:4000), SHOTS_DIR, ONLY (lọc theo tên, cách nhau dấu phẩy).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const here = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE_URL || 'http://127.0.0.1:4000';
const OUT = process.env.SHOTS_DIR || path.join(here, 'output');
const ONLY = (process.env.ONLY || '').split(',').map((s) => s.trim()).filter(Boolean);

const VIEWPORTS = {
  'mobile-360': { width: 360, height: 800, mobile: true },
  'mobile-390': { width: 390, height: 844, mobile: true },
  'mobile-430': { width: 430, height: 932, mobile: true },
  'tablet-768': { width: 768, height: 1024, mobile: true },
  'tablet-820': { width: 820, height: 1180, mobile: true },
  'tablet-1180': { width: 1180, height: 820, mobile: true },
  'laptop-1280': { width: 1280, height: 800 },
  'desktop-1440': { width: 1440, height: 900 },
  'desktop-1920': { width: 1920, height: 1080 },
};

const report = { base: BASE, engine: 'Chromium (Chrome đã cài), viewport mô phỏng', shots: [], overflow: [], consoleErrors: [] };

async function newPage(browser, viewportName) {
  const vp = VIEWPORTS[viewportName];
  const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: vp.mobile ? 2 : 1, isMobile: Boolean(vp.mobile), hasTouch: Boolean(vp.mobile), locale: 'vi-VN', reducedMotion: 'reduce' });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on('console', (msg) => { if (msg.type() === 'error' && !/status of 409/.test(msg.text())) report.consoleErrors.push({ viewport: viewportName, url: page.url(), text: msg.text().slice(0, 300) }); });
  page.on('pageerror', (err) => report.consoleErrors.push({ viewport: viewportName, url: page.url(), text: `pageerror: ${err.message}`.slice(0, 300) }));
  return { context, page };
}

async function settle(page) {
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(250);
}

async function shot(page, viewportName, name, { fullPage = true, keepPointer = false } = {}) {
  const overflow = await page.evaluate(() => {
    const doc = document.documentElement;
    const wide = [...document.querySelectorAll('body *')].filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.right > window.innerWidth + 1 && getComputedStyle(el).position !== 'fixed' && !el.closest('.slots__dates, .mgmt__side, .spread, .hero__plane, .login__plane, .tablescroll, .tiers__tablewrap, .insp__scroll');
    }).slice(0, 3).map((el) => `${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]}`);
    return { scrollWidth: doc.scrollWidth, innerWidth: window.innerWidth, wide };
  });
  if (overflow.scrollWidth > overflow.innerWidth + 1) report.overflow.push({ viewport: viewportName, name, ...overflow });
  const file = path.join(OUT, `${name}__${viewportName}.png`);
  // Đưa con trỏ ra khỏi nội dung để ảnh không dính tooltip hay trạng thái hover ngoài ý muốn
  if (!keepPointer) await page.mouse.move(0, 0);
  if (fullPage) {
    // Chụp cả trang bằng cách kéo dài viewport: ổn định hơn chế độ fullPage với các đơn vị vw, svh, cqw.
    const vp = VIEWPORTS[viewportName];
    const height = Math.min(await page.evaluate(() => document.documentElement.scrollHeight), 9000);
    await page.setViewportSize({ width: vp.width, height: Math.max(height, vp.height) });
    await page.waitForTimeout(200);
    await page.screenshot({ path: file });
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.waitForTimeout(100);
  } else {
    await page.screenshot({ path: file });
  }
  report.shots.push(path.basename(file));
}

async function signInMember(page, memberId) {
  await page.context().clearCookies();
  await page.goto(`${BASE}/dang-nhap`);
  await settle(page);
  await page.locator('.login__form input[inputmode="numeric"]').first().fill(String(memberId));
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await page.waitForURL('**/hoi-vien');
  await settle(page);
}

async function signInTrainer(page, employeeId = 'NV0003') {
  await page.context().clearCookies();
  await page.goto(`${BASE}/dang-nhap?vai-tro=hlv`); await settle(page);
  await page.locator('.login__form input').first().fill(employeeId);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await page.waitForURL('**/hlv'); await settle(page);
}

async function signInManager(page, branchId = 'CN01') {
  await page.context().clearCookies();
  await page.goto(`${BASE}/dang-nhap?vai-tro=quan-ly`); await settle(page);
  await page.locator('.login__form select').first().selectOption(branchId);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await page.waitForURL('**/quan-ly'); await settle(page);
}

const want = (name) => ONLY.length === 0 || ONLY.some((o) => name.includes(o));

const SCENARIOS = [
  { name: 'landing', viewports: Object.keys(VIEWPORTS), run: async (page, vp) => { await page.goto(BASE); await settle(page); await shot(page, vp, 'landing'); } },
  { name: 'landing-fold', viewports: ['desktop-1440', 'desktop-1920', 'laptop-1280', 'tablet-1180', 'tablet-820', 'mobile-390', 'mobile-360'], run: async (page, vp) => { await page.goto(BASE); await settle(page); await shot(page, vp, 'landing-fold', { fullPage: false }); } },
  {
    name: 'login', viewports: ['desktop-1440', 'tablet-820', 'mobile-390', 'mobile-360'],
    run: async (page, vp) => {
      await page.context().clearCookies();
      await page.goto(`${BASE}/dang-nhap`); await settle(page);
      await shot(page, vp, 'login');
      await page.locator('.samples summary').click(); await page.waitForTimeout(200);
      await shot(page, vp, 'login-samples', { fullPage: false });
      if (vp !== 'desktop-1440') return;
      await page.getByRole('tab', { name: 'Quản lý' }).click(); await settle(page);
      await shot(page, vp, 'login-manager', { fullPage: false });
      // Đường dẫn của phiên bản trước phải chuyển sang đường dẫn mới
      for (const [from, to] of [['/truy-cap?vai-tro=hlv', '/dang-nhap?vai-tro=hlv'], ['/demo/the-thanh-vien', '/hang-thanh-vien']]) {
        await page.goto(`${BASE}${from}`); await settle(page);
        const now = new URL(page.url());
        if (`${now.pathname}${now.search}` !== to) report.consoleErrors.push({ viewport: vp, url: page.url(), text: `Chuyển hướng sai: ${from} phải tới ${to}` });
      }
    },
  },
  { name: 'tiers', viewports: ['desktop-1440', 'tablet-1180', 'tablet-820', 'mobile-390', 'mobile-360'], run: async (page, vp) => { await page.goto(`${BASE}/hang-thanh-vien`); await settle(page); await shot(page, vp, 'tiers'); } },
  ...[[1001, 'silver'], [1002, 'gold'], [1003, 'platinum']].map(([id, tier]) => ({
    name: `overview-${tier}`, viewports: tier === 'silver' ? Object.keys(VIEWPORTS) : ['desktop-1440', 'mobile-390'],
    run: async (page, vp) => {
      await signInMember(page, id);
      await shot(page, vp, `overview-${tier}`);
      await page.locator('.mcard').first().screenshot({ path: path.join(OUT, `card-${tier}__${vp}.png`) });
    },
  })),
  { name: 'overview-empty', viewports: ['mobile-390'], run: async (page, vp) => { await signInMember(page, 1004); await shot(page, vp, 'overview-no-pt'); } },
  {
    name: 'schedule', viewports: ['desktop-1440', 'tablet-820', 'mobile-390'],
    run: async (page, vp) => {
      await signInMember(page, 1002);
      await page.goto(`${BASE}/hoi-vien/lich-pt`); await settle(page);
      await shot(page, vp, 'schedule');
      await page.getByRole('button', { name: 'Hủy lịch' }).first().click(); await page.waitForTimeout(250);
      await shot(page, vp, 'schedule-cancel-dialog', { fullPage: false });
      await page.getByRole('button', { name: 'Hủy lịch này' }).click(); await page.waitForTimeout(500);
      await shot(page, vp, 'schedule-cancel-rejected', { fullPage: false });
    },
  },
  {
    name: 'reschedule', viewports: ['desktop-1440', 'mobile-390'],
    run: async (page, vp) => {
      await signInMember(page, 1001);
      await page.goto(`${BASE}/hoi-vien/lich-pt`); await settle(page);
      await page.getByRole('button', { name: 'Đổi lịch' }).first().click(); await settle(page);
      await page.locator('.dialog .datechip').nth(1).click(); await page.locator('.dialog .timechip').nth(2).click(); await page.waitForTimeout(300);
      await shot(page, vp, 'reschedule-verified', { fullPage: false });
      await signInMember(page, 1003);
      await page.goto(`${BASE}/hoi-vien/lich-pt`); await settle(page);
      await page.getByRole('button', { name: 'Đổi lịch' }).first().click(); await settle(page);
      await shot(page, vp, 'reschedule-unverified', { fullPage: false });
    },
  },
  {
    name: 'booking', viewports: ['desktop-1440', 'tablet-820', 'tablet-1180', 'mobile-390', 'mobile-360'],
    run: async (page, vp) => {
      await signInMember(page, 1001);
      await page.goto(`${BASE}/hoi-vien/lich-pt/dat-lich`); await settle(page);
      await shot(page, vp, 'booking-1-slots');
      await page.locator('.datechip').nth(2).click(); await page.locator('.timechip').nth(1).click(); await page.waitForTimeout(350);
      await shot(page, vp, 'booking-2-review', { fullPage: false });
      // Preview Mode giữ trạng thái trong bộ nhớ: chỉ xác nhận ở hai viewport để gói minh họa còn buổi cho các viewport sau.
      if (vp !== 'desktop-1440' && vp !== 'mobile-390') return;
      await page.getByRole('button', { name: 'Xác nhận đặt lịch' }).click(); await settle(page);
      await shot(page, vp, 'booking-3-done', { fullPage: false });
    },
  },
  {
    name: 'history', viewports: ['desktop-1440', 'mobile-390'],
    run: async (page, vp) => {
      await signInMember(page, 1001);
      await page.goto(`${BASE}/hoi-vien/lich-su`); await settle(page);
      await shot(page, vp, 'history-sessions');
      await page.getByRole('button', { name: 'Đánh giá' }).first().click(); await page.waitForTimeout(200);
      await page.getByRole('radio', { name: /4 điểm/ }).click(); await page.waitForTimeout(300);
      await shot(page, vp, 'history-review-dialog', { fullPage: false });
      await page.keyboard.press('Escape');
      await page.goto(`${BASE}/hoi-vien/lich-su?tab=check-in`); await settle(page);
      await shot(page, vp, 'history-checkins');
    },
  },
  {
    name: 'packages', viewports: ['desktop-1440', 'mobile-390'],
    run: async (page, vp) => { await signInMember(page, 1003); await page.goto(`${BASE}/hoi-vien/goi-tap`); await settle(page); await shot(page, vp, 'packages'); },
  },
  {
    name: 'invoices', viewports: ['desktop-1440', 'tablet-768', 'mobile-390'],
    run: async (page, vp) => {
      await signInMember(page, 1001);
      await page.goto(`${BASE}/hoi-vien/hoa-don`); await settle(page);
      await shot(page, vp, 'invoices');
      await page.getByRole('button', { name: /Xem chi tiết hóa đơn/ }).first().click(); await settle(page);
      await shot(page, vp, 'invoice-detail', { fullPage: false });
    },
  },
  {
    name: 'inspector', viewports: ['desktop-1440', 'mobile-390'],
    run: async (page, vp) => {
      await signInMember(page, 1001);
      const toggle = page.locator('.insp-toggle');
      if (await toggle.count() === 0) { report.shots.push('inspector: bỏ qua (backend chưa bật INSPECTOR_ENABLED)'); return; }
      await toggle.click();
      await page.goto(`${BASE}/hoi-vien/lich-pt`); await settle(page);
      await page.getByRole('button', { name: 'Đổi lịch' }).first().click(); await settle(page);
      await page.keyboard.press('Escape');
      await page.locator('.insp-toggle').click(); await page.waitForTimeout(200);
      await shot(page, vp, 'inspector', { fullPage: false });
    },
  },
  {
    name: 'trainer-day', viewports: ['desktop-1440', 'tablet-820', 'mobile-390'],
    run: async (page, vp) => {
      await signInTrainer(page);
      await shot(page, vp, 'trainer-day');
      // Preview giữ trạng thái trong bộ nhớ: viewport chạy sau có thể không còn buổi 07:00 chờ ghi, nên lấy buổi đầu tiên còn chờ.
      await page.getByRole('button', { name: /Ghi kết quả buổi/ }).first().click(); await page.waitForTimeout(250);
      await page.getByRole('radio', { name: 'Đã hoàn thành' }).click(); await page.waitForTimeout(300);
      await shot(page, vp, 'trainer-result-dialog', { fullPage: false });
      if (vp !== 'desktop-1440') return; // Preview giữ trạng thái trong bộ nhớ: chỉ ghi kết quả ở một viewport
      await page.getByRole('button', { name: 'Ghi Đã hoàn thành' }).click(); await settle(page);
      await page.getByRole('button', { name: /Ghi kết quả buổi 08:00/ }).click(); await page.waitForTimeout(250);
      await page.getByRole('radio', { name: 'Đã hoàn thành' }).click();
      await page.getByRole('button', { name: 'Ghi Đã hoàn thành' }).click(); await page.waitForTimeout(600);
      await shot(page, vp, 'trainer-result-rejected', { fullPage: false });
      await page.keyboard.press('Escape'); await settle(page);
      await shot(page, vp, 'trainer-day-after-recording');
    },
  },
  {
    name: 'trainer-earnings', viewports: ['desktop-1440', 'tablet-820', 'mobile-390'],
    run: async (page, vp) => {
      await signInTrainer(page, 'NV0010');
      await page.getByRole('link', { name: 'Thu nhập PT', exact: true }).click(); await settle(page);
      await page.getByRole('heading', { name: 'Thu nhập từ PT' }).waitFor();
      await shot(page, vp, 'trainer-earnings');
      await page.getByLabel('Năm', { exact: true }).selectOption({ index: 2 }); await settle(page);
      await shot(page, vp, 'trainer-earnings-empty');
    },
  },
  {
    name: 'trainer-cancel', viewports: ['desktop-1440', 'tablet-820', 'mobile-390'],
    run: async (page, vp) => {
      await signInTrainer(page);
      const candidates = await page.evaluate(async () => {
        const today = (await (await fetch('/api/trainer/schedule')).json()).data.date;
        const dates = Array.from({length: 7}, (_, i) => {
          const d = new Date(`${today}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + i); return d.toISOString().slice(0, 10);
        });
        const days = await Promise.all(dates.map(async date => (await (await fetch(`/api/trainer/schedule?date=${date}`)).json()).data));
        return days.flatMap(d => d.sessions).filter(s => s.hint.canCancel);
      });
      const normal = candidates.find(s => !s.hint.lateCancellation);
      if (!normal) throw new Error('Không tìm thấy lịch hủy thông thường trong dữ liệu mẫu.');
      const late = candidates.find(s => s.hint.lateCancellation);
      for (const [name, session] of [['normal', normal], ['late', late]]) {
        if (!session) { report.shots.push(`trainer-cancel-${name}: bỏ qua, không có lịch phù hợp với đồng hồ hiện tại`); continue; }
        await page.goto(`${BASE}/hlv?ngay=${session.date}`); await settle(page);
        await page.getByRole('button', { name: `Hủy lịch buổi ${session.startTime} của ${session.memberName}`, exact: true }).click();
        await page.getByRole('dialog').waitFor({ state: 'visible' });
        await shot(page, vp, `trainer-cancel-${name}`, { fullPage: false });
        await page.getByRole('button', { name: 'Giữ lịch' }).click(); await settle(page);
      }
    },
  },
  {
    name: 'trainer-week', viewports: ['desktop-1440', 'tablet-1180', 'tablet-820', 'mobile-390'],
    run: async (page, vp) => {
      await signInTrainer(page);
      await page.goto(`${BASE}/hlv?che-do=tuan`); await settle(page);
      await shot(page, vp, 'trainer-week');
      await page.getByRole('button', { name: 'Tuần sau' }).click(); await settle(page);
      await shot(page, vp, 'trainer-week-next', { fullPage: false });
    },
  },
  {
    name: 'trainer-empty', viewports: ['desktop-1440', 'mobile-390'],
    run: async (page, vp) => {
      await signInTrainer(page, 'NV0008');
      for (let i = 0; i < 7; i += 1) {
        if (await page.locator('.tempty').count()) break;
        await page.getByRole('button', { name: 'Hôm sau' }).click(); await settle(page);
      }
      await shot(page, vp, 'trainer-empty-day', { fullPage: false });
      await page.locator('.account__trigger').click(); await page.waitForTimeout(250);
      await shot(page, vp, 'account-menu', { fullPage: false });
    },
  },
  {
    name: 'management-overview', viewports: ['desktop-1440', 'tablet-1180', 'tablet-820', 'mobile-390'],
    run: async (page, vp) => { await signInManager(page); await shot(page, vp, 'management-overview'); },
  },
  ...[['van-hanh', 'operations'], ['doanh-thu', 'revenue'], ['ban-hang', 'sales'], ['hoi-vien', 'members'], ['ton-kho', 'inventory'], ['dich-vu-pt', 'pt-service'], ['nhan-su', 'staff']].map(([slug, name]) => ({
    name: `management-${name}`, viewports: ['desktop-1440', 'tablet-820', 'mobile-390'],
    run: async (page, vp) => {
      await signInManager(page);
      await page.goto(`${BASE}/quan-ly/${slug}`); await settle(page);
      if (slug === 'van-hanh') { await page.getByRole('button', { name: 'Hôm trước' }).click(); await settle(page); }
      if (slug === 'nhan-su') {
        await shot(page, vp, 'management-staff-empty', { fullPage: false });
        const effective = new Date(Date.now() - 180 * 86400000);
        await page.locator('.rhead__filters select').nth(0).selectOption(String(effective.getUTCFullYear()));
        await page.locator('.rhead__filters select').nth(1).selectOption(String(effective.getUTCMonth() + 1)); await settle(page);
      }
      await shot(page, vp, `management-${name}`);
      if (slug === 'doanh-thu' && vp === 'desktop-1440') {
        const plot = page.locator('.chart__plot').first(); const box = await plot.boundingBox();
        await page.mouse.move(box.x + box.width * 0.55, box.y + box.height * 0.5); await page.waitForTimeout(250);
        await plot.screenshot({ path: path.join(OUT, `chart-revenue-tooltip__${vp}.png`) });
      }
      if (slug === 'dich-vu-pt' && vp === 'desktop-1440') {
        await page.getByRole('button', { name: 'Toàn hệ thống' }).click(); await page.waitForTimeout(250);
        await shot(page, vp, 'management-pt-service-system');
      }
    },
  })),
  {
    name: 'gate', viewports: ['desktop-1440', 'tablet-820', 'mobile-390'],
    run: async (page, vp) => {
      // Chi nhánh số chẵn: theo seed chỉ chi nhánh số chẵn có cửa Spa (BE-4).
      await signInManager(page, 'CN04');
      await page.goto(`${BASE}/cong-cu-mo-phong/cua-kiem-soat`); await settle(page);
      await page.getByLabel('Mã hội viên').fill('1004');
      await page.getByRole('button', { name: 'Check-in' }).click(); await page.waitForTimeout(500);
      await shot(page, vp, 'gate-rejected');
      await page.getByLabel('Khu và cửa').selectOption('S1'); await page.waitForTimeout(100);
      await page.getByRole('button', { name: 'Check-in' }).click(); await page.waitForTimeout(500);
      await shot(page, vp, 'gate-opened');
    },
  },
  {
    name: 'inspector-compare', viewports: ['desktop-1440', 'mobile-390'],
    run: async (page, vp) => {
      await signInManager(page);
      const toggle = page.locator('.insp-toggle');
      if (await toggle.count() === 0) { report.shots.push('inspector-compare: bỏ qua (backend chưa bật INSPECTOR_ENABLED)'); return; }
      await toggle.click();
      await page.getByLabel('Nhãn phiên đo').fill('Phiên A');
      for (const slug of ['doanh-thu', 'ton-kho', 'hoi-vien']) { await page.goto(`${BASE}/quan-ly/${slug}`); await settle(page); }
      await page.locator('.insp-toggle').click(); await page.waitForTimeout(150);
      await page.getByLabel('Nhãn phiên đo').fill('Phiên B');
      await page.keyboard.press('Escape');
      for (const slug of ['doanh-thu', 'ton-kho', 'hoi-vien']) { await page.goto(`${BASE}/quan-ly/${slug}`); await settle(page); }
      await page.locator('.insp-toggle').click(); await page.waitForTimeout(150);
      await page.getByRole('tab', { name: 'Đối chiếu hai phiên' }).click(); await page.waitForTimeout(250);
      await shot(page, vp, 'inspector-compare', { fullPage: false });
    },
  },
];

fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  for (const scenario of SCENARIOS.filter((s) => want(s.name))) {
    for (const vp of scenario.viewports) {
      const { context, page } = await newPage(browser, vp);
      try {
        await scenario.run(page, vp);
        process.stdout.write(`ok   ${scenario.name} @ ${vp}\n`);
      } catch (err) {
        report.consoleErrors.push({ viewport: vp, url: page.url(), text: `scenario ${scenario.name} failed: ${err.message.split('\n')[0]}` });
        process.stdout.write(`FAIL ${scenario.name} @ ${vp}: ${err.message.split('\n')[0]}\n`);
      } finally {
        await context.close();
      }
    }
  }
} finally {
  await browser.close();
}

fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
console.log(`\n${report.shots.length} ảnh tại ${OUT}`);
console.log(`Tràn ngang: ${report.overflow.length} trường hợp`);
for (const o of report.overflow) console.log(`  ${o.name} @ ${o.viewport}: scrollWidth ${o.scrollWidth} > ${o.innerWidth} ${o.wide.join(', ')}`);
console.log(`Lỗi console: ${report.consoleErrors.length}`);
for (const e of report.consoleErrors.slice(0, 20)) console.log(`  [${e.viewport}] ${e.text}`);
process.exit(report.overflow.length || report.consoleErrors.length ? 1 : 0);
