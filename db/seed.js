// Демо-данные (Проектирование.md, Дополнение 1): категории и объявления из seed-data.json и четыре пользователя.
// Запуск из папки src: npm run db:seed — скрипт выполняется в папке server и читает server/.env.
// Повторный запуск возвращает БД к этому набору. Фото, диалоги и жалобы добавятся на этапе 3
import { readFileSync } from 'node:fs';
import bcrypt from 'bcryptjs';
import { prisma } from '../server/src/db.js';
import { buildSearchText } from '../server/src/services/ads.js';

const seedFile = new URL('./seed-data.json', import.meta.url);
const { categories, ads } = JSON.parse(readFileSync(seedFile, 'utf-8'));

// Демо-учётки для проверки и защиты. Пароли здесь открыты намеренно, в БД попадают только их хеши.
// viktor заблокирован: вход даёт 403, его объявления (№ 37, 38) не видны в каталоге
const demoUsers = [
  { id: 1, email: 'anna@example.com', password: 'anna12345', name: 'Анна', city: 'Брест' },
  { id: 2, email: 'boris@example.com', password: 'boris12345', name: 'Борис', city: 'Брест' },
  { id: 3, email: 'admin@example.com', password: 'admin12345', name: 'Администратор', city: 'Брест', role: 'admin' },
  { id: 4, email: 'viktor@example.com', password: 'viktor12345', name: 'Виктор', city: 'Минск', isBlocked: true },
];

async function main() {
  // Сначала объявления: они ссылаются на пользователей и категории
  await prisma.ad.deleteMany();
  await prisma.user.deleteMany();
  await prisma.category.deleteMany();

  await prisma.category.createMany({ data: categories });

  for (const { password, ...user } of demoUsers) {
    await prisma.user.create({ data: { ...user, passwordHash: await bcrypt.hash(password, 10) } });
  }

  // Владелец каждого объявления указан в seed-data.json (ownerId): нечётные № 1–35 — Анна, чётные — Борис.
  // № 18 заблокировано администратором (поля moderationStatus, blockReason, blockedAt)
  await prisma.ad.createMany({
    data: ads.map((ad) => ({
      ...ad,
      createdAt: new Date(ad.createdAt),
      updatedAt: new Date(ad.blockedAt ?? ad.createdAt),
      blockedAt: ad.blockedAt ? new Date(ad.blockedAt) : null,
      searchText: buildSearchText(ad),
    })),
  });

  const blocked = ads.filter((ad) => ad.moderationStatus === 'blocked').length;
  console.log(`Категорий: ${categories.length}, пользователей: ${demoUsers.length}, `
    + `объявлений: ${ads.length} (заблокировано: ${blocked})`);
}

try {
  await main();
} finally {
  await prisma.$disconnect();
}
