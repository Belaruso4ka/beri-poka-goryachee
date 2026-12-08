import { Router } from 'express';
import * as categoriesController from '../controllers/categories.js';

export const categoriesRouter = Router();

/**
 * @openapi
 * /api/categories:
 *   get:
 *     tags: [Categories]
 *     summary: Все категории
 *     responses:
 *       200:
 *         description: Справочник категорий
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items: { $ref: '#/components/schemas/Category' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 */
categoriesRouter.get('/', categoriesController.list);
