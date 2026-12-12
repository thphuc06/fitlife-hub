/**
 * Quét vùng chạm trên điện thoại (390×844): mọi nút, ô nhập, ô chọn và liên kết đứng riêng phải cao và rộng từ 44px.
 * Liên kết nằm trong dòng chữ được miễn (WCAG 2.5.8). Performance Inspector là công cụ của người trình bày nên không quét.
 *
 *   Chạy khi ứng dụng đang ở Preview Mode:  node tests/visual/tap-targets.mjs
 * Đây là phép đo trên Chromium với viewport mô phỏng; không thay cho việc thử trên thiết bị thật.
 */
import { chromium } from 'playwright-core';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:4000';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'vi-VN', reducedMotion: 'reduce' });
const page = await context.newPage();
page.setDefaultTimeout(8000);
let failures = 0;

async function scan(label) {
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(300);
  const small = await page.evaluate(() => [...document.querySelectorAll('a, button, input:not([type=hidden]), select, summary, [role=tab], [role=radio]')].filter((el) => {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return false;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none') return false;
    if (el.closest('.insp, .visually-hidden, .skip-link')) return false;
    if (el.tagName === 'A' && cs.display === 'inline') return false;
    return r.height < 43.5 || r.width < 43.5;
  }).map((el) => {
    const r = el.getBoundingClientRect();
    return `${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} "${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 24)}" ${Math.round(r.width)}x${Math.round(r.height)}`;
  }));
  failures += small.length;
  console.log(`${label.padEnd(28)} ${small.length === 0 ? 'đạt' : `${small.length} mục nhỏ hơn 44px`}`);
  [...new Set(small)].slice(0, 8).forEach((line) => console.log(`    ${line}`));
}

async function signIn(query, fill) {
  await context.clearCookies();
  await page.goto(`${BASE}/dang-nhap${query}`);
  await page.waitForLoadState('networkidle');
  await fill();
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await page.waitForURL((url) => !url.pathname.startsWith('/dang-nhap'));
}

try {
  await page.goto(BASE); await scan('Trang chủ');
  await page.goto(`${BASE}/hang-thanh-vien`); await scan('Hạng thành viên');
  await page.goto(`${BASE}/dang-nhap`); await page.waitForLoadState('networkidle'); await page.locator('.samples summary').click(); await scan('Đăng nhập');

  await signIn('?vai-tro=hlv', () => page.locator('.login__form input').first().fill('NV0003')); await scan('Huấn luyện viên, ngày');
  await page.locator('.account__trigger').click(); await scan('Menu tài khoản'); await page.keyboard.press('Escape');
  await page.goto(`${BASE}/hlv?che-do=tuan`); await scan('Huấn luyện viên, tuần');
  await page.goto(`${BASE}/hlv/thu-nhap`); await scan('Huấn luyện viên, thu nhập PT');
  await page.goto(`${BASE}/cong-cu-mo-phong/cua-kiem-soat`); await scan('Công cụ mô phỏng');

  await signIn('?vai-tro=quan-ly', () => page.locator('.login__form select').first().selectOption('CN01')); await scan('Quản lý, tổng quan');
  for (const slug of ['doanh-thu', 'ban-hang', 'van-hanh', 'ton-kho', 'hoi-vien', 'dich-vu-pt', 'nhan-su']) { await page.goto(`${BASE}/quan-ly/${slug}`); await scan(`Quản lý, ${slug}`); }

  await signIn('', () => page.locator('.login__form input[inputmode="numeric"]').first().fill('1001')); await scan('Hội viên, tổng quan');
  for (const slug of ['lich-pt', 'lich-pt/dat-lich', 'goi-tap', 'lich-su', 'hoa-don']) { await page.goto(`${BASE}/hoi-vien/${slug}`); await scan(`Hội viên, ${slug}`); }
} finally {
  await browser.close();
}
console.log(failures === 0 ? '\nMọi vùng chạm đã quét đạt 44px.' : `\n${failures} vùng chạm chưa đạt 44px.`);
process.exit(failures === 0 ? 0 : 1);
