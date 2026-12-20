import crypto from 'node:crypto';
import { Op, cast, col, fn, where } from 'sequelize';
import { User, QrToken, sequelize } from '../models/index.js';
import { findPage } from '../db/orm.js';
import { pool } from '../db/pool.js';
import { hashPassword } from '../utils/password.js';
import { hashToken } from '../utils/jwt.js';

// CRUDS-1 Member
const USER_COLUMNS = 'id, member_code, full_name, email, phone, role, is_active, created_at, updated_at';

function toMember(row, includeQrToken = false) {
  const member = {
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
  if (includeQrToken && row.token_value) {
    member.qr_token = {
      token_value: row.token_value,
      is_active: row.qr_is_active,
      expires_at: row.qr_expires_at
    };
  }
  return member;
}

function notFound() {
  const error = new Error('Member tidak ditemukan.');
  error.status = 404;
  return error;
}

export async function listMembers(filters) {
  const { q, isActive } = filters;
  const criteria = { role: 'member' };
  if (isActive !== undefined) criteria.is_active = isActive;
  if (q) {
    const match = { [Op.iLike]: `%${q}%` };
    criteria[Op.or] = [
      { full_name: match }, { email: match }, { phone: match }, { member_code: match },
      where(cast(col('id'), 'text'), match)
    ];
  }
  const result = await findPage(User, filters, {
    attributes: USER_COLUMNS.split(', '), where: criteria, order: [['created_at', 'DESC'], ['id', 'ASC']]
  });
  return { ...result, items: result.items.map(row => toMember(row)) };
}

export async function createMember({ name, email, password, phone, is_active }) {
  const password_hash = await hashPassword(password);
  return sequelize.transaction(async transaction => {
    const member = await User.create({
      full_name: name.trim(), email: email.trim().toLowerCase(), phone: phone?.trim() || null,
      password_hash, role: 'member', is_active: is_active ?? true
    }, { transaction, returning: true });
    const token = crypto.randomBytes(16).toString('hex');
    await QrToken.create({
      token_value: token, token_hash: hashToken(token), created_by: member.id, is_active: member.is_active
    }, { transaction });
    return toMember(member);
  });
}

export async function getMember(id) {
  const member = await User.findOne({
    where: { id, role: 'member' },
    attributes: [
      ...USER_COLUMNS.split(', '),
      [col('qrTokens.token_value'), 'token_value'],
      [col('qrTokens.is_active'), 'qr_is_active'],
      [col('qrTokens.expires_at'), 'qr_expires_at']
    ],
    include: [{
      association: 'qrTokens', required: false, attributes: [],
      where: { is_active: true, [Op.or]: [{ expires_at: null }, { expires_at: { [Op.gt]: fn('now') } }] }
    }],
    // Filter the single member first, then keep only the newest valid token.
    order: [[{ model: QrToken, as: 'qrTokens' }, 'created_at', 'DESC']],
    limit: 1, subQuery: false, raw: true
  });
  if (!member) throw notFound();
  return toMember(member, true);
}

export async function updateMember(id, { name, phone, is_active: isActive }, isAdmin) {
  const fields = [];
  const values = [];
  if (name !== undefined) {
    values.push(name.trim());
    fields.push(`full_name = $${values.length}`);
  }
  if (phone !== undefined) {
    values.push(phone?.trim() || null);
    fields.push(`phone = $${values.length}`);
  }
  if (isAdmin && isActive !== undefined) {
    values.push(isActive);
    fields.push(`is_active = $${values.length}`);
    if (!isActive) fields.push('auth_version = auth_version + 1');
  }
  if (!fields.length) {
    const error = new Error('Tidak ada data yang dapat diperbarui.');
    error.status = 400;
    throw error;
  }
  fields.push('updated_at = now()');
  values.push(id);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const before = await client.query("SELECT is_active FROM users WHERE id = $1 AND role = 'member' FOR UPDATE", [id]);
    if (!before.rows[0]) throw notFound();
    const result = await client.query(
      `UPDATE users SET ${fields.join(', ')} WHERE id = $${values.length} AND role = 'member' RETURNING ${USER_COLUMNS}`, values);
    if (isAdmin && isActive === false) {
      await client.query('UPDATE qr_tokens SET is_active = FALSE WHERE created_by = $1', [id]);
      await client.query('UPDATE refresh_tokens SET revoked_at = COALESCE(revoked_at, now()) WHERE user_id = $1', [id]);
    } else if (isAdmin && isActive === true && !before.rows[0].is_active) {
      await client.query('UPDATE qr_tokens SET is_active = FALSE WHERE created_by = $1', [id]);
      await client.query('UPDATE refresh_tokens SET revoked_at = COALESCE(revoked_at, now()) WHERE user_id = $1', [id]);
      const token = crypto.randomBytes(16).toString('hex');
      await client.query('INSERT INTO qr_tokens (token_value, token_hash, is_active, created_by) VALUES ($1, $2, TRUE, $3)', [token, hashToken(token), id]);
    }
    await client.query('COMMIT');
    return toMember(result.rows[0]);
  } catch (error) { await client.query('ROLLBACK'); throw error; } finally { client.release(); }
}

export async function deleteMember(id, currentUserId) {
  if (id === currentUserId) {
    const error = new Error('Admin tidak dapat menghapus akun sendiri.');
    error.status = 400;
    throw error;
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const memberResult = await client.query("SELECT id FROM users WHERE id = $1 AND role = 'member' FOR UPDATE", [id]);
    if (!memberResult.rows[0]) throw notFound();
    const references = await client.query(
      `SELECT EXISTS (SELECT 1 FROM subscriptions WHERE user_id = $1)
           OR EXISTS (SELECT 1 FROM attendance WHERE user_id = $1)
           OR EXISTS (SELECT 1 FROM sales WHERE member_id = $1)
           OR EXISTS (SELECT 1 FROM sales WHERE cashier_admin_id = $1) AS has_history`,
      [id]
    );
    const softDelete = references.rows[0].has_history;
    if (softDelete) {
      await client.query('UPDATE users SET is_active = FALSE, auth_version = auth_version + 1, updated_at = now() WHERE id = $1', [id]);
      await client.query('UPDATE qr_tokens SET is_active = FALSE WHERE created_by = $1', [id]);
      await client.query('UPDATE refresh_tokens SET revoked_at = COALESCE(revoked_at, now()) WHERE user_id = $1', [id]);
    } else {
      await client.query('DELETE FROM qr_tokens WHERE created_by = $1', [id]);
      await client.query('DELETE FROM refresh_tokens WHERE user_id = $1', [id]);
      await client.query('DELETE FROM users WHERE id = $1', [id]);
    }
    await client.query('COMMIT');
    return { id, deletion: softDelete ? 'soft' : 'hard' };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
