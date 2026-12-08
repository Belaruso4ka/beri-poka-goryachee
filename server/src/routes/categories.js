import { Router } from 'express';
import * as categoriesController from '../controllers/categories.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

export const categoriesRouter = Router();

// Изменять справочник может только администратор
const adminOnly = [requireAuth, requireRole('admin')];

/**
 * @openapi
 * /api/categories:
 *   get:
 *     tags: [Categories]
 *     summary: Все категории
 *     security: [{}, { bearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Справочник категорий
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items: { $ref: '#/components/schemas/Category' }
 *   post:
 *     tags: [Categories]
 *     summary: Создать категорию (администратор)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/CategoryInput' }
 *     responses:
 *       201:
 *         description: Категория создана, адрес — в заголовке Location
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Category' }
 *       400: { $ref: '#/components/responses/BadRequest' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *       409: { $ref: '#/components/responses/Conflict' }
 */
categoriesRouter.get('/', categoriesController.list);
categoriesRouter.post('/', adminOnly, categoriesController.create);

/**
 * @openapi
 * /api/categories/{id}:
 *   parameters:
 *     - $ref: '#/components/parameters/Id'
 *   patch:
 *     tags: [Categories]
 *     summary: Переименовать категорию (администратор)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/CategoryInput' }
 *     responses:
 *       200:
 *         description: Категория переименована
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/Category' }
 *       400: { $ref: '#/components/responses/BadRequest' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *       404: { $ref: '#/components/responses/NotFound' }
 *       409: { $ref: '#/components/responses/Conflict' }
 *   delete:
 *     tags: [Categories]
 *     summary: Удалить категорию без объявлений (администратор)
 *     responses:
 *       204: { description: 'Категория удалена, тела ответа нет' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *       404: { $ref: '#/components/responses/NotFound' }
 *       409: { $ref: '#/components/responses/Conflict' }
 */
categoriesRouter.patch('/:id', adminOnly, categoriesController.rename);
categoriesRouter.delete('/:id', adminOnly, categoriesController.remove);
