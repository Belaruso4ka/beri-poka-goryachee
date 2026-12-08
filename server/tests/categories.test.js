import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/db.js';
import { createAd, createCategory, createUser } from './helpers.js';

let user;
let admin;

beforeAll(async () => {
  user = await createUser();
  admin = await createUser({ role: 'admin' });
});

afterAll(() => prisma.$disconnect());

describe('Справочник категорий', () => {
  test('список открыт гостю', async () => {
    const response = await request(app).get('/api/categories');
    expect(response.status).toBe(200);
    expect(response.body).toEqual(expect.any(Array));
  });

  test('создавать может только администратор: гость — 401, пользователь — 403', async () => {
    const asGuest = await request(app).post('/api/categories').send({ name: 'Музыка' });
    const asUser = await request(app).post('/api/categories').set('Authorization', user.auth).send({ name: 'Музыка' });
    expect([asGuest.status, asUser.status]).toEqual([401, 403]);
  });

  test('администратор создаёт и переименовывает; занятое название — 409', async () => {
    const name = `Музыка ${Date.now()}`;
    const created = await request(app).post('/api/categories').set('Authorization', admin.auth).send({ name });
    expect(created.status).toBe(201);
    expect(created.headers.location).toBe(`/api/categories/${created.body.id}`);

    const duplicate = await request(app).post('/api/categories').set('Authorization', admin.auth).send({ name });
    expect(duplicate.status).toBe(409);

    const renamed = await request(app).patch(`/api/categories/${created.body.id}`).set('Authorization', admin.auth)
      .send({ name: `${name} и инструменты` });
    expect(renamed.status).toBe(200);
    expect(renamed.body.name).toBe(`${name} и инструменты`);
  });

  test('короткое название — 400, несуществующая категория — 404', async () => {
    const short = await request(app).post('/api/categories').set('Authorization', admin.auth).send({ name: 'М' });
    const missing = await request(app).patch('/api/categories/999999').set('Authorization', admin.auth)
      .send({ name: 'Музыка' });
    expect([short.status, missing.status]).toEqual([400, 404]);
  });

  test('категорию с объявлениями удалить нельзя — 409; пустую — 204', async () => {
    const used = await createCategory();
    await createAd(user.user.id, used.id);
    const conflict = await request(app).delete(`/api/categories/${used.id}`).set('Authorization', admin.auth);
    expect(conflict.status).toBe(409);

    const empty = await createCategory();
    const removed = await request(app).delete(`/api/categories/${empty.id}`).set('Authorization', admin.auth);
    const again = await request(app).delete(`/api/categories/${empty.id}`).set('Authorization', admin.auth);
    expect([removed.status, again.status]).toEqual([204, 404]);
  });
});
