import { registrationSchema } from '../utils/registration.js';
import { hashRegistrationPassword } from '../utils/password.js';
import crypto from 'node:crypto';
import { normalizeRegistrationName } from '../utils/name.js';
import { pool, query } from '../db/pool.js';
import { hashPassword, comparePassword } from '../utils/password.js';
import {
  hashToken,
  signAccessToken,
  signRefreshToken,
  tokenExpiry,
  verifyRefreshToken
} from '../utils/jwt.js';

const USER_COLUMNS = 'id, member_code, full_name, email, phone, role, is_active, auth_version, created_at, updated_at';

function publicUser(row) {
  return {
    id: row.id,
    name: row.full_name,
    member_code: row.member_code ?? null,
    email: row.email,
    phone: row.phone,
    role: row.role,
    is_active: row.is_active,
    created_at: row.created_at,
    updated_at: row.updated_at
  };
}

function authPayload(user, tokens) {
  return { user: publicUser(user), ...tokens };
}

async function saveRefreshToken(executor, userId, refreshToken) {
  await executor.query(
    'INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)',
    [userId, hashToken(refreshToken), tokenExpiry(refreshToken)]
  );
}

function issueTokens(user) {
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  return { accessToken, refreshToken };
}

export async function register(input) {
  const { name, email, password, phone } = registrationSchema.parse(Object.fromEntries(
    Object.entries(input).filter(([key]) => ['name', 'email', 'password', 'phone'].includes(key))
  ));
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const passwordHash = await hashRegistrationPassword(password);
    const userResult = await client.query(
      `INSERT INTO users (full_name, email, phone, password_hash, role, is_active)
       VALUES ($1, $2, $3, $4, 'member', TRUE)
       RETURNING ${USER_COLUMNS}`,
      [normalizeRegistrationName(name), email.trim().toLowerCase(), phone?.trim() || null, passwordHash]
    );
    const user = userResult.rows[0];
    const tokenValue = crypto.randomBytes(16).toString('hex');
    const expiresAt = null;
    await client.query(
      `INSERT INTO qr_tokens (token_value, token_hash, is_active, expires_at, created_by)
       VALUES ($1, $2, TRUE, $3, $4)`,
      [tokenValue, hashToken(tokenValue), expiresAt, user.id]
    );
    const tokens = issueTokens(user);
    await saveRefreshToken(client, user.id, tokens.refreshToken);
    await client.query('COMMIT');
    return authPayload(user, tokens);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function login({ email, password }) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // All session writers lock users before refresh_tokens.
    const result = await client.query(
      `SELECT ${USER_COLUMNS}, password_hash FROM users WHERE email = $1 LIMIT 1 FOR UPDATE`,
      [email.trim().toLowerCase()]
    );
    const user = result.rows[0];
    if (!user || !user.is_active || !(await comparePassword(password, user.password_hash))) {
      const error = new Error('Kata sandi salah.');
      error.status = 401;
      throw error;
    }
    const tokens = issueTokens(user);
    await saveRefreshToken(client, user.id, tokens.refreshToken);
    await client.query('COMMIT');
    return authPayload(user, tokens);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function refresh(refreshToken) {
  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
    if (!payload.sub || !payload.jti || !Number.isSafeInteger(payload.auth_version) || payload.auth_version < 0) {
      throw new Error('Versi sesi tidak valid.');
    }
  } catch (_error) {
    const error = new Error('Refresh token tidak valid atau sudah kedaluwarsa.');
    error.status = 401;
    throw error;
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const account = await client.query(
      `SELECT ${USER_COLUMNS} FROM users WHERE id = $1 FOR UPDATE`,
      [payload.sub]
    );
    const user = account.rows[0];
    if (!user || String(user.id) !== payload.sub || !user.is_active || user.auth_version !== payload.auth_version) {
      const error = new Error('Refresh token tidak valid atau sudah kedaluwarsa.');
      error.status = 401;
      throw error;
    }
    const stored = await client.query(
      `SELECT id, user_id FROM refresh_tokens
       WHERE token_hash = $1 AND user_id = $2 AND revoked_at IS NULL AND expires_at > now()
       FOR UPDATE`,
      [hashToken(refreshToken), user.id]
    );
    const tokenRow = stored.rows[0];
    if (!tokenRow || String(tokenRow.user_id) !== payload.sub) {
      const error = new Error('Refresh token tidak valid atau sudah kedaluwarsa.');
      error.status = 401;
      throw error;
    }
    await client.query('UPDATE refresh_tokens SET revoked_at = now() WHERE id = $1', [tokenRow.id]);
    const tokens = issueTokens(user);
    await saveRefreshToken(client, user.id, tokens.refreshToken);
    await client.query('COMMIT');
    return authPayload(user, tokens);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function logout(refreshToken) {
  await query(
    'UPDATE refresh_tokens SET revoked_at = COALESCE(revoked_at, now()) WHERE token_hash = $1',
    [hashToken(refreshToken)]
  );
}

export async function updateMe(userId, { name, phone }) {
  const result = await query(
    `UPDATE users SET full_name = $1, phone = $2, updated_at = now()
     WHERE id = $3 AND is_active = TRUE RETURNING ${USER_COLUMNS}`,
    [name.trim(), phone.trim() || null, userId]
  );
  if (!result.rows[0]) {
    const error = new Error('Pengguna tidak ditemukan atau tidak aktif.');
    error.status = 401;
    throw error;
  }
  return publicUser(result.rows[0]);
}

export async function me(userId) {
  const result = await query(`SELECT ${USER_COLUMNS} FROM users WHERE id = $1 AND is_active = TRUE LIMIT 1`, [userId]);
  const user = result.rows[0];
  if (!user) {
    const error = new Error('Pengguna tidak ditemukan.');
    error.status = 404;
    throw error;
  }
  return publicUser(user);
}
