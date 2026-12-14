import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

// quiet: dotenv 17+ иначе печатает в консоль строку о загрузке .env при каждом запуске
dotenv.config({ quiet: true });

// development — по умолчанию; test ставит Jest; production — в Docker и Kubernetes (этап 7)
export const NODE_ENV = process.env.NODE_ENV ?? 'development';

export const PORT = Number(process.env.PORT) || 3000;

// Клиент (Vite) работает на 5173; в .env можно перечислить несколько адресов через запятую
export const CORS_ORIGINS = (process.env.CORS_ORIGIN ?? 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim());

export const DATABASE_URL = process.env.DATABASE_URL ?? 'file:../db/dev.db';

// Секрет нельзя ни хранить в коде, ни подставлять по умолчанию: без него сервер не запускается
export const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET || JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET не задан или короче 32 символов: скопируйте .env.example в .env и задайте свой секрет');
}

// Сколько прокси стоит перед сервером (app.js, trust proxy): 0 — локально, 1 — в Docker Compose и Kubernetes
export const TRUST_PROXY = Number(process.env.TRUST_PROXY) || 0;

export const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN ?? '1h';

// Уровень журнала pino: trace, debug, info, warn, error, fatal. При тестах журнал выключен (logger.js)
export const LOG_LEVEL = process.env.LOG_LEVEL ?? 'info';

// Каталог с фотографиями объявлений: по умолчанию server/uploads (в git не попадает).
// UPLOADS_DIR задаёт другой каталог: тесты берут временный, Docker и Kubernetes — постоянный том (этап 7).
// Относительный путь считается от папки, из которой запущен сервер (npm-скрипты запускают его из server)
export const UPLOADS_DIR = process.env.UPLOADS_DIR
  ? resolve(process.env.UPLOADS_DIR)
  : fileURLToPath(new URL('../uploads', import.meta.url));
