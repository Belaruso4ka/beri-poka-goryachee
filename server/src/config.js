import dotenv from 'dotenv';

// quiet: dotenv 17+ иначе печатает в консоль строку о загрузке .env при каждом запуске
dotenv.config({ quiet: true });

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

export const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN ?? '1h';
