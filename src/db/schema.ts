import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

// ---------------------------------------------------------------------------
// Incidents — core incident response records
// ---------------------------------------------------------------------------
export const incidents = pgTable("incidents", {
  id: serial("id").primaryKey(),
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
});

export type Incident = typeof incidents.$inferSelect;
export type NewIncident = typeof incidents.$inferInsert;

// Timeline / investigation notes attached to an incident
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
// Vulnerability / attack-surface scans
// ---------------------------------------------------------------------------
export const scans = pgTable("scans", {
  id: serial("id").primaryKey(),
  target: text("target").notNull(),
  scanType: text("scan_type").notNull().default("full"), // network | web | full
  status: text("status").notNull().default("queued"), // queued | running | completed | failed
  riskScore: integer("risk_score").notNull().default(0),
  summary: text("summary").notNull().default(""),
  results: jsonb("results").$type<Record<string, unknown>>().notNull().default({}),
  authorizedBy: text("authorized_by").notNull().default("unknown"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  completedAt: timestamp("completed_at"),
});

export type Scan = typeof scans.$inferSelect;
export type NewScan = typeof scans.$inferInsert;

// ---------------------------------------------------------------------------
// Threat intelligence indicators (IOCs)
// ---------------------------------------------------------------------------
export const threatIntel = pgTable("threat_intel", {
  id: serial("id").primaryKey(),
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
});

export type ThreatIntelItem = typeof threatIntel.$inferSelect;
export type NewThreatIntelItem = typeof threatIntel.$inferInsert;

// ---------------------------------------------------------------------------
// SIEM integrations (Splunk / Wazuh / Elastic / Sentinel ...)
// ---------------------------------------------------------------------------
export const siemIntegrations = pgTable("siem_integrations", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  platform: text("platform").notNull().default("splunk"), // splunk | wazuh | elastic | sentinel | other
  endpointUrl: text("endpoint_url").notNull().default(""),
  apiKey: text("api_key").notNull().default(""),
  status: text("status").notNull().default("disconnected"), // connected | disconnected | error
  lastSyncAt: timestamp("last_sync_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type SiemIntegration = typeof siemIntegrations.$inferSelect;
export type NewSiemIntegration = typeof siemIntegrations.$inferInsert;

export const siemAlerts = pgTable("siem_alerts", {
  id: serial("id").primaryKey(),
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
});

export type SiemAlert = typeof siemAlerts.$inferSelect;
export type NewSiemAlert = typeof siemAlerts.$inferInsert;

// ---------------------------------------------------------------------------
// Monitored assets (attack surface inventory)
// ---------------------------------------------------------------------------
export const assets = pgTable("assets", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  type: text("type").notNull().default("domain"), // domain | ip | web-app | cloud | endpoint
  value: text("value").notNull(),
  owner: text("owner").notNull().default(""),
  criticality: text("criticality").notNull().default("medium"),
  lastScanId: integer("last_scan_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type Asset = typeof assets.$inferSelect;
export type NewAsset = typeof assets.$inferInsert;
