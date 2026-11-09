import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

// ---------------------------------------------------------------------------
// Users — one row per person who signs up with email + password.
// Every piece of data below belongs to exactly one user (user_id), and every
// query in the app filters on it, so people only ever see their own records.
// ---------------------------------------------------------------------------
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(), // stored lower-cased
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(), // scrypt hash, never the password
  recoveryHash: text("recovery_hash").notNull().default(""), // scrypt hash of the one-time recovery code ("" = none yet)
  emailVerified: boolean("email_verified").notNull().default(false), // only meaningful when email sending is configured
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type User = typeof users.$inferSelect;

// ---------------------------------------------------------------------------
// One-time tokens e-mailed to a user: a link to confirm their address, or to reset
// a forgotten password. Only the SHA-256 hash of the token is stored (same idea as a
// password hash); the raw token lives only in the e-mail link and is deleted on use.
// ---------------------------------------------------------------------------
export const authTokens = pgTable(
  "auth_tokens",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    purpose: text("purpose").notNull(), // 'verify_email' | 'reset_password'
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("auth_tokens_user_idx").on(t.userId)]
);

export type AuthToken = typeof authTokens.$inferSelect;

// Fixed-window counters used to rate limit sign-in, sign-up, scans and the co-pilot.
export const rateLimits = pgTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull().default(0),
  windowStart: timestamp("window_start", { withTimezone: true }).notNull().defaultNow(),
});

// ---------------------------------------------------------------------------
// Incidents — core incident response records
// ---------------------------------------------------------------------------
export const incidents = pgTable(
  "incidents",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    severity: text("severity").notNull().default("medium"), // low | medium | high | critical
    status: text("status").notNull().default("open"), // open | investigating | contained | eradicated | resolved
    category: text("category").notNull().default("other"),
    affectedAssets: text("affected_assets").notNull().default(""),
    mitreTechniques: jsonb("mitre_techniques").$type<string[]>().notNull().default([]),
    assignedTo: text("assigned_to").notNull().default("Unassigned"),
    reportedBy: text("reported_by").notNull().default("SOC Analyst"),
    source: text("source").notNull().default("manual"), // manual | siem | scanner
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [index("incidents_user_idx").on(t.userId)]
);

export type Incident = typeof incidents.$inferSelect;
export type NewIncident = typeof incidents.$inferInsert;

// Timeline / investigation notes attached to an incident (owned through the incident)
export const incidentEvents = pgTable("incident_events", {
  id: serial("id").primaryKey(),
  incidentId: integer("incident_id")
    .notNull()
    .references(() => incidents.id, { onDelete: "cascade" }),
  author: text("author").notNull().default("SOC Analyst"),
  message: text("message").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type IncidentEvent = typeof incidentEvents.$inferSelect;
export type NewIncidentEvent = typeof incidentEvents.$inferInsert;

// ---------------------------------------------------------------------------
// Customers — the clients whose systems you scan and monitor.
// Owned by one user (user_id); scans can be linked to a customer.
// ---------------------------------------------------------------------------
export const customers = pgTable(
  "customers",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    domain: text("domain").notNull().default(""), // primary domain / URL, used to prefill scans
    contactName: text("contact_name").notNull().default(""),
    contactEmail: text("contact_email").notNull().default(""),
    industry: text("industry").notNull().default(""),
    status: text("status").notNull().default("active"), // active | prospect | inactive
    notes: text("notes").notNull().default(""),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [index("customers_user_idx").on(t.userId)]
);

export type Customer = typeof customers.$inferSelect;
export type NewCustomer = typeof customers.$inferInsert;

// ---------------------------------------------------------------------------
// Vulnerability / attack-surface scans
// ---------------------------------------------------------------------------
export const scans = pgTable(
  "scans",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
    customerId: integer("customer_id").references(() => customers.id, { onDelete: "set null" }),
    target: text("target").notNull(),
    scanType: text("scan_type").notNull().default("full"), // network | web | full
    status: text("status").notNull().default("queued"), // queued | running | completed | failed
    riskScore: integer("risk_score").notNull().default(0),
    summary: text("summary").notNull().default(""),
    results: jsonb("results").$type<Record<string, unknown>>().notNull().default({}),
    authorizedBy: text("authorized_by").notNull().default("unknown"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    completedAt: timestamp("completed_at"),
  },
  (t) => [index("scans_user_idx").on(t.userId), index("scans_customer_idx").on(t.customerId)]
);

export type Scan = typeof scans.$inferSelect;
export type NewScan = typeof scans.$inferInsert;

// ---------------------------------------------------------------------------
// Threat intelligence indicators (IOCs)
// ---------------------------------------------------------------------------
export const threatIntel = pgTable(
  "threat_intel",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
    indicator: text("indicator").notNull(),
    indicatorType: text("indicator_type").notNull().default("ip"), // ip | domain | hash | url | email
    threatType: text("threat_type").notNull().default("malware"),
    severity: text("severity").notNull().default("medium"),
    confidence: integer("confidence").notNull().default(50),
    source: text("source").notNull().default("internal"),
    description: text("description").notNull().default(""),
    mitreTechniques: jsonb("mitre_techniques").$type<string[]>().notNull().default([]),
    firstSeen: timestamp("first_seen").notNull().defaultNow(),
    lastSeen: timestamp("last_seen").notNull().defaultNow(),
    active: boolean("active").notNull().default(true),
  },
  (t) => [index("threat_intel_user_idx").on(t.userId)]
);

export type ThreatIntelItem = typeof threatIntel.$inferSelect;
export type NewThreatIntelItem = typeof threatIntel.$inferInsert;

// ---------------------------------------------------------------------------
// SIEM integrations (Splunk / Wazuh / Elastic / Sentinel ...)
// api_key is stored AES-256-GCM encrypted (see src/lib/secrets.ts).
// ---------------------------------------------------------------------------
export const siemIntegrations = pgTable(
  "siem_integrations",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    platform: text("platform").notNull().default("splunk"), // splunk | wazuh | elastic | sentinel | other
    endpointUrl: text("endpoint_url").notNull().default(""),
    apiKey: text("api_key").notNull().default(""),
    status: text("status").notNull().default("disconnected"), // connected | disconnected | error
    lastSyncAt: timestamp("last_sync_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("siem_integrations_user_idx").on(t.userId)]
);

export type SiemIntegration = typeof siemIntegrations.$inferSelect;
export type NewSiemIntegration = typeof siemIntegrations.$inferInsert;

export const siemAlerts = pgTable(
  "siem_alerts",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
    integrationId: integer("integration_id").references(() => siemIntegrations.id, {
      onDelete: "set null",
    }),
    alertName: text("alert_name").notNull(),
    severity: text("severity").notNull().default("medium"),
    sourceIp: text("source_ip").notNull().default(""),
    destIp: text("dest_ip").notNull().default(""),
    ruleName: text("rule_name").notNull().default(""),
    mitreTechnique: text("mitre_technique").notNull().default(""),
    rawEvent: jsonb("raw_event").$type<Record<string, unknown>>().notNull().default({}),
    receivedAt: timestamp("received_at").notNull().defaultNow(),
  },
  (t) => [index("siem_alerts_user_idx").on(t.userId)]
);

export type SiemAlert = typeof siemAlerts.$inferSelect;
export type NewSiemAlert = typeof siemAlerts.$inferInsert;

// ---------------------------------------------------------------------------
// Monitored assets (attack surface inventory)
// ---------------------------------------------------------------------------
export const assets = pgTable(
  "assets",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    type: text("type").notNull().default("domain"), // domain | ip | web-app | cloud | endpoint
    value: text("value").notNull(),
    owner: text("owner").notNull().default(""),
    criticality: text("criticality").notNull().default("medium"),
    lastScanId: integer("last_scan_id"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("assets_user_idx").on(t.userId)]
);

export type Asset = typeof assets.$inferSelect;
export type NewAsset = typeof assets.$inferInsert;
