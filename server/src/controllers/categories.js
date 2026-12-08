import * as categoriesService from '../services/categories.js';

export async function list(req, res) {
  res.json(await categoriesService.listCategories());
}
