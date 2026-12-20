import * as authService from '../services/authService.js';
import * as passwordResetService from '../services/passwordResetService.js';
import { ok, fail } from '../utils/response.js';

export async function register(req, res, next) {
  try {
    const data = await authService.register(req.body);
    return ok(res, data, 'Registrasi berhasil.', 201);
  } catch (error) {
    if (error.code === '23505') return next(error);
    if (!error.status && error.name !== 'ZodError') {
      return fail(res, 500, 'Terjadi kesalahan pada server.');
    }
    return next(error);
  }
}

export async function login(req, res, next) {
  try {
    const data = await authService.login(req.body);
    return ok(res, data, 'Login berhasil.');
  } catch (error) {
    return next(error);
  }
}

export async function refresh(req, res, next) {
  try {
    const data = await authService.refresh(req.body.refreshToken);
    return ok(res, data, 'Token berhasil diperbarui.');
  } catch (error) {
    return next(error);
  }
}

export async function logout(req, res, next) {
  try {
    await authService.logout(req.body.refreshToken);
    return ok(res, null, 'Logout berhasil.');
  } catch (error) {
    return next(error);
  }
}

export async function updateMe(req, res, next) {
  try {
    const data = await authService.updateMe(req.user.id, req.body);
    return ok(res, data, 'Profil pengguna berhasil diperbarui.');
  } catch (error) {
    return next(error);
  }
}

export async function me(req, res, next) {
  try {
    const data = await authService.me(req.user.id);
    return ok(res, data, 'Profil pengguna berhasil diambil.');
  } catch (error) {
    return next(error);
  }
}

export async function forgotPassword(req, res, next) {
  try {
    await passwordResetService.forgotPassword({ email: req.body.email });
    return ok(res, null, passwordResetService.FORGOT_MESSAGE);
  } catch (error) {
    return next(error);
  }
}

export async function verifyResetCode(req, res, next) {
  try {
    const data = await passwordResetService.verifyResetCode({ email: req.body.email, code: req.body.code });
    return ok(res, data, 'Kode verifikasi valid.');
  } catch (error) {
    return next(error);
  }
}

export async function resetPassword(req, res, next) {
  try {
    await passwordResetService.resetPassword({ email: req.body.email, code: req.body.code, password: req.body.password });
    return ok(res, null, 'Password berhasil direset.');
  } catch (error) {
    return next(error);
  }
}
