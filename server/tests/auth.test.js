import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/db.js';
import { uniqueEmail } from './helpers.js';

afterAll(() => prisma.$disconnect());

describe('Защита маршрутов', () => {
  test('без токена — 401', async () => {
    const response = await request(app).get('/api/ads');
    expect(response.status).toBe(401);
  });

  test('с поддельным токеном — 401', async () => {
    const response = await request(app).get('/api/ads').set('Authorization', 'Bearer not-a-real-token');
    expect(response.status).toBe(401);
  });
});

describe('Регистрация и вход', () => {
  const email = uniqueEmail();
  const password = 'password123';

  test('регистрация возвращает токен, в БД хранится хеш, а не пароль', async () => {
    const response = await request(app).post('/api/auth/signup').send({ email, password });
    expect(response.status).toBe(201);
    expect(response.body.token).toEqual(expect.any(String));
    expect(response.body.user).toEqual({ id: expect.any(Number), email, role: 'user' });

    const user = await prisma.user.findUnique({ where: { email } });
    expect(user.passwordHash).not.toBe(password);
    expect(user.passwordHash).toMatch(/^\$2[aby]\$10\$/);
  });

  test('повторная регистрация с тем же email — 409', async () => {
    const response = await request(app).post('/api/auth/signup').send({ email, password });
    expect(response.status).toBe(409);
  });

  test('вход с верным паролем — токен, и с ним открывается список', async () => {
    const login = await request(app).post('/api/auth/login').send({ email, password });
    expect(login.status).toBe(200);

    const list = await request(app).get('/api/ads').set('Authorization', `Bearer ${login.body.token}`);
    expect(list.status).toBe(200);
    expect(list.body.items).toEqual([]);
  });

  test('вход с неверным паролем — 401', async () => {
    const response = await request(app).post('/api/auth/login').send({ email, password: 'wrong-password' });
    expect(response.status).toBe(401);
  });
});
