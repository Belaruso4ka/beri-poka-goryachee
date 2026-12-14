// Настройки сквозных (e2e) тестов Playwright. Запуск из папки src: npm run test:e2e.
// Playwright сам поднимает сервер и клиент на отдельных портах (3100 и 5174) с отдельной базой db/e2e.db,
// поэтому запущенный рядом dev-сервер (3000 и 5173, db/dev.db) тестам не мешает и ими не затрагивается
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, devices } from '@playwright/test';
import { API_URL, CLIENT_URL, SERVER_PORT, CLIENT_PORT } from './tests/urls.js';

const serverDir = fileURLToPath(new URL('../server', import.meta.url));
const clientDir = fileURLToPath(new URL('../client', import.meta.url));

// Сборка клиента для e2e — в своей папке: обычная client/dist с адресом API 3000 не перезаписывается
const clientDist = '../e2e/.client-dist';

export default defineConfig({
  testDir: './tests',
  // Тесты работают с одной базой и одним ограничителем частоты входа — по одному, в заданном порядке
  workers: 1,
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  // Сценарий приёмки — около 20 шагов в двух окнах
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { open: 'never' }]],

  use: {
    baseURL: CLIENT_URL,
    locale: 'ru-RU',
    timezoneId: 'Europe/Minsk',
    // При падении остаются след (trace: шаги, снимки DOM, сеть) и скриншот — в test-results и HTML-отчёте
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },

  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // По умолчанию — Chromium, скачанный командой npx playwright install chromium.
        // E2E_CHANNEL=chrome (или msedge) берёт установленный в системе браузер вместо скачанного
        channel: process.env.E2E_CHANNEL || undefined,
      },
    },
  ],

  webServer: [
    {
      // Сервер: база e2e пересоздаётся (миграции + seed) перед каждым прогоном, затем запускается API
      name: 'API',
      command: 'node ../e2e/scripts/prepare-db.js && node src/server.js',
      cwd: serverDir,
      url: `${API_URL}/health`,
      // Только свой сервер: чужой на этом порту (например, оставшийся от прошлого запуска) — ошибка запуска
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        PORT: String(SERVER_PORT),
        DATABASE_URL: 'file:../db/e2e.db',
        // Секрет только для e2e; переменные окружения важнее server/.env (dotenv их не перезаписывает)
        JWT_SECRET: 'e2e-secret-only-for-playwright-at-least-32-chars',
        // CORS в коде не меняется: адрес клиента e2e передаётся так же, как в .env (переменная CORS_ORIGIN)
        CORS_ORIGIN: CLIENT_URL,
        // Фото — во временном каталоге системы, а не в server/uploads с файлами разработки
        UPLOADS_DIR: join(tmpdir(), 'beri-e2e-uploads'),
        LOG_LEVEL: 'warn',
      },
    },
    {
      // Клиент: production-сборка (то, что получит пользователь) и vite preview на отдельном порту
      name: 'Client',
      command: `npx vite build --outDir ${clientDist} --emptyOutDir --logLevel warn`
        + ` && npx vite preview --outDir ${clientDist} --port ${CLIENT_PORT} --strictPort`,
      cwd: clientDir,
      url: CLIENT_URL,
      reuseExistingServer: false,
      timeout: 120_000,
      // Переменная окружения важнее client/.env: сборка обращается к API e2e, а не к dev-серверу
      env: { VITE_API_URL: API_URL },
    },
  ],
});
