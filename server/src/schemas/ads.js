import { z } from 'zod';
import { AdStatus, ModerationStatus } from '@prisma/client';
import { capitalizeFirst, pagination, searchQuery } from './common.js';

// Значения перечислений — из схемы Prisma (таблица 2.8), чтобы не повторять их в коде
export const AD_STATUSES = Object.values(AdStatus);
export const MODERATION_STATUSES = Object.values(ModerationStatus);
// В каталог попадают только непроданные объявления (подраздел 2.1.5)
export const CATALOG_STATUSES = [AdStatus.active, AdStatus.reserved];
export const AD_SORTS = ['new', 'price_asc', 'price_desc'];
export const MAX_PRICE = 1_000_000;
// Не больше пяти фотографий у объявления (Ф5)
export const MAX_AD_PHOTOS = 5;

// Те же правила и тексты, что у формы клиента: сервер не доверяет проверке в браузере
const TITLE_ERROR = 'Заголовок — строка от 3 до 100 символов';
const CATEGORY_ERROR = 'categoryId — целое положительное число';
const PRICE_ERROR = 'Цена — целое число от 0 до 1 000 000';
const STATUS_ERROR = `Состояние — одно из значений: ${AD_STATUSES.join(', ')}`;
const CATALOG_STATUS_ERROR = `Состояние в каталоге — одно из значений: ${CATALOG_STATUSES.join(', ')}`;
const MODERATION_ERROR = `Статус модерации — одно из значений: ${MODERATION_STATUSES.join(', ')}`;
const SORT_ERROR = `Сортировка — одно из значений: ${AD_SORTS.join(', ')}`;
const CITY_ERROR = 'Город — строка от 2 до 50 символов';
const DESCRIPTION_ERROR = 'Описание — строка не длиннее 1000 символов';
const MEDIA_IDS_ERROR = 'mediaIds — массив идентификаторов загруженных фотографий (целые положительные числа)';

const city = z.string({ error: CITY_ERROR }).trim().min(2, CITY_ERROR).max(50, CITY_ERROR).transform(capitalizeFirst);

const adFields = {
  title: z.string({ error: TITLE_ERROR }).trim().min(3, TITLE_ERROR).max(100, TITLE_ERROR),
  categoryId: z.int({ error: CATEGORY_ERROR }).positive(CATEGORY_ERROR),
  price: z.int({ error: PRICE_ERROR }).min(0, PRICE_ERROR).max(MAX_PRICE, PRICE_ERROR),
  status: z.enum(AD_STATUSES, { error: STATUS_ERROR }),
  city,
  description: z.string({ error: DESCRIPTION_ERROR }).trim().max(1000, DESCRIPTION_ERROR),
  // Фотографии в порядке показа: первая — обложка. Сами фото загружаются раньше, через POST /uploads
  mediaIds: z.array(z.int({ error: MEDIA_IDS_ERROR }).positive(MEDIA_IDS_ERROR), { error: MEDIA_IDS_ERROR })
    .max(MAX_AD_PHOTOS, `Не больше ${MAX_AD_PHOTOS} фотографий у объявления`)
    .refine((ids) => new Set(ids).size === ids.length, 'Фотографии в mediaIds не должны повторяться'),
};

// POST и PUT. strict(): лишние поля (id, ownerId, moderationStatus, опечатки) — ошибка, а не молчаливый пропуск.
// Статус модерации здесь не меняется: это поле администратора (PATCH /moderation/ads/:id)
export const adCreateSchema = z.object({
  ...adFields,
  status: adFields.status.optional(),
  description: adFields.description.optional(),
  mediaIds: adFields.mediaIds.optional(),
}).strict();

// PATCH: любое подмножество полей
export const adPatchSchema = z.object(adFields).partial().strict();

// Параметры адреса приходят строками: z.coerce.number() превращает '12' в 12
const categoryIdParam = z.coerce.number({ error: CATEGORY_ERROR }).int(CATEGORY_ERROR).positive(CATEGORY_ERROR);
const priceParam = (name) => {
  const message = `${name} — целое число от 0 до 1 000 000`;
  return z.coerce.number({ error: message }).int(message).min(0, message).max(MAX_PRICE, message);
};

// GET /ads — публичный каталог (таблица 2.12)
export const catalogQuerySchema = z.object({
  q: searchQuery,
  categoryId: categoryIdParam.optional(),
  city: city.optional(),
  priceMin: priceParam('priceMin').optional(),
  priceMax: priceParam('priceMax').optional(),
  status: z.enum(CATALOG_STATUSES, { error: CATALOG_STATUS_ERROR }).optional(),
  sort: z.enum(AD_SORTS, { error: SORT_ERROR }).default('new'),
  ...pagination,
}).refine(
  ({ priceMin, priceMax }) => priceMin === undefined || priceMax === undefined || priceMin <= priceMax,
  { path: ['priceMin'], message: 'priceMin не может быть больше priceMax' },
);

// GET /ads/my — свои объявления в любом состоянии
export const myAdsQuerySchema = z.object({
  q: searchQuery,
  categoryId: categoryIdParam.optional(),
  status: z.enum(AD_STATUSES, { error: STATUS_ERROR }).optional(),
  moderationStatus: z.enum(MODERATION_STATUSES, { error: MODERATION_ERROR }).optional(),
  ...pagination,
});

// GET /moderation/ads — все объявления для администратора
export const allAdsQuerySchema = z.object({
  q: searchQuery,
  moderationStatus: z.enum(MODERATION_STATUSES, { error: MODERATION_ERROR }).optional(),
  ...pagination,
});
