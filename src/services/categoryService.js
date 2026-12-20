import { Category, Product } from '../models/index.js';
import { catalogFields, catalogFilters, findPage, removeCatalogRow, requiredRow, updateRow } from '../db/orm.js';

const fields = ['name', 'description', 'is_active'];
const missing = 'Kategori tidak ditemukan.';

export function listCategories(filters) {
  return findPage(Category, filters, {
    where: catalogFilters(filters), order: [['name', 'ASC'], ['id', 'ASC']]
  });
}

export async function getCategory(id) {
  return requiredRow(await Category.findByPk(id, { raw: true }), missing);
}

export async function createCategory(data) {
  const row = await Category.create(catalogFields(data, fields));
  return row.get({ plain: true });
}

export async function updateCategory(id, data) {
  return updateRow(Category, id, catalogFields(data, fields), missing);
}

export function deleteCategory(id) {
  return removeCatalogRow(Category, id, Product, 'category_id', missing);
}
