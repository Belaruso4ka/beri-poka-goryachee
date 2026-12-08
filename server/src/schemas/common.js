import { z } from 'zod';
import { NotFoundError } from '../errors.js';

const LIMIT_ERROR = 'limit — целое число от 1 до 100';
const OFFSET_ERROR = 'offset — целое число от 0';

// Пагинация списков (подраздел 2.2.1). Параметры адреса приходят строками: z.coerce превращает '12' в 12
export const pagination = {
  limit: z.coerce.number({ error: LIMIT_ERROR }).int(LIMIT_ERROR).min(1, LIMIT_ERROR).max(100, LIMIT_ERROR).default(20),
  offset: z.coerce.number({ error: OFFSET_ERROR }).int(OFFSET_ERROR).min(0, OFFSET_ERROR).default(0),
};

// Строка поиска q: до 100 символов. Пустая строка — то же, что параметра нет
export const textQuery = z.string({ error: 'q — строка поиска' })
  .trim()
  .max(100, 'q — не длиннее 100 символов')
  .transform((value) => value || undefined)
  .optional();

// Поиск объявлений: символы % и _ — подстановочные знаки LIKE, Prisma их не экранирует
// (проверено: contains 'a_na' находит 'anna'), поэтому в каталоге они убираются (подраздел 1.4)
export const searchQuery = z.string({ error: 'q — строка поиска' })
  .trim()
  .max(100, 'q — не длиннее 100 символов')
  .transform((value) => value.replace(/[%_]/g, '').trim() || undefined)
  .optional();

// Город хранится с заглавной буквы: «брест» и «Брест» — один город в фильтре и списке городов
export function capitalizeFirst(value) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

// id в адресе — строка. Записи есть только с целым положительным id: '36' → 36, а 'abc' или '1.5' — сразу 404
export function readId(req, notFoundMessage) {
  const { id } = req.params;
  if (!/^[1-9]\d*$/.test(id)) throw new NotFoundError(notFoundMessage(id));
  return Number(id);
}
