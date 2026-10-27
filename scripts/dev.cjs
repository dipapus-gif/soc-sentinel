// Developer mode: runs the web UI with hot reload against a throwaway local database, at http://127.0.0.1:3000.
// (The real app is started with `npm run desktop:start`.)
const { spawn } = require("node:child_process");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const dataDir = path.join(root, ".dev-data");
fs.mkdirSync(dataDir, { recursive: true });
const secretFile = path.join(dataDir, "secret.key");
if (!fs.existsSync(secretFile)) fs.writeFileSync(secretFile, crypto.randomBytes(48).toString("hex"), { mode: 0o600 });

const nextBin = require.resolve("next/dist/bin/next", { paths: [root] });
const child = spawn(process.execPath, [nextBin, "dev", "-H", "127.0.0.1", "-p", "3000"], {
  cwd: root,
  stdio: "inherit",
  env: {
    ...process.env,
    SOC_DESKTOP: "1",
    SOC_DATA_DIR: dataDir,
    PORT: "3000",
    AUTH_SECRET: fs.readFileSync(secretFile, "utf8").trim(),
  },
});
child.on("exit", (code) => process.exit(code ?? 0));
