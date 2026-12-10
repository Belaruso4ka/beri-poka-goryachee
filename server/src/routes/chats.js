import { Router } from 'express';
import * as chatsController from '../controllers/chats.js';
import { requireAuth } from '../middleware/auth.js';

export const chatsRouter = Router();

// Диалоги видят только участники: покупатель и продавец. Чужой диалог — 404, в том числе для администратора
chatsRouter.use(requireAuth);

/**
 * @openapi
 * /api/chats:
 *   get:
 *     tags: [Chats]
 *     summary: Свои диалоги
 *     description: >
 *       Диалоги, где пользователь — покупатель или продавец и есть хотя бы одно сообщение; сначала диалоги
 *       с последними сообщениями. unreadCount — сообщения собеседника новее своей отметки прочтения.
 *       Короткий список — массив без пагинации.
 *     responses:
 *       200:
 *         description: Диалоги
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items: { $ref: '#/components/schemas/Chat' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/AccountBlocked' }
 *   post:
 *     tags: [Chats]
 *     summary: Начать диалог по объявлению (найти или создать)
 *     description: >
 *       Если диалог этого покупателя по объявлению уже есть — 200 с ним (даже если объявление продано),
 *       иначе создаётся новый — 201. Объявление не опубликовано или его продавец заблокирован — 404;
 *       своё объявление — 400; новый диалог по проданному — 409.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/ChatInput' }
 *     responses:
 *       200:
 *         description: Диалог уже был
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Chat' }
 *       201:
 *         description: Диалог создан, адрес — в заголовке Location
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Chat' }
 *       400: { $ref: '#/components/responses/BadRequest' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/AccountBlocked' }
 *       404: { $ref: '#/components/responses/NotFound' }
 *       409: { $ref: '#/components/responses/Conflict' }
 */
chatsRouter.get('/', chatsController.list);
chatsRouter.post('/', chatsController.start);

/**
 * @openapi
 * /api/chats/{id}:
 *   get:
 *     tags: [Chats]
 *     summary: Диалог (заголовок страницы диалога)
 *     description: Объявление и собеседник — в том числе у нового диалога, где ещё нет сообщений.
 *     parameters:
 *       - $ref: '#/components/parameters/Id'
 *     responses:
 *       200:
 *         description: Диалог
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Chat' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/AccountBlocked' }
 *       404: { $ref: '#/components/responses/NotFound' }
 */
chatsRouter.get('/:id', chatsController.getOne);

/**
 * @openapi
 * /api/chats/{id}/messages:
 *   parameters:
 *     - $ref: '#/components/parameters/Id'
 *   get:
 *     tags: [Chats]
 *     summary: Сообщения диалога порциями
 *     description: >
 *       Сообщения по возрастанию времени. Без before — самые новые; с before — более ранние, чем сообщение
 *       с этим id. hasMore — есть ли ещё более ранние. companionLastReadAt — когда собеседник последний раз
 *       открывал диалог: свои сообщения не новее этого времени он прочитал.
 *     parameters:
 *       - { in: query, name: before, description: 'id сообщения: вернуть более ранние', schema: { type: integer, minimum: 1 } }
 *       - { in: query, name: limit, schema: { type: integer, minimum: 1, maximum: 100, default: 50 } }
 *     responses:
 *       200:
 *         description: Порция сообщений
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/MessagePage' }
 *       400: { $ref: '#/components/responses/BadRequest' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/AccountBlocked' }
 *       404: { $ref: '#/components/responses/NotFound' }
 *   post:
 *     tags: [Chats]
 *     summary: Отправить сообщение
 *     description: Текст после обрезки пробелов — от 1 до 1000 символов. Своё сообщение сразу считается прочитанным.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/MessageInput' }
 *     responses:
 *       201:
 *         description: Сообщение отправлено
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Message' }
 *       400: { $ref: '#/components/responses/BadRequest' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/AccountBlocked' }
 *       404: { $ref: '#/components/responses/NotFound' }
 */
chatsRouter.get('/:id/messages', chatsController.listMessages);
chatsRouter.post('/:id/messages', chatsController.sendMessage);

/**
 * @openapi
 * /api/chats/{id}/read:
 *   post:
 *     tags: [Chats]
 *     summary: Отметить диалог прочитанным
 *     parameters:
 *       - $ref: '#/components/parameters/Id'
 *     responses:
 *       204: { description: 'Отметка прочтения поставлена, тела ответа нет' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/AccountBlocked' }
 *       404: { $ref: '#/components/responses/NotFound' }
 */
chatsRouter.post('/:id/read', chatsController.markRead);
