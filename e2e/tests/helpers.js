import { fileURLToPath } from 'node:url';
import { expect } from '@playwright/test';

// Демо-учётки из db/seed.js (Проектирование, Дополнение 1). База e2e заполняется seed перед каждым прогоном
export const USERS = {
  anna: { email: 'anna@example.com', password: 'anna12345' },
  boris: { email: 'boris@example.com', password: 'boris12345' },
  admin: { email: 'admin@example.com', password: 'admin12345' },
  // Заблокирован в seed: вход даёт 403 ACCOUNT_BLOCKED
  viktor: { email: 'viktor@example.com', password: 'viktor12345' },
};

// Та же фотография, что у серверных тестов и requests.http: JPEG 480×360, 6 КБ
export const PHOTO = fileURLToPath(new URL('../../server/tests/fixtures/photo.jpg', import.meta.url));

// Уникальная строка для email и заголовка: прогоны не мешают друг другу, даже если база не пересоздавалась
export function uniqueSuffix() {
  return `${Date.now()}`.slice(-6);
}

// Основное меню в шапке (Layout)
export function navigation(page) {
  return page.getByRole('navigation', { name: 'Основное меню' });
}

/**
 * Заполняет форму входа на уже открытой странице /login и ждёт, пока в шапке появится «Выйти».
 * Каждый вход — попытка для ограничителя 20 запросов за 15 минут; на весь прогон их меньше десяти
 */
export async function submitLogin(page, { email, password }) {
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Пароль').fill(password);
  await page.getByRole('button', { name: 'Войти' }).click();
  await expect(navigation(page).getByRole('button', { name: 'Выйти' })).toBeVisible();
}

export async function login(page, user) {
  await page.goto('/login');
  await submitLogin(page, user);
}

// Выход по кнопке открывает каталог (подраздел 2.6)
export async function logout(page) {
  await navigation(page).getByRole('button', { name: 'Выйти' }).click();
  await expect(navigation(page).getByRole('link', { name: 'Вход' })).toBeVisible();
}

// Поиск в каталоге по тексту так, как это делает пользователь: поле «Поиск» и кнопка «Найти»
export async function searchCatalog(page, text) {
  await page.goto('/');
  await page.getByLabel('Поиск', { exact: true }).fill(text);
  await page.getByRole('button', { name: 'Найти' }).click();
}
