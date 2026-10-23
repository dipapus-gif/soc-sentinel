CREATE TABLE "assets" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"type" text DEFAULT 'domain' NOT NULL,
	"value" text NOT NULL,
	"owner" text DEFAULT '' NOT NULL,
	"criticality" text DEFAULT 'medium' NOT NULL,
	"last_scan_id" integer,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "incident_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"incident_id" integer NOT NULL,
	"author" text DEFAULT 'SOC Analyst' NOT NULL,
	"message" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "incidents" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"severity" text DEFAULT 'medium' NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"category" text DEFAULT 'other' NOT NULL,
	"affected_assets" text DEFAULT '' NOT NULL,
	"mitre_techniques" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"assigned_to" text DEFAULT 'Unassigned' NOT NULL,
	"reported_by" text DEFAULT 'SOC Analyst' NOT NULL,
	"source" text DEFAULT 'manual' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "scans" (
	"id" serial PRIMARY KEY NOT NULL,
	"target" text NOT NULL,
	"scan_type" text DEFAULT 'full' NOT NULL,
	"status" text DEFAULT 'queued' NOT NULL,
	"risk_score" integer DEFAULT 0 NOT NULL,
	"summary" text DEFAULT '' NOT NULL,
	"results" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"authorized_by" text DEFAULT 'unknown' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"completed_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "siem_alerts" (
	"id" serial PRIMARY KEY NOT NULL,
	"integration_id" integer,
	"alert_name" text NOT NULL,
	"severity" text DEFAULT 'medium' NOT NULL,
	"source_ip" text DEFAULT '' NOT NULL,
	"dest_ip" text DEFAULT '' NOT NULL,
	"rule_name" text DEFAULT '' NOT NULL,
	"mitre_technique" text DEFAULT '' NOT NULL,
	"raw_event" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"received_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "siem_integrations" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"platform" text DEFAULT 'splunk' NOT NULL,
	"endpoint_url" text DEFAULT '' NOT NULL,
	"api_key" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'disconnected' NOT NULL,
	"last_sync_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "threat_intel" (
	"id" serial PRIMARY KEY NOT NULL,
	"indicator" text NOT NULL,
	"indicator_type" text DEFAULT 'ip' NOT NULL,
	"threat_type" text DEFAULT 'malware' NOT NULL,
	"severity" text DEFAULT 'medium' NOT NULL,
	"confidence" integer DEFAULT 50 NOT NULL,
	"source" text DEFAULT 'internal' NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"mitre_techniques" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"first_seen" timestamp DEFAULT now() NOT NULL,
	"last_seen" timestamp DEFAULT now() NOT NULL,
	"active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
ALTER TABLE "incident_events" ADD CONSTRAINT "incident_events_incident_id_incidents_id_fk" FOREIGN KEY ("incident_id") REFERENCES "public"."incidents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "siem_alerts" ADD CONSTRAINT "siem_alerts_integration_id_siem_integrations_id_fk" FOREIGN KEY ("integration_id") REFERENCES "public"."siem_integrations"("id") ON DELETE set null ON UPDATE no action;