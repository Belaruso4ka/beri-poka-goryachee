// Админ-раздел: фильтры вкладок в адресе страницы и проверка названия категории. Чистые функции.
// Фильтры читаются и пишутся теми же readFilters / toSearchParams / toApiParams, что и каталог (catalogParams.js)
import { oneOf, text } from '../ads/catalogParams.js';

// «Жалобы»: '' — очередь открытых (значение API по умолчанию), иначе — история решений
export const COMPLAINT_FIELDS = { status: oneOf(['resolved', 'rejected']) };

// «Объявления» (GET /moderation/ads): поиск и состояние модерации
export const MODERATED_AD_FIELDS = { q: text, moderationStatus: oneOf(['published', 'blocked']) };

// «Пользователи» (GET /users): поиск по email или имени, роль, блокировка
export const USER_FIELDS = { q: text, role: oneOf(['user', 'admin']), isBlocked: oneOf(['true', 'false']) };

export const ROLE_LABELS = { user: 'Пользователь', admin: 'Администратор' };

/** Название категории — правило сервера (schemas/categories.js): от 2 до 50 символов после обрезки пробелов */
export function checkCategoryName(name) {
  const length = name.trim().length;
  return length >= 2 && length <= 50 ? '' : 'Название — от 2 до 50 символов.';
}
