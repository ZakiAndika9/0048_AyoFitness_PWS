-- MANUAL ONLY. Backup and verify restore, pause writes, review preflight, stage first.
-- Preflight: duplicates must be reviewed manually; this migration never deletes payment history.
-- SELECT subscription_id, count(*) FROM membership_payments WHERE status = 'confirmed' GROUP BY subscription_id HAVING count(*) > 1;
-- If 004 was previously applied with DEFAULT cash, original payment methods cannot be recovered
-- from sales alone. Review external receipts; do not blanket rewrite cash rows.
BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS price_snapshot NUMERIC(12,2) CHECK (price_snapshot > 0);
ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS idempotency_key UUID;
ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS request_snapshot TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_subscriptions_idempotency ON subscriptions(idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_membership_payments_one_confirmed ON membership_payments(subscription_id) WHERE status = 'confirmed';
ALTER TABLE sales ALTER COLUMN payment_method DROP NOT NULL;
ALTER TABLE sales ALTER COLUMN payment_method DROP DEFAULT;
ALTER TABLE sales ADD COLUMN IF NOT EXISTS idempotency_key UUID;
ALTER TABLE sales ADD COLUMN IF NOT EXISTS request_snapshot TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_sales_idempotency ON sales(idempotency_key) WHERE idempotency_key IS NOT NULL;
-- No subscription/payment backfill. Legacy price snapshots remain NULL.
COMMIT;
-- Rollback requires reviewed application rollback; do not drop historical payment rows.
