import { loadEnvFile, loadConfig } from './config/env.js';
import { createApp } from './app.js';
import { createMssqlDriver } from './database/mssqlDriver.js';
import { createPreviewDriver } from './database/previewDriver.js';

loadEnvFile();
const config = loadConfig();
const driver = config.mode === 'preview' ? createPreviewDriver() : createMssqlDriver(config);
const app = createApp({ config, driver });

const server = app.listen(config.port, config.host, () => {
  console.log(`[server] FitLife Hub API tại http://${config.host}:${config.port}`);
  if (config.mode === 'preview') {
    console.log('[server] PREVIEW MODE: dùng dữ liệu minh họa, KHÔNG gọi SQL Server. Không dùng chế độ này làm bằng chứng kiểm thử nghiệp vụ.');
  } else if (config.missingDb.length > 0) {
    console.log(`[server] DATABASE MODE nhưng thiếu cấu hình: ${config.missingDb.join(', ')}. API dữ liệu sẽ trả lỗi 503 cho tới khi bổ sung tệp .env.`);
  } else {
    console.log(`[server] DATABASE MODE: gọi Stored Procedure trên ${config.db.server}:${config.db.port}/${config.db.database}.`);
  }
  console.log(`[server] Performance Inspector: ${config.inspectorEnabled ? 'cho phép bật từ giao diện' : 'tắt'}${config.profileLabel ? ` · nhãn phiên đo "${config.profileLabel}"` : ''}`);
  if (!config.sessionSecretProvided) console.log('[server] SESSION_SECRET chưa đặt: dùng khóa ngẫu nhiên, phiên đăng nhập mất khi khởi động lại.');
});

async function shutdown() {
  server.close();
  await driver.close?.();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
