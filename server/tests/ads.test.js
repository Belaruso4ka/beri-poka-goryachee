import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/db.js';
import { createAd, createCategory, createUser } from './helpers.js';

// Все объявления этого файла — в своей категории: проверки каталога фильтруют по ней
// и не зависят от объявлений других тестовых файлов
let category;
let owner;
let other;
let admin;
let ads;

beforeAll(async () => {
  category = await createCategory();
  owner = await createUser({ name: 'Анна' });
  other = await createUser({ name: 'Борис' });
  admin = await createUser({ role: 'admin' });
  const blockedOwner = await createUser({ isBlocked: true });

  const day = (n) => new Date(Date.UTC(2026, 10, n));
  ads = {
    free: await createAd(owner.user.id, category.id, { title: 'Велосипед детский', price: 0, createdAt: day(1) }),
    reserved: await createAd(owner.user.id, category.id, { title: 'Самокат', price: 100, city: 'Пинск', status: 'reserved', createdAt: day(2) }),
    sold: await createAd(owner.user.id, category.id, { title: 'Санки', price: 50, city: 'Кобрин', status: 'sold', createdAt: day(3) }),
    blocked: await createAd(owner.user.id, category.id, {
      title: 'Коляска', city: 'Лида', moderationStatus: 'blocked', blockReason: 'Мошенничество', createdAt: day(4),
    }),
    ofBlockedOwner: await createAd(blockedOwner.user.id, category.id, { title: 'Лыжи', city: 'Гродно', createdAt: day(5) }),
  };
});

afterAll(() => prisma.$disconnect());

// id найденных объявлений каталога в этой категории
async function catalogIds(query = '') {
  const response = await request(app).get(`/api/ads?categoryId=${category.id}${query}`);
  expect(response.status).toBe(200);
  return response.body.items.map((ad) => ad.id);
}

describe('Публичный каталог GET /ads', () => {
  test('гость видит только опубликованные active и reserved, новые сверху', async () => {
    expect(await catalogIds()).toEqual([ads.reserved.id, ads.free.id]);
  });

  test('в элементах списка нет описания, searchText и email продавца', async () => {
    const response = await request(app).get(`/api/ads?categoryId=${category.id}`);
    const [item] = response.body.items;
    expect(item).not.toHaveProperty('description');
    expect(item).not.toHaveProperty('searchText');
    expect(item.owner).toEqual({ id: owner.user.id, name: 'Анна', city: null });
    expect(item.category).toEqual({ id: category.id, name: category.name });
  });

  test('поиск без учёта регистра находит кириллицу', async () => {
    expect(await catalogIds('&q=ВЕЛОСИПЕД')).toEqual([ads.free.id]);
  });

  test('фильтры: город (без учёта первой буквы), «только даром», состояние', async () => {
    expect(await catalogIds('&city=пинск')).toEqual([ads.reserved.id]);
    expect(await catalogIds('&priceMax=0')).toEqual([ads.free.id]);
    expect(await catalogIds('&status=reserved')).toEqual([ads.reserved.id]);
  });

  test('сортировка по цене', async () => {
    expect(await catalogIds('&sort=price_desc')).toEqual([ads.reserved.id, ads.free.id]);
    expect(await catalogIds('&sort=price_asc')).toEqual([ads.free.id, ads.reserved.id]);
  });

  test('пагинация: limit и offset, total — число всех найденных', async () => {
    const first = await request(app).get(`/api/ads?categoryId=${category.id}&limit=1`);
    const second = await request(app).get(`/api/ads?categoryId=${category.id}&limit=1&offset=1`);
    const beyond = await request(app).get(`/api/ads?categoryId=${category.id}&limit=1&offset=2`);
    expect(first.body).toMatchObject({ total: 2, limit: 1, offset: 0 });
    expect([first.body.items[0].id, second.body.items[0].id]).toEqual([ads.reserved.id, ads.free.id]);
    expect(beyond.body).toMatchObject({ items: [], total: 2 });

    const tooMany = await request(app).get('/api/ads?limit=101');
    const negative = await request(app).get('/api/ads?offset=-1');
    expect([tooMany.status, negative.status]).toEqual([400, 400]);
  });

  test('неверные параметры — 400 с указанием поля', async () => {
    const range = await request(app).get('/api/ads?priceMin=200&priceMax=100');
    const sold = await request(app).get('/api/ads?status=sold');
    const sort = await request(app).get('/api/ads?sort=cheap');
    expect([range.status, sold.status, sort.status]).toEqual([400, 400, 400]);
    expect(range.body.details).toEqual([expect.objectContaining({ field: 'priceMin' })]);
  });

  test('города — только из объявлений, видимых в каталоге', async () => {
    const response = await request(app).get('/api/ads/cities');
    expect(response.status).toBe(200);
    expect(response.body).toEqual(expect.arrayContaining(['Брест', 'Пинск']));
    // Кобрин — только проданное, Лида — заблокированное, Гродно — у заблокированного продавца
    expect(response.body).not.toEqual(expect.arrayContaining(['Кобрин']));
    expect(response.body).not.toEqual(expect.arrayContaining(['Лида']));
    expect(response.body).not.toEqual(expect.arrayContaining(['Гродно']));
  });
});

describe('Видимость карточки GET /ads/:id', () => {
  const status = async (id, auth) => {
    const req = request(app).get(`/api/ads/${id}`);
    return (auth ? await req.set('Authorization', auth) : await req).status;
  };

  test('проданное открывается по ссылке всем', async () => {
    expect(await status(ads.sold.id)).toBe(200);
  });

  test('заблокированное видят только владелец и администратор', async () => {
    expect(await status(ads.blocked.id)).toBe(404);
    expect(await status(ads.blocked.id, other.auth)).toBe(404);
    expect(await status(ads.blocked.id, owner.auth)).toBe(200);
    expect(await status(ads.blocked.id, admin.auth)).toBe(200);
  });

  test('владелец видит причину блокировки', async () => {
    const response = await request(app).get(`/api/ads/${ads.blocked.id}`).set('Authorization', owner.auth);
    expect(response.body).toMatchObject({ moderationStatus: 'blocked', blockReason: 'Мошенничество' });
  });

  test('объявление заблокированного продавца скрыто от всех, кроме администратора', async () => {
    expect(await status(ads.ofBlockedOwner.id, other.auth)).toBe(404);
    expect(await status(ads.ofBlockedOwner.id, admin.auth)).toBe(200);
  });

  test('несуществующий и неверный id — 404', async () => {
    expect(await status(999999)).toBe(404);
    expect(await status('abc')).toBe(404);
  });
});

describe('Права на изменение и удаление', () => {
  test('чужое видимое объявление нельзя изменить и удалить — 403', async () => {
    const id = ads.free.id;
    const change = await request(app).patch(`/api/ads/${id}`).set('Authorization', other.auth).send({ price: 1 });
    const replace = await request(app).put(`/api/ads/${id}`).set('Authorization', other.auth)
      .send({ title: 'Чужое', categoryId: category.id, price: 1, city: 'Брест' });
    const remove = await request(app).delete(`/api/ads/${id}`).set('Authorization', other.auth);
    expect([change.status, replace.status, remove.status]).toEqual([403, 403, 403]);

    const ad = await prisma.ad.findUnique({ where: { id } });
    expect(ad.price).toBe(0);
  });

  test('чужое невидимое объявление — 404: сначала видимость, потом владение', async () => {
    const response = await request(app).patch(`/api/ads/${ads.blocked.id}`).set('Authorization', other.auth)
      .send({ price: 1 });
    expect(response.status).toBe(404);
  });

  test('администратор не может изменить чужое объявление — 403', async () => {
    const response = await request(app).patch(`/api/ads/${ads.free.id}`).set('Authorization', admin.auth)
      .send({ price: 1 });
    expect(response.status).toBe(403);
  });

  test('без токена — 401', async () => {
    const response = await request(app).patch(`/api/ads/${ads.free.id}`).send({ price: 1 });
    expect(response.status).toBe(401);
  });

  test('владелец меняет состояние заблокированного объявления, статус модерации не меняется', async () => {
    const response = await request(app).patch(`/api/ads/${ads.blocked.id}`).set('Authorization', owner.auth)
      .send({ status: 'sold' });
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ status: 'sold', moderationStatus: 'blocked' });
  });

  test('статус модерации владелец изменить не может — 400', async () => {
    const response = await request(app).patch(`/api/ads/${ads.free.id}`).set('Authorization', owner.auth)
      .send({ moderationStatus: 'published' });
    expect(response.status).toBe(400);
    expect(response.body.details[0].field).toBe('moderationStatus');
  });

  test('администратор удаляет чужое объявление — 204', async () => {
    const ad = await createAd(other.user.id, category.id, { title: 'Спам', status: 'sold' });
    const response = await request(app).delete(`/api/ads/${ad.id}`).set('Authorization', admin.auth);
    expect(response.status).toBe(204);
    expect(await prisma.ad.findUnique({ where: { id: ad.id } })).toBeNull();
  });
});

describe('Мои объявления GET /ads/my', () => {
  test('владелец видит свои объявления в любом состоянии, в том числе заблокированные', async () => {
    const response = await request(app).get(`/api/ads/my?categoryId=${category.id}`).set('Authorization', owner.auth);
    expect(response.status).toBe(200);
    expect(response.body.total).toBe(4);
  });

  test('фильтр по статусу модерации', async () => {
    const response = await request(app).get(`/api/ads/my?moderationStatus=blocked`).set('Authorization', owner.auth);
    expect(response.body.items.map((ad) => ad.id)).toEqual([ads.blocked.id]);
    expect(response.body.items[0].blockReason).toBe('Мошенничество');
  });

  test('чужих объявлений в списке нет', async () => {
    const response = await request(app).get(`/api/ads/my?categoryId=${category.id}`).set('Authorization', other.auth);
    expect(response.body.total).toBe(0);
  });
});

describe('Публикация и правка своего объявления', () => {
  let createdId;

  test('публикация — 201, Location, объявление сразу опубликовано', async () => {
    const response = await request(app).post('/api/ads').set('Authorization', owner.auth)
      .send({ title: 'Учебник по физике', categoryId: category.id, price: 5, city: 'брест' });
    expect(response.status).toBe(201);
    expect(response.headers.location).toBe(`/api/ads/${response.body.id}`);
    expect(response.body).toMatchObject({
      city: 'Брест', status: 'active', moderationStatus: 'published', blockReason: null, description: '',
      owner: { id: owner.user.id, name: 'Анна' },
    });
    expect(response.body).not.toHaveProperty('ownerId');
    createdId = response.body.id;
  });

  test('ошибки проверки — 400 со списком полей (лишние поля тоже ошибка)', async () => {
    const response = await request(app).post('/api/ads').set('Authorization', owner.auth)
      .send({ title: 'ab', categoryId: category.id, price: 1.5, city: 'Брест', ownerId: other.user.id });
    expect(response.status).toBe(400);
    const fields = response.body.details.map((detail) => detail.field);
    expect(fields).toEqual(expect.arrayContaining(['title', 'price', 'ownerId']));
  });

  test('несуществующая категория — 400 с полем categoryId', async () => {
    const response = await request(app).post('/api/ads').set('Authorization', owner.auth)
      .send({ title: 'Гитара', categoryId: 999999, price: 5, city: 'Брест' });
    expect(response.status).toBe(400);
    expect(response.body.details).toEqual([expect.objectContaining({ field: 'categoryId' })]);
  });

  test('гость не может опубликовать — 401', async () => {
    const response = await request(app).post('/api/ads')
      .send({ title: 'Гитара', categoryId: category.id, price: 5, city: 'Брест' });
    expect(response.status).toBe(401);
  });

  test('PUT заменяет целиком: неуказанное описание становится пустым', async () => {
    await request(app).patch(`/api/ads/${createdId}`).set('Authorization', owner.auth).send({ description: 'Новый' });
    const response = await request(app).put(`/api/ads/${createdId}`).set('Authorization', owner.auth)
      .send({ title: 'Учебник по химии', categoryId: category.id, price: 7, city: 'Брест' });
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ title: 'Учебник по химии', description: '', price: 7 });
  });

  test('владелец удаляет своё объявление — 204, затем 404', async () => {
    const remove = await request(app).delete(`/api/ads/${createdId}`).set('Authorization', owner.auth);
    const read = await request(app).get(`/api/ads/${createdId}`).set('Authorization', owner.auth);
    expect([remove.status, read.status]).toEqual([204, 404]);
  });
});
