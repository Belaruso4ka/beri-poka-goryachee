import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/db.js';
import { signupUser } from './helpers.js';

let ownerToken;
let otherToken;
let adId;

beforeAll(async () => {
  const category = await prisma.category.create({ data: { name: 'Тестовая категория' } });
  ownerToken = await signupUser();
  otherToken = await signupUser();

  const created = await request(app)
    .post('/api/ads')
    .set('Authorization', `Bearer ${ownerToken}`)
    .send({ title: 'Велосипед детский', categoryId: category.id, price: 50, city: 'Брест' });
  adId = created.body.id;
});

afterAll(() => prisma.$disconnect());

describe('Доступ только к своим объявлениям', () => {
  test('владелец видит своё объявление', async () => {
    const response = await request(app).get(`/api/ads/${adId}`).set('Authorization', `Bearer ${ownerToken}`);
    expect(response.status).toBe(200);
    expect(response.body.title).toBe('Велосипед детский');
  });

  test('поиск без учёта регистра находит кириллицу', async () => {
    const response = await request(app).get('/api/ads?q=ВЕЛОСИПЕД').set('Authorization', `Bearer ${ownerToken}`);
    expect(response.body.total).toBe(1);
  });

  test('чужое объявление нельзя прочитать, изменить и удалить — 404', async () => {
    const auth = `Bearer ${otherToken}`;
    const read = await request(app).get(`/api/ads/${adId}`).set('Authorization', auth);
    const change = await request(app).patch(`/api/ads/${adId}`).set('Authorization', auth).send({ price: 1 });
    const remove = await request(app).delete(`/api/ads/${adId}`).set('Authorization', auth);
    expect([read.status, change.status, remove.status]).toEqual([404, 404, 404]);
  });

  test('в списке другого пользователя чужих объявлений нет', async () => {
    const response = await request(app).get('/api/ads').set('Authorization', `Bearer ${otherToken}`);
    expect(response.body.total).toBe(0);
  });

  test('после попыток чужого пользователя объявление не изменилось', async () => {
    const response = await request(app).get(`/api/ads/${adId}`).set('Authorization', `Bearer ${ownerToken}`);
    expect(response.body.price).toBe(50);
  });
});
