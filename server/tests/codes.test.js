import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/db.js';
import { IMAGES, createAd, createCategory, createMedia, createUser } from './helpers.js';

// Коды ответов из таблицы 2.11 и строки матрицы прав 2.13, которые не проверял ни один другой набор
// (перечень «эндпоинт / код / тест» — в отчёте этапа 6 и в PZ\draft\Тестирование.md)

let user;
let other;
let admin;
let category;

beforeAll(async () => {
  user = await createUser({ name: 'Анна' });
  other = await createUser({ name: 'Борис' });
  admin = await createUser({ role: 'admin', name: 'Админ' });
  category = await createCategory();
});

afterAll(() => prisma.$disconnect());

const adBody = (fields = {}) => ({ title: 'Велосипед', categoryId: category.id, price: 100, city: 'Брест', ...fields });

describe('Проверка входных данных — 400', () => {
  test('№ 2 POST /auth/login: пустое тело — 400 с полями email и password', async () => {
    const response = await request(app).post('/api/auth/login').send({});
    expect(response.status).toBe(400);
    expect(response.body.details.map((detail) => detail.field)).toEqual(expect.arrayContaining(['email', 'password']));
  });

  test('№ 6 GET /users: неизвестная роль в фильтре — 400', async () => {
    const response = await request(app).get('/api/users?role=boss').set('Authorization', admin.auth);
    expect(response.status).toBe(400);
    expect(response.body.details).toEqual([expect.objectContaining({ field: 'role' })]);
  });

  test('№ 13 GET /ads/my и № 32 GET /moderation/ads: неизвестный статус модерации — 400', async () => {
    const mine = await request(app).get('/api/ads/my?moderationStatus=hidden').set('Authorization', user.auth);
    const all = await request(app).get('/api/moderation/ads?moderationStatus=hidden').set('Authorization', admin.auth);
    expect([mine.status, all.status]).toEqual([400, 400]);
  });

  test('№ 18 PUT /ads/:id: неполное тело — 400 со списком полей, объявление не меняется', async () => {
    const ad = await createAd(user.user.id, category.id, { title: 'Самокат' });
    const response = await request(app).put(`/api/ads/${ad.id}`).set('Authorization', user.auth).send({ title: 'Самокат' });
    expect(response.status).toBe(400);
    expect(response.body.details.map((detail) => detail.field)).toEqual(expect.arrayContaining(['categoryId', 'price']));
    expect((await prisma.ad.findUnique({ where: { id: ad.id } })).price).toBe(10);
  });

  test('тело не в формате JSON — 400 с понятным текстом', async () => {
    const response = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{"email":');
    expect(response.status).toBe(400);
    expect(response.body.message).toBe('Тело запроса не является корректным JSON');
  });
});

describe('Категории: переименование', () => {
  test('№ 10 PATCH /categories/:id: короткое название — 400, занятое — 409', async () => {
    const first = await createCategory();
    const second = await createCategory();
    const short = await request(app).patch(`/api/categories/${first.id}`).set('Authorization', admin.auth).send({ name: 'М' });
    const taken = await request(app).patch(`/api/categories/${first.id}`).set('Authorization', admin.auth)
      .send({ name: second.name });
    expect([short.status, taken.status]).toEqual([400, 409]);
    expect((await prisma.category.findUnique({ where: { id: first.id } })).name).toBe(first.name);
  });
});

describe('Несуществующее объявление — 404', () => {
  test('№ 18 PUT /ads/:id и № 20 DELETE /ads/:id', async () => {
    const replace = await request(app).put('/api/ads/999999').set('Authorization', user.auth).send(adBody());
    const remove = await request(app).delete('/api/ads/999999').set('Authorization', user.auth);
    expect([replace.status, remove.status]).toEqual([404, 404]);
  });
});

describe('Права администратора как пользователя (матрица 2.13)', () => {
  test('№ 17 POST /ads и № 21 POST /uploads: администратор публикует объявление с фото — 201', async () => {
    const photo = await request(app).post('/api/uploads').set('Authorization', admin.auth)
      .attach('file', IMAGES.jpeg, { filename: 'a.jpg', contentType: 'image/jpeg' });
    expect(photo.status).toBe(201);
    const ad = await request(app).post('/api/ads').set('Authorization', admin.auth).send(adBody({ mediaIds: [photo.body.id] }));
    expect(ad.status).toBe(201);
    expect(ad.body.owner.id).toBe(admin.user.id);
  });

  test('№ 22 DELETE /uploads/:id: чужую фотографию не удаляет и администратор — 403', async () => {
    const media = await createMedia(user.user.id);
    const response = await request(app).delete(`/api/uploads/${media.id}`).set('Authorization', admin.auth);
    expect(response.status).toBe(403);
    expect(await prisma.media.findUnique({ where: { id: media.id } })).not.toBeNull();
  });

  test('№ 29 POST /moderation/complaints: администратор жалуется на чужое — 201, на своё — 400', async () => {
    const foreign = await createAd(user.user.id, category.id);
    const own = await createAd(admin.user.id, category.id);
    const onForeign = await request(app).post('/api/moderation/complaints').set('Authorization', admin.auth)
      .send({ adId: foreign.id, reason: 'spam' });
    const onOwn = await request(app).post('/api/moderation/complaints').set('Authorization', admin.auth)
      .send({ adId: own.id, reason: 'spam' });
    expect([onForeign.status, onOwn.status]).toEqual([201, 400]);
  });

  test('№ 19 PATCH /ads/:id: чужое объявление другой пользователь не меняет, владелец — меняет', async () => {
    const ad = await createAd(user.user.id, category.id);
    const foreign = await request(app).patch(`/api/ads/${ad.id}`).set('Authorization', other.auth).send({ status: 'sold' });
    const own = await request(app).patch(`/api/ads/${ad.id}`).set('Authorization', user.auth).send({ status: 'reserved' });
    expect([foreign.status, own.status]).toEqual([403, 200]);
  });
});

describe('Файлы фотографий GET /uploads/<имя>', () => {
  test('загруженный файл отдаётся как есть — 200, тип по расширению', async () => {
    const upload = await request(app).post('/api/uploads').set('Authorization', user.auth)
      .attach('file', IMAGES.jpeg, { filename: 'a.jpg', contentType: 'image/jpeg' });
    const response = await request(app).get(upload.body.url).buffer(true);
    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toBe('image/jpeg');
    expect(Buffer.compare(response.body, IMAGES.jpeg)).toBe(0);
  });
});

describe('Ошибки уровня приложения: 413, 500, 503', () => {
  test('тело больше 100 КБ — 413 с понятным текстом', async () => {
    const response = await request(app).post('/api/ads').set('Authorization', user.auth)
      .send(adBody({ description: 'x'.repeat(110 * 1024) }));
    expect(response.status).toBe(413);
    expect(response.body.message).toBe('Тело запроса слишком большое (больше 100 КБ)');
  });

  test('непредвиденная ошибка в коде — 500 с общим текстом, подробности клиенту не уходят', async () => {
    // Имитация сбоя: запрос к БД бросает исключение (временная подмена, как в тестах гонок)
    const { category: delegate } = prisma;
    const original = delegate.findMany;
    delegate.findMany = () => Promise.reject(new Error('SQLITE_IOERR: disk I/O error'));
    let response;
    try {
      response = await request(app).get('/api/categories');
    } finally {
      delegate.findMany = original;
    }
    expect(response.status).toBe(500);
    expect(response.body).toEqual({ message: 'Внутренняя ошибка сервера' });
  });

  test('№ 34 GET /health: база недоступна — 503', async () => {
    const original = prisma.$queryRaw;
    prisma.$queryRaw = () => Promise.reject(new Error('database is locked'));
    let response;
    try {
      response = await request(app).get('/api/health');
    } finally {
      prisma.$queryRaw = original;
    }
    expect(response.status).toBe(503);
    expect(response.body).toEqual({ status: 'error', db: 'unavailable' });
  });
});
