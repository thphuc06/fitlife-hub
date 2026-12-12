/**
 * Đo tương phản chữ trên ba thẻ thành viên từ ĐIỂM ẢNH ĐÃ RENDER (không phải từ mã màu khai báo).
 * Cách đo: ẩn chữ, chụp nền của từng vùng chữ, lấy điểm sáng nhất và tối nhất của nền,
 * rồi tính tỷ lệ tương phản WCAG xấu nhất so với màu chữ thực tế.
 *
 * Đo hai nơi: thẻ minh họa của trang Hạng thành viên, và thẻ thật của ba hội viên mẫu 1001, 1002, 1003 trong khu vực Hội viên.
 *
 *   Chạy khi ứng dụng đang ở Preview Mode:  node tests/visual/card-contrast.mjs
 *   Đo với vệt phản chiếu ở vị trí khác:    SHEEN_X=0.2 node tests/visual/card-contrast.mjs
 * Ngưỡng: 4.5 cho chữ thường, 3.0 cho chữ lớn (từ 24px, hoặc từ 18.66px nếu đậm).
 * Đây là phép đo trên Chromium; không thay cho việc xem trên thiết bị thật.
 */
import { chromium } from 'playwright-core';
import { PNG } from './png.mjs';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:4000';
const VIEWPORTS = [{ name: 'desktop-1440', width: 1440, height: 900, scale: 1 }, { name: 'mobile-390', width: 390, height: 844, scale: 2 }];
const TEXT_SELECTOR = '.mcard__brand > span, .mcard__caption, .mcard__tier strong, .mcard__holder strong, .mcard__points strong';

const lin = (c) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const lum = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const ratio = (a, b) => { const [hi, lo] = a > b ? [a, b] : [b, a]; return (hi + 0.05) / (lo + 0.05); };

let failures = 0;

async function measure(page, vp, where) {
  if (await page.locator('.mcard').count() === 0) { failures += 1; console.log(`${vp.name} ${where}: không tìm thấy thẻ để đo`); return; }
    const cards = await page.evaluate((selector) => [...document.querySelectorAll('.mcard')].map((card, index) => {
      card.setAttribute('data-probe', String(index));
      const tier = [...card.classList].find((c) => c.startsWith('mcard--'))?.replace('mcard--', '') ?? `card${index}`;
      const origin = card.getBoundingClientRect();
      const items = [...card.querySelectorAll(selector)].filter((el) => el.textContent.trim()).map((el) => {
        const range = document.createRange(); range.selectNodeContents(el);
        const r = range.getBoundingClientRect(); const cs = getComputedStyle(el);
        const rgb = cs.color.match(/[\d.]+/g).slice(0, 3).map(Number);
        const size = parseFloat(cs.fontSize); const weight = Number(cs.fontWeight) || 400;
        return { cls: `${el.parentElement.className.split(' ')[0].replace('mcard__', '')} > ${el.tagName.toLowerCase()}`, text: el.textContent.trim().slice(0, 18), color: rgb, size, large: size >= 24 || (size >= 18.66 && weight >= 700), x: r.left - origin.left, y: r.top - origin.top, w: r.width, h: r.height };
      });
      return { tier, items };
    }), TEXT_SELECTOR);

    // SHEEN_X (0..1) đặt vị trí vệt phản chiếu để đo cả khi con trỏ kéo vệt sáng đi qua vùng chữ.
    const sheen = process.env.SHEEN_X ? `.mcard { --sheen-x: ${Number(process.env.SHEEN_X)} !important; }` : '';
    await page.addStyleTag({ content: `.mcard, .mcard * { color: transparent !important; text-shadow: none !important; } .mcard__brand svg { visibility: hidden !important; } ${sheen}` });
    await page.waitForTimeout(150);

    for (const [index, card] of cards.entries()) {
      const png = PNG.decode(await page.locator(`.mcard[data-probe="${index}"]`).screenshot());
      for (const item of card.items) {
        const x0 = Math.max(0, Math.floor(item.x * vp.scale)); const y0 = Math.max(0, Math.floor(item.y * vp.scale));
        const x1 = Math.min(png.width, Math.ceil((item.x + item.w) * vp.scale)); const y1 = Math.min(png.height, Math.ceil((item.y + item.h) * vp.scale));
        let lo = Infinity; let hi = -Infinity;
        for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * png.width + x) * 4; const l = lum([png.data[i], png.data[i + 1], png.data[i + 2]]); if (l < lo) lo = l; if (l > hi) hi = l; }
        const text = lum(item.color);
        const worst = Math.min(ratio(text, lo), ratio(text, hi));
        const need = item.large ? 3 : 4.5;
        const ok = worst >= need;
        if (!ok) failures += 1;
        console.log(`${vp.name.padEnd(13)} ${where.padEnd(14)} ${card.tier.padEnd(9)} ${item.cls.padEnd(16)} ${JSON.stringify(item.text).padEnd(20)} ${String(Math.round(item.size * 10) / 10).padStart(5)}px  tương phản xấu nhất ${worst.toFixed(2)}  (cần ${need})  ${ok ? 'ĐẠT' : 'CHƯA ĐẠT'}`);
      }
    }
}

const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  for (const vp of VIEWPORTS) {
    const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: vp.scale, reducedMotion: 'reduce' });
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    // 1. Thẻ minh họa của trang Hạng thành viên (không có dữ liệu cá nhân)
    await page.goto(`${BASE}/hang-thanh-vien`);
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => document.fonts.ready);
    await measure(page, vp, 'trang hạng');
    // 2. Thẻ thật trong khu vực Hội viên, mỗi hạng một tài khoản của bộ dữ liệu mẫu (có họ tên, mã, điểm)
    for (const memberId of [1001, 1002, 1003]) {
      await context.clearCookies();
      await page.goto(`${BASE}/dang-nhap`);
      await page.waitForLoadState('networkidle');
      await page.locator('.login__form input[inputmode="numeric"]').first().fill(String(memberId));
      await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
      await page.waitForURL(/\/hoi-vien/);
      await page.locator('.mcard').first().waitFor();
      await page.waitForLoadState('networkidle');
      await page.evaluate(() => document.fonts.ready);
      await measure(page, vp, `hội viên ${memberId}`);
    }
    await context.close();
  }
} finally {
  await browser.close();
}
console.log(failures === 0 ? '\nMọi vùng chữ trên thẻ đạt ngưỡng.' : `\n${failures} vùng chữ chưa đạt ngưỡng.`);
process.exit(failures === 0 ? 0 : 1);
