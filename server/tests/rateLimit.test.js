import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/db.js';

// Ограничение частоты входа и регистрации (подраздел 1.3): 20 попыток за 15 минут с одного IP-адреса.
// Отдельный файл: у каждого тестового файла Jest свой экземпляр приложения и свой счётчик попыток,
// поэтому входы из других наборов сюда не засчитываются, а этот набор не мешает им
afterAll(() => prisma.$disconnect());

test('№ 1–2: 21-я попытка входа или регистрации за 15 минут — 429; остальные маршруты не ограничены', async () => {
  // Пустое тело отклоняется проверкой (400), но попытка всё равно засчитывается: подбор пароля не важен
  for (let attempt = 1; attempt <= 20; attempt += 1) {
    const response = await request(app).post('/api/auth/login').send({});
    expect(response.status).toBe(400);
  }

  const login = await request(app).post('/api/auth/login').send({ email: 'anna@example.com', password: 'anna12345' });
  const register = await request(app).post('/api/auth/register').send({});
  expect([login.status, register.status]).toEqual([429, 429]);
  expect(login.body.message).toBe('Слишком много попыток, повторите через 15 минут');

  const catalog = await request(app).get('/api/categories');
  expect(catalog.status).toBe(200);
});
