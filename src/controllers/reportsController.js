import * as reportService from '../services/reportService.js';
import { ok } from '../utils/response.js';

export async function sales(req, res, next) {
  try {
    return ok(res, await reportService.salesReport(req.validatedQuery), 'Laporan penjualan berhasil diambil.');
  } catch (error) {
    return next(error);
  }
}

export async function membership(req, res, next) {
  try {
    return ok(res, await reportService.membershipReport(req.validatedQuery), 'Laporan membership berhasil diambil.');
  } catch (error) {
    return next(error);
  }
}

export async function salesRevenue(req, res, next) {
  try {
    return ok(res, await reportService.salesReport(req.validatedQuery), 'Pendapatan penjualan berhasil diambil.');
  } catch (error) {
    return next(error);
  }
}

export async function membershipRevenue(req, res, next) {
  try {
    return ok(res, await reportService.membershipRevenueReport(req.validatedQuery), 'Pendapatan membership berhasil diambil.');
  } catch (error) {
    return next(error);
  }
}

export async function combinedRevenue(req, res, next) {
  try {
    return ok(res, await reportService.combinedRevenueReport(req.validatedQuery), 'Pendapatan gabungan berhasil diambil.');
  } catch (error) {
    return next(error);
  }
}
