import { Router } from 'express';
import * as adsController from '../controllers/ads.js';

export const adsRouter = Router();

/**
 * @openapi
 * /api/ads:
 *   get:
 *     tags: [Ads]
 *     summary: Список своих объявлений
 *     description: Только объявления текущего пользователя. Поиск, фильтры и пагинация, новые идут первыми.
 *     parameters:
 *       - in: query
 *         name: q
 *         description: Подстрока в заголовке, описании или городе, без учёта регистра
 *         schema: { type: string }
 *       - in: query
 *         name: categoryId
 *         schema: { type: integer, minimum: 1 }
 *       - in: query
 *         name: status
 *         schema: { $ref: '#/components/schemas/AdStatus' }
 *       - in: query
 *         name: limit
 *         description: Сколько объявлений вернуть
 *         schema: { type: integer, minimum: 1, maximum: 100, default: 20 }
 *       - in: query
 *         name: offset
 *         description: Сколько объявлений пропустить от начала списка
 *         schema: { type: integer, minimum: 0, default: 0 }
 *     responses:
 *       200:
 *         description: Страница списка и общее число найденных
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/AdList' }
 *       400: { $ref: '#/components/responses/BadRequest' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *   post:
 *     tags: [Ads]
 *     summary: Создать объявление
 *     description: id, createdAt и владельца (ownerId) назначает сервер. Без status объявление получает active.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/AdInput' }
 *     responses:
 *       201:
 *         description: Объявление создано. Адрес нового объявления — в заголовке Location
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Ad' }
 *       400: { $ref: '#/components/responses/BadRequest' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       422: { $ref: '#/components/responses/ValidationFailed' }
 */
adsRouter.get('/', adsController.list);
adsRouter.post('/', adsController.create);

/**
 * @openapi
 * /api/ads/{id}:
 *   parameters:
 *     - $ref: '#/components/parameters/AdId'
 *   get:
 *     tags: [Ads]
 *     summary: Своё объявление по id
 *     description: Чужое объявление — 404, как и несуществующее.
 *     responses:
 *       200:
 *         description: Объявление
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Ad' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       404: { $ref: '#/components/responses/NotFound' }
 *   put:
 *     tags: [Ads]
 *     summary: Заменить объявление целиком
 *     description: Неуказанные status и description получают значения по умолчанию. createdAt не меняется.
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
 *       404: { $ref: '#/components/responses/NotFound' }
 *       422: { $ref: '#/components/responses/ValidationFailed' }
 *   patch:
 *     tags: [Ads]
 *     summary: Изменить часть полей объявления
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
 *       404: { $ref: '#/components/responses/NotFound' }
 *       422: { $ref: '#/components/responses/ValidationFailed' }
 *   delete:
 *     tags: [Ads]
 *     summary: Удалить объявление
 *     responses:
 *       204: { description: 'Объявление удалено, тела ответа нет' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       404: { $ref: '#/components/responses/NotFound' }
 */
adsRouter.get('/:id', adsController.getOne);
adsRouter.put('/:id', adsController.replace);
adsRouter.patch('/:id', adsController.update);
adsRouter.delete('/:id', adsController.remove);
