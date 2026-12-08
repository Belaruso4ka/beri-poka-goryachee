import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/db.js';
import { TEST_PASSWORD, createUser, uniqueEmail } from './helpers.js';

afterAll(() => prisma.$disconnect());

describe('Регистрация и вход', () => {
  const email = uniqueEmail();
  const password = 'password123';

  test('регистрация с именем возвращает токен, в БД хранится хеш, а не пароль', async () => {
    const response = await request(app).post('/api/auth/register')
      .send({ email, password, name: 'Вера', city: 'брест' });
    expect(response.status).toBe(201);
    expect(response.body.token).toEqual(expect.any(String));
    // Город приводится к заглавной букве, email в ответе есть только у самого пользователя
    expect(response.body.user).toEqual({ id: expect.any(Number), email, name: 'Вера', city: 'Брест', role: 'user' });

    const user = await prisma.user.findUnique({ where: { email } });
    expect(user.passwordHash).not.toBe(password);
    expect(user.passwordHash).toMatch(/^\$2[aby]\$10\$/);
  });

  test('без имени — 400 с указанием поля', async () => {
    const response = await request(app).post('/api/auth/register').send({ email: uniqueEmail(), password });
    expect(response.status).toBe(400);
    expect(response.body.details).toEqual([expect.objectContaining({ field: 'name' })]);
  });

  test('повторная регистрация с тем же email в другом регистре — 409', async () => {
    const response = await request(app).post('/api/auth/register')
      .send({ email: email.toUpperCase(), password, name: 'Вера' });
    expect(response.status).toBe(409);
  });

  test('старого адреса /auth/signup больше нет — 404', async () => {
    const response = await request(app).post('/api/auth/signup').send({ email: uniqueEmail(), password });
    expect(response.status).toBe(404);
  });

  test('вход с верным паролем — токен, и с ним открывается профиль', async () => {
    const login = await request(app).post('/api/auth/login').send({ email, password });
    expect(login.status).toBe(200);
    expect(login.body.user.name).toBe('Вера');

    const me = await request(app).get('/api/users/me').set('Authorization', `Bearer ${login.body.token}`);
    expect(me.status).toBe(200);
    expect(me.body.email).toBe(email);
  });

  test('вход с неверным паролем — 401', async () => {
    const response = await request(app).post('/api/auth/login').send({ email, password: 'wrong-password' });
    expect(response.status).toBe(401);
  });
});

describe('Заблокированный пользователь', () => {
  let blocked;

  beforeAll(async () => {
    blocked = await createUser({ isBlocked: true });
  });

  test('вход с неверным паролем — общий 401: о блокировке не сообщается', async () => {
    const response = await request(app).post('/api/auth/login')
      .send({ email: blocked.user.email, password: 'wrong-password' });
    expect(response.status).toBe(401);
    expect(response.body.message).toBe('Неверный email или пароль');
  });

  test('вход с верным паролем — 403 ACCOUNT_BLOCKED', async () => {
    const response = await request(app).post('/api/auth/login')
      .send({ email: blocked.user.email, password: TEST_PASSWORD });
    expect(response.status).toBe(403);
    expect(response.body.code).toBe('ACCOUNT_BLOCKED');
    expect(response.body.token).toBeUndefined();
  });

  test('прежний токен — 403 ACCOUNT_BLOCKED на закрытом и на открытом маршруте', async () => {
    const own = await request(app).get('/api/ads/my').set('Authorization', blocked.auth);
    const catalog = await request(app).get('/api/ads').set('Authorization', blocked.auth);
    expect([own.status, catalog.status]).toEqual([403, 403]);
    expect(catalog.body.code).toBe('ACCOUNT_BLOCKED');
  });
});

describe('Проверка токена', () => {
  test('без токена закрытый маршрут — 401, открытый — 200', async () => {
    const own = await request(app).get('/api/ads/my');
    const catalog = await request(app).get('/api/ads');
    expect([own.status, catalog.status]).toEqual([401, 200]);
  });

  test('поддельный токен — 401 даже на открытом маршруте', async () => {
    const response = await request(app).get('/api/ads').set('Authorization', 'Bearer not-a-real-token');
    expect(response.status).toBe(401);
  });

  test('токен удалённого пользователя — 401', async () => {
    const { user, auth } = await createUser();
    await prisma.user.delete({ where: { id: user.id } });
    const response = await request(app).get('/api/users/me').set('Authorization', auth);
    expect(response.status).toBe(401);
  });

  test('роль берётся из БД, а не из токена: после назначения админом старый токен открывает /users', async () => {
    const { user, auth } = await createUser();
    const before = await request(app).get('/api/users').set('Authorization', auth);
    await prisma.user.update({ where: { id: user.id }, data: { role: 'admin' } });
    const after = await request(app).get('/api/users').set('Authorization', auth);
    expect([before.status, after.status]).toEqual([403, 200]);
  });
});
