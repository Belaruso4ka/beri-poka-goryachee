import { Router } from 'express';
import * as usersController from '../controllers/users.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

export const usersRouter = Router();

// Все маршруты /users — только для вошедших; список и изменение чужих учётных записей — только админу
usersRouter.use(requireAuth);

/**
 * @openapi
 * /api/users/me:
 *   get:
 *     tags: [Users]
 *     summary: Профиль текущего пользователя
 *     responses:
 *       200:
 *         description: Профиль
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Profile' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/AccountBlocked' }
 *   patch:
 *     tags: [Users]
 *     summary: Изменить имя и город
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/ProfilePatch' }
 *     responses:
 *       200:
 *         description: Профиль изменён
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Profile' }
 *       400: { $ref: '#/components/responses/BadRequest' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/AccountBlocked' }
 */
usersRouter.get('/me', usersController.getMe);
usersRouter.patch('/me', usersController.updateMe);

/**
 * @openapi
 * /api/users/me/password:
 *   put:
 *     tags: [Users]
 *     summary: Сменить пароль
 *     description: Неверный текущий пароль — 400 с указанием поля currentPassword. Выданные токены продолжают действовать.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/PasswordChange' }
 *     responses:
 *       204: { description: 'Пароль изменён, тела ответа нет' }
 *       400: { $ref: '#/components/responses/BadRequest' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/AccountBlocked' }
 */
usersRouter.put('/me/password', usersController.changePassword);

/**
 * @openapi
 * /api/users:
 *   get:
 *     tags: [Users]
 *     summary: Список пользователей (администратор)
 *     parameters:
 *       - { in: query, name: q, description: 'Подстрока email или имени', schema: { type: string, maxLength: 100 } }
 *       - { in: query, name: role, schema: { $ref: '#/components/schemas/Role' } }
 *       - { in: query, name: isBlocked, schema: { type: boolean } }
 *       - $ref: '#/components/parameters/Limit'
 *       - $ref: '#/components/parameters/Offset'
 *     responses:
 *       200:
 *         description: Страница списка
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/UserList' }
 *       400: { $ref: '#/components/responses/BadRequest' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 */
usersRouter.get('/', requireRole('admin'), usersController.list);

/**
 * @openapi
 * /api/users/{id}:
 *   patch:
 *     tags: [Users]
 *     summary: Заблокировать, разблокировать, сменить роль (администратор)
 *     description: Заблокировать себя или снять с себя роль администратора нельзя — 400.
 *     parameters:
 *       - $ref: '#/components/parameters/Id'
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/UserAdminPatch' }
 *     responses:
 *       200:
 *         description: Пользователь изменён
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/AdminUser' }
 *       400: { $ref: '#/components/responses/BadRequest' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *       404: { $ref: '#/components/responses/NotFound' }
 */
usersRouter.patch('/:id', requireRole('admin'), usersController.update);
