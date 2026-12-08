import { Router } from 'express';
import * as adsController from '../controllers/ads.js';
import { requireAuth } from '../middleware/auth.js';

export const adsRouter = Router();

// Каталог, города и карточка открыты всем; остальное — только с токеном.
// Порядок важен: /my и /cities объявлены раньше /:id, иначе Express принял бы 'my' за id

/**
 * @openapi
 * /api/ads:
 *   get:
 *     tags: [Ads]
 *     summary: Публичный каталог
 *     description: >
 *       Опубликованные объявления незаблокированных продавцов в состояниях active и reserved.
 *       Одинаков для всех, в том числе для администратора. В элементах списка нет описания.
 *     security: [{}, { bearerAuth: [] }]
 *     parameters:
 *       - { in: query, name: q, description: 'Подстрока в заголовке, описании или городе, без учёта регистра; % и _ игнорируются', schema: { type: string, maxLength: 100 } }
 *       - { in: query, name: categoryId, schema: { type: integer, minimum: 1 } }
 *       - { in: query, name: city, description: 'Город, точное совпадение (значение из /api/ads/cities)', schema: { type: string } }
 *       - { in: query, name: priceMin, schema: { type: integer, minimum: 0, maximum: 1000000 } }
 *       - { in: query, name: priceMax, description: '0 — только «даром»', schema: { type: integer, minimum: 0, maximum: 1000000 } }
 *       - { in: query, name: status, description: 'По умолчанию оба', schema: { type: string, enum: [active, reserved] } }
 *       - { in: query, name: sort, schema: { type: string, enum: [new, price_asc, price_desc], default: new } }
 *       - $ref: '#/components/parameters/Limit'
 *       - $ref: '#/components/parameters/Offset'
 *     responses:
 *       200:
 *         description: Страница каталога и общее число найденных
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/AdList' }
 *       400: { $ref: '#/components/responses/BadRequest' }
 *   post:
 *     tags: [Ads]
 *     summary: Опубликовать объявление
 *     description: Объявление публикуется сразу (постмодерация). id, даты, владельца и статус модерации назначает сервер.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/AdInput' }
 *     responses:
 *       201:
 *         description: Объявление создано. Адрес — в заголовке Location
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Ad' }
 *       400: { $ref: '#/components/responses/BadRequest' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/AccountBlocked' }
 */
adsRouter.get('/', adsController.listCatalog);
adsRouter.post('/', requireAuth, adsController.create);

/**
 * @openapi
 * /api/ads/my:
 *   get:
 *     tags: [Ads]
 *     summary: Мои объявления
 *     description: Свои объявления в любом состоянии, в том числе проданные и заблокированные (с причиной).
 *     parameters:
 *       - { in: query, name: q, schema: { type: string, maxLength: 100 } }
 *       - { in: query, name: categoryId, schema: { type: integer, minimum: 1 } }
 *       - { in: query, name: status, schema: { $ref: '#/components/schemas/AdStatus' } }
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
 *       403: { $ref: '#/components/responses/AccountBlocked' }
 */
adsRouter.get('/my', requireAuth, adsController.listMine);

/**
 * @openapi
 * /api/ads/cities:
 *   get:
 *     tags: [Ads]
 *     summary: Города объявлений каталога (для фильтра)
 *     security: [{}, { bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Города по алфавиту
 *         content:
 *           application/json:
 *             schema: { type: array, items: { type: string }, example: [Барановичи, Брест, Кобрин] }
 */
adsRouter.get('/cities', adsController.listCities);

/**
 * @openapi
 * /api/ads/{id}:
 *   parameters:
 *     - $ref: '#/components/parameters/Id'
 *   get:
 *     tags: [Ads]
 *     summary: Карточка объявления
 *     description: >
 *       Публичное объявление (в том числе проданное) видят все. Непубличное (заблокированное
 *       или у заблокированного продавца) — только владелец и администратор, остальным 404.
 *     security: [{}, { bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Объявление
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Ad' }
 *       404: { $ref: '#/components/responses/NotFound' }
 *   put:
 *     tags: [Ads]
 *     summary: Заменить объявление целиком (владелец)
 *     description: >
 *       Неуказанные status и description получают значения по умолчанию. Сначала проверяется видимость
 *       (не видно — 404), затем владение (видно, но чужое — 403, даже для администратора).
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/AdInput' }
 *     responses:
 *       200:
 *         description: Объявление заменено
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Ad' }
 *       400: { $ref: '#/components/responses/BadRequest' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *       404: { $ref: '#/components/responses/NotFound' }
 *   patch:
 *     tags: [Ads]
 *     summary: Изменить часть полей, в том числе состояние (владелец)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/AdPatch' }
 *     responses:
 *       200:
 *         description: Объявление изменено
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Ad' }
 *       400: { $ref: '#/components/responses/BadRequest' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *       404: { $ref: '#/components/responses/NotFound' }
 *   delete:
 *     tags: [Ads]
 *     summary: Удалить объявление (владелец или администратор)
 *     responses:
 *       204: { description: 'Объявление удалено, тела ответа нет' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *       404: { $ref: '#/components/responses/NotFound' }
 */
adsRouter.get('/:id', adsController.getOne);
adsRouter.put('/:id', requireAuth, adsController.replace);
adsRouter.patch('/:id', requireAuth, adsController.update);
adsRouter.delete('/:id', requireAuth, adsController.remove);
