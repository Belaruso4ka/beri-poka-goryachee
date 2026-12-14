import { test, expect } from '@playwright/test';
import { API_URL } from './urls.js';
import { PHOTO, USERS, login, logout, navigation, searchCatalog, submitLogin, uniqueSuffix } from './helpers.js';

// Сценарий приёмки MVP варианта «публикация → жалоба → модерация» (подраздел 1.2, рисунок 2.3)
// в двух окнах браузера, как на защите (§10 «ПЗ и защита»): seller — обычное окно, other — «инкогнито».
// Контексты браузера независимы: у каждого свои localStorage и cookies, то есть свой вошедший пользователь
test('сценарий приёмки: регистрация → публикация с фото → сообщение и жалоба → блокировка администратором',
  async ({ browser, request }) => {
    // Два окна браузера и десять шагов: запас больше общего лимита 60 с
    test.setTimeout(90_000);
    const suffix = uniqueSuffix();
    const seller = { email: `irina${suffix}@example.com`, password: 'irina12345' };
    const title = `Санки деревянные ${suffix}`;
    const message = 'Здравствуйте! Санки ещё свободны?';
    const blockReason = 'Фотография не соответствует товару';

    const sellerContext = await browser.newContext();
    const otherContext = await browser.newContext();
    const sellerPage = await sellerContext.newPage();
    const otherPage = await otherContext.newPage();
    let adId;

    await test.step('1. Регистрация нового пользователя', async () => {
      await sellerPage.goto('/register');
      await sellerPage.getByLabel('Email').fill(seller.email);
      await sellerPage.getByLabel('Пароль').fill(seller.password);
      await sellerPage.getByLabel('Имя').fill('Ирина');
      await sellerPage.getByLabel('Город (необязательно)').fill('Брест');
      await sellerPage.getByRole('button', { name: 'Зарегистрироваться' }).click();
      // После регистрации пользователь сразу вошёл: в шапке «Выйти» и закрытые пункты меню
      await expect(navigation(sellerPage).getByRole('button', { name: 'Выйти' })).toBeVisible();
      await expect(navigation(sellerPage).getByRole('link', { name: 'Мои объявления' })).toBeVisible();
    });

    await test.step('2. Публикация объявления с фотографией', async () => {
      await navigation(sellerPage).getByRole('link', { name: 'Подать объявление' }).click();
      await sellerPage.getByLabel('Заголовок').fill(title);
      await sellerPage.getByLabel('Категория').selectOption({ label: 'Детские товары' });
      await sellerPage.getByLabel('Цена, BYN').fill('0');
      await sellerPage.getByLabel('Описание').fill('Со спинкой, катались одну зиму.');
      // Город подставлен из профиля (решение §5.4)
      await expect(sellerPage.getByLabel('Город')).toHaveValue('Брест');
      // Видимая кнопка «Добавить фото» — подпись скрытого поля файла
      await sellerPage.getByLabel('Добавить фото').setInputFiles(PHOTO);
      // Фото сжато в браузере и загружено на сервер (POST /uploads) — миниатюра в состоянии «готово»
      await expect(sellerPage.locator('.photo[data-state="ready"]')).toHaveCount(1);
      await sellerPage.getByRole('button', { name: 'Опубликовать' }).click();

      await sellerPage.waitForURL(/\/ads\/\d+$/);
      adId = Number(new URL(sellerPage.url()).pathname.split('/').at(-1));
      await expect(sellerPage.getByRole('heading', { level: 1 })).toHaveText(title);
      // Галерея: у единственного фото alt — название объявления
      await expect(sellerPage.getByRole('img', { name: title, exact: true })).toBeVisible();
      // Владельцу не предлагаются кнопки покупателя
      await expect(sellerPage.getByRole('button', { name: 'Написать продавцу' })).toHaveCount(0);
    });

    await test.step('3. Объявление появилось в каталоге с обложкой', async () => {
      await searchCatalog(sellerPage, title);
      const card = sellerPage.getByRole('listitem').filter({ hasText: title });
      await expect(card).toHaveCount(1);
      await expect(card.locator('img')).toHaveAttribute('src', /\/uploads\/[0-9a-f-]{36}\.jpg$/);
    });

    await test.step('4. Второй пользователь находит объявление; гостя «Написать продавцу» ведёт на вход', async () => {
      await searchCatalog(otherPage, title);
      await otherPage.getByRole('link', { name: title }).click();
      await expect(otherPage.getByRole('heading', { level: 1 })).toHaveText(title);

      await otherPage.getByRole('button', { name: 'Написать продавцу' }).click();
      await otherPage.waitForURL('**/login');
      await submitLogin(otherPage, USERS.boris);
      // После входа — возврат на карточку
      await otherPage.waitForURL(`**/ads/${adId}`);
    });

    await test.step('5. Борис пишет продавцу', async () => {
      await otherPage.getByRole('button', { name: 'Написать продавцу' }).click();
      await otherPage.waitForURL(/\/chats\/\d+$/);
      await expect(otherPage.getByRole('heading', { level: 1 })).toHaveText('Ирина');
      await otherPage.getByLabel('Сообщение').fill(message);
      await otherPage.getByLabel('Сообщение').press('Enter');
      await expect(otherPage.locator('.msg--mine')).toContainText(message);
      await expect(otherPage.getByLabel('Сообщение')).toHaveValue('');
    });

    await test.step('6. Продавец открывает «Сообщения» и сразу видит новый диалог', async () => {
      // При открытии страницы «Сообщения» список запрашивается заново, не дожидаясь опроса раз в 15 с
      // (подраздел 2.4.3). 5 с — заметно меньше интервала опроса: из кэша этот шаг бы не прошёл
      await navigation(sellerPage).getByRole('link', { name: /^Сообщения/ }).click();
      const chat = sellerPage.getByRole('listitem').filter({ hasText: title });
      await expect(chat).toContainText('Борис', { timeout: 5_000 });
      await expect(chat).toContainText(message);
      // Счётчик в шапке — тот же запрос GET /chats: обновился вместе со списком
      await expect(navigation(sellerPage).getByRole('link', { name: /^Сообщения/ })).toContainText('1');
    });

    await test.step('7. Борис жалуется на объявление', async () => {
      await otherPage.goto(`/ads/${adId}`);
      await otherPage.getByRole('button', { name: 'Пожаловаться' }).click();
      const dialog = otherPage.getByRole('dialog', { name: 'Пожаловаться на объявление' });
      await dialog.getByRole('radio', { name: 'Мошенничество' }).check();
      await dialog.getByLabel('Комментарий').fill('Просит предоплату на карту');
      await dialog.getByRole('button', { name: 'Отправить жалобу' }).click();
      await expect(dialog).toBeHidden();
      await expect(otherPage.getByText('Жалоба отправлена')).toBeVisible();
    });

    await test.step('8. Администратор блокирует объявление по жалобе', async () => {
      await logout(otherPage);
      await login(otherPage, USERS.admin);
      await navigation(otherPage).getByRole('link', { name: 'Админ' }).click();
      // «Админ» открывает очередь жалоб
      await otherPage.waitForURL('**/admin/complaints');
      const complaint = otherPage.getByRole('listitem').filter({ hasText: title });
      await expect(complaint).toContainText('Мошенничество');
      await expect(complaint).toContainText('Просит предоплату на карту');

      await complaint.getByRole('button', { name: 'Заблокировать объявление' }).click();
      const dialog = otherPage.getByRole('dialog', { name: 'Заблокировать объявление?' });
      await dialog.getByLabel('Причина блокировки').fill(blockReason);
      await dialog.getByRole('button', { name: 'Заблокировать' }).click();
      await expect(dialog).toBeHidden();
      // Жалоба ушла из очереди открытых без перезагрузки страницы
      await expect(otherPage.getByRole('listitem').filter({ hasText: title })).toHaveCount(0);
    });

    await test.step('9. Объявление пропало из каталога, по ссылке гостю — 404', async () => {
      await searchCatalog(sellerPage, title);
      await expect(sellerPage.getByRole('heading', { name: 'Ничего не найдено' })).toBeVisible();
      // Гость (запрос без токена) получает 404, как будто объявления нет
      const response = await request.get(`${API_URL}/ads/${adId}`);
      expect(response.status()).toBe(404);
    });

    await test.step('10. Владелец видит причину блокировки в «Моих объявлениях» и на карточке', async () => {
      await navigation(sellerPage).getByRole('link', { name: 'Мои объявления' }).click();
      const own = sellerPage.getByRole('listitem').filter({ hasText: title });
      await expect(own).toContainText('Заблокировано администратором.');
      await expect(own).toContainText(`Причина: ${blockReason}`);

      await own.getByRole('link', { name: title }).click();
      await expect(sellerPage.getByText(`Заблокировано: ${blockReason}`)).toBeVisible();
    });

    await sellerContext.close();
    await otherContext.close();
  });
