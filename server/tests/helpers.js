import bcrypt from 'bcryptjs';
import { prisma } from '../src/db.js';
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
