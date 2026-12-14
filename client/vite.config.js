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
    // Покрытие кода (npm run test:coverage): отчёт в client/coverage, в git не попадает.
    // Учитываются все исходники, в том числе файлы, которые не импортирует ни один тест
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{js,jsx}'],
      exclude: ['src/**/*.test.{js,jsx}', 'src/setupTests.js', 'src/main.jsx'],
      reporter: ['text', 'html', 'json-summary'],
    },
  },
});
