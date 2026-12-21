import { query } from './pool.js';

// Shared by check-in and chat. A payment must belong to both this period and this member.
export const TODAY = "(now() AT TIME ZONE 'Asia/Jakarta')::date";
export const PAID_ACTIVE_MEMBERSHIP = `s.status = 'active' AND ${TODAY} BETWEEN s.start_date AND s.end_date
  AND EXISTS (SELECT 1 FROM membership_payments mp
              WHERE mp.subscription_id = s.id AND mp.member_id = s.user_id AND mp.status = 'confirmed')`;

export async function currentPaidMembership(memberId) {
  const result = await query(
    `SELECT p.name AS plan_name, to_char(s.end_date, 'YYYY-MM-DD') AS end_date
     FROM subscriptions s JOIN membership_plans p ON p.id = s.plan_id
     WHERE s.user_id = $1 AND ${PAID_ACTIVE_MEMBERSHIP} LIMIT 1`, [memberId]
  );
  return result.rows[0];
}
