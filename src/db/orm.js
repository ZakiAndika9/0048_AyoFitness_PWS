import { Op } from 'sequelize';
import { sequelize } from '../models/index.js';

export function requiredRow(row, message) {
  if (!row) throw Object.assign(new Error(message), { status: 404 });
  return row;
}

export async function findPage(model, { page, limit }, options) {
  const { count, rows } = await model.findAndCountAll({
    ...options, raw: true, limit, offset: (page - 1) * limit
  });
  return { items: rows, pagination: { page, limit, total: count } };
}

export function catalogFilters({ q, isActive }) {
  const where = {};
  if (isActive !== undefined) where.is_active = isActive;
  if (q) {
    const contains = { [Op.iLike]: `%${q}%` };
    where[Op.or] = [{ name: contains }, { description: contains }];
  }
  return where;
}

// Filter the same local calendar days as the Jakarta revenue reports.
export function transactionFilters(filters, dateColumn, searchColumns) {
  const { from, to, q } = filters;
  const where = {};
  for (const key of ['payment_method', 'status', 'member_id']) {
    if (filters[key]) where[key] = filters[key];
  }
  const midnight = day => new Date(day + 'T00:00:00+07:00');
  if (from || to) {
    const period = {};
    if (from) period[Op.gte] = midnight(from);
    if (to) period[Op.lt] = new Date(midnight(to).getTime() + 86400000);
    where[dateColumn] = period;
  }
  if (q) where[Op.or] = searchColumns.map(key => ({ [key]: { [Op.iLike]: '%' + q + '%' } }));
  return where;
}

export function catalogFields(data, allowed) {
  const values = {};
  for (const field of allowed) {
    if (data[field] === undefined) continue;
    values[field] = typeof data[field] === 'string' ? data[field].trim() || null : data[field];
  }
  if (!Object.keys(values).length) {
    throw Object.assign(new Error('Tidak ada data yang dapat diperbarui.'), { status: 400 });
  }
  return values;
}

export async function updateRow(model, id, changes, message) {
  const [, rows] = await model.update(changes, { where: { id }, returning: true });
  return requiredRow(rows[0], message).get({ plain: true });
}

// Lock the parent before checking references so a concurrent FK insert cannot race deletion.
export function removeCatalogRow(model, id, child, foreignKey, message, afterDelete) {
  return sequelize.transaction(async transaction => {
    const row = await model.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
    requiredRow(row, message);
    const used = await child.findOne({
      attributes: ['id'], where: { [foreignKey]: id }, transaction, raw: true
    });
    if (used) await row.update({ is_active: false }, { transaction });
    else {
      await row.destroy({ transaction });
      if (afterDelete) transaction.afterCommit(() => afterDelete(row));
    }
    return { id, deletion: used ? 'soft' : 'hard' };
  });
}
