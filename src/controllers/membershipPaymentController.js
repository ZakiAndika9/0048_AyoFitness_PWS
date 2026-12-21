import * as service from '../services/membershipPaymentService.js';
import { ok } from '../utils/response.js';

export async function create(req, res, next) {
  try {
    const data = await service.createMembershipPayment(req.body, req.user.id);
    return ok(res, data, 'Pembayaran membership berhasil dicatat.', 201);
  } catch (error) {
    return next(error);
  }
}

export async function list(req, res, next) {
  try {
    const data = await service.listMembershipPayments(req.validatedQuery);
    return ok(res, data, 'Daftar pembayaran membership berhasil diambil.');
  } catch (error) {
    return next(error);
  }
}

export async function detail(req, res, next) {
  try {
    const data = await service.getMembershipPayment(req.params.id);
    return ok(res, data, 'Detail pembayaran membership berhasil diambil.');
  } catch (error) {
    return next(error);
  }
}

export async function cancel(req, res, next) {
  try {
    const { reason } = req.body;
    const data = await service.cancelMembershipPayment(req.params.id, reason, req.user.id);
    return ok(res, data, 'Pembayaran membership berhasil dibatalkan.');
  } catch (error) {
    return next(error);
  }
}

export async function revenue(req, res, next) {
  try {
    const data = await service.getMembershipRevenue(req.validatedQuery);
    return ok(res, data, 'Pendapatan membership berhasil diambil.');
  } catch (error) {
    return next(error);
  }
}
