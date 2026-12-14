import client from 'prom-client';

// Метрики в формате Prometheus (GET /metrics). Отдельный реестр, а не глобальный из prom-client:
// всё, что попадает в ответ, создаётся здесь, и в тестах у каждого файла Jest свой набор метрик
export const registry = new client.Registry();

// Стандартные метрики процесса Node.js: CPU, память, задержка цикла событий, сборка мусора и др.
client.collectDefaultMetrics({ register: registry });

// Время обработки запроса. route — шаблон маршрута (/api/ads/:id), а не реальный адрес (/api/ads/17):
// иначе на каждый id появлялась бы отдельная серия метрики
const httpRequestDuration = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Время обработки HTTP-запроса, секунды',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5],
  registers: [registry],
});

// Ключевые события из таблицы 2.14 (ad.create, complaint.resolve, auth.login_failed…) — их считает logEvent
const eventsTotal = new client.Counter({
  name: 'beri_events_total',
  help: 'Число ключевых событий приложения по типам (таблица 2.14 Проектирования)',
  labelNames: ['event'],
  registers: [registry],
});

export function countEvent(event) {
  eventsTotal.inc({ event });
}

/**
 * Метка route для запроса. req.route — маршрут, который обработал запрос; его путь задан относительно
 * роутера ('/:id/similar'), а сам роутер смонтирован под префиксом (/api/ads). Префикс — это начало адреса
 * без последних сегментов, которые занимает путь маршрута. req.baseUrl не годится: если обработчик
 * передал ошибку дальше (next(error)), Express к событию finish уже сбрасывает его в ''
 * @param {import('express').Request} req
 * @returns {string} например '/api/ads/:id/similar', '/uploads', 'unmatched'
 */
export function routeLabel(req) {
  const path = req.originalUrl.split('?')[0];
  if (req.route) {
    const routeSegments = req.route.path.split('/').filter(Boolean);
    const pathSegments = path.split('/').filter(Boolean);
    const prefix = pathSegments.slice(0, pathSegments.length - routeSegments.length);
    return `/${[...prefix, ...routeSegments].join('/')}`;
  }
  // Файлы фото и Swagger UI отдаёт express.static — у них нет req.route
  if (path.startsWith('/uploads/')) return '/uploads';
  if (path === '/docs' || path.startsWith('/docs/')) return '/docs';
  // Маршрут не найден (404): адрес в метку не пишется — случайные адреса не должны плодить серии
  return 'unmatched';
}

// Засекает время запроса; значение записывается, когда ответ отправлен (событие finish)
export function metricsMiddleware(req, res, next) {
  const end = httpRequestDuration.startTimer();
  res.on('finish', () => {
    end({ method: req.method, route: routeLabel(req), status_code: res.statusCode });
  });
  next();
}

// GET /metrics — текстовый формат, который читает Prometheus
export async function metricsHandler(req, res) {
  res.set('Content-Type', registry.contentType);
  res.send(await registry.metrics());
}
