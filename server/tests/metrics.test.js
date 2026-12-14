import request from 'supertest';
import { app } from '../src/app.js';
import { prisma } from '../src/db.js';

afterAll(() => prisma.$disconnect());

// Строка метрики с нужными метками, например http_request_duration_seconds_count{…route="/api/ads/:id"…}
function findLine(text, name, labels) {
  return text.split('\n').find((line) => line.startsWith(name) && labels.every((label) => line.includes(label)));
}

describe('GET /metrics (Prometheus)', () => {
  test('200, текстовый формат Prometheus, стандартные метрики процесса', async () => {
    const response = await request(app).get('/metrics');
    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toMatch(/^text\/plain/);
    expect(response.text).toContain('process_cpu_user_seconds_total');
    expect(response.text).toContain('nodejs_eventloop_lag_seconds');
  });

  test('время запросов — по шаблону маршрута, а не по адресу с id', async () => {
    await request(app).get('/api/ads/999999');
    await request(app).get('/api/ads/999999/similar');
    await request(app).get('/api/ads?limit=1');
    await request(app).get('/api/no-such-route');

    const { text } = await request(app).get('/metrics');
    const count = 'http_request_duration_seconds_count';
    // 404 из обработчика (объявления нет): маршрут найден, метка — шаблон
    expect(findLine(text, count, ['method="GET"', 'route="/api/ads/:id"', 'status_code="404"'])).toBeDefined();
    expect(findLine(text, count, ['route="/api/ads/:id/similar"', 'status_code="404"'])).toBeDefined();
    // Строка запроса в метку не попадает
    expect(findLine(text, count, ['route="/api/ads"', 'status_code="200"'])).toBeDefined();
    // Неизвестный адрес — одна общая метка
    expect(findLine(text, count, ['route="unmatched"', 'status_code="404"'])).toBeDefined();
    // В метках route нет ни id, ни неизвестных адресов
    expect(text).not.toMatch(/route="[^"]*\d/);
    expect(text).not.toContain('no-such-route');
  });

  test('ключевые события таблицы 2.14 считаются в beri_events_total', async () => {
    await request(app).post('/api/auth/login').send({ email: 'nobody@example.com', password: 'wrong-password' });
    const { text } = await request(app).get('/metrics');
    expect(findLine(text, 'beri_events_total', ['event="auth.login_failed"'])).toMatch(/ 1$/);
  });
});
