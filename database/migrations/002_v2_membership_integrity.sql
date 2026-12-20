-- Manual only. Do not run schema.sql against an existing database.
-- 1. Take pg_dump backup of staging; verify restore into disposable database.
-- 2. Run preflight SELECT below separately and review output. Any row blocks migration.
-- 3. Schedule a write pause, then execute transaction on staging, run parallel-overlap tests.
-- 4. Production requires separate approval and verified backup. No data is deleted here.
-- Preflight:
-- SELECT a.id AS first_id, b.id AS second_id, a.user_id
-- FROM subscriptions a JOIN subscriptions b
--   ON a.user_id = b.user_id AND a.id < b.id
-- WHERE a.status = 'active' AND b.status = 'active'
--   AND daterange(a.start_date, a.end_date, '[]') && daterange(b.start_date, b.end_date, '[]');

BEGIN;
CREATE EXTENSION IF NOT EXISTS btree_gist;
LOCK TABLE subscriptions IN SHARE ROW EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM subscriptions a JOIN subscriptions b
      ON a.user_id = b.user_id AND a.id < b.id
    WHERE a.status = 'active' AND b.status = 'active'
      AND daterange(a.start_date, a.end_date, '[]') && daterange(b.start_date, b.end_date, '[]')
  ) THEN
    RAISE EXCEPTION 'Membership overlap detected. Stop and review periods; no automatic correction.';
  END IF;

  -- Skip only known constraint definition. Same name with different semantics must stop.
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'subscriptions'::regclass AND conname = 'subscriptions_no_overlap'
  ) THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint
      WHERE conrelid = 'subscriptions'::regclass AND conname = 'subscriptions_no_overlap'
        AND contype = 'x'
        AND pg_get_constraintdef(oid) = 'EXCLUDE USING gist (user_id WITH =, (daterange(start_date, end_date, ''[]''::text)) WITH &&) WHERE ((status = ''active''::text))'
    ) THEN
      RAISE EXCEPTION 'Existing constraint definition differs. Review pg_get_constraintdef before continuing.';
    END IF;
  ELSE
    ALTER TABLE subscriptions ADD CONSTRAINT subscriptions_no_overlap
      EXCLUDE USING gist (user_id WITH =, (daterange(start_date, end_date, '[]')) WITH &&)
      WHERE (status = 'active');
  END IF;
END $$;
COMMIT;

-- Rollback (manual, staging first):
-- BEGIN;
-- ALTER TABLE subscriptions DROP CONSTRAINT IF EXISTS subscriptions_no_overlap;
-- COMMIT;
-- Dropping protection permits future overlaps; it does not restore deleted data (none deleted).
-- If transaction fails, ROLLBACK before further commands. Restore verified backup if needed.
