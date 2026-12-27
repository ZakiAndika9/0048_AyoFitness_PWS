BEGIN;

CREATE TABLE day_pass_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  day DATE NOT NULL,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
  payment_method payment_method NOT NULL,
  transaction_code VARCHAR(32) NOT NULL UNIQUE,
  status sale_status NOT NULL DEFAULT 'confirmed',
  cancelled_at TIMESTAMPTZ,
  cancellation_reason TEXT,
  recorded_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT day_pass_payments_cancellation_consistency CHECK (
    (status = 'confirmed' AND cancelled_at IS NULL AND cancellation_reason IS NULL) OR
    (status = 'cancelled' AND cancelled_at IS NOT NULL AND char_length(trim(cancellation_reason)) > 0)
  )
);

CREATE INDEX idx_day_pass_payments_member_day ON day_pass_payments (member_id, day);
CREATE INDEX idx_day_pass_payments_day ON day_pass_payments (day);
CREATE INDEX idx_day_pass_payments_status_created ON day_pass_payments (status, created_at DESC);

-- Enforce max 1 confirmed day pass per member per day.
CREATE UNIQUE INDEX idx_day_pass_payments_unique_confirmed
  ON day_pass_payments (member_id, day)
  WHERE status = 'confirmed';

COMMIT;
