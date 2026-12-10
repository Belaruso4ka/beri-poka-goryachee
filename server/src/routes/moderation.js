import { Router } from 'express';
import * as moderationController from '../controllers/moderation.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

export const moderationRouter = Router();

// Пожаловаться может любой вошедший пользователь; очередь жалоб, решения и все объявления — только администратор
moderationRouter.use(requireAuth);
const adminOnly = requireRole('admin');

/**
 * @openapi
 * /api/moderation/complaints:
 *   post:
 *     tags: [Moderation]
 *     summary: Пожаловаться на объявление
 *     description: >
 *       Жаловаться можно на опубликованное объявление незаблокированного продавца (иначе 404) и только
 *       на чужое (своё — 400). Одна жалоба от пользователя на объявление: повтор — 409.
 *       При причине other комментарий обязателен (от 5 символов).
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/ComplaintInput' }
 *     responses:
 *       201:
 *         description: Жалоба принята, состояние open
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Complaint' }
 *       400: { $ref: '#/components/responses/BadRequest' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/AccountBlocked' }
 *       404: { $ref: '#/components/responses/NotFound' }
 *       409: { $ref: '#/components/responses/Conflict' }
 *   get:
 *     tags: [Moderation]
 *     summary: Очередь жалоб (администратор)
 *     description: По умолчанию — открытые, старые сверху. resolved и rejected — история, последние решения сверху.
 *     parameters:
 *       - { in: query, name: status, schema: { $ref: '#/components/schemas/ComplaintStatus' } }
 *       - $ref: '#/components/parameters/Limit'
 *       - $ref: '#/components/parameters/Offset'
 *     responses:
 *       200:
 *         description: Страница жалоб
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ComplaintList' }
 *       400: { $ref: '#/components/responses/BadRequest' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 */
moderationRouter.post('/complaints', moderationController.createComplaint);
moderationRouter.get('/complaints', adminOnly, moderationController.listComplaints);

/**
 * @openapi
 * /api/moderation/complaints/{id}:
 *   patch:
 *     tags: [Moderation]
 *     summary: Решение по жалобе (администратор)
 *     description: >
 *       block — объявление блокируется, комментарий (5–500 символов) становится причиной блокировки,
 *       остальные открытые жалобы на объявление закрываются; reject — жалоба отклоняется, объявление не меняется.
 *       Решение по уже рассмотренной жалобе — 409 (условное обновление WHERE status = open защищает
 *       от двойной обработки двумя администраторами).
 *     parameters:
 *       - $ref: '#/components/parameters/Id'
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/ComplaintDecision' }
 *     responses:
 *       200:
 *         description: Жалоба рассмотрена
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Complaint' }
 *       400: { $ref: '#/components/responses/BadRequest' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *       404: { $ref: '#/components/responses/NotFound' }
 *       409: { $ref: '#/components/responses/Conflict' }
 */
moderationRouter.patch('/complaints/:id', adminOnly, moderationController.decideComplaint);

/**
 * @openapi
 * /api/moderation/ads:
 *   get:
 *     tags: [Moderation]
 *     summary: Все объявления (администратор)
 *     description: Любые объявления — заблокированные, проданные, у заблокированных продавцов; новые сверху.
 *     parameters:
 *       - { in: query, name: q, schema: { type: string, maxLength: 100 } }
 *       - { in: query, name: moderationStatus, schema: { $ref: '#/components/schemas/ModerationStatus' } }
 *       - $ref: '#/components/parameters/Limit'
 *       - $ref: '#/components/parameters/Offset'
 *     responses:
 *       200:
 *         description: Страница списка
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/AdList' }
 *       400: { $ref: '#/components/responses/BadRequest' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 */
moderationRouter.get('/ads', adminOnly, moderationController.listAds);

/**
 * @openapi
 * /api/moderation/ads/{id}:
 *   patch:
 *     tags: [Moderation]
 *     summary: Заблокировать или разблокировать объявление (администратор)
 *     description: >
 *       Блокировка требует причину (5–500 символов) и закрывает открытые жалобы на объявление;
 *       повторная блокировка заменяет причину. Разблокировка возвращает объявление в каталог.
 *     parameters:
 *       - $ref: '#/components/parameters/Id'
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/ModerationAdPatch' }
 *     responses:
 *       200:
 *         description: Объявление после изменения
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Ad' }
 *       400: { $ref: '#/components/responses/BadRequest' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *       404: { $ref: '#/components/responses/NotFound' }
 */
moderationRouter.patch('/ads/:id', adminOnly, moderationController.moderateAd);
