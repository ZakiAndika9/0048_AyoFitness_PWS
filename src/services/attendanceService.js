import { Op, cast, col, where } from 'sequelize';
import { Attendance } from '../models/index.js';
import { findPage } from '../db/orm.js';
import { pool, query } from '../db/pool.js';
import { TODAY, PAID_ACTIVE_MEMBERSHIP } from '../db/paidMembership.js';

const attendanceOptions = {
  attributes: { include: [
    [col('member.member_code'), 'member_code'], [col('member.full_name'), 'member_name'],
    [col('member.email'), 'member_email'], [col('recorder.full_name'), 'recorded_by_name'],
    [col('updater.full_name'), 'updated_by_name']
  ] },
  include: ['member', 'recorder', 'updater'].map(association => ({
    association, attributes: [], required: association !== 'updater'
  }))
};

function error(message, status) { const result = new Error(message); result.status = status; return result; }

export async function checkIn(tokenValue, recordedBy) {
  return recordCheckIn({ tokenValue, recordedBy, method: 'QR' });
}

export async function manualCheckIn(memberId, recordedBy) {
  return recordCheckIn({ memberId, recordedBy, method: 'MANUAL' });
}

async function recordCheckIn({ tokenValue, memberId, recordedBy, method }) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    if (method === 'QR') {
      const owner = await client.query('SELECT created_by FROM qr_tokens WHERE token_value = $1', [tokenValue]);
      if (!owner.rows[0]) throw error('Token QR tidak valid atau sudah dicabut.', 404);
      memberId = owner.rows[0].created_by;
    }

    const users = await client.query(
      `SELECT id AS user_id, member_code, full_name, email, is_active FROM users WHERE id = $1 AND role = 'member' FOR UPDATE`, [memberId]
    );
    const member = users.rows[0];
    if (!member) throw error('Member tidak ditemukan.', 404);
    if (!member.is_active) throw error('Akun member tidak aktif. Check-in ditolak.', 403);

    if (method === 'QR') {
      const token = await client.query(
        `SELECT id FROM qr_tokens WHERE token_value = $1 AND created_by = $2
         AND is_active = TRUE AND (expires_at IS NULL OR expires_at > now()) FOR UPDATE`, [tokenValue, memberId]
      );
      if (!token.rows[0]) throw error('Token QR tidak valid atau sudah dicabut.', 404);
    }

    // membershipRow: membership paid active OR day-pass confirmed (MANUAL only)
    let membershipRow;
    if (method === 'QR') {
      const membership = await client.query(
        `SELECT s.id,
                to_char(s.end_date, 'YYYY-MM-DD') AS end_date,
                p.name AS plan_name,
                CASE
                  WHEN s.status = 'active' AND ${TODAY} BETWEEN s.start_date AND s.end_date THEN 'active'
                  WHEN ${TODAY} > s.end_date THEN 'expired'
                  ELSE 'inactive'
                END AS effective_status
         FROM subscriptions s JOIN membership_plans p ON p.id = s.plan_id
         WHERE s.user_id = $1 AND ${PAID_ACTIVE_MEMBERSHIP}
         ORDER BY s.end_date DESC LIMIT 1 FOR SHARE OF s`, [member.user_id]
      );
      membershipRow = membership.rows[0];
      if (!membershipRow) throw error('Membership tidak aktif. Check-in ditolak.', 403);
    } else {
      // MANUAL
      const membership = await client.query(
        `SELECT s.id,
                to_char(s.end_date, 'YYYY-MM-DD') AS end_date,
                p.name AS plan_name,
                CASE
                  WHEN s.status = 'active' AND ${TODAY} BETWEEN s.start_date AND s.end_date THEN 'active'
                  WHEN ${TODAY} > s.end_date THEN 'expired'
                  ELSE 'inactive'
                END AS effective_status
         FROM subscriptions s JOIN membership_plans p ON p.id = s.plan_id
         WHERE s.user_id = $1 AND ${PAID_ACTIVE_MEMBERSHIP}
         ORDER BY s.end_date DESC LIMIT 1 FOR SHARE OF s`, [member.user_id]
      );
      membershipRow = membership.rows[0];

      if (!membershipRow) {
        const dayPass = await client.query(
          `SELECT
             NULL::uuid AS id,
             to_char(dp.day, 'YYYY-MM-DD') AS end_date,
             'Day Pass' AS plan_name,
             'inactive' AS effective_status
           FROM day_pass_payments dp
           WHERE dp.member_id = $1
             AND dp.day = ${TODAY}
             AND dp.status = 'confirmed'
           LIMIT 1`, [member.user_id]
        );
        membershipRow = dayPass.rows[0];
        if (!membershipRow) throw error('Membership tidak aktif. Check-in ditolak.', 403);
      }
    }

    const duplicate = await client.query(
      `SELECT id FROM attendance WHERE user_id = $1 AND attendance_date = ${TODAY}`,
      [member.user_id]
    );
    if (duplicate.rows[0]) throw error('Member ini sudah check-in hari ini.', 409);

    const inserted = await client.query(
      `INSERT INTO attendance (user_id, check_in_at, attendance_date, status, recorded_by, method)
       VALUES ($1, now(), ${TODAY}, 'present', $2, $3)
       RETURNING id, user_id, check_in_at, to_char(attendance_date, 'YYYY-MM-DD') AS attendance_date,
                 status, method, recorded_by, created_at, updated_at`,
      [member.user_id, recordedBy, method]
    );

    await client.query('COMMIT');
    return {
      ...inserted.rows[0],
      member: { id: member.user_id, name: member.full_name, member_code: member.member_code, email: member.email },
      membership: {
        plan: membershipRow.plan_name,
        end_date: membershipRow.end_date,
        effective_status: membershipRow.effective_status
      }
    };
  } catch (caught) {
    await client.query('ROLLBACK');
    if (caught.code === '23505') throw error('Member ini sudah check-in hari ini.', 409);
    throw caught;
  } finally {
    client.release();
  }
}

export async function listCheckInMembers(filters) {
  const values = [];
  let where = `u.role = 'member' AND u.is_active = TRUE AND (
    EXISTS (
      SELECT 1 FROM subscriptions s JOIN membership_plans p ON p.id = s.plan_id
      WHERE s.user_id = u.id AND ${PAID_ACTIVE_MEMBERSHIP}
    ) OR EXISTS (
      SELECT 1 FROM day_pass_payments dp
      WHERE dp.member_id = u.id
        AND dp.day = ${TODAY}
        AND dp.status = 'confirmed'
    )
  )`;

  if (filters.q) {
    values.push(`%${filters.q.replace(/[\%_]/g, '\\$&')}%`);
    where += ` AND (u.full_name ILIKE $1 OR u.member_code ILIKE $1 OR u.email ILIKE $1 OR u.phone ILIKE $1 OR u.id::text ILIKE $1)`;
  }

  const count = await query(`SELECT COUNT(*)::int AS total FROM users u WHERE ${where}`, values);
  values.push(filters.limit, (filters.page - 1) * filters.limit);

  const result = await query(`
     SELECT u.id, u.member_code, u.full_name AS name, u.is_active,
            COALESCE(m.effective_status, d.effective_status, 'inactive') AS membership_status,
            COALESCE(m.plan_name, d.plan_name) AS plan_name,
            COALESCE(to_char(m.end_date, 'YYYY-MM-DD'), to_char(d.end_date, 'YYYY-MM-DD')) AS end_date,
            EXISTS (SELECT 1 FROM attendance a WHERE a.user_id = u.id AND a.attendance_date = ${TODAY}) AS checked_in_today,
            (
              u.is_active AND (
                COALESCE(m.effective_status = 'active', FALSE) OR d.has_day_pass
              )
              AND NOT EXISTS (SELECT 1 FROM attendance a WHERE a.user_id = u.id AND a.attendance_date = ${TODAY})
            ) AS can_check_in
     FROM users u
     LEFT JOIN LATERAL (
       SELECT p.name AS plan_name, s.end_date,
              CASE
                WHEN s.status = 'active' AND ${TODAY} BETWEEN s.start_date AND s.end_date THEN 'active'
                WHEN s.status = 'expired' OR (s.status = 'active' AND ${TODAY} > s.end_date) THEN 'expired'
                ELSE 'inactive'
              END AS effective_status
       FROM subscriptions s JOIN membership_plans p ON p.id = s.plan_id
       WHERE s.user_id = u.id AND ${PAID_ACTIVE_MEMBERSHIP}
       ORDER BY (s.status = 'active' AND ${TODAY} BETWEEN s.start_date AND s.end_date) DESC,
                s.end_date DESC, s.created_at DESC, s.id
       LIMIT 1
     ) m ON TRUE
     LEFT JOIN LATERAL (
       SELECT TRUE AS has_day_pass,
              dp.day AS end_date,
              'Day Pass' AS plan_name,
              'inactive' AS effective_status
       FROM day_pass_payments dp
       WHERE dp.member_id = u.id
         AND dp.day = ${TODAY}
         AND dp.status = 'confirmed'
       LIMIT 1
     ) d ON TRUE
     WHERE ${where}
     ORDER BY lower(u.full_name), u.id LIMIT $${values.length - 1} OFFSET $${values.length}`, values);

  return { items: result.rows, pagination: { page: filters.page, limit: filters.limit, total: count.rows[0].total } };
}

export function listAttendance(filters, requester) {
  const { date, from, to, q } = filters;
  const userId = requester.role === 'member' ? requester.id : filters.user_id;
  const criteria = {};
  if (userId) criteria.user_id = userId;
  if (date || from || to) {
    const range = {};
    if (date) range[Op.eq] = date;
    if (from) range[Op.gte] = from;
    if (to) range[Op.lte] = to;
    criteria.attendance_date = range;
  }
  if (q) {
    const match = { [Op.iLike]: `%${q}%` };
    criteria[Op.or] = [
      { '$member.full_name$': match },
      where(cast(col('Attendance.attendance_date'), 'text'), match)
    ];
  }
  return findPage(Attendance, filters, {
    ...attendanceOptions, where: criteria, order: [['check_in_at', 'DESC'], ['id', 'ASC']]
  });
}

export async function getAttendance(id, requester) {
  const row = await Attendance.findByPk(id, { ...attendanceOptions, raw: true });
  if (!row) throw error('Catatan absensi tidak ditemukan.', 404);
  if (requester.role !== 'admin' && requester.id !== row.user_id) throw error('Anda tidak berhak mengakses catatan absensi ini.', 403);
  return row;
}

export async function correctAttendance(id, data, updatedBy) {
  const changes = { updated_by: updatedBy };
  if (data.check_in_at !== undefined) {
    const instant = new Date(data.check_in_at);
    changes.check_in_at = instant;
    changes.attendance_date = instant.toLocaleDateString('sv-SE', { timeZone: 'Asia/Jakarta' });
  }
  if (data.status !== undefined) changes.status = data.status;
  const [count] = await Attendance.update(changes, { where: { id } });
  if (!count) throw error('Catatan absensi tidak ditemukan.', 404);
  return getAttendance(id, { role: 'admin', id: updatedBy });
}

export async function deleteAttendance(id) {
  const count = await Attendance.destroy({ where: { id } });
  if (!count) throw error('Catatan absensi tidak ditemukan.', 404);
  return { id, confirmation: 'Catatan absensi yang salah telah dihapus.' };
}
