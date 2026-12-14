// Фильтры списков ↔ адрес страницы ↔ параметры запроса к API. Только чистые функции — их проверяют тесты.
// Фильтры живут в адресе (?q=велосипед&priceMax=0&page=2): переживают F5, кнопку «Назад» и пересылку ссылки.
// Имена параметров — как у API (таблица 2.12), значения в фильтрах — строки, '' — «фильтр не задан»
import { PAGE_SIZE } from './adFormat.js';

export const MAX_PRICE = 1_000_000;

export const SORT_LABELS = {
  new: 'Сначала новые',
  price_asc: 'Сначала дешевле',
  price_desc: 'Сначала дороже',
};
export const DEFAULT_SORT = 'new';

// Правила чтения одного параметра из адреса: вернуть нормализованную строку или '' (параметр неверный — не задан).
// Адрес можно отредактировать руками; неверное значение лучше молча убрать, чем получить от сервера 400.
// text и oneOf нужны и вкладкам админ-раздела (adminForms.js)
export const text = (value) => value.trim().slice(0, 100);
const positiveInt = (value) => (/^[1-9]\d*$/.test(value) ? value : '');
const price = (value) => (/^\d+$/.test(value) && Number(value) <= MAX_PRICE ? String(Number(value)) : '');
export const oneOf = (allowed) => (value) => (allowed.includes(value) ? value : '');

// Каталог «/» (GET /ads)
export const CATALOG_FIELDS = {
  q: text,
  categoryId: positiveInt,
  city: text,
  priceMin: price,
  priceMax: price,
  status: oneOf(['active', 'reserved']),
  sort: oneOf(Object.keys(SORT_LABELS)),
};

// «Мои объявления» «/my/ads» (GET /ads/my)
export const MY_ADS_FIELDS = {
  q: text,
  categoryId: positiveInt,
  status: oneOf(['active', 'reserved', 'sold']),
  moderationStatus: oneOf(['published', 'blocked']),
};

/**
 * Адрес → фильтры. Каждое поле из fields — строка, неверные и отсутствующие значения — ''.
 * Диапазон цен «от» больше «до» сервер отклонил бы (400), поэтому такое «от» отбрасывается
 * @param {URLSearchParams} searchParams
 * @param {Record<string, (value: string) => string>} fields
 */
export function readFilters(searchParams, fields) {
  const filters = {};
  for (const [name, read] of Object.entries(fields)) {
    filters[name] = read(searchParams.get(name) ?? '');
  }
  if ('priceMin' in filters && filters.priceMin !== '' && filters.priceMax !== ''
    && Number(filters.priceMin) > Number(filters.priceMax)) {
    filters.priceMin = '';
  }
  return filters;
}

// Номер страницы из адреса: целое от 1, иначе первая
export function readPage(value) {
  const page = Number(value);
  return Number.isInteger(page) && page > 0 ? page : 1;
}

/**
 * Фильтры → параметры адреса страницы: только заданные, сортировка по умолчанию не пишется.
 * Номер страницы сюда не попадает: новый фильтр — снова с первой страницы
 */
export function toSearchParams(filters) {
  const params = {};
  for (const [name, value] of Object.entries(filters)) {
    if (value === '' || (name === 'sort' && value === DEFAULT_SORT)) continue;
    params[name] = value;
  }
  return params;
}

// Фильтры и страница → параметры запроса к API: пагинация через limit и offset
export function toApiParams(filters, page) {
  return { ...toSearchParams(filters), limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE };
}

// Есть ли хоть один фильтр (сортировка фильтром не считается): от этого зависит текст пустого результата
export function hasActiveFilters(filters) {
  return Object.entries(filters).some(([name, value]) => name !== 'sort' && value !== '');
}

// «Только даром» — это priceMax = 0, отдельного параметра у API нет (решение §5.2, п. 12)
export function isFreeOnly(filters) {
  return filters.priceMax === '0';
}

/**
 * Проверка полей цены в форме фильтров (строки из <input>). Пустое поле — «не задано».
 * @returns {{ priceMin?: string, priceMax?: string }} пустой объект — ошибок нет
 */
export function validatePriceRange({ priceMin, priceMax }) {
  const errors = {};
  const min = priceMin.trim();
  const max = priceMax.trim();
  const message = `Целое число от 0 до ${MAX_PRICE.toLocaleString('ru-RU')}.`;
  if (min !== '' && price(min) === '') errors.priceMin = message;
  if (max !== '' && price(max) === '') errors.priceMax = message;
  if (!errors.priceMin && !errors.priceMax && min !== '' && max !== '' && Number(min) > Number(max)) {
    errors.priceMin = 'Цена «от» больше цены «до».';
  }
  return errors;
}
