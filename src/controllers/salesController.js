import * as saleService from '../services/saleService.js';
import { ok } from '../utils/response.js';

export async function create(req, res, next) {
  try {
    return ok(res, await saleService.createSale(req.body, req.user.id), 'Transaksi penjualan berhasil dibuat.', 201);
  } catch (error) {
    return next(error);
  }
}

export async function list(req, res, next) {
  try {
    return ok(res, await saleService.listSales(req.validatedQuery), 'Riwayat penjualan berhasil diambil.');
  } catch (error) {
    return next(error);
  }
}

export async function detail(req, res, next) {
  try {
    return ok(res, await saleService.getSale(req.params.id), 'Detail transaksi berhasil diambil.');
  } catch (error) {
    return next(error);
  }
}

export async function cancel(req, res, next) {
  try {
    return ok(res, await saleService.cancelSale(req.params.id, req.body.reason), 'Transaksi berhasil dibatalkan.');
  } catch (error) {
    return next(error);
  }
}
