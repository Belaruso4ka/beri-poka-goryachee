import { z } from 'zod';

export const AD_STATUSES = ['active', 'reserved', 'sold', 'moderation'];
export const MAX_PRICE = 1_000_000;

// Те же правила и тексты, что у формы клиента (ЛР04): сервер не доверяет проверке в браузере
const TITLE_ERROR = 'Заголовок — строка от 3 до 100 символов';
const CATEGORY_ERROR = 'categoryId — целое положительное число';
const PRICE_ERROR = 'Цена — целое число от 0 до 1 000 000';
const STATUS_ERROR = `Статус — одно из значений: ${AD_STATUSES.join(', ')}`;
const CITY_ERROR = 'Город — строка от 2 до 50 символов';
const DESCRIPTION_ERROR = 'Описание — строка не длиннее 1000 символов';
const LIMIT_ERROR = 'limit — целое число от 1 до 100';
const OFFSET_ERROR = 'offset — целое число от 0';

const adFields = {
  title: z.string({ error: TITLE_ERROR }).trim().min(3, TITLE_ERROR).max(100, TITLE_ERROR),
  categoryId: z.int({ error: CATEGORY_ERROR }).positive(CATEGORY_ERROR),
  price: z.int({ error: PRICE_ERROR }).min(0, PRICE_ERROR).max(MAX_PRICE, PRICE_ERROR),
  status: z.enum(AD_STATUSES, { error: STATUS_ERROR }),
  city: z.string({ error: CITY_ERROR }).trim().min(2, CITY_ERROR).max(50, CITY_ERROR),
  description: z.string({ error: DESCRIPTION_ERROR }).trim().max(1000, DESCRIPTION_ERROR),
};

// POST и PUT. strict(): лишние поля (id, createdAt, опечатки) — ошибка, а не молчаливый пропуск
export const adCreateSchema = z.object({
  ...adFields,
  status: adFields.status.optional(),
  description: adFields.description.optional(),
}).strict();

// PATCH: любое подмножество полей
export const adPatchSchema = z.object(adFields).partial().strict();

// Параметры адреса всегда приходят строками, z.coerce.number() превращает '12' в 12
export const adListQuerySchema = z.object({
  q: z.string({ error: 'q — строка поиска' }).trim().optional(),
  categoryId: z.coerce.number({ error: CATEGORY_ERROR }).int(CATEGORY_ERROR).positive(CATEGORY_ERROR).optional(),
  status: z.enum(AD_STATUSES, { error: STATUS_ERROR }).optional(),
  limit: z.coerce.number({ error: LIMIT_ERROR }).int(LIMIT_ERROR).min(1, LIMIT_ERROR).max(100, LIMIT_ERROR).default(20),
  offset: z.coerce.number({ error: OFFSET_ERROR }).int(OFFSET_ERROR).min(0, OFFSET_ERROR).default(0),
});
