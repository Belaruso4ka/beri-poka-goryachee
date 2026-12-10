import { Router } from 'express';
import * as uploadsController from '../controllers/uploads.js';
import { requireAuth } from '../middleware/auth.js';
import { receivePhoto } from '../middleware/upload.js';

export const uploadsRouter = Router();

// Порядок важен: сначала токен (requireAuth), потом разбор файла (receivePhoto) — гость не может
// заставить сервер читать файл. Сами файлы отдаются отдельно, вне /api: GET /uploads/<имя файла> (app.js)

/**
 * @openapi
 * /api/uploads:
 *   post:
 *     tags: [Uploads]
 *     summary: Загрузить фотографию для объявления
 *     description: >
 *       Одна фотография за запрос, поле file. Допустимы JPEG, PNG и WebP до 2 МБ; тип определяется
 *       по сигнатуре (первым байтам файла), а не по имени и заявленному типу — SVG и прочее отклоняются.
 *       Файл сохраняется под случайным именем и пока не прикреплён к объявлению: его id передаётся
 *       в mediaIds при создании или изменении объявления. Неприкреплённые фотографии удаляются через сутки.
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [file]
 *             properties:
 *               file: { type: string, format: binary, description: 'JPEG, PNG или WebP до 2 МБ' }
 *     responses:
 *       201:
 *         description: Фотография загружена. Адрес файла — и в теле, и в заголовке Location
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/UploadResult' }
 *       400: { $ref: '#/components/responses/BadRequest' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/AccountBlocked' }
 *       413: { $ref: '#/components/responses/PayloadTooLarge' }
 */
uploadsRouter.post('/', requireAuth, receivePhoto, uploadsController.create);

/**
 * @openapi
 * /api/uploads/{id}:
 *   delete:
 *     tags: [Uploads]
 *     summary: Удалить свою фотографию
 *     description: >
 *       Удаляются запись и файл. Можно удалить и ещё не прикреплённую фотографию, и фотографию из галереи
 *       своего объявления. Чужая фотография — 403.
 *     parameters:
 *       - $ref: '#/components/parameters/Id'
 *     responses:
 *       204: { description: 'Фотография удалена, тела ответа нет' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *       404: { $ref: '#/components/responses/NotFound' }
 */
uploadsRouter.delete('/:id', requireAuth, uploadsController.remove);
