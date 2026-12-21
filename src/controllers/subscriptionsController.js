import * as service from '../services/subscriptionService.js';
import { ok } from '../utils/response.js';

export async function list(req, res, next) {
  try {
    return ok(res, await service.listSubscriptions(req.validatedQuery), 'Daftar membership berhasil diambil.');
  } catch (error) {
    return next(error);
  }
}

export async function mine(req, res, next) {
  try {
    return ok(res, await service.listMySubscriptions(req.user.id), 'Riwayat membership berhasil diambil.');
  } catch (error) {
    return next(error);
  }
}

export async function create(req, res, next) {
  try {
    return ok(res, await service.createSubscription(req.body, req.user.id), 'Membership berhasil ditetapkan.', 201);
  } catch (error) {
    return next(error);
  }
}

export async function detail(req, res, next) {
  try {
    const data = await service.getSubscription(req.params.id);
    if (req.user.role !== 'admin' && data.user_id !== req.user.id) {
      throw Object.assign(new Error('Anda tidak berhak mengakses data membership ini.'), { status: 403 });
    }
    return ok(res, data, 'Detail membership berhasil diambil.');
  } catch (error) {
    return next(error);
  }
}

export async function update(req, res, next) {
  try {
    return ok(res, await service.updateSubscription(req.params.id, req.body), 'Membership berhasil diperbarui.');
  } catch (error) {
    return next(error);
  }
}

export async function remove(req, res, next) {
  try {
    return ok(res, await service.deleteSubscription(req.params.id), 'Membership berhasil dihapus.');
  } catch (error) {
    return next(error);
  }
}
