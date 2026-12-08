import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/db.js';

afterAll(() => prisma.$disconnect());

describe('Инфраструктура сервера', () => {
  test('/api/health — 200, база доступна', async () => {
    const response = await request(app).get('/api/health');
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ status: 'ok', db: 'ok' });
  });

  test('helmet: защитные заголовки, без X-Powered-By, CORP same-origin для API', async () => {
    const response = await request(app).get('/api/categories');
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['cross-origin-resource-policy']).toBe('same-origin');
    expect(response.headers['x-powered-by']).toBeUndefined();
    expect(response.headers['x-request-id']).toEqual(expect.any(String));
  });

  test('/uploads разрешает загрузку картинок с другого адреса (CORP cross-origin)', async () => {
    const response = await request(app).get('/uploads/no-such-file.jpg');
    expect(response.status).toBe(404);
    expect(response.headers['cross-origin-resource-policy']).toBe('cross-origin');
  });

  test('CSP без upgrade-insecure-requests: Swagger UI работает по HTTP', async () => {
    const response = await request(app).get('/docs/');
    expect(response.status).toBe(200);
    expect(response.headers['content-security-policy']).not.toContain('upgrade-insecure-requests');
  });

  test('неизвестный маршрут — 404 в формате JSON', async () => {
    const response = await request(app).get('/api/nothing-here');
    expect(response.status).toBe(404);
    expect(response.body.message).toEqual(expect.any(String));
  });
});
