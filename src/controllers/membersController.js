import * as memberService from '../services/memberService.js';
import { ok } from '../utils/response.js';
import * as qrTokenService from '../services/qrTokenService.js';

export async function list(req, res, next) {
  try {
    return ok(res, await memberService.listMembers(req.validatedQuery), 'Daftar member berhasil diambil.');
  } catch (error) {
    return next(error);
  }
}

export async function create(req, res, next) {
  try {
    return ok(res, await memberService.createMember(req.body), 'Member berhasil dibuat.', 201);
  } catch (error) {
    return next(error);
  }
}

export async function detail(req, res, next) {
  try {
    return ok(res, await memberService.getMember(req.params.id), 'Detail member berhasil diambil.');
  } catch (error) {
    return next(error);
  }
}

export async function update(req, res, next) {
  try {
    return ok(res, await memberService.updateMember(req.params.id, req.body, req.user.role === 'admin'), 'Member berhasil diperbarui.');
  } catch (error) {
    return next(error);
  }
}

export async function remove(req, res, next) {
  try {
    return ok(res, await memberService.deleteMember(req.params.id, req.user.id), 'Member berhasil dihapus.');
  } catch (error) {
    return next(error);
  }
}

export async function regenerateQr(req, res, next) {
  try {
    return ok(res, await qrTokenService.regenerateMemberQr(req.params.id), 'Token QR berhasil dibuat ulang.', 201);
  } catch (error) {
    return next(error);
  }
}

export async function revokeQr(req, res, next) {
  try {
    return ok(res, await qrTokenService.revokeMemberQr(req.params.id), 'Token QR aktif berhasil dicabut.');
  } catch (error) {
    return next(error);
  }
}
