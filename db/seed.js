// Демо-данные (Проектирование.md, Дополнение 1): категории, объявления, диалоги и жалобы из seed-data.json,
// четыре пользователя и SVG-заглушки фотографий. Запуск из папки src: npm run db:seed — скрипт выполняется
// в папке server и читает server/.env. Повторный запуск возвращает БД и каталог фотографий к этому набору
import { mkdirSync, readFileSync, readdirSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import bcrypt from 'bcryptjs';
import { prisma } from '../server/src/db.js';
import { UPLOADS_DIR } from '../server/src/config.js';
import { buildSearchText } from '../server/src/services/ads.js';

const seedFile = new URL('./seed-data.json', import.meta.url);
const { categories, ads, conversations, complaints } = JSON.parse(readFileSync(seedFile, 'utf-8'));

// Демо-учётки для проверки и защиты. Пароли здесь открыты намеренно, в БД попадают только их хеши.
// viktor заблокирован: вход даёт 403, его объявления (№ 37, 38) не видны в каталоге
const demoUsers = [
  { id: 1, email: 'anna@example.com', password: 'anna12345', name: 'Анна', city: 'Брест' },
  { id: 2, email: 'boris@example.com', password: 'boris12345', name: 'Борис', city: 'Брест' },
  { id: 3, email: 'admin@example.com', password: 'admin12345', name: 'Администратор', city: 'Брест', role: 'admin' },
  { id: 4, email: 'viktor@example.com', password: 'viktor12345', name: 'Виктор', city: 'Минск', isBlocked: true },
];

// Цвета SVG-заглушек по категориям: светлый фон и тёмный цвет текста (контраст больше 4,5 : 1)
const CATEGORY_COLORS = {
  1: { background: '#e3ecfa', ink: '#1f4e99' },
  2: { background: '#f6ebdd', ink: '#7a4a12' },
  3: { background: '#e2f3e6', ink: '#1e6b35' },
  4: { background: '#f3e7da', ink: '#6e4521' },
  5: { background: '#f6e3ee', ink: '#8a2560' },
  6: { background: '#e0f1f3', ink: '#145f69' },
  7: { background: '#fbf0d3', ink: '#7a5200' },
};

// У объявлений № 1–6 по три фотографии (галерея), у остальных — одна обложка: всего 50 файлов
const photoCount = (adId) => (adId <= 6 ? 3 : 1);

// Спецсимволы XML в заголовке (кавычки в «Монитор 24"», апостроф в «Levi's») экранируются
function escapeXml(text) {
  return text.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[char]);
}

// В SVG нет автоматического переноса строк: заголовок делится по словам на строки до 22 символов (не больше 4)
function wrapTitle(title, width = 22, maxLines = 4) {
  const lines = [];
  for (const word of title.split(' ')) {
    const last = lines.at(-1);
    if (last !== undefined && `${last} ${word}`.length <= width) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  if (lines.length > maxLines) lines.splice(maxLines - 1, lines.length, `${lines[maxLines - 1]}…`);
  return lines;
}

/**
 * SVG-заглушка фотографии: название категории, заголовок объявления и номер фото.
 * Скриптов внутри нет; загружать SVG пользователям нельзя (только seed создаёт такие файлы)
 */
function renderPhoto(ad, categoryName, index, total) {
  const { background, ink } = CATEGORY_COLORS[ad.categoryId];
  const [cx, cy] = [[650, 130], [150, 140], [640, 470]][index];
  const lines = wrapTitle(ad.title)
    .map((line, n) => `<tspan x="60" dy="${n === 0 ? 0 : 58}">${escapeXml(line)}</tspan>`)
    .join('');
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600" role="img" aria-label="${escapeXml(ad.title)}">`,
    `<rect width="800" height="600" fill="${background}"/>`,
    `<circle cx="${cx}" cy="${cy}" r="170" fill="${ink}" opacity="0.1"/>`,
    `<text x="60" y="90" font-family="Arial, sans-serif" font-size="26" fill="${ink}">${escapeXml(categoryName)}</text>`,
    `<text x="60" y="240" font-family="Arial, sans-serif" font-size="46" font-weight="700" fill="${ink}">${lines}</text>`,
    `<text x="60" y="545" font-family="Arial, sans-serif" font-size="24" fill="${ink}">Бери, пока горячее · фото ${index + 1} из ${total}</text>`,
    '</svg>',
    '',
  ].join('\n');
}

// Каталог фотографий очищается: удаляются только файлы в нём самом, вложенные папки не трогаются
function clearUploadsDir() {
  mkdirSync(UPLOADS_DIR, { recursive: true });
  for (const name of readdirSync(UPLOADS_DIR)) {
    const path = join(UPLOADS_DIR, name);
    if (statSync(path).isFile()) unlinkSync(path);
  }
}

const toDate = (value) => (value ? new Date(value) : null);

async function main() {
  // Сначала зависимые таблицы: сообщения ссылаются на диалоги, жалобы и фото — на объявления, всё — на пользователей
  await prisma.message.deleteMany();
  await prisma.conversation.deleteMany();
  await prisma.complaint.deleteMany();
  await prisma.media.deleteMany();
  await prisma.ad.deleteMany();
  await prisma.user.deleteMany();
  await prisma.category.deleteMany();
  clearUploadsDir();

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
      blockedAt: toDate(ad.blockedAt),
      searchText: buildSearchText(ad),
    })),
  });

  // Фотографии: файл seed-<id объявления>-<номер>.svg и запись Media. Имена и id постоянные —
  // seed даёт один и тот же результат при каждом запуске
  const categoryNames = new Map(categories.map((category) => [category.id, category.name]));
  const photos = [];
  for (const ad of ads) {
    const total = photoCount(ad.id);
    for (let index = 0; index < total; index += 1) {
      const filename = `seed-${ad.id}-${index}.svg`;
      const svg = renderPhoto(ad, categoryNames.get(ad.categoryId), index, total);
      writeFileSync(join(UPLOADS_DIR, filename), svg);
      photos.push({
        id: photos.length + 1,
        filename,
        mime: 'image/svg+xml',
        size: Buffer.byteLength(svg),
        position: index,
        createdAt: new Date(ad.createdAt),
        ownerId: ad.ownerId,
        adId: ad.id,
      });
    }
  }
  await prisma.media.createMany({ data: photos });

  // Диалоги: продавец — владелец объявления, время последнего сообщения — по последнему сообщению.
  // Отметки прочтения заданы так, что у Анны и у Бориса по одному непрочитанному сообщению
  const owners = new Map(ads.map((ad) => [ad.id, ad.ownerId]));
  for (const { messages, buyerLastReadAt, sellerLastReadAt, ...conversation } of conversations) {
    await prisma.conversation.create({
      data: {
        ...conversation,
        sellerId: owners.get(conversation.adId),
        createdAt: new Date(messages[0].createdAt),
        lastMessageAt: new Date(messages.at(-1).createdAt),
        buyerLastReadAt: toDate(buyerLastReadAt),
        sellerLastReadAt: toDate(sellerLastReadAt),
        messages: { create: messages.map((message) => ({ ...message, createdAt: new Date(message.createdAt) })) },
      },
    });
  }

  // Жалобы: удовлетворённая (№ 18 заблокировано), отклонённая и две открытые — очередь администратора
  await prisma.complaint.createMany({
    data: complaints.map((complaint) => ({
      ...complaint,
      createdAt: new Date(complaint.createdAt),
      resolvedAt: toDate(complaint.resolvedAt),
    })),
  });

  const blocked = ads.filter((ad) => ad.moderationStatus === 'blocked').length;
  const messages = conversations.reduce((sum, conversation) => sum + conversation.messages.length, 0);
  const open = complaints.filter((complaint) => complaint.status === 'open').length;
  console.log(`Категорий: ${categories.length}, пользователей: ${demoUsers.length}, `
    + `объявлений: ${ads.length} (заблокировано: ${blocked}), фото: ${photos.length}, `
    + `диалогов: ${conversations.length} (сообщений: ${messages}), жалоб: ${complaints.length} (открытых: ${open})`);
}

try {
  await main();
} finally {
  await prisma.$disconnect();
}
