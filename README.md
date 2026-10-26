# SOC Sentinel

SOC Sentinel runs as a **desktop app** that each user installs and runs on their own computer. There is no website to
host: the app starts a private server on `127.0.0.1` (this computer only), keeps all data in a local database inside
your user profile, and shows the dashboard in its own window. You can still deploy it as a website (see "Hosted
version" below), but the desktop app is the default way to use it.

## Desktop app

### Get the installers
On GitHub open **Actions > Build desktop installers > Run workflow**. When it finishes, download the installer for your
system from the run page (Windows `.exe`, macOS `.dmg`, Linux `.AppImage` / `.deb`). The installers are
**self-contained**: users do not need Node.js, npm, a database or an internet hosting account.

### About the "unknown publisher" warnings
Windows SmartScreen and macOS Gatekeeper warn about any app that is not **code-signed** with a certificate bought from
a certificate authority (Windows: roughly $100-400/year, or Azure Trusted Signing; macOS: Apple Developer Program,
$99/year). No code change can remove that. Until you have one, users click **More info > Run anyway** (Windows) or
right-click the app > **Open** (macOS). Once you have a certificate, add the repository secrets `CSC_LINK` (the
certificate file as base64 text) and `CSC_KEY_PASSWORD`; the workflow then signs the installers automatically.
macOS also needs notarization to be fully warning-free (extra Apple credentials in the workflow).
The app itself triggers no firewall prompt, because its server listens on this computer only.

### Build it yourself
```
npm install          # once; also refreshes package-lock.json for the new desktop packages
npm run desktop:build   # builds the local server (.next/standalone)
npm run desktop:start   # opens the app in a window (for trying it out)
npm run desktop:pack    # creates the installer in dist-desktop/
```
Needs Node.js 22.

### First run
Open the app and create your account on the sign-up screen (the account lives only on this computer).

### Settings
**File > Settings** opens `config.json`. Fill in what you want, save, then **File > Restart**:
- `VT_API_KEY`: free key from virustotal.com (profile > API key) to turn on VirusTotal scans.
- `OPENAI_API_KEY` / `OPENAI_MODEL`: optional, upgrades the AI co-pilot.

### Where your data is
In the app-data folder (**File > Open data folder**): Windows `%APPDATA%\SOC Sentinel`, macOS
`~/Library/Application Support/SOC Sentinel`, Linux `~/.config/SOC Sentinel`. It holds the database (`data/pgdata`), the
random signing key (`secret.key`) and `config.json`. Back up the whole folder to move to another computer. Deleting
`secret.key` signs you out and makes saved SIEM tokens unreadable.

### Security notes
- The server listens on `127.0.0.1` only and rejects requests for any other host name.
- The app still has a login, so other people using the same computer cannot open your data from the browser.
- The app makes outbound requests only for the things you ask for: scans, VirusTotal lookups, SIEM tests and the optional AI co-pilot.

# Hosted version (optional): deploy to Netlify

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
