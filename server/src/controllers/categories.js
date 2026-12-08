import * as categoriesService from '../services/categories.js';
import { categorySchema } from '../schemas/categories.js';
import { parseBody } from '../schemas/validate.js';
import { readId } from '../schemas/common.js';
import { logEvent } from '../logger.js';

const readCategoryId = (req) => readId(req, (id) => `Категория с id ${id} не найдена`);

export async function list(req, res) {
  res.json(await categoriesService.listCategories());
}

export async function create(req, res) {
  const data = parseBody(categorySchema, req.body);
  const category = await categoriesService.createCategory(data);
  logEvent(req, 'category.create', { categoryId: category.id, adminId: req.user.id });
  res.status(201).location(`/api/categories/${category.id}`).json(category);
}

export async function rename(req, res) {
  const id = readCategoryId(req);
  const data = parseBody(categorySchema, req.body);
  const category = await categoriesService.renameCategory(id, data);
  logEvent(req, 'category.update', { categoryId: id, adminId: req.user.id });
  res.json(category);
}

export async function remove(req, res) {
  const id = readCategoryId(req);
  await categoriesService.deleteCategory(id);
  logEvent(req, 'category.delete', { categoryId: id, adminId: req.user.id });
  res.status(204).end();
}
