import { MembershipPlan, Subscription } from '../models/index.js';
import { catalogFields, catalogFilters, findPage, removeCatalogRow, requiredRow, updateRow } from '../db/orm.js';

const fields = ['name', 'description', 'duration_days', 'price', 'is_active'];
const missing = 'Paket membership tidak ditemukan.';

export function listPlans(filters) {
  return findPage(MembershipPlan, filters, {
    where: catalogFilters(filters), order: [['created_at', 'DESC'], ['id', 'ASC']]
  });
}

export async function getPlan(id) {
  return requiredRow(await MembershipPlan.findByPk(id, { raw: true }), missing);
}

export async function createPlan(data) {
  const row = await MembershipPlan.create(catalogFields(data, fields));
  return row.get({ plain: true });
}

export async function updatePlan(id, data) {
  return updateRow(MembershipPlan, id, catalogFields(data, fields), missing);
}

export function deletePlan(id) {
  return removeCatalogRow(MembershipPlan, id, Subscription, 'plan_id', missing);
}
