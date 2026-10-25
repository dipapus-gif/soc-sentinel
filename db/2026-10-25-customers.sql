-- SOC Sentinel: customers + link scans to customers
-- Run this ONCE in the Neon SQL Editor BEFORE the new version goes live.
-- (The updated scanner pages select scans.customer_id, so they error until this has run.)
-- Safe to re-run: every statement uses IF NOT EXISTS.
-- Equivalent to `npm run db:push` against the new src/db/schema.ts.

BEGIN;

CREATE TABLE IF NOT EXISTS customers (
  id            serial PRIMARY KEY,
  user_id       integer REFERENCES users(id) ON DELETE CASCADE,
  name          text NOT NULL,
  domain        text NOT NULL DEFAULT '',
  contact_name  text NOT NULL DEFAULT '',
  contact_email text NOT NULL DEFAULT '',
  industry      text NOT NULL DEFAULT '',
  status        text NOT NULL DEFAULT 'active',
  notes         text NOT NULL DEFAULT '',
  created_at    timestamp NOT NULL DEFAULT now(),
  updated_at    timestamp NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS customers_user_idx ON customers(user_id);

ALTER TABLE scans ADD COLUMN IF NOT EXISTS customer_id integer REFERENCES customers(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS scans_customer_idx ON scans(customer_id);

COMMIT;
