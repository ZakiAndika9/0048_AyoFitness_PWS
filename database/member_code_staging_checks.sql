-- READ-ONLY checks after migration008 on approved staging (or approved production verification).
SELECT role, count(*) AS accounts, count(member_code) AS codes FROM public.users GROUP BY role;
SELECT member_code, count(*) FROM public.users WHERE member_code IS NOT NULL GROUP BY member_code HAVING count(*) > 1;
SELECT id FROM public.users WHERE (role = 'member' AND member_code IS NULL) OR (role = 'admin' AND member_code IS NOT NULL);
SELECT u.id FROM public.users u LEFT JOIN public.member_code_allocations a
ON a.user_id = u.id AND a.member_code = u.member_code WHERE u.role = 'member' AND a.user_id IS NULL;
SELECT last_value, is_called FROM public.member_code_seq;
-- All anomaly queries above must return zero rows.
-- Separate authorized disposable staging exercise (not executed automatically):
-- 1. Register two actual test members with equal names and distinct emails; inspect distinct AF codes.
-- 2. Register >=20 test accounts concurrently over HTTP; verify UNIQUE and all non-null codes.
-- 3. Update/renew/cancel/reactivate membership and account; original code must remain unchanged.
-- 4. Attempt PUT member_code through public/admin API: 400. SQL UPDATE code/role/id: 23514.
-- 5. Hard-delete unused staging member; new account receives different code; ledger retains old row.
-- 6. Create admin via supported seed; code stays NULL and sequence not consumed for admin.
-- 7. On disposable database only, advance sequence above 999999, insert member, verify AF-1000000
--    or larger without truncation; never reset sequence on existing/live data.
