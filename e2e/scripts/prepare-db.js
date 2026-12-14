// Подготовка базы для e2e: удалить db/e2e.db, применить миграции и заполнить демо-данными (seed).
// Запускается из папки server командой webServer в playwright.config.js — перед стартом сервера e2e.
// Переменные окружения (DATABASE_URL, UPLOADS_DIR, JWT_SECRET) задаёт playwright.config.js
import { rmSync } from 'node:fs';
import { execSync } from 'node:child_process';

const E2E_DATABASE_URL = 'file:../db/e2e.db';

// Защита: скрипт удаляет файл базы, поэтому работает только с базой e2e — dev.db и test.db не тронет
if (process.env.DATABASE_URL !== E2E_DATABASE_URL) {
  throw new Error(`prepare-db.js: ожидалась DATABASE_URL=${E2E_DATABASE_URL}, получено ${process.env.DATABASE_URL}`);
}

for (const suffix of ['', '-journal', '-wal', '-shm']) rmSync(`../db/e2e.db${suffix}`, { force: true });

// Те же команды, что npm run db:setup для рабочей базы: migrate deploy и seed (seed очищает и каталог фото)
execSync('npx prisma migrate deploy', { stdio: 'inherit' });
execSync('node ../db/seed.js', { stdio: 'inherit' });
