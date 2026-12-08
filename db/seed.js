// Стартовые данные: категории и объявления из ЛР05 (seed-data.json) и два демо-пользователя.
// Запуск из папки src: npm run db:seed — скрипт выполняется в папке server и читает server/.env.
// Повторный запуск возвращает БД к этому набору
import { readFileSync } from 'node:fs';
import bcrypt from 'bcryptjs';
import { prisma } from '../server/src/db.js';
import { buildSearchText } from '../server/src/services/ads.js';

const seedFile = new URL('./seed-data.json', import.meta.url);
const { categories, ads } = JSON.parse(readFileSync(seedFile, 'utf-8'));

// Демо-учётки для проверки и защиты. Пароли здесь открыты намеренно, в БД попадают только их хеши
const demoUsers = [
  { id: 1, email: 'anna@example.com', password: 'anna12345' },
  { id: 2, email: 'boris@example.com', password: 'boris12345' },
];

async function main() {
  // Сначала объявления: они ссылаются на пользователей и категории
  await prisma.ad.deleteMany();
  await prisma.user.deleteMany();
  await prisma.category.deleteMany();

  await prisma.category.createMany({ data: categories });

  for (const { id, email, password } of demoUsers) {
    await prisma.user.create({ data: { id, email, passwordHash: await bcrypt.hash(password, 10) } });
  }

  // Объявления делятся между пользователями: нечётные id — Анне, чётные — Борису
  await prisma.ad.createMany({
    data: ads.map((ad) => ({
      ...ad,
      createdAt: new Date(ad.createdAt),
      searchText: buildSearchText(ad),
      ownerId: ad.id % 2 === 1 ? 1 : 2,
    })),
  });

  console.log(`Категорий: ${categories.length}, пользователей: ${demoUsers.length}, объявлений: ${ads.length}`);
}

try {
  await main();
} finally {
  await prisma.$disconnect();
}
