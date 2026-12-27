-- Migration 007: Password reset tokens
-- Adds table for one-time 6-digit reset codes with 15 min TTL, 5-attempt throttle, resend cooldown, and consumed tracking.

BEGIN;

CREATE TABLE password_resets (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    code_hash TEXT NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    requested_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
    consumed_at TIMESTAMPTZ
);

CREATE INDEX idx_password_resets_expires ON password_resets(expires_at) WHERE consumed_at IS NULL;

COMMIT;