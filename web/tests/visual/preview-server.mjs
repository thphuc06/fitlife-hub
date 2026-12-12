/**
 * Máy chủ Preview dành riêng cho việc chụp ảnh giao diện.
 *
 * Khác với `npm start` ở đúng một điểm: đồng hồ của dữ liệu mẫu được giữ tại một giờ cố định trong ngày hôm nay
 * (mặc định 10:30), để ảnh chụp luôn có đủ buổi đã qua, buổi cần ghi kết quả và buổi sắp tới, không phụ thuộc giờ chạy lệnh.
 * Tệp này không được dùng khi chạy website thật và không gọi SQL Server.
 *
 * Chạy:  node tests/visual/preview-server.mjs
 * Biến môi trường: PORT (mặc định 4000), CAPTURE_TIME (HH:mm, mặc định 10:30).
 */
import { loadConfig } from '../../server/src/config/env.js';
import { createApp } from '../../server/src/app.js';
import { createPreviewDriver } from '../../server/src/database/previewDriver.js';
import { localNaiveNow } from '../../server/src/database/serialize.js';

const time = /^\d{2}:\d{2}$/.test(process.env.CAPTURE_TIME || '') ? process.env.CAPTURE_TIME : '10:30';
const fixedNow = `${localNaiveNow().slice(0, 10)}T${time}:00`;
const config = loadConfig({ ...process.env, DATA_MODE: 'preview', INSPECTOR_ENABLED: 'true', SESSION_SECRET: process.env.SESSION_SECRET || 'capture-only' });
const app = createApp({ config, driver: createPreviewDriver({ clock: () => fixedNow }) });
const server = app.listen(config.port, config.host, () => console.log(`[capture] Preview với đồng hồ cố định ${fixedNow} tại http://${config.host}:${config.port}`));
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => { server.close(); process.exit(0); });
