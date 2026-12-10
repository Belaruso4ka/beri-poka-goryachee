import * as uploadsService from '../services/uploads.js';
import { BadRequestError } from '../errors.js';
import { readId } from '../schemas/common.js';
import { logEvent } from '../logger.js';

const readMediaId = (req) => readId(req, (id) => `Фотография с id ${id} не найдена`);

// POST /uploads: файл уже разобран middleware receivePhoto и лежит в req.file (в памяти)
export async function create(req, res) {
  if (!req.file) {
    throw new BadRequestError('Передайте изображение в поле file формы multipart/form-data');
  }
  const media = await uploadsService.saveUpload(req.user.id, req.file);
  logEvent(req, 'upload.create', { mediaId: media.id, userId: req.user.id, size: media.size, mime: media.mime });

  // Адрес файла — и в теле, и в заголовке Location: по нему клиент сразу покажет миниатюру
  const url = uploadsService.mediaUrl(media.filename);
  res.status(201).location(url).json({ id: media.id, url });
}

export async function remove(req, res) {
  const id = readMediaId(req);
  const { adId } = await uploadsService.deleteUpload(id, req.user.id);
  logEvent(req, 'upload.delete', { mediaId: id, userId: req.user.id, adId });
  res.status(204).end();
}
