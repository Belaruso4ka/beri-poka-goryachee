import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/db.js';
import { TEST_PASSWORD, createUser } from './helpers.js';

let user;
let admin;

beforeAll(async () => {
  user = await createUser({ name: 'Галина' });
  admin = await createUser({ role: 'admin', name: 'Админ' });
});

afterAll(() => prisma.$disconnect());

describe('Профиль /users/me', () => {
  test('гость — 401', async () => {
    const response = await request(app).get('/api/users/me');
    expect(response.status).toBe(401);
  });

  test('свой профиль без хеша пароля', async () => {
    const response = await request(app).get('/api/users/me').set('Authorization', user.auth);
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ id: user.user.id, email: user.user.email, name: 'Галина', role: 'user' });
    expect(response.body).not.toHaveProperty('passwordHash');
  });

  test('изменение имени и города; city: null убирает город', async () => {
    const changed = await request(app).patch('/api/users/me').set('Authorization', user.auth)
      .send({ name: 'Галина П.', city: 'минск' });
    expect(changed.status).toBe(200);
    expect(changed.body).toMatchObject({ name: 'Галина П.', city: 'Минск' });

    const cleared = await request(app).patch('/api/users/me').set('Authorization', user.auth).send({ city: null });
    expect(cleared.body.city).toBeNull();
  });

  test('роль через профиль не меняется — 400', async () => {
    const response = await request(app).patch('/api/users/me').set('Authorization', user.auth).send({ role: 'admin' });
    expect(response.status).toBe(400);
  });

  test('смена пароля: неверный текущий — 400 с полем, верный — 204', async () => {
    const wrong = await request(app).put('/api/users/me/password').set('Authorization', user.auth)
      .send({ currentPassword: 'wrong-password', newPassword: 'new-password-1' });
    expect(wrong.status).toBe(400);
    expect(wrong.body.details).toEqual([expect.objectContaining({ field: 'currentPassword' })]);

    const ok = await request(app).put('/api/users/me/password').set('Authorization', user.auth)
      .send({ currentPassword: TEST_PASSWORD, newPassword: 'new-password-1' });
    expect(ok.status).toBe(204);

    const login = await request(app).post('/api/auth/login')
      .send({ email: user.user.email, password: 'new-password-1' });
    expect(login.status).toBe(200);
  });
});

describe('Пользователи (администратор)', () => {
  test('обычный пользователь — 403, гость — 401', async () => {
    const asUser = await request(app).get('/api/users').set('Authorization', user.auth);
    const asGuest = await request(app).get('/api/users');
    const patch = await request(app).patch(`/api/users/${admin.user.id}`).set('Authorization', user.auth)
      .send({ isBlocked: true });
    expect([asUser.status, asGuest.status, patch.status]).toEqual([403, 401, 403]);
  });

  test('список с поиском по email', async () => {
    const response = await request(app).get(`/api/users?q=${encodeURIComponent(user.user.email)}`)
      .set('Authorization', admin.auth);
    expect(response.status).toBe(200);
    expect(response.body.total).toBe(1);
    expect(response.body.items[0]).toMatchObject({ id: user.user.id, isBlocked: false });
    expect(response.body.items[0]).not.toHaveProperty('passwordHash');
  });

  test('блокировка действует сразу: прежний токен — 403, после разблокировки снова работает', async () => {
    const block = await request(app).patch(`/api/users/${user.user.id}`).set('Authorization', admin.auth)
      .send({ isBlocked: true });
    expect(block.status).toBe(200);
    expect(block.body.isBlocked).toBe(true);

    const blocked = await request(app).get('/api/users/me').set('Authorization', user.auth);
    expect(blocked.status).toBe(403);
    expect(blocked.body.code).toBe('ACCOUNT_BLOCKED');

    const list = await request(app).get('/api/users?isBlocked=true').set('Authorization', admin.auth);
    expect(list.body.items.map((item) => item.id)).toContain(user.user.id);

    await request(app).patch(`/api/users/${user.user.id}`).set('Authorization', admin.auth).send({ isBlocked: false });
    const unblocked = await request(app).get('/api/users/me').set('Authorization', user.auth);
    expect(unblocked.status).toBe(200);
  });

  test('заблокировать себя или снять с себя роль администратора нельзя — 400', async () => {
    const block = await request(app).patch(`/api/users/${admin.user.id}`).set('Authorization', admin.auth)
      .send({ isBlocked: true });
    const demote = await request(app).patch(`/api/users/${admin.user.id}`).set('Authorization', admin.auth)
      .send({ role: 'user' });
    expect([block.status, demote.status]).toEqual([400, 400]);
  });

  test('пустое тело — 400, несуществующий пользователь — 404', async () => {
    const empty = await request(app).patch(`/api/users/${user.user.id}`).set('Authorization', admin.auth).send({});
    const missing = await request(app).patch('/api/users/999999').set('Authorization', admin.auth)
      .send({ isBlocked: true });
    expect([empty.status, missing.status]).toEqual([400, 404]);
  });
});
