import { col, Op } from 'sequelize';
import { sequelize, Category, Product, SaleItem } from '../models/index.js';
import { catalogFields, catalogFilters, findPage, removeCatalogRow, requiredRow, updateRow } from '../db/orm.js';
import { saveImage, cleanupImage } from './productStorage.js';

const fields = ['category_id', 'name', 'description', 'price', 'is_active'];
const missing = 'Produk tidak ditemukan.';
const withCategory = {
  attributes: { include: [[col('category.name'), 'category_name']] },
  include: [{ association: 'category', attributes: [], required: true }]
};

async function ensureCategory(id) {
  requiredRow(await Category.findOne({
    attributes: ['id'], where: { id, is_active: true }, raw: true
  }), 'Kategori tidak ditemukan.');
}

export function listProducts(filters) {
  const { q, category_id, isActive } = filters;
  let where = catalogFilters({ q });
  if (category_id) where.category_id = category_id;
  if (isActive !== undefined) {
    const conditions = [{ is_active: isActive }, { '$category.is_active$': isActive }];
    // A disabled category makes all its products unavailable.
    where = { [Op.and]: [where, { [isActive ? Op.and : Op.or]: conditions }] };
  }
  return findPage(Product, filters, { ...withCategory, where, order: [['created_at', 'DESC'], ['id', 'ASC']] });
}

export async function getProduct(id) {
  return requiredRow(await Product.findByPk(id, { ...withCategory, raw: true }), missing);
}

export async function createProduct(data) {
  await ensureCategory(data.category_id);
  const row = await Product.create(catalogFields(data, fields));
  return getProduct(row.id);
}

export async function updateProduct(id, data) {
  if (data.category_id) await ensureCategory(data.category_id);
  await updateRow(Product, id, catalogFields(data, fields), missing);
  return getProduct(id);
}

async function replaceImage(id, file) {
  // Upload outside the DB transaction. Serialize replacements on the product row.
  const imagePath = file ? await saveImage(file) : null;
  let previousPath;
  try {
    await sequelize.transaction(async transaction => {
      const product = requiredRow(await Product.findByPk(id, {
        transaction, lock: transaction.LOCK.UPDATE
      }), missing);
      previousPath = product.image_path;
      await product.update({ image_path: imagePath }, { transaction });
    });
  } catch (error) {
    await cleanupImage(imagePath);
    throw error;
  }
  if (previousPath !== imagePath) await cleanupImage(previousPath);
  return getProduct(id);
}

export function updateProductImage(id, file) {
  return replaceImage(id, file);
}

export function deleteProductImage(id) {
  return replaceImage(id, null);
}

export function deleteProduct(id) {
  return removeCatalogRow(Product, id, SaleItem, 'product_id', missing, row => cleanupImage(row.image_path));
}
