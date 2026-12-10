import { existsSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import bcrypt from 'bcryptjs';
import { prisma } from '../src/db.js';
import { UPLOADS_DIR } from '../src/config.js';
import { issueToken } from '../src/services/auth.js';
import { buildSearchText } from '../src/services/ads.js';

// Общий пароль тестовых пользователей
export const TEST_PASSWORD = 'password123';

// Уникальные email и названия на каждый вызов: тестовые файлы работают с одной БД и не мешают друг другу
let counter = 0;
function nextNumber() {
  counter += 1;
  return `${Date.now()}_${counter}`;
}

export function uniqueEmail() {
  return `user${nextNumber()}@test.by`;
}

// Хеш считается один раз: bcrypt намеренно медленный
let passwordHash;

/**
 * Создаёт пользователя прямо в БД и выдаёт ему токен — без запросов к /auth.
 * Так тесты не упираются в ограничение 20 попыток входа за 15 минут; сам вход проверяет auth.test.js
 * @returns {Promise<{ user: object, token: string, auth: string }>} auth — готовое значение заголовка Authorization
 */
export async function createUser({ role = 'user', isBlocked = false, name = 'Тестовый пользователь' } = {}) {
  passwordHash ??= await bcrypt.hash(TEST_PASSWORD, 10);
  const user = await prisma.user.create({ data: { email: uniqueEmail(), passwordHash, name, role, isBlocked } });
  const token = issueToken(user);
  return { user, token, auth: `Bearer ${token}` };
}

export function createCategory() {
  return prisma.category.create({ data: { name: `Категория ${nextNumber()}` } });
}

// Объявление прямо в БД: можно сразу задать состояние, статус модерации и дату
export function createAd(ownerId, categoryId, fields = {}) {
  const data = {
    title: 'Тестовое объявление',
    description: '',
    price: 10,
    city: 'Брест',
    ...fields,
    ownerId,
    categoryId,
  };
  return prisma.ad.create({ data: { ...data, searchText: buildSearchText(data) } });
}

// Минимальные «картинки» для загрузки: сервер проверяет только сигнатуру — первые байты файла
export const IMAGES = {
  jpeg: Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(60)]),
  png: Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(56)]),
  // WebP: «RIFF», 4 байта длины, «WEBP» и дальше данные
  webp: Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBPVP8 '), Buffer.alloc(52)]),
};

/**
 * Фотография прямо в БД вместе с файлом в каталоге загрузок — как после POST /uploads,
 * но можно сразу задать объявление, позицию и время загрузки (для проверки очистки)
 */
export async function createMedia(ownerId, { adId = null, position = 0, createdAt } = {}) {
  const filename = `test-${nextNumber()}.jpg`;
  await writeFile(join(UPLOADS_DIR, filename), IMAGES.jpeg);
  return prisma.media.create({
    data: { filename, mime: 'image/jpeg', size: IMAGES.jpeg.length, position, ownerId, adId, createdAt },
  });
}

// Есть ли файл фотографии на диске; принимает адрес /uploads/<имя> или само имя файла
export function uploadExists(urlOrFilename) {
  return existsSync(join(UPLOADS_DIR, basename(urlOrFilename)));
}
