# SOC Sentinel: deploy to Netlify

## What changed from the original zip
- **User accounts.** People sign up at `/signup` with email + password and sign in at `/login`. Passwords are hashed with scrypt; sessions are signed, HTTP-only cookies (7 days).
- `src/proxy.ts`: sign-in gate on `/dashboard` and every `/api/*` route (the landing page, `/login`, `/signup`, `/api/health` and `/api/auth/*` stay public) plus a cross-site request check on API writes.
- **Private data.** Every scan, incident, note, threat indicator, SIEM connection and alert has an owner (`user_id`). Every page and API route filters on it, so users only see their own records.
- **Rate limits** (stored in Postgres): sign-in attempts, sign-ups, scans (20/hour), co-pilot (40/hour), and SIEM tests.
- **SIEM tokens are encrypted** (AES-256-GCM) before they are saved, and the browser only ever sees a masked value.
- `src/lib/netguard.ts`: scans and "test connection" refuse localhost, private IPs and cloud-metadata addresses.
- Scanner timeouts shortened and parallelised so a scan finishes inside Netlify's default function limit (about 10 seconds).
- Missing hero image replaced with a gradient.
- "Pull Latest Feed" now says **Generate Sample Indicators** and labels every row as simulated. It creates random data, not real threat intelligence.
- `drizzle.config.ts` reads `DATABASE_URL`; `.gitignore` keeps `.env` out of GitHub.

## Steps
1. **Database.** Create a free project at neon.tech and copy the connection string (starts with `postgresql://`).
2. **Create tables (once, from your computer).**
   - Copy `.env.example` to `.env` and paste the string after `DATABASE_URL=`.
   - Run `npm install`, then `npm run db:push`.
3. **GitHub.** Create a new private repository and upload the project files (not `node_modules`, not `.env`).
4. **Netlify.** Add new site, Import an existing project, choose the repository. Before deploying, add environment variables:
   - `DATABASE_URL` = your Neon string
   - `AUTH_SECRET` = 32+ random characters (mark it as a secret value)
   - Optional: `SIGNUP_ENABLED=false` to close sign-ups, `OPENAI_API_KEY` for a full LLM co-pilot
5. **Deploy**, then open the site. `/dashboard` redirects to `/login`; create your account at `/signup`.

**Upgrading an existing database:** run `db/2026-10-24-user-accounts.sql` in the Neon SQL Editor before deploying this version.
If you already have accounts, also run `db/2026-10-25-customers.sql` (adds the `customers` table and `scans.customer_id`) **before** deploying the Customers update, otherwise the scanner pages will error until it has run.

## Customers
- **Customers** (sidebar) lists your clients with scan count, highest risk score and how many VirusTotal engines flagged them.
- Open a customer to see every scan run for them (risk score, VirusTotal verdict, status), edit their details, or start a new scan already linked to them. Their domain is prefilled as the target.
- The scanner's history also shows the customer and the VirusTotal verdict for each scan. The **Customer** picker on the scan form is optional.
- Deleting a customer keeps their scans; they just become unassigned.
- Customer data lives in your Postgres database and is private to the account that created it.

## VirusTotal scanning
Add `VT_API_KEY` (free key from virustotal.com > your profile > API key) under Netlify environment variables and redeploy.
- Scanner > scan type **VirusTotal only** accepts a URL, domain, IP address or file hash (MD5/SHA-1/SHA-256) and shows the
  same multi-engine verdict, per-vendor table, categories and details as virustotal.com, with Reanalyze and a link to the full report.
- **Full** scans also include a VirusTotal lookup when the key is set, and it feeds the risk score.
- The key stays on the server. Free keys allow 4 lookups/minute and 500/day. Submitting a URL makes it visible to VirusTotal.
- File upload is not supported (Netlify functions cap request size); look files up by hash instead.

## Know before going public
- Scanning third-party sites without permission can be illegal. Only scan what you own or are authorised to test.
- Accounts do not yet have email verification or password reset (this needs an email service). Use `SIGNUP_ENABLED=false` if you do not want strangers creating accounts.
- Changing `AUTH_SECRET` signs everyone out and makes saved SIEM tokens unreadable (users re-enter them).
- The threat feed and SIEM alerts are simulated sample data.
