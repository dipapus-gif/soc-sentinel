# SOC Sentinel: deploy to Netlify

## What changed from the original zip
- `src/proxy.ts`: password gate on `/dashboard` and every `/api/*` route (the landing page and `/api/health` stay public). If `DASHBOARD_PASSWORD` is missing, the dashboard stays locked.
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
   - `DASHBOARD_PASSWORD` = 12+ characters
   - `DASHBOARD_USER` = dipapus (or your choice)
5. **Deploy**, then open the site. `/dashboard` should ask for the username and password.

## Know before going public
- Scanning third-party sites without permission can be illegal. Only scan what you own or are authorised to test.
- One shared login protects everything. For a team, add real accounts (for example Auth.js) before inviting others.
- SIEM API keys are stored as plain text in the database. Use a restricted key, or encrypt before storing.
