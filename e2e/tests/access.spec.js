import { test, expect } from '@playwright/test';
import { USERS, login, navigation, submitLogin } from './helpers.js';

// Короткие проверки прав в интерфейсе (таблица 2.15, подраздел 2.4.4). Сервер права проверяет сам
// (тесты Jest); здесь — что клиент ведёт себя правильно: перенаправляет, показывает «Нет доступа» и причину отказа

test('гость не попадает на закрытые страницы: вход, затем возврат на исходный адрес', async ({ page }) => {
  await page.goto('/admin');
  await page.waitForURL('**/login');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Вход');

  await page.goto('/my/ads');
  await page.waitForURL('**/login');
  await submitLogin(page, USERS.anna);
  // RequireAuth запомнил адрес: после входа открылась страница, куда шёл гость
  await page.waitForURL('**/my/ads');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Мои объявления');
});

test('обычный пользователь на /admin видит «Нет доступа», пункта «Админ» в меню нет', async ({ page }) => {
  await login(page, USERS.boris);
  await expect(navigation(page).getByRole('link', { name: 'Админ' })).toHaveCount(0);

  await page.goto('/admin');
  const alert = page.getByRole('alert');
  await expect(alert).toContainText('Нет доступа');
  await expect(alert).toContainText('Этот раздел доступен только администратору.');
  // Вкладки администратора не отрисованы
  await expect(page.getByRole('heading', { name: 'Администрирование' })).toHaveCount(0);
});

test('вход заблокированного пользователя — сообщение о блокировке, вход не выполнен', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email').fill(USERS.viktor.email);
  await page.getByLabel('Пароль').fill(USERS.viktor.password);
  await page.getByRole('button', { name: 'Войти' }).click();

  // Верный пароль у заблокированного — 403 ACCOUNT_BLOCKED, текст сервера показан у формы
  await expect(page.getByRole('alert')).toHaveText('Учётная запись заблокирована администратором');
  await expect(page).toHaveURL(/\/login$/);
  await expect(navigation(page).getByRole('link', { name: 'Вход' })).toBeVisible();
});
