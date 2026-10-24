-- SOC Sentinel: user accounts + per-user data
-- Run this ONCE in the Neon SQL Editor BEFORE deploying the feature/user-accounts branch.
-- Safe to re-run: every statement uses IF NOT EXISTS.
-- (Equivalent to `npm run db:push` against the new src/db/schema.ts.)

BEGIN;

CREATE TABLE IF NOT EXISTS users (
  id            serial PRIMARY KEY,
  email         text NOT NULL UNIQUE,
  name          text NOT NULL,
  password_hash text NOT NULL,
  created_at    timestamp NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS rate_limits (
  key          text PRIMARY KEY,
  count        integer NOT NULL DEFAULT 0,
  window_start timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE incidents         ADD COLUMN IF NOT EXISTS user_id integer REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE scans             ADD COLUMN IF NOT EXISTS user_id integer REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE threat_intel      ADD COLUMN IF NOT EXISTS user_id integer REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE siem_integrations ADD COLUMN IF NOT EXISTS user_id integer REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE siem_alerts       ADD COLUMN IF NOT EXISTS user_id integer REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE assets            ADD COLUMN IF NOT EXISTS user_id integer REFERENCES users(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS incidents_user_idx         ON incidents(user_id);
CREATE INDEX IF NOT EXISTS scans_user_idx             ON scans(user_id);
CREATE INDEX IF NOT EXISTS threat_intel_user_idx      ON threat_intel(user_id);
CREATE INDEX IF NOT EXISTS siem_integrations_user_idx ON siem_integrations(user_id);
CREATE INDEX IF NOT EXISTS siem_alerts_user_idx       ON siem_alerts(user_id);
CREATE INDEX IF NOT EXISTS assets_user_idx            ON assets(user_id);

COMMIT;

-- ---------------------------------------------------------------------------
-- OLD DATA: rows created before accounts existed have user_id = NULL, so nobody
-- can see them. Pick ONE of these after you have created your own account:
--
-- (a) Keep them as yours (replace the email with the one you signed up with):
--   UPDATE incidents         SET user_id = (SELECT id FROM users WHERE email = 'you@example.com') WHERE user_id IS NULL;
--   UPDATE scans             SET user_id = (SELECT id FROM users WHERE email = 'you@example.com') WHERE user_id IS NULL;
--   UPDATE threat_intel      SET user_id = (SELECT id FROM users WHERE email = 'you@example.com') WHERE user_id IS NULL;
--   UPDATE siem_integrations SET user_id = (SELECT id FROM users WHERE email = 'you@example.com') WHERE user_id IS NULL;
--   UPDATE siem_alerts       SET user_id = (SELECT id FROM users WHERE email = 'you@example.com') WHERE user_id IS NULL;
--   UPDATE assets            SET user_id = (SELECT id FROM users WHERE email = 'you@example.com') WHERE user_id IS NULL;
--
-- (b) Delete them (recommended: the old scans include other people's targets):
--   DELETE FROM incidents WHERE user_id IS NULL;
--   DELETE FROM scans WHERE user_id IS NULL;
--   DELETE FROM threat_intel WHERE user_id IS NULL;
--   DELETE FROM siem_integrations WHERE user_id IS NULL;
--   DELETE FROM siem_alerts WHERE user_id IS NULL;
--   DELETE FROM assets WHERE user_id IS NULL;
--
-- Old SIEM tokens saved before encryption are plain text. Option (b) removes them.
