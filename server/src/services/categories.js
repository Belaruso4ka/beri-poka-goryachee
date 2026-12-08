import { prisma } from '../db.js';
import { ConflictError, NotFoundError } from '../errors.js';

// Категории — общий справочник, у них нет владельца. Меняет справочник только администратор

const NAME_TAKEN = 'Категория с таким названием уже есть';

async function findCategoryOr404(id) {
  const category = await prisma.category.findUnique({ where: { id } });
  if (!category) throw new NotFoundError(`Категория с id ${id} не найдена`);
  return category;
}

export function listCategories() {
  return prisma.category.findMany({ orderBy: { id: 'asc' } });
}

export async function createCategory({ name }) {
  try {
    return await prisma.category.create({ data: { name } });
  } catch (error) {
    // P2002 — нарушена уникальность Category.name
    if (error.code === 'P2002') throw new ConflictError(NAME_TAKEN);
    throw error;
  }
}

export async function renameCategory(id, { name }) {
  await findCategoryOr404(id);
  try {
    return await prisma.category.update({ where: { id }, data: { name } });
  } catch (error) {
    if (error.code === 'P2002') throw new ConflictError(NAME_TAKEN);
    throw error;
  }
}

// Категорию с объявлениями удалить нельзя (связь Category — Ad: ON DELETE RESTRICT, таблица 2.9).
// Число объявлений проверяется заранее, чтобы ответить понятным текстом, а не ошибкой внешнего ключа
export async function deleteCategory(id) {
  await findCategoryOr404(id);
  const adsCount = await prisma.ad.count({ where: { categoryId: id } });
  if (adsCount > 0) {
    throw new ConflictError(`В категории есть объявления (${adsCount}): удалите их или перенесите в другую категорию`);
  }
  await prisma.category.delete({ where: { id } });
}
