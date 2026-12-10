import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/db.js';
import { jaccard, priceCloseness, similarityScore, titleWords } from '../src/services/similarity.js';
import { createAd, createCategory, createUser } from './helpers.js';

afterAll(() => prisma.$disconnect());

describe('Формула сходства 2.1 (чистые функции)', () => {
  test('слова заголовка: нижний регистр, только буквы и цифры, от трёх символов', () => {
    expect(titleWords('Гантели разборные, 2 × 10 кг')).toEqual(new Set(['гантели', 'разборные']));
    expect(titleWords('Калькулятор Casio fx-991ES Plus')).toEqual(new Set(['калькулятор', 'casio', '991es', 'plus']));
  });

  test('коэффициент Жаккара и близость цен', () => {
    expect(jaccard(new Set(['велосипед', 'горный']), new Set(['велосипед', 'детский']))).toBeCloseTo(1 / 3);
    expect(jaccard(new Set(), new Set())).toBe(0);
    expect(priceCloseness(100, 50)).toBe(0.5);
    expect(priceCloseness(0, 0)).toBe(1);
  });

  test('S = 3·J + C + P', () => {
    const source = { title: 'Велосипед горный Stels', city: 'Брест', price: 300 };
    expect(similarityScore(source, { title: 'Велосипед горный Forward', city: 'Брест', price: 300 })).toBe(3.5);
    expect(similarityScore(source, { title: 'Самокат', city: 'Пинск', price: 150 })).toBe(0.5);
  });
});

describe('GET /ads/:id/similar', () => {
  let ads;
  let category;
  let owner;

  beforeAll(async () => {
    owner = await createUser();
    const blockedSeller = await createUser({ isBlocked: true });
    category = await createCategory();
    const otherCategory = await createCategory();
    const day = (n) => new Date(Date.UTC(2026, 9, n));
    const add = (fields, ownerId = owner.user.id, categoryId = category.id) => createAd(ownerId, categoryId, fields);

    ads = {
      source: await add({ title: 'Велосипед горный Stels', price: 300, createdAt: day(1) }),
      // S = 3·0,5 + 1 + 1 = 3,5
      sameWords: await add({ title: 'Велосипед горный Forward', price: 300, createdAt: day(2) }),
      // S = 0 + 1 + 1 = 2 у обоих; «Самокат новый» новее — выше
      scooterOld: await add({ title: 'Самокат', price: 300, createdAt: day(3) }),
      scooterNew: await add({ title: 'Самокат', price: 300, createdAt: day(4) }),
      // S = 3·0,25 + 0 + (1 − 200/300) ≈ 1,08
      kidsBike: await add({ title: 'Велосипед детский', price: 100, city: 'Пинск', createdAt: day(5) }),
      // S ≈ 0,03 — пятый, в ответ не попадает
      helmet: await add({ title: 'Шлем', price: 10, city: 'Минск', createdAt: day(6) }),
      // Не кандидаты: проданное, заблокированное, у заблокированного продавца, другая категория
      sold: await add({ title: 'Велосипед горный Stels', price: 300, status: 'sold', createdAt: day(7) }),
      blocked: await add({ title: 'Велосипед горный Stels', price: 300, moderationStatus: 'blocked', blockReason: 'Дубль', createdAt: day(8) }),
      hidden: await add({ title: 'Велосипед горный Stels', price: 300, createdAt: day(9) }, blockedSeller.user.id),
      elsewhere: await add({ title: 'Велосипед горный Stels', price: 300, createdAt: day(10) }, owner.user.id, otherCategory.id),
    };
  });

  test('до 4 объявлений по убыванию балла, при равенстве — более новые; исходное и невидимые не попадают', async () => {
    const response = await request(app).get(`/api/ads/${ads.source.id}/similar`);
    expect(response.status).toBe(200);
    expect(response.body.map((ad) => ad.id))
      .toEqual([ads.sameWords.id, ads.scooterNew.id, ads.scooterOld.id, ads.kidsBike.id]);
    expect(response.body[0]).toHaveProperty('coverUrl', null);
    expect(response.body[0]).not.toHaveProperty('description');
  });

  test('исходное объявление должно быть видно: заблокированное гостю — 404, владельцу — 200; нет такого — 404', async () => {
    const guest = await request(app).get(`/api/ads/${ads.blocked.id}/similar`);
    const asOwner = await request(app).get(`/api/ads/${ads.blocked.id}/similar`).set('Authorization', owner.auth);
    const missing = await request(app).get('/api/ads/999999/similar');
    expect([guest.status, asOwner.status, missing.status]).toEqual([404, 200, 404]);
    expect(asOwner.body.map((ad) => ad.id)).not.toContain(ads.blocked.id);
  });
});
