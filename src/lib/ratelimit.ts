import { sql } from "drizzle-orm";
import { db } from "@/db";

// Fixed-window rate limiter stored in Postgres, so it works across serverless
// instances. One row per key (for example "login:1.2.3.4" or "scan:42").

export type RateLimitResult = { ok: boolean; retryAfterSeconds: number };

export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<RateLimitResult> {
  const result = await db.execute(sql`
    INSERT INTO rate_limits (key, count, window_start)
    VALUES (${key}, 1, now())
    ON CONFLICT (key) DO UPDATE SET
      count = CASE
        WHEN rate_limits.window_start < now() - make_interval(secs => ${windowSeconds}::double precision)
        THEN 1 ELSE rate_limits.count + 1 END,
      window_start = CASE
        WHEN rate_limits.window_start < now() - make_interval(secs => ${windowSeconds}::double precision)
        THEN now() ELSE rate_limits.window_start END
    RETURNING count,
      EXTRACT(EPOCH FROM (window_start + make_interval(secs => ${windowSeconds}::double precision) - now())) AS retry
  `);
  const row = result.rows[0] as { count: number; retry: string | number } | undefined;
  const count = Number(row?.count ?? 1);
  const retry = Math.max(1, Math.ceil(Number(row?.retry ?? windowSeconds)));

  // Housekeeping: now and then, drop counters that expired long ago.
  if (Math.random() < 0.02) {
    await db.execute(sql`DELETE FROM rate_limits WHERE window_start < now() - interval '1 day'`).catch(() => {});
  }
  return { ok: count <= limit, retryAfterSeconds: retry };
}

export function tooManyRequests(r: RateLimitResult, what = "requests") {
  return Response.json(
    { error: `Too many ${what}. Try again in ${Math.ceil(r.retryAfterSeconds / 60)} minute(s).` },
    { status: 429, headers: { "Retry-After": String(r.retryAfterSeconds) } }
  );
}
