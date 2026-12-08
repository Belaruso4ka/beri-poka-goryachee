import { z } from 'zod';
import { BadRequestError } from '../errors.js';

// Русские тексты для ошибок, у которых нет своего сообщения (например, лишнее поле)
z.config(z.locales.ru());

// Ошибки zod → [{ field: 'price', message: '...' }]
function toDetails(zodError) {
  return zodError.issues.map((issue) => ({
    field: issue.code === 'unrecognized_keys' ? issue.keys.join(', ') : issue.path.join('.'),
    message: issue.message,
  }));
}

// Тело запроса. Любая ошибка проверки — 400 (раньше в лабах правила полей давали 422)
export function parseBody(schema, body) {
  // express.json() оставляет body равным undefined, если нет заголовка Content-Type: application/json
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new BadRequestError('Тело запроса должно быть JSON-объектом (заголовок Content-Type: application/json)');
  }
  const result = schema.safeParse(body);
  if (!result.success) throw new BadRequestError('Данные не прошли проверку', toDetails(result.error));
  return result.data;
}

// Параметры адреса (?q=…&limit=…)
export function parseQuery(schema, query) {
  const result = schema.safeParse(query);
  if (!result.success) throw new BadRequestError('Некорректные параметры запроса', toDetails(result.error));
  return result.data;
}
