import { HttpError, NotFoundError } from '../errors.js';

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
    const body = { message: error.message };
    if (error.details) body.details = error.details;
    res.status(error.status).json(body);
    return;
  }

  // Ошибки самого Express с клиентским кодом 4xx: битый JSON (400), слишком большое тело (413)
  if (error.status >= 400 && error.status < 500) {
    res.status(error.status).json({ message: BODY_ERROR_MESSAGES[error.type] ?? 'Некорректный запрос' });
    return;
  }

  // Всё остальное — ошибка в коде сервера: подробности и стек только в консоль, клиенту — общий текст
  console.error(error);
  res.status(500).json({ message: 'Внутренняя ошибка сервера' });
}
