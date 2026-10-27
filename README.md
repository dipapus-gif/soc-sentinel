# SOC Sentinel

SOC Sentinel is a **desktop app** for security operations: vulnerability scanning, VirusTotal checks, customer records,
threat intelligence, MITRE ATT&CK mapping, incident reports, SIEM integrations and an AI co-pilot.

It installs and runs entirely on your own computer. There is no website and no cloud service: the app starts a private
server on `127.0.0.1` (this computer only), keeps all data in a local database inside your user profile, and shows the
dashboard in its own window.

## Install

On GitHub open **Actions > Build desktop installers > Run workflow**. When it finishes, download the installer for your
system from the run page (Windows `.exe`, macOS `.dmg` (Apple-silicon Macs), Linux `.AppImage` / `.deb`) and run it. The installers are
**self-contained**: you do not need Node.js, npm, a database or any hosting account.

### About the "unknown publisher" warnings
Windows SmartScreen and macOS Gatekeeper warn about any app that is not **code-signed** with a certificate bought from
a certificate authority (Windows: roughly $100-400/year, or Azure Trusted Signing; macOS: Apple Developer Program,
$99/year). No code change can remove that. Until you have one, click **More info > Run anyway** (Windows) or
right-click the app > **Open** (macOS). Once you have a certificate, add the repository secrets `CSC_LINK` (the
certificate file as base64 text) and `CSC_KEY_PASSWORD`; the workflow then signs the installers automatically.
macOS also needs notarization to be fully warning-free (extra Apple credentials in the workflow).
The app itself triggers no firewall prompt, because its server listens on this computer only.

## Android app (phone companion)
The Android app is a small window onto your desktop SOC Sentinel; your data and scans stay on the computer.
1. On GitHub open **Actions > Build Android app > Run workflow**, download `soc-sentinel-android`, unzip, and install `soc-sentinel.apk` on the phone (allow "install unknown apps" when asked).
2. On the computer, tick **File > Phone access (Android app)** (the app restarts), then **File > Show phone address...**.
3. Phone on the same Wi-Fi: type that address (like `http://192.168.1.20:47800`) into the Android app and sign in.
The computer must be on with SOC Sentinel running. Phone access is plain HTTP on your local network only, so use it on a network you trust; on Windows choose **Private networks** in the firewall prompt. Turn it off in the same menu. iOS is not built yet (it needs a paid Apple developer account).

## First run
Open the app and create your account on the sign-up screen. The account lives only on this computer.
You are then shown a **recovery code** (like `7N01-JMH1-BM7Z-JTXS-1JQT`). Save it: it is shown once.

## Forgot your password?
There is no email service, so passwords are reset with the recovery code. On the sign-in screen click
**Forgot your password?**, enter your email, the recovery code and a new password. Using a code gives you a **new** one,
so save that too. You can change your password or create a new recovery code any time under **Account** (click your name
at the top right). Accounts made before recovery codes existed see a banner asking you to create one.
If you lose both the password and the recovery code, the only way back in is to start fresh: close the app and delete the
`data` folder (**File > Open data folder**). That erases all saved customers, scans and incidents.

## Settings
**File > Settings** opens `config.json`. Fill in what you want, save, then **File > Restart**:
- `VT_API_KEY`: free key from virustotal.com (profile > API key) to turn on VirusTotal scans. Free keys allow 4 lookups
  per minute and 500 per day. Submitting a URL makes it visible to VirusTotal and its community.
- `OPENAI_API_KEY` / `OPENAI_MODEL`: optional, upgrades the AI co-pilot to a full LLM.

## Where your data is
In the app-data folder (**File > Open data folder**): Windows `%APPDATA%\SOC Sentinel`, macOS
`~/Library/Application Support/SOC Sentinel`, Linux `~/.config/SOC Sentinel`. It holds the database (`data/pgdata`), the
random signing key (`secret.key`), `config.json` and `server.log`. Back up the whole folder to move to another computer.
Deleting `secret.key` signs you out and makes saved SIEM tokens unreadable.

## Features
- **Customers**: client records with their scans, risk scores and VirusTotal verdicts; start a scan already linked to a customer.
- **Vulnerability Scanner**: safe TCP port checks, HTTP security headers, TLS and DNS posture, plus VirusTotal multi-engine
  analysis of URLs, domains, IPs and file hashes (MD5 / SHA-1 / SHA-256). File upload is not supported; look files up by hash.
- Threat intelligence, MITRE ATT&CK explorer, incident reports, SIEM integrations, pentest playbooks and the AI co-pilot.

## Security notes
- The server listens on `127.0.0.1` only and rejects requests addressed to any other host name.
- The app has a login, so other people using the same computer cannot open your data from a browser.
- Scans and "test connection" refuse localhost, private IP ranges and cloud-metadata addresses.
- SIEM tokens are encrypted (AES-256-GCM) before they are saved.
- Scanning third-party systems without permission can be illegal. Only scan what you own or are authorised to test.
- No email verification (it would need an email service). Anyone who has your recovery code can reset your password, so keep it private.
- The threat feed and SIEM alerts are simulated sample data, and are labelled as such in the app.

## Build it yourself
Needs Node.js 22.
```
npm install              # once
npm run desktop:build    # builds the local server (.next/standalone)
npm run desktop:start    # opens the app in a window
npm run desktop:pack     # creates the installer in dist-desktop/
npm run dev              # developer mode: hot-reloading web UI at http://127.0.0.1:3000 (throwaway data in .dev-data)
```
When you change `src/db/schema.ts`, update `src/db/bootstrap.ts` too (it creates the tables on first run).
