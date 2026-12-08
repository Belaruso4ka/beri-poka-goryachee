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
 * /api/auth/register:
 *   post:
 *     tags: [Auth]
 *     summary: Регистрация
 *     description: Email приводится к нижнему регистру. Новый пользователь получает роль user.
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/RegisterInput' }
 *     responses:
 *       201:
 *         description: Пользователь создан, выдан токен
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/AuthResult' }
 *       400: { $ref: '#/components/responses/BadRequest' }
 *       409: { $ref: '#/components/responses/Conflict' }
 *       429: { $ref: '#/components/responses/TooManyRequests' }
 */
authRouter.post('/register', authController.register);

/**
 * @openapi
 * /api/auth/login:
 *   post:
 *     tags: [Auth]
 *     summary: Вход, получение токена
 *     description: >
 *       Неизвестный email и неверный пароль дают одинаковый ответ 401.
 *       Заблокированный пользователь получает 403 (code ACCOUNT_BLOCKED) — только при верном пароле.
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/LoginInput' }
 *     responses:
 *       200:
 *         description: Токен для заголовка Authorization
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/AuthResult' }
 *       400: { $ref: '#/components/responses/BadRequest' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/AccountBlocked' }
 *       429: { $ref: '#/components/responses/TooManyRequests' }
 */
authRouter.post('/login', authController.login);
