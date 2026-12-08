import { PrismaClient } from '@prisma/client';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import { DATABASE_URL } from './config.js';

// Один клиент на всё приложение. Адаптер — драйвер SQLite, через который Prisma 7 работает с файлом БД.
// searchText — служебное поле для поиска, в ответы API оно не попадает
export const prisma = new PrismaClient({
  adapter: new PrismaBetterSqlite3({ url: DATABASE_URL }),
  omit: { ad: { searchText: true } },
});
