import * as service from '../services/productService.js';
import { fail, ok } from '../utils/response.js';

export async function list(req, res, next) {
  try {
    return ok(res, await service.listProducts(req.validatedQuery), 'Daftar produk berhasil diambil.');
  } catch (error) {
    return next(error);
  }
}

export async function create(req, res, next) {
  try {
    return ok(res, await service.createProduct(req.body), 'Produk berhasil dibuat.', 201);
  } catch (error) {
    return next(error);
  }
}

export async function detail(req, res, next) {
  try {
    return ok(res, await service.getProduct(req.params.id), 'Detail produk berhasil diambil.');
  } catch (error) {
    return next(error);
  }
}

export async function update(req, res, next) {
  try {
    return ok(res, await service.updateProduct(req.params.id, req.body), 'Produk berhasil diperbarui.');
  } catch (error) {
    return next(error);
  }
}

export async function remove(req, res, next) {
  try {
    return ok(res, await service.deleteProduct(req.params.id), 'Produk berhasil dihapus.');
  } catch (error) {
    return next(error);
  }
}

export async function uploadImage(req, res, next) {
  try {
    if (!req.file) return fail(res, 400, 'File gambar wajib diunggah (field: image).');
    return ok(res, await service.updateProductImage(req.params.id, req.file), 'Gambar produk berhasil diunggah.');
  } catch (error) {
    return next(error);
  }
}

export async function removeImage(req, res, next) {
  try {
    return ok(res, await service.deleteProductImage(req.params.id), 'Gambar produk berhasil dihapus.');
  } catch (error) {
    return next(error);
  }
}
