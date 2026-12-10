import multer from 'multer';
import { BadRequestError, PayloadTooLargeError } from '../errors.js';
import { MAX_UPLOAD_BYTES } from '../services/uploads.js';

// multer разбирает тело multipart/form-data. Файл остаётся в памяти (memoryStorage), а не пишется сразу на диск:
// сервис сначала проверит сигнатуру, и на диск попадёт только картинка.
// Лимиты: один файл до 2 МБ в поле file, других полей формы нет
const parsePhoto = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1, fields: 0 },
}).single('file');

// Коды ошибок multer → понятный ответ клиенту
const MULTER_MESSAGES = {
  LIMIT_FILE_SIZE: 'Файл больше 2 МБ',
  LIMIT_FILE_COUNT: 'За один запрос загружается один файл',
  LIMIT_UNEXPECTED_FILE: 'Файл передаётся в поле file, один файл за запрос',
  LIMIT_FIELD_COUNT: 'Лишние поля формы: передайте только файл в поле file',
};

/**
 * Принимает одну фотографию в поле file (POST /uploads) и кладёт её в req.file.
 * Ошибки multer переводятся в 413 (слишком большой файл) или 400 (всё остальное, в том числе
 * испорченное тело multipart). Проверка токена стоит раньше: без него файл даже не читается
 */
export function receivePhoto(req, res, next) {
  parsePhoto(req, res, (error) => {
    if (!error) {
      next();
    } else if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
      next(new PayloadTooLargeError(MULTER_MESSAGES.LIMIT_FILE_SIZE));
    } else if (error instanceof multer.MulterError) {
      next(new BadRequestError(MULTER_MESSAGES[error.code] ?? 'Некорректная форма загрузки файла'));
    } else {
      // Файл хранится в памяти, ошибок записи на диск здесь нет: остаётся только испорченное тело запроса
      next(new BadRequestError('Тело запроса не является корректным multipart/form-data'));
    }
  });
}
