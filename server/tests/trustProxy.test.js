import request from 'supertest';

// Сервер за прокси (nginx клиента в Docker Compose, Ingress в Kubernetes): TRUST_PROXY=1.
// Переменная читается при загрузке config.js, поэтому задаётся до импорта приложения.
// Отдельный файл: у каждого файла Jest свой экземпляр приложения и свой счётчик попыток входа
process.env.TRUST_PROXY = '1';
const { app } = await import('../src/app.js');
const { prisma } = await import('../src/db.js');

afterAll(() => prisma.$disconnect());

// Каждый запрос supertest идёт с одного адреса (127.0.0.1) — как все запросы через прокси.
// Адрес браузера прокси передаёт в заголовке X-Forwarded-For
const loginFrom = (ip) => request(app).post('/api/auth/login').set('X-Forwarded-For', ip).send({});

test('за прокси лимит входа считается по адресу браузера из X-Forwarded-For, а не один на всех', async () => {
  for (let attempt = 1; attempt <= 20; attempt += 1) {
    expect((await loginFrom('203.0.113.10')).status).toBe(400);
  }
  // У первого «браузера» попытки кончились, у второго — нет
  expect((await loginFrom('203.0.113.10')).status).toBe(429);
  expect((await loginFrom('203.0.113.20')).status).toBe(400);
});
