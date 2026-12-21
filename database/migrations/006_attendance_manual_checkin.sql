-- Optional upgrade for existing installations. Review and run manually before backend deploy.
-- Never run schema.sql against an existing database. No history backfill: unknown stays NULL.
-- Backup first, verify restore in disposable DB, pause writes, then test staging.
-- Preflight: SELECT column_name, data_type FROM information_schema.columns
-- WHERE table_schema = 'public' AND table_name = 'attendance' AND column_name = 'method';
-- If method already exists, review its type and values before applying this file.
BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE attendance ADD COLUMN IF NOT EXISTS method VARCHAR(10);
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'attendance'::regclass AND conname = 'attendance_method_check') THEN
        ALTER TABLE attendance ADD CONSTRAINT attendance_method_check CHECK (method IN ('MANUAL', 'QR')) NOT VALID;
    END IF;
END $$;
ALTER TABLE attendance VALIDATE CONSTRAINT attendance_method_check;
ALTER TABLE attendance ALTER COLUMN attendance_date SET DEFAULT (now() AT TIME ZONE 'Asia/Jakarta')::date;
COMMIT;
