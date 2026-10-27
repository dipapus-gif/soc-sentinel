import path from "node:path";
import { drizzle, type PgliteDatabase } from "drizzle-orm/pglite";
import { PGlite } from "@electric-sql/pglite";
import { BOOTSTRAP_SQL } from "./bootstrap";

// SOC Sentinel is a desktop app: all data lives in a local, embedded Postgres (PGlite) inside the folder
// named by SOC_DATA_DIR, which the desktop shell sets to a folder in the user's own profile.
// Nothing is sent anywhere.

const globalForDb = globalThis as typeof globalThis & {
  __socDb?: PgliteDatabase;
};

function createDb(): PgliteDatabase {
  const dataDir = process.env.SOC_DATA_DIR;
  if (!dataDir) {
    throw new Error("SOC_DATA_DIR is not set. Start the app with `npm run desktop:start` (or `npm run dev`).");
  }

  const pglite = new PGlite(path.join(dataDir, "pgdata"));
  // PGlite runs one statement at a time in the order received, so every later query waits for this.
  pglite.exec(BOOTSTRAP_SQL).catch((err) => {
    console.error("Could not prepare the local database:", err);
  });
  return drizzle(pglite);
}

function getDb(): PgliteDatabase {
  // Cache on globalThis in every environment: PGlite allows only ONE open handle per data folder, and Next.js
  // can load this module more than once (separate route bundles), which would otherwise open the folder twice.
  return globalForDb.__socDb ?? (globalForDb.__socDb = createDb());
}

// Connect on first use rather than on import, so `next build` (which loads every route) never opens the database.
export const db: PgliteDatabase = new Proxy({} as PgliteDatabase, {
  get(_target, prop) {
    const real = getDb();
    const value = Reflect.get(real, prop, real);
    return typeof value === "function" ? value.bind(real) : value;
  },
});
