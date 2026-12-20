-- Existing databases only. Manual deployment after documented backup/preflight.
-- New databases use schema.sql instead. Do not run both for the same database.
BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE users ADD COLUMN auth_version INTEGER NOT NULL DEFAULT 0 CHECK (auth_version >= 0);
-- Invalidate persisted legacy refresh tokens as well as rejecting legacy JWTs in code.
UPDATE refresh_tokens SET revoked_at = COALESCE(revoked_at, now());
COMMIT;
