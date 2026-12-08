import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import * as authController from '../controllers/auth.js';

export const authRouter = Router();

// Защита от перебора паролей: не больше 20 попыток входа и регистрации с одного IP за 15 минут
authRouter.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  message: { message: 'Слишком много попыток, повторите через 15 минут' },
}));

/**
 * @openapi
 * /api/auth/signup:
 *   post:
 *     tags: [Auth]
 *     summary: Регистрация
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/Credentials' }
 *     responses:
 *       201:
 *         description: Пользователь создан, выдан токен
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/AuthResult' }
 *       409: { $ref: '#/components/responses/Conflict' }
 *       422: { $ref: '#/components/responses/ValidationFailed' }
 *       429: { $ref: '#/components/responses/TooManyRequests' }
 */
authRouter.post('/signup', authController.signup);

/**
 * @openapi
 * /api/auth/login:
 *   post:
 *     tags: [Auth]
 *     summary: Вход, получение токена
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/Credentials' }
 *     responses:
 *       200:
 *         description: Токен для заголовка Authorization
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/AuthResult' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       422: { $ref: '#/components/responses/ValidationFailed' }
 *       429: { $ref: '#/components/responses/TooManyRequests' }
 */
authRouter.post('/login', authController.login);
