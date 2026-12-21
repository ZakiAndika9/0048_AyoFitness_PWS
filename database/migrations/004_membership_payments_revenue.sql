-- Manual only. Do not run schema.sql against an existing database.
-- 1. Take pg_dump backup of staging; verify restore into disposable database.
-- 2. Run preflight SELECT below separately and review output.
-- 3. Schedule a write pause, then execute transaction on staging, run tests.
-- 4. Production requires separate approval and verified backup. No data is deleted here.

-- Preflight: check for existing payment_method column or membership_payments table
-- SELECT column_name FROM information_schema.columns WHERE table_name = 'sales' AND column_name = 'payment_method';
-- SELECT to_regclass('public.membership_payments');

BEGIN;
SET LOCAL lock_timeout = '5s';

-- Payment method type
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'payment_method') THEN
    CREATE TYPE payment_method AS ENUM ('cash', 'qris');
  END IF;
END $$;

-- Add payment_method to sales (POS transactions)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sales' AND column_name = 'payment_method') THEN
    -- Unknown historical method stays NULL, never fabricated as cash.
    ALTER TABLE sales ADD COLUMN payment_method payment_method;
  END IF;
END $$;

-- Membership payments table (activation/renewal payments)
CREATE TABLE IF NOT EXISTS membership_payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    subscription_id UUID NOT NULL REFERENCES subscriptions(id) ON DELETE RESTRICT,
    plan_id UUID NOT NULL REFERENCES membership_plans(id) ON DELETE RESTRICT,
    member_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
    payment_method payment_method NOT NULL,
    transaction_code VARCHAR(32) NOT NULL UNIQUE,
    status sale_status NOT NULL DEFAULT 'confirmed',
    cancelled_at TIMESTAMPTZ,
    cancellation_reason TEXT,
    recorded_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT membership_payments_cancellation_consistency CHECK (
        (status = 'confirmed' AND cancelled_at IS NULL AND cancellation_reason IS NULL) OR
        (status = 'cancelled' AND cancelled_at IS NOT NULL AND char_length(trim(cancellation_reason)) > 0)
    )
);

CREATE INDEX IF NOT EXISTS idx_membership_payments_member ON membership_payments (member_id);
CREATE INDEX IF NOT EXISTS idx_membership_payments_subscription ON membership_payments (subscription_id);
CREATE INDEX IF NOT EXISTS idx_membership_payments_created ON membership_payments (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_membership_payments_status_created ON membership_payments (status, created_at DESC);

COMMIT;

-- Rollback (manual, staging first):
-- BEGIN;
-- ALTER TABLE sales DROP COLUMN IF EXISTS payment_method;
-- DROP TABLE IF EXISTS membership_payments;
-- DROP TYPE IF EXISTS payment_method;
-- COMMIT;
-- Dropping removes payment tracking; it does not restore deleted data.
-- If transaction fails, ROLLBACK before further commands. Restore verified backup if needed.