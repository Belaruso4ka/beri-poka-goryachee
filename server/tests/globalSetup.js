import { rmSync } from 'node:fs';
import { execSync } from 'node:child_process';

// Тесты работают с отдельной БД db/test.db (рядом с рабочей dev.db), чтобы не трогать данные разработки.
// Перед каждым прогоном база создаётся заново теми же миграциями, что и рабочая
export default function globalSetup() {
  process.env.DATABASE_URL = 'file:../db/test.db';
  process.env.JWT_SECRET = 'test-secret-only-for-jest-at-least-32-chars';

  rmSync('../db/test.db', { force: true });
  execSync('npx prisma migrate deploy', { stdio: 'inherit' });
}
