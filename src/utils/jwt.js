import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';

function requiredSecret(name) {
  const secret = process.env[name];
  if (!secret) throw new Error(`${name} belum dikonfigurasi di backend/.env.`);
  return secret;
}

function sessionVersion(user) {
  if (!Number.isSafeInteger(user.auth_version) || user.auth_version < 0) {
    throw new Error('Versi sesi pengguna tidak valid.');
  }
  return user.auth_version;
}

export function signAccessToken(user) {
  return jwt.sign(
    { role: user.role, auth_version: sessionVersion(user) },
    requiredSecret('JWT_ACCESS_SECRET'),
    { subject: String(user.id), expiresIn: process.env.ACCESS_TTL || '15m' }
  );
}

export function signRefreshToken(user) {
  return jwt.sign(
    { auth_version: sessionVersion(user) },
    requiredSecret('JWT_REFRESH_SECRET'),
    { subject: String(user.id), expiresIn: process.env.REFRESH_TTL || '7d', jwtid: crypto.randomUUID() }
  );
}

export function verifyToken(token) {
  return jwt.verify(token, requiredSecret('JWT_ACCESS_SECRET'));
}

export function verifyRefreshToken(token) {
  return jwt.verify(token, requiredSecret('JWT_REFRESH_SECRET'));
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function tokenExpiry(token) {
  const payload = jwt.decode(token);
  if (!payload || typeof payload === 'string' || typeof payload.exp !== 'number') {
    throw new Error('Token tidak memiliki waktu kedaluwarsa yang valid.');
  }
  return new Date(payload.exp * 1000);
}
