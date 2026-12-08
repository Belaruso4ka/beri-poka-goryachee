import { prisma } from '../db.js';
import { ForbiddenError, NotFoundError, fieldError } from '../errors.js';
import { CATALOG_STATUSES } from '../schemas/ads.js';

// Вместе с объявлением всегда загружаются категория и продавец: клиенту не нужен второй запрос.
// owner.isBlocked нужен для проверки видимости, в ответ он не попадает (toAdResponse)
const adInclude = {
  category: { select: { id: true, name: true } },
  owner: { select: { id: true, name: true, city: true, isBlocked: true } },
};

// Публичное объявление: опубликовано и владелец не заблокирован (подраздел 2.1.5)
const publicWhere = { moderationStatus: 'published', owner: { isBlocked: false } };

const SORT_ORDER = {
  new: [{ createdAt: 'desc' }, { id: 'desc' }],
  price_asc: [{ price: 'asc' }, { createdAt: 'desc' }],
  price_desc: [{ price: 'desc' }, { createdAt: 'desc' }],
};

// LIKE в SQLite не учитывает регистр только для латиницы: «велосипед» не нашёл бы «Велосипед».
// Поэтому текст для поиска хранится отдельно в нижнем регистре, и запрос тоже приводится к нему
export function buildSearchText({ title, description, city }) {
  return [title, description, city].join(' ').toLowerCase();
}

/**
 * Объявление для ответа API (пример — в подразделе 2.2.3 Проектирования).
 * Без searchText, без email и блокировки продавца. В списках описание не передаётся
 */
function toAdResponse(ad, { withDescription = true } = {}) {
  const response = {
    id: ad.id,
    title: ad.title,
    description: ad.description,
    price: ad.price,
    city: ad.city,
    status: ad.status,
    moderationStatus: ad.moderationStatus,
    blockReason: ad.blockReason,
    createdAt: ad.createdAt,
    updatedAt: ad.updatedAt,
    category: ad.category,
    owner: { id: ad.owner.id, name: ad.owner.name, city: ad.owner.city },
  };
  if (!withDescription) delete response.description;
  return response;
}

function isPublic(ad) {
  return ad.moderationStatus === 'published' && !ad.owner.isBlocked;
}

// Непубличное объявление видят только владелец и администратор (user — undefined для гостя)
function canSee(ad, user) {
  return isPublic(ad) || ad.ownerId === user?.id || user?.role === 'admin';
}

/**
 * Находит объявление, видимое пользователю. Невидимое — 404, как и несуществующее:
 * по ответу нельзя узнать, что заблокированное объявление вообще есть.
 * Это первая проверка для чтения, изменения и удаления; владение проверяется после неё (правило 1)
 */
async function findVisibleAd(id, user) {
  const ad = await prisma.ad.findUnique({ where: { id }, include: adInclude });
  if (!ad || !canSee(ad, user)) throw new NotFoundError(`Объявление с id ${id} не найдено`);
  return ad;
}

// Изменять объявление может только владелец — даже администратор получает 403 (таблица 2.13)
function assertOwner(ad, user) {
  if (ad.ownerId !== user.id) throw new ForbiddenError('Изменять объявление может только его владелец');
}

// Схема zod проверяет только форму categoryId; есть ли такая категория, знает лишь БД
async function checkCategoryExists(categoryId) {
  const category = await prisma.category.findUnique({ where: { id: categoryId } });
  if (!category) throw fieldError('categoryId', `Категории с id ${categoryId} не существует`);
}

// Поля объявления из проверенных данных запроса; status и description можно не передавать
function toAdFields(data) {
  const fields = {
    title: data.title,
    categoryId: data.categoryId,
    price: data.price,
    status: data.status ?? 'active',
    city: data.city,
    description: data.description ?? '',
  };
  return { ...fields, searchText: buildSearchText(fields) };
}

async function findPage(where, orderBy, { limit, offset }) {
  // Число найденных и страница запрашиваются параллельно
  const [items, total] = await Promise.all([
    prisma.ad.findMany({ where, include: adInclude, orderBy, skip: offset, take: limit }),
    prisma.ad.count({ where }),
  ]);
  return { items: items.map((ad) => toAdResponse(ad, { withDescription: false })), total, limit, offset };
}

// Публичный каталог: одинаков для всех, в том числе для администратора (подраздел 2.4.5).
// Поля со значением undefined Prisma пропускает: без фильтра по категории условие на categoryId не ставится
export function listCatalog({ q, categoryId, city, priceMin, priceMax, status, sort, limit, offset }) {
  const where = {
    ...publicWhere,
    status: status ?? { in: CATALOG_STATUSES },
    categoryId,
    city,
    price: { gte: priceMin, lte: priceMax },
  };
  if (q) where.searchText = { contains: q.toLowerCase() };
  return findPage(where, SORT_ORDER[sort], { limit, offset });
}

// «Мои объявления»: свои в любом состоянии, в том числе проданные и заблокированные
export function listOwnAds(ownerId, { q, categoryId, status, moderationStatus, limit, offset }) {
  const where = { ownerId, categoryId, status, moderationStatus };
  if (q) where.searchText = { contains: q.toLowerCase() };
  return findPage(where, SORT_ORDER.new, { limit, offset });
}

// Города для фильтра каталога: только из объявлений, которые сейчас видны в каталоге
export async function listCatalogCities() {
  const rows = await prisma.ad.findMany({
    where: { ...publicWhere, status: { in: CATALOG_STATUSES } },
    select: { city: true },
    distinct: ['city'],
  });
  return rows.map((row) => row.city).sort((a, b) => a.localeCompare(b, 'ru'));
}

export async function getAd(id, user) {
  return toAdResponse(await findVisibleAd(id, user));
}

export async function createAd(ownerId, data) {
  await checkCategoryExists(data.categoryId);
  const ad = await prisma.ad.create({ data: { ...toAdFields(data), ownerId }, include: adInclude });
  return toAdResponse(ad);
}

// PUT: объявление заменяется целиком, неуказанные необязательные поля получают значения по умолчанию.
// createdAt, владелец и статус модерации не меняются
export async function replaceAd(id, user, data) {
  assertOwner(await findVisibleAd(id, user), user);
  await checkCategoryExists(data.categoryId);
  const ad = await prisma.ad.update({ where: { id }, data: toAdFields(data), include: adInclude });
  return toAdResponse(ad);
}

// PATCH: меняются только переданные поля; текст для поиска пересчитывается из итоговых значений
export async function updateAd(id, user, changes) {
  const current = await findVisibleAd(id, user);
  assertOwner(current, user);
  if (changes.categoryId !== undefined) await checkCategoryExists(changes.categoryId);
  const searchText = buildSearchText({ ...current, ...changes });
  const ad = await prisma.ad.update({ where: { id }, data: { ...changes, searchText }, include: adInclude });
  return toAdResponse(ad);
}

// Удалить может владелец или администратор; возвращается владелец — для журнала
export async function deleteAd(id, user) {
  const ad = await findVisibleAd(id, user);
  if (ad.ownerId !== user.id && user.role !== 'admin') {
    throw new ForbiddenError('Удалить объявление может только владелец или администратор');
  }
  await prisma.ad.delete({ where: { id } });
  return { ownerId: ad.ownerId };
}
