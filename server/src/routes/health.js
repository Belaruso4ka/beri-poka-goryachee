import { Router } from 'express';
import * as healthController from '../controllers/health.js';

export const healthRouter = Router();

/**
 * @openapi
 * /api/health:
 *   get:
 *     tags: [Health]
 *     summary: Проверка работоспособности сервера и БД
 *     security: []
 *     responses:
 *       200:
 *         description: Сервер и база данных работают
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Health' }
 *       503:
 *         description: База данных недоступна
 *         content:
 *           application/json:
 *             example: { status: error, db: unavailable }
 */
healthRouter.get('/', healthController.health);
