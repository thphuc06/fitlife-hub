import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// Biến môi trường nằm ở web/.env (cùng tệp với backend). Frontend không đọc thông tin kết nối CSDL.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '..', ['SERVER_', 'CLIENT_']);
  const apiTarget = `http://127.0.0.1:${env.SERVER_PORT || 4000}`;
  return {
    plugins: [react()],
    envDir: '..',
    server: {
      port: Number(env.CLIENT_PORT || 5173),
      strictPort: true,
      // Mọi lời gọi /api đi qua proxy cùng nguồn: không cần CORS, cookie phiên hoạt động như bản build.
      proxy: { '/api': { target: apiTarget, changeOrigin: false } },
    },
    build: { outDir: 'dist', sourcemap: false },
  };
});
