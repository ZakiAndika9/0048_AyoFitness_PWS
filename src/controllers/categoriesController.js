import * as service from '../services/categoryService.js';
import { ok } from '../utils/response.js';

export async function list(req, res, next) {
  try {
    return ok(res, await service.listCategories(req.validatedQuery), 'Daftar kategori berhasil diambil.');
  } catch (error) {
    return next(error);
  }
}

export async function create(req, res, next) {
  try {
    return ok(res, await service.createCategory(req.body), 'Kategori berhasil dibuat.', 201);
  } catch (error) {
    return next(error);
  }
}

export async function detail(req, res, next) {
  try {
    return ok(res, await service.getCategory(req.params.id), 'Detail kategori berhasil diambil.');
  } catch (error) {
    return next(error);
  }
}

export async function update(req, res, next) {
  try {
    return ok(res, await service.updateCategory(req.params.id, req.body), 'Kategori berhasil diperbarui.');
  } catch (error) {
    return next(error);
  }
}

export async function remove(req, res, next) {
  try {
    return ok(res, await service.deleteCategory(req.params.id), 'Kategori berhasil dihapus.');
  } catch (error) {
    return next(error);
  }
}
