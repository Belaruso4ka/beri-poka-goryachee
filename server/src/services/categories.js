import { prisma } from '../db.js';

// Категории — общий справочник, у них нет владельца
export function listCategories() {
  return prisma.category.findMany({ orderBy: { id: 'asc' } });
}
