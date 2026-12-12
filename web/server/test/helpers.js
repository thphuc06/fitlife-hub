import supertest from 'supertest';
import { loadConfig } from '../src/config/env.js';
import { createApp } from '../src/app.js';
import { createPreviewDriver } from '../src/database/previewDriver.js';

export function testConfig(overrides = {}) {
  return loadConfig({ DATA_MODE: 'preview', SESSION_SECRET: 'test-secret-test-secret-test-secret', LOG_REQUESTS: 'false', INSPECTOR_ENABLED: 'true', DB_PROFILE_LABEL: 'Kiểm thử', ...overrides });
}

/** Bọc một driver để ghi lại tên SP và tham số của từng lần gọi. */
export function spy(driver) {
  const calls = [];
  return {
    calls,
    names: () => calls.map((c) => c.name),
    driver: {
      ...driver,
      source: driver.source,
      async execute(name, spec, params) {
        calls.push({ name, params: { ...params } });
        return driver.execute(name, spec, params);
      },
      serverClock: () => driver.serverClock(),
    },
  };
}

/** Ứng dụng chạy trên adapter Preview với đồng hồ cố định: 10:00 một ngày thứ Tư. */
export function previewApp({ clockNow = '2026-12-09T10:00:00', config = {} } = {}) {
  const spied = spy(createPreviewDriver({ clock: () => clockNow }));
  const app = createApp({ config: testConfig(config), driver: spied.driver });
  return { app, spied };
}

export async function client(app) {
  const agent = supertest.agent(app);
  let csrf = (await agent.get('/api/session')).body.data.csrfToken;
  const post = (url, body = {}) => agent.post(url).set('X-CSRF-Token', csrf).send(body);
  return {
    agent,
    get: (url) => agent.get(url),
    post,
    async signIn(role, body) {
      const res = await post(`/api/session/${role}`, body);
      if (res.body.ok) csrf = res.body.data.csrfToken;
      return res;
    },
  };
}
