import * as service from '../services/attendanceService.js';
import { ok } from '../utils/response.js';

export async function checkIn(req, res, next) {
  try {
    return ok(res, await service.checkIn(req.body.token_value, req.user.id), 'Check-in berhasil dicatat.', 201);
  } catch (error) {
    return next(error);
  }
}

export async function manualCheckIn(req, res, next) {
  try {
    return ok(res, await service.manualCheckIn(req.body.member_id, req.user.id), 'Check-in manual berhasil dicatat.', 201);
  } catch (error) {
    return next(error);
  }
}

export async function checkInMembers(req, res, next) {
  try {
    return ok(res, await service.listCheckInMembers(req.validatedQuery), 'Daftar member berhasil diambil.');
  } catch (error) {
    return next(error);
  }
}

export async function list(req, res, next) {
  try {
    return ok(res, await service.listAttendance(req.validatedQuery, req.user), 'Riwayat absensi berhasil diambil.');
  } catch (error) {
    return next(error);
  }
}

export async function detail(req, res, next) {
  try {
    return ok(res, await service.getAttendance(req.params.id, req.user), 'Detail absensi berhasil diambil.');
  } catch (error) {
    return next(error);
  }
}

export async function correct(req, res, next) {
  try {
    return ok(res, await service.correctAttendance(req.params.id, req.body, req.user.id), 'Catatan absensi berhasil dikoreksi.');
  } catch (error) {
    return next(error);
  }
}

export async function remove(req, res, next) {
  try {
    return ok(res, await service.deleteAttendance(req.params.id), 'Catatan absensi berhasil dihapus.');
  } catch (error) {
    return next(error);
  }
}
