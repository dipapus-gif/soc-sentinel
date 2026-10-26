// Builds the self-contained local server that the desktop app runs:
//   1. `next build` with output "standalone"  ->  .next/standalone
//   2. copies in the static assets and the PGlite database package, which Next's file tracing can miss
// Run with:  npm run desktop:build

const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const standalone = path.join(root, ".next", "standalone");

function fail(message) {
  console.error(`\n[desktop build] ${message}`);
  process.exit(1);
}

let nextBin;
try {
  nextBin = require.resolve("next/dist/bin/next", { paths: [root] });
} catch {
  fail('Dependencies are not installed. Run "npm install" first.');
}

console.log("[desktop build] building the app...");
fs.rmSync(standalone, { recursive: true, force: true });
const build = spawnSync(process.execPath, [nextBin, "build"], {
  cwd: root,
  stdio: "inherit",
  env: { ...process.env, SOC_DESKTOP_BUILD: "1", NEXT_TELEMETRY_DISABLED: "1" },
});
if (build.status !== 0) fail("next build failed (see the output above).");

if (!fs.existsSync(path.join(standalone, "server.js"))) {
  fail("next build did not create .next/standalone/server.js.");
}

function copyDir(from, to) {
  if (!fs.existsSync(from)) return false;
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.cpSync(from, to, { recursive: true, force: true });
  return true;
}

console.log("[desktop build] copying static files...");
copyDir(path.join(root, ".next", "static"), path.join(standalone, ".next", "static"));
copyDir(path.join(root, "public"), path.join(standalone, "public"));

// The embedded database ships its own WebAssembly files; copy the whole package so none are missing.
console.log("[desktop build] copying the embedded database...");
const pglite = path.join(root, "node_modules", "@electric-sql", "pglite");
if (!copyDir(pglite, path.join(standalone, "node_modules", "@electric-sql", "pglite"))) {
  fail("@electric-sql/pglite is not installed. Run npm install first.");
}

console.log("[desktop build] done. Start it with: npm run desktop:start");
