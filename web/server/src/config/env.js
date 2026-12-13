import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const here = path.dirname(fileURLToPath(import.meta.url));

/** Thư mục web/ — nơi đặt .env và .env.example. */
export const WEB_ROOT = path.resolve(here, '../../..');

export function loadEnvFile() {
  dotenv.config({ path: path.join(WEB_ROOT, '.env') });
}

const bool = (value, fallback = false) => {
  if (value === undefined || value === null || value === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(value).trim().toLowerCase());
};

const int = (value, fallback) => {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) ? n : fallback;
};

const list = (value) =>
  String(value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

const PLACEHOLDER_PASSWORDS = new Set(['', 'your_password_here']);

/**
 * Tài khoản mẫu cho trang đăng nhập, dạng "mã:ghi chú, mã:ghi chú" (ví dụ "1024:Gold có gói PT, 2051:Platinum").
 * Chỉ là gợi ý nhập nhanh do người chạy demo khai báo; mã vẫn được kiểm tra khi đăng nhập như mọi mã khác.
 */
function samples(value, normalize = (id) => id) {
  return list(value).slice(0, 8).map((item) => {
    const [id, ...note] = item.split(':');
    return { id: normalize(id.trim()), note: note.join(':').trim().slice(0, 40) };
  }).filter((item) => item.id);
}

/**
 * Đọc cấu hình từ biến môi trường. Không có giá trị kết nối nào được ghi cứng trong mã.
 * DATA_MODE=preview phải được bật tường minh; mặc định là database.
 */
export function loadConfig(env = process.env) {
  const mode = String(env.DATA_MODE || 'database').trim().toLowerCase() === 'preview' ? 'preview' : 'database';

  const db = {
    server: env.DB_SERVER || '',
    port: int(env.DB_PORT, 1433),
    database: env.DB_NAME || '',
    user: env.DB_USER || '',
    password: env.DB_PASSWORD || '',
    encrypt: bool(env.DB_ENCRYPT, true),
    trustServerCertificate: bool(env.DB_TRUST_SERVER_CERT, true),
    requestTimeoutMs: int(env.DB_REQUEST_TIMEOUT_MS, 15000),
    connectionTimeoutMs: int(env.DB_CONNECTION_TIMEOUT_MS, 8000),
    clockQuery: bool(env.DB_CLOCK_QUERY, true),
  };

  const missingDb = [];
  if (mode === 'database') {
    if (!db.server) missingDb.push('DB_SERVER');
    if (!db.database) missingDb.push('DB_NAME');
    if (!db.user) missingDb.push('DB_USER');
    if (PLACEHOLDER_PASSWORDS.has(db.password)) missingDb.push('DB_PASSWORD');
  }

  const sessionSecretProvided = Boolean(env.SESSION_SECRET && env.SESSION_SECRET.length >= 16);

  return {
    mode,
    port: int(env.SERVER_PORT, 4000),
    host: env.SERVER_HOST || '127.0.0.1',
    db,
    missingDb,
    sessionSecret: sessionSecretProvided ? env.SESSION_SECRET : crypto.randomBytes(32).toString('hex'),
    sessionSecretProvided,
    sessionMinutes: int(env.SESSION_MINUTES, 120),
    cookieSecure: bool(env.COOKIE_SECURE, false),
    inspectorEnabled: bool(env.INSPECTOR_ENABLED, false),
    profileLabel: (env.DB_PROFILE_LABEL || '').trim().slice(0, 40),
    demoTrainerIds: list(env.DEMO_TRAINER_IDS).map((id) => id.toUpperCase()),
    // Công cụ mô phỏng (cửa kiểm soát) ghi dữ liệu thật ở Database Mode nên mặc định chỉ bật ở Preview Mode.
    demoToolsEnabled: bool(env.DEMO_TOOLS_ENABLED, mode === 'preview'),
    sampleMembers: samples(env.DEMO_SAMPLE_MEMBERS, (id) => id.replace(/\D/g, '')),
    sampleTrainers: samples(env.DEMO_SAMPLE_TRAINERS, (id) => id.toUpperCase()),
    allowedOrigins: list(env.ALLOWED_ORIGINS),
    logRequests: bool(env.LOG_REQUESTS, true),
  };
}
