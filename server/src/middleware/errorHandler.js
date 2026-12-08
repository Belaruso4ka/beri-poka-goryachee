import { AccountBlockedError, HttpError, NotFoundError } from '../errors.js';
import { logEvent } from '../logger.js';

// Тексты для ошибок, которые создаёт сам Express при чтении тела запроса (поле error.type)
const BODY_ERROR_MESSAGES = {
  'entity.parse.failed': 'Тело запроса не является корректным JSON',
  'entity.too.large': 'Тело запроса слишком большое (больше 100 КБ)',
};

// Сюда доходит запрос, для которого не нашлось ни одного маршрута
export function notFoundHandler(req, res, next) {
  next(new NotFoundError(`Маршрут ${req.method} ${req.path} не найден`));
}

// Express отличает обработчик ошибок от обычного middleware по четырём параметрам
export function errorHandler(error, req, res, _next) {
  if (error instanceof HttpError) {
    // Попытка входа или запроса заблокированного пользователя — событие auth.blocked (таблица 2.14).
    // Пишется здесь, в одном месте, и для входа, и для запроса со старым токеном
    if (error instanceof AccountBlockedError) logEvent(req, 'auth.blocked', { userId: error.userId }, 'warn');

    const body = { message: error.message };
    if (error.details) body.details = error.details;
    if (error.code) body.code = error.code;
    res.status(error.status).json(body);
    return;
  }

  // Ошибки самого Express с клиентским кодом 4xx: битый JSON (400), слишком большое тело (413)
  if (error.status >= 400 && error.status < 500) {
    res.status(error.status).json({ message: BODY_ERROR_MESSAGES[error.type] ?? 'Некорректный запрос' });
    return;
  }

  // Всё остальное — ошибка в коде сервера. res.err подхватит pino-http: ошибка со стеком попадёт
  // в запись об этом запросе (уровень error). Клиенту — только общий текст
  res.err = error;
  res.status(500).json({ message: 'Внутренняя ошибка сервера' });
}
