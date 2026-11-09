// Creates every table in the app's local database the first time it runs.
// Safe to run on every start: all statements use IF NOT EXISTS.
//
// KEEP IN SYNC with src/db/schema.ts. When you add a table or column there, add it here too
// (use `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` for columns so existing installs upgrade).

export const BOOTSTRAP_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id             serial PRIMARY KEY,
  email          text NOT NULL UNIQUE,
  name           text NOT NULL,
  password_hash  text NOT NULL,
  recovery_hash  text NOT NULL DEFAULT '',
  email_verified boolean NOT NULL DEFAULT false,
  created_at     timestamp NOT NULL DEFAULT now()
);
-- accounts created by an earlier version of the app
ALTER TABLE users ADD COLUMN IF NOT EXISTS recovery_hash text NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS auth_tokens (
  id          serial PRIMARY KEY,
  user_id     integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose     text NOT NULL,
  token_hash  text NOT NULL UNIQUE,
  expires_at  timestamptz NOT NULL,
  created_at  timestamp NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS auth_tokens_user_idx ON auth_tokens(user_id);

CREATE TABLE IF NOT EXISTS rate_limits (
  key          text PRIMARY KEY,
  count        integer NOT NULL DEFAULT 0,
  window_start timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS incidents (
  id                serial PRIMARY KEY,
  user_id           integer REFERENCES users(id) ON DELETE CASCADE,
  title             text NOT NULL,
  description       text NOT NULL DEFAULT '',
  severity          text NOT NULL DEFAULT 'medium',
  status            text NOT NULL DEFAULT 'open',
  category          text NOT NULL DEFAULT 'other',
  affected_assets   text NOT NULL DEFAULT '',
  mitre_techniques  jsonb NOT NULL DEFAULT '[]'::jsonb,
  assigned_to       text NOT NULL DEFAULT 'Unassigned',
  reported_by       text NOT NULL DEFAULT 'SOC Analyst',
  source            text NOT NULL DEFAULT 'manual',
  created_at        timestamp NOT NULL DEFAULT now(),
  updated_at        timestamp NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS incidents_user_idx ON incidents(user_id);

CREATE TABLE IF NOT EXISTS incident_events (
  id          serial PRIMARY KEY,
  incident_id integer NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
  author      text NOT NULL DEFAULT 'SOC Analyst',
  message     text NOT NULL,
  created_at  timestamp NOT NULL DEFAULT now()
);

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

CREATE TABLE IF NOT EXISTS scans (
  id            serial PRIMARY KEY,
  user_id       integer REFERENCES users(id) ON DELETE CASCADE,
  customer_id   integer REFERENCES customers(id) ON DELETE SET NULL,
  target        text NOT NULL,
  scan_type     text NOT NULL DEFAULT 'full',
  status        text NOT NULL DEFAULT 'queued',
  risk_score    integer NOT NULL DEFAULT 0,
  summary       text NOT NULL DEFAULT '',
  results       jsonb NOT NULL DEFAULT '{}'::jsonb,
  authorized_by text NOT NULL DEFAULT 'unknown',
  created_at    timestamp NOT NULL DEFAULT now(),
  completed_at  timestamp
);
CREATE INDEX IF NOT EXISTS scans_user_idx ON scans(user_id);
CREATE INDEX IF NOT EXISTS scans_customer_idx ON scans(customer_id);

CREATE TABLE IF NOT EXISTS threat_intel (
  id               serial PRIMARY KEY,
  user_id          integer REFERENCES users(id) ON DELETE CASCADE,
  indicator        text NOT NULL,
  indicator_type   text NOT NULL DEFAULT 'ip',
  threat_type      text NOT NULL DEFAULT 'malware',
  severity         text NOT NULL DEFAULT 'medium',
  confidence       integer NOT NULL DEFAULT 50,
  source           text NOT NULL DEFAULT 'internal',
  description      text NOT NULL DEFAULT '',
  mitre_techniques jsonb NOT NULL DEFAULT '[]'::jsonb,
  first_seen       timestamp NOT NULL DEFAULT now(),
  last_seen        timestamp NOT NULL DEFAULT now(),
  active           boolean NOT NULL DEFAULT true
);
CREATE INDEX IF NOT EXISTS threat_intel_user_idx ON threat_intel(user_id);

CREATE TABLE IF NOT EXISTS siem_integrations (
  id           serial PRIMARY KEY,
  user_id      integer REFERENCES users(id) ON DELETE CASCADE,
  name         text NOT NULL,
  platform     text NOT NULL DEFAULT 'splunk',
  endpoint_url text NOT NULL DEFAULT '',
  api_key      text NOT NULL DEFAULT '',
  status       text NOT NULL DEFAULT 'disconnected',
  last_sync_at timestamp,
  created_at   timestamp NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS siem_integrations_user_idx ON siem_integrations(user_id);

CREATE TABLE IF NOT EXISTS siem_alerts (
  id              serial PRIMARY KEY,
  user_id         integer REFERENCES users(id) ON DELETE CASCADE,
  integration_id  integer REFERENCES siem_integrations(id) ON DELETE SET NULL,
  alert_name      text NOT NULL,
  severity        text NOT NULL DEFAULT 'medium',
  source_ip       text NOT NULL DEFAULT '',
  dest_ip         text NOT NULL DEFAULT '',
  rule_name       text NOT NULL DEFAULT '',
  mitre_technique text NOT NULL DEFAULT '',
  raw_event       jsonb NOT NULL DEFAULT '{}'::jsonb,
  received_at     timestamp NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS siem_alerts_user_idx ON siem_alerts(user_id);

CREATE TABLE IF NOT EXISTS assets (
  id           serial PRIMARY KEY,
  user_id      integer REFERENCES users(id) ON DELETE CASCADE,
  name         text NOT NULL,
  type         text NOT NULL DEFAULT 'domain',
  value        text NOT NULL,
  owner        text NOT NULL DEFAULT '',
  criticality  text NOT NULL DEFAULT 'medium',
  last_scan_id integer,
  created_at   timestamp NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS assets_user_idx ON assets(user_id);
`;
