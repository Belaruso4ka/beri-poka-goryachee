import { mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execSync } from 'node:child_process';

// Тесты работают с отдельной БД db/test.db (рядом с рабочей dev.db), чтобы не трогать данные разработки.
// Перед каждым прогоном база создаётся заново теми же миграциями, что и рабочая
export default function globalSetup() {
  process.env.DATABASE_URL = 'file:../db/test.db';
  process.env.JWT_SECRET = 'test-secret-only-for-jest-at-least-32-chars';

  // Фотографии тестов — во временном каталоге системы, а не в server/uploads с файлами разработки и seed
  process.env.UPLOADS_DIR = join(tmpdir(), 'beri-test-uploads');
  rmSync(process.env.UPLOADS_DIR, { recursive: true, force: true });
  mkdirSync(process.env.UPLOADS_DIR, { recursive: true });

  rmSync('../db/test.db', { force: true });
  execSync('npx prisma migrate deploy', { stdio: 'inherit' });
}
