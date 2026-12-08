import { prisma } from '../db.js';
import { NotFoundError, ValidationError } from '../errors.js';

// В ответах объявление всегда идёт вместе с категорией: клиенту не нужен второй запрос за её названием
const withCategory = { category: true };

// LIKE в SQLite не учитывает регистр только для латиницы: «велосипед» не нашёл бы «Велосипед».
// Поэтому текст для поиска хранится отдельно в нижнем регистре, и запрос тоже приводится к нему
export function buildSearchText({ title, description, city }) {
  return [title, description, city].join(' ').toLowerCase();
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

// Владение проверяется самим запросом: условие id И ownerId. Чужое объявление не находится — ответ 404,
// как и для несуществующего, поэтому по ответу нельзя узнать, что объявление с таким id у кого-то есть
async function getOwnAd(id, ownerId) {
  const ad = await prisma.ad.findFirst({ where: { id, ownerId }, include: withCategory });
  if (!ad) throw new NotFoundError(`Объявление с id ${id} не найдено`);
  return ad;
}

// Схема zod проверяет только форму categoryId; есть ли такая категория, знает лишь БД
async function checkCategoryExists(categoryId) {
  const category = await prisma.category.findUnique({ where: { id: categoryId } });
  if (category) return;
  throw new ValidationError('Данные не прошли проверку', [
    { field: 'categoryId', message: `Категории с id ${categoryId} не существует` },
  ]);
}

export async function listAds(ownerId, { q, categoryId, status, limit, offset }) {
  // Поля со значением undefined Prisma пропускает: без фильтра по категории условие на categoryId не ставится
  const where = { ownerId, categoryId, status };
  if (q) where.searchText = { contains: q.toLowerCase() };

  const [items, total] = await Promise.all([
    prisma.ad.findMany({
      where,
      include: withCategory,
      orderBy: { createdAt: 'desc' },
      skip: offset,
      take: limit,
    }),
    prisma.ad.count({ where }),
  ]);
  return { items, total, limit, offset };
}

export function getAd(id, ownerId) {
  return getOwnAd(id, ownerId);
}

export async function createAd(ownerId, data) {
  await checkCategoryExists(data.categoryId);
  return prisma.ad.create({
    data: { ...toAdFields(data), ownerId },
    include: withCategory,
  });
}

// PUT: объявление заменяется целиком, неуказанные необязательные поля получают значения по умолчанию.
// createdAt и владелец не меняются
export async function replaceAd(id, ownerId, data) {
  await getOwnAd(id, ownerId);
  await checkCategoryExists(data.categoryId);
  return prisma.ad.update({ where: { id }, data: toAdFields(data), include: withCategory });
}

// PATCH: меняются только переданные поля; текст для поиска пересчитывается из итоговых значений
export async function updateAd(id, ownerId, changes) {
  const current = await getOwnAd(id, ownerId);
  if (changes.categoryId !== undefined) await checkCategoryExists(changes.categoryId);
  const searchText = buildSearchText({ ...current, ...changes });
  return prisma.ad.update({ where: { id }, data: { ...changes, searchText }, include: withCategory });
}

export async function deleteAd(id, ownerId) {
  await getOwnAd(id, ownerId);
  await prisma.ad.delete({ where: { id } });
}
