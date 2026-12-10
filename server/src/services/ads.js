import { prisma } from '../db.js';
import { ForbiddenError, NotFoundError, fieldError } from '../errors.js';
import { CATALOG_STATUSES } from '../schemas/ads.js';
import { mediaUrl, removeFiles } from './uploads.js';
import { rankSimilar } from './similarity.js';

// owner.isBlocked нужен для проверки видимости, в ответ он не попадает (toAdCard, toAdListItem)
const ownerSelect = { select: { id: true, name: true, city: true, isBlocked: true } };
const categorySelect = { select: { id: true, name: true } };
// Порядок галереи: position (0 — обложка), при равных — порядок загрузки
const mediaOrder = [{ position: 'asc' }, { id: 'asc' }];

// Карточка: категория, продавец и все фотографии — клиенту не нужен второй запрос
const adCardInclude = {
  category: categorySelect,
  owner: ownerSelect,
  media: { select: { id: true, filename: true, position: true }, orderBy: mediaOrder },
};

// Элемент списка: вместо галереи только обложка — первая фотография
const adListInclude = {
  category: categorySelect,
  owner: ownerSelect,
  media: { select: { filename: true }, orderBy: mediaOrder, take: 1 },
};

// Публичное объявление: опубликовано и владелец не заблокирован (подраздел 2.1.5)
const publicWhere = { moderationStatus: 'published', owner: { isBlocked: false } };

const SORT_ORDER = {
  new: [{ createdAt: 'desc' }, { id: 'desc' }],
  price_asc: [{ price: 'asc' }, { createdAt: 'desc' }],
  price_desc: [{ price: 'desc' }, { createdAt: 'desc' }],
};

// Рекомендации: кандидаты — 50 самых новых публичных объявлений категории, в ответе — 4 лучших (подраздел 2.4.5)
const SIMILAR_CANDIDATES = 50;
const SIMILAR_LIMIT = 4;

// LIKE в SQLite не учитывает регистр только для латиницы: «велосипед» не нашёл бы «Велосипед».
// Поэтому текст для поиска хранится отдельно в нижнем регистре, и запрос тоже приводится к нему
export function buildSearchText({ title, description, city }) {
  return [title, description, city].join(' ').toLowerCase();
}

// Адрес обложки: первая фотография объявления или null, если фотографий нет.
// ad.media — результат include с take: 1 (списки, диалоги, жалобы)
export function coverUrlOf(ad) {
  return ad.media.length > 0 ? mediaUrl(ad.media[0].filename) : null;
}

// Поля, общие для карточки и элемента списка. Без searchText, blockedAt, email и блокировки продавца
function commonFields(ad) {
  return {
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
}

/** Карточка объявления (пример — в подразделе 2.2.3 Проектирования): с описанием и галереей */
function toAdCard(ad) {
  return {
    id: ad.id,
    title: ad.title,
    description: ad.description,
    ...commonFields(ad),
    media: ad.media.map((media) => ({ id: media.id, url: mediaUrl(media.filename), position: media.position })),
  };
}

/** Объявление в списке: без описания, вместо галереи — адрес обложки */
export function toAdListItem(ad) {
  return { id: ad.id, title: ad.title, ...commonFields(ad), coverUrl: coverUrlOf(ad) };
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
  const ad = await prisma.ad.findUnique({ where: { id }, include: adCardInclude });
  if (!ad || !canSee(ad, user)) throw new NotFoundError(`Объявление с id ${id} не найдено`);
  return ad;
}

/**
 * Публичное объявление — для диалога и жалобы (подраздел 2.1.5): начать диалог или пожаловаться можно
 * только на опубликованное объявление незаблокированного продавца. Иначе 404 — даже владельцу и администратору
 */
export async function findPublicAd(id) {
  const ad = await prisma.ad.findUnique({ where: { id }, include: { owner: { select: { isBlocked: true } } } });
  if (!ad || !isPublic(ad)) throw new NotFoundError(`Объявление с id ${id} не найдено`);
  return ad;
}

// Карточка без проверки видимости — после изменений, когда права уже проверены
export async function getAdCard(id) {
  return toAdCard(await prisma.ad.findUniqueOrThrow({ where: { id }, include: adCardInclude }));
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

/**
 * Проверка mediaIds до транзакции (шаг 4 алгоритма 2.4.1): каждая фотография есть, загружена этим
 * пользователем и не прикреплена к другому объявлению. adId — изменяемое объявление (его собственные
 * фотографии допустимы), null — новое. Чужая фотография неотличима от несуществующей
 */
async function checkMediaIds(userId, adId, mediaIds) {
  if (mediaIds.length === 0) return;
  const found = await prisma.media.findMany({
    where: { id: { in: mediaIds } },
    select: { id: true, ownerId: true, adId: true },
  });
  const byId = new Map(found.map((media) => [media.id, media]));
  for (const id of mediaIds) {
    const media = byId.get(id);
    if (!media || media.ownerId !== userId) {
      throw fieldError('mediaIds', `Фотография с id ${id} не найдена среди ваших загрузок`);
    }
    if (media.adId !== null && media.adId !== adId) {
      throw fieldError('mediaIds', `Фотография с id ${id} уже прикреплена к другому объявлению`);
    }
  }
}

/**
 * Внутри транзакции: прикрепляет фотографии к объявлению в порядке mediaIds (position — номер в списке)
 * и удаляет записи фотографий объявления, которых в списке нет.
 * Обновление условное: если фото удалили или прикрепили к другому объявлению после checkMediaIds,
 * count = 0, ошибка откатывает всю транзакцию.
 * @returns {Promise<string[]>} имена файлов откреплённых фотографий — их удаляют после фиксации транзакции
 */
async function replaceAdMedia(tx, adId, userId, mediaIds) {
  for (const [position, id] of mediaIds.entries()) {
    const { count } = await tx.media.updateMany({
      where: { id, ownerId: userId, OR: [{ adId: null }, { adId }] },
      data: { adId, position },
    });
    if (count !== 1) {
      throw fieldError('mediaIds', `Фотография с id ${id} больше недоступна: её удалили или прикрепили к другому объявлению`);
    }
  }

  const detachedWhere = { adId, id: { notIn: mediaIds } };
  const detached = await tx.media.findMany({ where: detachedWhere, select: { filename: true } });
  if (detached.length > 0) await tx.media.deleteMany({ where: detachedWhere });
  return detached.map((media) => media.filename);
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
    prisma.ad.findMany({ where, include: adListInclude, orderBy, skip: offset, take: limit }),
    prisma.ad.count({ where }),
  ]);
  return { items: items.map(toAdListItem), total, limit, offset };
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

// Все объявления для администратора (GET /moderation/ads): заблокированные, проданные, у заблокированных продавцов
export function listAllAds({ q, moderationStatus, limit, offset }) {
  const where = { moderationStatus };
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
  return toAdCard(await findVisibleAd(id, user));
}

/**
 * Похожие объявления (GET /ads/:id/similar): до 4 публичных объявлений той же категории
 * в состояниях active и reserved, по убыванию балла сходства (формула 2.1)
 */
export async function listSimilarAds(id, user) {
  const source = await findVisibleAd(id, user);
  const candidates = await prisma.ad.findMany({
    where: { ...publicWhere, status: { in: CATALOG_STATUSES }, categoryId: source.categoryId, id: { not: id } },
    include: adListInclude,
    orderBy: SORT_ORDER.new,
    take: SIMILAR_CANDIDATES,
  });
  return rankSimilar(source, candidates).slice(0, SIMILAR_LIMIT).map(toAdListItem);
}

/**
 * Публикация (алгоритм 2.4.1): проверки — до транзакции; в транзакции — объявление и прикрепление фотографий.
 * Если хоть одну фотографию прикрепить не удалось, объявление тоже не создаётся
 */
export async function createAd(ownerId, { mediaIds = [], ...data }) {
  await checkCategoryExists(data.categoryId);
  await checkMediaIds(ownerId, null, mediaIds);

  const id = await prisma.$transaction(async (tx) => {
    const ad = await tx.ad.create({ data: { ...toAdFields(data), ownerId }, select: { id: true } });
    await replaceAdMedia(tx, ad.id, ownerId, mediaIds);
    return ad.id;
  });
  return getAdCard(id);
}

// PUT: объявление заменяется целиком, неуказанные необязательные поля получают значения по умолчанию.
// Без mediaIds — пустой список: все фотографии открепляются и удаляются (подраздел 2.2.3).
// createdAt, владелец и статус модерации не меняются
export async function replaceAd(id, user, { mediaIds = [], ...data }) {
  assertOwner(await findVisibleAd(id, user), user);
  await checkCategoryExists(data.categoryId);
  await checkMediaIds(user.id, id, mediaIds);

  const removedFiles = await prisma.$transaction(async (tx) => {
    await tx.ad.update({ where: { id }, data: toAdFields(data) });
    return replaceAdMedia(tx, id, user.id, mediaIds);
  });
  await removeFiles(removedFiles);
  return getAdCard(id);
}

// PATCH: меняются только переданные поля; mediaIds, если передан, заменяет набор фотографий.
// Текст для поиска пересчитывается из итоговых значений
export async function updateAd(id, user, { mediaIds, ...changes }) {
  const current = await findVisibleAd(id, user);
  assertOwner(current, user);
  if (changes.categoryId !== undefined) await checkCategoryExists(changes.categoryId);
  if (mediaIds !== undefined) await checkMediaIds(user.id, id, mediaIds);

  const searchText = buildSearchText({ ...current, ...changes });
  const removedFiles = await prisma.$transaction(async (tx) => {
    await tx.ad.update({ where: { id }, data: { ...changes, searchText } });
    return mediaIds === undefined ? [] : replaceAdMedia(tx, id, user.id, mediaIds);
  });
  await removeFiles(removedFiles);
  return getAdCard(id);
}

// Удалить может владелец или администратор. Записи фотографий и жалоб удалит БД (ON DELETE CASCADE),
// у диалогов обнулится adId (SET NULL), файлы фотографий удаляются здесь. Возвращается владелец — для журнала
export async function deleteAd(id, user) {
  const ad = await findVisibleAd(id, user);
  if (ad.ownerId !== user.id && user.role !== 'admin') {
    throw new ForbiddenError('Удалить объявление может только владелец или администратор');
  }
  await prisma.ad.delete({ where: { id } });
  await removeFiles(ad.media.map((media) => media.filename));
  return { ownerId: ad.ownerId };
}
