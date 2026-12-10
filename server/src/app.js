import { randomUUID } from 'node:crypto';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import swaggerUi from 'swagger-ui-express';
import { CORS_ORIGINS, UPLOADS_DIR } from './config.js';
import { logger } from './logger.js';
import { openapiSpec } from './docs/swagger.js';
import { optionalAuth } from './middleware/auth.js';
import { authRouter } from './routes/auth.js';
import { healthRouter } from './routes/health.js';
import { usersRouter } from './routes/users.js';
import { categoriesRouter } from './routes/categories.js';
import { adsRouter } from './routes/ads.js';
import { uploadsRouter } from './routes/uploads.js';
import { chatsRouter } from './routes/chats.js';
import { moderationRouter } from './routes/moderation.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';

export const app = express();

// Порядок обработки запроса — подраздел 2.5 Проектирования

// 1. Защитные заголовки helmet: X-Content-Type-Options, Content-Security-Policy, Cross-Origin-Resource-Policy и др.
// upgrade-insecure-requests выключен: сервер работает по HTTP (локально, в Docker, через Ingress kind),
// и браузер иначе пытался бы загрузить скрипты Swagger UI по HTTPS. X-Powered-By helmet тоже убирает
app.use(helmet({
  contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } },
}));

// 2. CORS: браузеру разрешены запросы только с адреса клиента
app.use(cors({ origin: CORS_ORIGINS }));

// 3. Журнал запросов pino-http: одна запись на запрос, req.log — логгер с id запроса для событий.
// В запись попадают только метод, адрес и статус: заголовок Authorization (токен) не журналируется
app.use(pinoHttp({
  logger,
  genReqId(req, res) {
    const id = randomUUID();
    res.setHeader('X-Request-Id', id);
    return id;
  },
  serializers: {
    req: (req) => ({ id: req.id, method: req.method, url: req.url, remoteAddress: req.remoteAddress }),
    res: (res) => ({ statusCode: res.statusCode }),
  },
  customLogLevel: (req, res, error) => {
    if (error || res.statusCode >= 500) return 'error';
    return res.statusCode >= 400 ? 'warn' : 'info';
  },
  customSuccessMessage: (req, res) => `${req.method} ${req.originalUrl} ${res.statusCode}`,
  customErrorMessage: (req, res) => `${req.method} ${req.originalUrl} ${res.statusCode}`,
  // id пользователя, если он вошёл: requireAuth/optionalAuth заполняют req.user к концу запроса
  customProps: (req) => (req.user ? { userId: req.user.id } : {}),
  // Проверки /api/health (Docker, Kubernetes) идут каждые несколько секунд — их в журнал не пишем
  autoLogging: { ignore: (req) => req.originalUrl === '/api/health' },
}));

// 4. Разбор JSON с ограничением размера тела
app.use(express.json({ limit: '100kb' }));

// 5. Маршруты API. /auth и /health — без проверки токена.
// Для остальных /api присланный заголовок Authorization проверяется всегда (optionalAuth):
// плохой токен — 401 даже на открытом маршруте, токен заблокированного — 403 ACCOUNT_BLOCKED
app.use('/api/auth', authRouter);
app.use('/api/health', healthRouter);
app.use('/api', optionalAuth);
app.use('/api/users', usersRouter);
app.use('/api/categories', categoriesRouter);
app.use('/api/ads', adsRouter);
app.use('/api/uploads', uploadsRouter);
app.use('/api/chats', chatsRouter);
app.use('/api/moderation', moderationRouter);

// 6. Файлы фотографий и документация. Картинки показывает клиент с другого адреса (порт 5173),
// поэтому для /uploads политика CORP ослаблена до cross-origin; для остальных ответов — same-origin.
// Загружают фото через API (POST /api/uploads), а отдаёт файлы express.static
app.use('/uploads', (req, res, next) => {
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  next();
}, express.static(UPLOADS_DIR, { index: false }));
app.get('/', (req, res) => res.redirect('/docs'));
app.use('/docs', swaggerUi.serve, swaggerUi.setup(openapiSpec));
app.get('/openapi.json', (req, res) => res.json(openapiSpec));

// 7–8. Порядок важен: эти два подключаются последними, после всех маршрутов
app.use(notFoundHandler);
app.use(errorHandler);
