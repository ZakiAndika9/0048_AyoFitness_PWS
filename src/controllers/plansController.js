import * as planService from '../services/planService.js';
import { ok } from '../utils/response.js';

export async function list(req, res, next) {
  try {
    return ok(res, await planService.listPlans(req.validatedQuery), 'Daftar paket membership berhasil diambil.');
  } catch (error) {
    return next(error);
  }
}

export async function create(req, res, next) {
  try {
    return ok(res, await planService.createPlan(req.body), 'Paket membership berhasil dibuat.', 201);
  } catch (error) {
    return next(error);
  }
}

export async function detail(req, res, next) {
  try {
    return ok(res, await planService.getPlan(req.params.id), 'Detail paket membership berhasil diambil.');
  } catch (error) {
    return next(error);
  }
}

export async function update(req, res, next) {
  try {
    return ok(res, await planService.updatePlan(req.params.id, req.body), 'Paket membership berhasil diperbarui.');
  } catch (error) {
    return next(error);
  }
}

export async function remove(req, res, next) {
  try {
    return ok(res, await planService.deletePlan(req.params.id), 'Paket membership berhasil dihapus.');
  } catch (error) {
    return next(error);
  }
}
