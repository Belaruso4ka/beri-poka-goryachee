import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // CORS сервера разрешает только порт 5173: если он занят, лучше ошибка запуска, чем молча 5174
    strictPort: true,
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/setupTests.js',
    // Тестам не нужен client/.env (в CI его нет): адрес API задан здесь, сервер в тестах не вызывается
    env: { VITE_API_URL: 'http://localhost:3000/api' },
  },
});
