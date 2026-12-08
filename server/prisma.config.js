// Настройки Prisma CLI (migrate, generate, db seed). С Prisma 7 адрес БД задаётся здесь, а не в schema.prisma.
// Схема, миграции и seed лежат в общей папке src/db (так устроен архив курсовой). Пути считаются
// от папки server: npm-скрипты запускают Prisma именно из неё
import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: '../db/schema.prisma',
  migrations: {
    path: '../db/migrations',
    // Команда заполнения демо-данными для prisma db seed и prisma migrate reset
    seed: 'node ../db/seed.js',
  },
  datasource: {
    url: process.env.DATABASE_URL,
  },
});
