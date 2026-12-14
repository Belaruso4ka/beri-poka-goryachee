import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/db.js';
import { createUser } from './helpers.js';

// Матрица прав (таблица 2.13) по всем эндпоинтам таблицы 2.11 Проектирования.
// Доступ: guest — только гость (вход и регистрация), all — все, user — вошедший пользователь, admin — администратор.
// Путь записан как в спецификации OpenAPI ({id}); в запросах {id} заменяется несуществующим 999999:
// проверка прав идёт раньше поиска записи, поэтому ответ 401/403 не зависит от данных, а данные не меняются
const ENDPOINTS = [
  [1, 'POST', '/api/auth/register', 'guest'],
  [2, 'POST', '/api/auth/login', 'guest'],
  [3, 'GET', '/api/users/me', 'user'],
  [4, 'PATCH', '/api/users/me', 'user'],
  [5, 'PUT', '/api/users/me/password', 'user'],
  [6, 'GET', '/api/users', 'admin'],
  [7, 'PATCH', '/api/users/{id}', 'admin'],
  [8, 'GET', '/api/categories', 'all'],
  [9, 'POST', '/api/categories', 'admin'],
  [10, 'PATCH', '/api/categories/{id}', 'admin'],
  [11, 'DELETE', '/api/categories/{id}', 'admin'],
  [12, 'GET', '/api/ads', 'all'],
  [13, 'GET', '/api/ads/my', 'user'],
  [14, 'GET', '/api/ads/cities', 'all'],
  [15, 'GET', '/api/ads/{id}', 'all'],
  [16, 'GET', '/api/ads/{id}/similar', 'all'],
  [17, 'POST', '/api/ads', 'user'],
  [18, 'PUT', '/api/ads/{id}', 'user'],
  [19, 'PATCH', '/api/ads/{id}', 'user'],
  [20, 'DELETE', '/api/ads/{id}', 'user'],
  [21, 'POST', '/api/uploads', 'user'],
  [22, 'DELETE', '/api/uploads/{id}', 'user'],
  [23, 'GET', '/api/chats', 'user'],
  [24, 'POST', '/api/chats', 'user'],
  [25, 'GET', '/api/chats/{id}', 'user'],
  [26, 'GET', '/api/chats/{id}/messages', 'user'],
  [27, 'POST', '/api/chats/{id}/messages', 'user'],
  [28, 'POST', '/api/chats/{id}/read', 'user'],
  [29, 'POST', '/api/moderation/complaints', 'user'],
  [30, 'GET', '/api/moderation/complaints', 'admin'],
  [31, 'PATCH', '/api/moderation/complaints/{id}', 'admin'],
  [32, 'GET', '/api/moderation/ads', 'admin'],
  [33, 'PATCH', '/api/moderation/ads/{id}', 'admin'],
  [34, 'GET', '/api/health', 'all'],
];

const closed = ENDPOINTS.filter(([, , , access]) => access === 'user' || access === 'admin');
const adminOnly = ENDPOINTS.filter(([, , , access]) => access === 'admin');
// Открытые маршруты под /api, где присланный токен всё равно проверяется (optionalAuth, подраздел 2.2.1)
const openWithToken = ENDPOINTS.filter(([, , path, access]) => access === 'all' && path !== '/api/health');

function call(method, path, auth) {
  const req = request(app)[method.toLowerCase()](path.replace('{id}', '999999'));
  return auth ? req.set('Authorization', auth) : req;
}

let user;
let blocked;

beforeAll(async () => {
  user = await createUser();
  blocked = await createUser({ isBlocked: true });
});

afterAll(() => prisma.$disconnect());

test('GET /openapi.json: спецификация описывает ровно 34 операции таблицы 2.11', async () => {
  const response = await request(app).get('/openapi.json');
  expect(response.status).toBe(200);
  expect(response.body.openapi).toMatch(/^3\./);
  // Кроме методов, у пути в спецификации бывает ключ parameters (общие параметры) — это не операция
  const methods = ['get', 'post', 'put', 'patch', 'delete'];
  const documented = Object.entries(response.body.paths).flatMap(([path, item]) => Object.keys(item)
    .filter((key) => methods.includes(key))
    .map((method) => `${method.toUpperCase()} ${path}`));
  const planned = ENDPOINTS.map(([, method, path]) => `${method} ${path}`);
  expect(documented.sort()).toEqual(planned.sort());
});

describe('Закрытые эндпоинты: гость и заблокированный пользователь', () => {
  test.each(closed)('№ %i %s %s: без токена — 401', async (number, method, path) => {
    const response = await call(method, path);
    expect(response.status).toBe(401);
  });

  test.each(closed)('№ %i %s %s: токен заблокированного — 403 ACCOUNT_BLOCKED', async (number, method, path) => {
    const response = await call(method, path, blocked.auth);
    expect(response.status).toBe(403);
    expect(response.body.code).toBe('ACCOUNT_BLOCKED');
  });
});

describe('Операции администратора', () => {
  test.each(adminOnly)('№ %i %s %s: пользователь без роли администратора — 403', async (number, method, path) => {
    const response = await call(method, path, user.auth);
    expect(response.status).toBe(403);
    expect(response.body.code).toBeUndefined();
  });
});

describe('Открытые эндпоинты: присланный токен проверяется всегда', () => {
  test.each(openWithToken)('№ %i %s %s: поддельный токен — 401, токен заблокированного — 403', async (number, method, path) => {
    const fake = await call(method, path, 'Bearer not-a-real-token');
    const own = await call(method, path, blocked.auth);
    expect([fake.status, own.status]).toEqual([401, 403]);
  });

  test('/auth и /health токен не проверяют: с поддельным токеном /health — 200', async () => {
    const response = await call('GET', '/api/health', 'Bearer not-a-real-token');
    expect(response.status).toBe(200);
  });
});
