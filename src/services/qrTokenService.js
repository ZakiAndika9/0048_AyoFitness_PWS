import crypto from 'node:crypto';
import { QrToken, User, sequelize } from '../models/index.js';
import { requiredRow } from '../db/orm.js';
import { hashToken } from '../utils/jwt.js';

async function lockMember(memberId, activeOnly, transaction) {
  const where = { id: memberId, role: 'member' };
  if (activeOnly) where.is_active = true;
  const row = await User.findOne({
    attributes: ['id'], where, transaction, lock: transaction.LOCK.UPDATE
  });
  requiredRow(row, 'Member tidak ditemukan.');
}

function revokeActive(memberId, transaction) {
  return QrToken.update({ is_active: false }, {
    where: { created_by: memberId, is_active: true }, transaction
  });
}

export function regenerateMemberQr(memberId) {
  return sequelize.transaction(async transaction => {
    await lockMember(memberId, true, transaction);
    await revokeActive(memberId, transaction);
    const token = crypto.randomBytes(16).toString('hex');
    const row = await QrToken.create({
      token_value: token, token_hash: hashToken(token), created_by: memberId, expires_at: null
    }, { transaction });
    const { id, token_value, is_active, expires_at, created_at } = row;
    return { id, token_value, is_active, expires_at, created_at };
  });
}

export function revokeMemberQr(memberId) {
  return sequelize.transaction(async transaction => {
    await lockMember(memberId, false, transaction);
    const [revoked_count] = await revokeActive(memberId, transaction);
    return { member_id: memberId, revoked_count };
  });
}
