import path from "node:path";
import { drizzle as drizzlePg, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { PGlite } from "@electric-sql/pglite";
import { Pool } from "pg";
import { BOOTSTRAP_SQL } from "./bootstrap";

// Two ways to run:
//  - Hosted (Netlify etc.): DATABASE_URL points at a Postgres server (Neon, Supabase, ...).
//  - Desktop app: no DATABASE_URL. The data lives in a local, embedded Postgres (PGlite) inside the
//    folder named by SOC_DATA_DIR on the user's own computer. Nothing leaves the machine.

const globalForDb = globalThis as typeof globalThis & {
  __socDb?: NodePgDatabase;
  __socPglite?: PGlite;
};

function createDb(): NodePgDatabase {
  const databaseUrl = process.env.DATABASE_URL;

  if (databaseUrl) {
    const pool = new Pool({
      connectionString: databaseUrl,
      max: 3, // serverless: keep per-instance connections small
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 5000,
    });
    return drizzlePg(pool);
  }

  const dataDir = process.env.SOC_DATA_DIR;
  if (process.env.SOC_DESKTOP !== "1" || !dataDir) {
    throw new Error("DATABASE_URL is required (or run the desktop app, which sets SOC_DATA_DIR itself).");
  }

  const pglite = new PGlite(path.join(dataDir, "pgdata"));
  globalForDb.__socPglite = pglite;
  // PGlite runs one statement at a time in the order received, so every later query waits for this.
  pglite.exec(BOOTSTRAP_SQL).catch((err) => {
    console.error("Could not prepare the local database:", err);
  });
  // PGlite and node-postgres expose the same query API to drizzle, so the rest of the app is unchanged.
  return drizzlePglite(pglite) as unknown as NodePgDatabase;
}

function getDb(): NodePgDatabase {
  // Cache on globalThis in every environment: PGlite allows only ONE open handle per data folder, and Next.js
  // can load this module more than once (separate route bundles), which would otherwise open the folder twice.
  return globalForDb.__socDb ?? (globalForDb.__socDb = createDb());
}

// Connect on first use rather than on import, so `next build` (which loads every route) never opens the database.
export const db: NodePgDatabase = new Proxy({} as NodePgDatabase, {
  get(_target, prop) {
    const real = getDb();
    const value = Reflect.get(real, prop, real);
    return typeof value === "function" ? value.bind(real) : value;
  },
});
