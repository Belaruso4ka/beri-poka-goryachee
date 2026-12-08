import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import swaggerUi from 'swagger-ui-express';
import { CORS_ORIGINS } from './config.js';
import { openapiSpec } from './docs/swagger.js';
import { requireAuth } from './middleware/auth.js';
import { authRouter } from './routes/auth.js';
import { adsRouter } from './routes/ads.js';
import { categoriesRouter } from './routes/categories.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';

export const app = express();

// Не сообщать в заголовке X-Powered-By, на чём написан сервер
app.disable('x-powered-by');

// Журнал запросов не нужен при запуске тестов (Jest ставит NODE_ENV=test)
if (process.env.NODE_ENV !== 'test') app.use(morgan('dev'));
app.use(cors({ origin: CORS_ORIGINS }));
app.use(express.json({ limit: '100kb' }));

app.get('/', (req, res) => res.redirect('/docs'));
app.use('/docs', swaggerUi.serve, swaggerUi.setup(openapiSpec));
app.get('/openapi.json', (req, res) => res.json(openapiSpec));

// Открыты только регистрация и вход; все остальные маршруты /api — только с токеном
app.use('/api/auth', authRouter);
app.use('/api/ads', requireAuth, adsRouter);
app.use('/api/categories', requireAuth, categoriesRouter);

// Порядок важен: эти два подключаются последними, после всех маршрутов
app.use(notFoundHandler);
app.use(errorHandler);
