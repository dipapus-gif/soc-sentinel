// SOC Sentinel desktop shell.
//
// Starts the bundled Next.js server on this computer only (127.0.0.1, a free port), keeps all data in the
// user's own app-data folder, and shows the dashboard in a normal window. Nothing is hosted anywhere.

const { app, BrowserWindow, Menu, dialog, shell } = require("electron");
const { spawn } = require("node:child_process");
const crypto = require("node:crypto");
const fs = require("node:fs");
const http = require("node:http");
const net = require("node:net");
const path = require("node:path");

const HOST = "127.0.0.1";
const START_TIMEOUT_MS = 90_000;

let serverProcess = null;
let mainWindow = null;
let serverPort = 0;
let quitting = false;
let logStream = null;

// ---------------------------------------------------------------------------
// Files in the user's app-data folder
// ---------------------------------------------------------------------------
function dataDir() {
  return path.join(app.getPath("userData"), "data");
}

function configPath() {
  return path.join(app.getPath("userData"), "config.json");
}

const CONFIG_TEMPLATE = {
  _help:
    "Optional settings. Save this file and restart SOC Sentinel. VT_API_KEY = free key from virustotal.com (profile > API key). OPENAI_API_KEY enables the full AI co-pilot.",
  VT_API_KEY: "",
  OPENAI_API_KEY: "",
  OPENAI_MODEL: "",
};

function ensureConfigFile() {
  const file = configPath();
  if (!fs.existsSync(file)) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(CONFIG_TEMPLATE, null, 2));
  }
  return file;
}

function readConfig() {
  try {
    const parsed = JSON.parse(fs.readFileSync(configPath(), "utf8"));
    const out = {};
    for (const key of ["VT_API_KEY", "OPENAI_API_KEY", "OPENAI_MODEL"]) {
      if (typeof parsed[key] === "string" && parsed[key].trim()) out[key] = parsed[key].trim();
    }
    return out;
  } catch {
    return {};
  }
}

/** A random signing key, created once per install. It signs sign-in cookies and encrypts SIEM tokens. */
function loadOrCreateAuthSecret() {
  const file = path.join(app.getPath("userData"), "secret.key");
  try {
    const existing = fs.readFileSync(file, "utf8").trim();
    if (existing.length >= 32) return existing;
  } catch {
    /* first run */
  }
  const secret = crypto.randomBytes(48).toString("hex");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, secret, { mode: 0o600 });
  return secret;
}

// ---------------------------------------------------------------------------
// The local server
// ---------------------------------------------------------------------------
function serverDir() {
  return app.isPackaged
    ? path.join(process.resourcesPath, "server")
    : path.join(__dirname, "..", ".next", "standalone");
}

function freePort() {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once("error", reject);
    probe.listen(0, HOST, () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
}

function checkHealth(port) {
  return new Promise((resolve) => {
    const req = http.get({ host: HOST, port, path: "/api/health", timeout: 2000 }, (res) => {
      res.resume();
      resolve(res.statusCode === 200);
    });
    req.on("error", () => resolve(false));
    req.on("timeout", () => {
      req.destroy();
      resolve(false);
    });
  });
}

async function waitForServer(port) {
  const started = Date.now();
  while (Date.now() - started < START_TIMEOUT_MS) {
    if (!serverProcess) throw new Error("The local server stopped while starting.");
    if (await checkHealth(port)) return;
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error("The local server did not start in time.");
}

function logPath() {
  return path.join(app.getPath("userData"), "server.log");
}

async function startServer() {
  const dir = serverDir();
  const entry = path.join(dir, "server.js");
  if (!fs.existsSync(entry)) {
    throw new Error(
      `Server files not found (${entry}). From the project folder run "npm run desktop:build" first.`
    );
  }

  serverPort = await freePort();
  fs.mkdirSync(dataDir(), { recursive: true });
  logStream = fs.createWriteStream(logPath(), { flags: "w" });

  const env = { ...process.env };
  Object.assign(env, readConfig(), {
    ELECTRON_RUN_AS_NODE: "1", // run the server with Electron's built-in Node.js; no separate Node install needed
    NODE_ENV: "production",
    SOC_DESKTOP: "1",
    SOC_DATA_DIR: dataDir(),
    AUTH_SECRET: loadOrCreateAuthSecret(),
    HOSTNAME: HOST, // listen on this computer only
    PORT: String(serverPort),
    NEXT_TELEMETRY_DISABLED: "1",
  });

  serverProcess = spawn(process.execPath, [entry], { cwd: dir, env, windowsHide: true });
  serverProcess.stdout.on("data", (d) => logStream.write(d));
  serverProcess.stderr.on("data", (d) => logStream.write(d));
  serverProcess.on("exit", (code) => {
    serverProcess = null;
    if (!quitting) {
      dialog.showErrorBox(
        "SOC Sentinel stopped",
        `The local server exited unexpectedly (code ${code}).\nDetails are in:\n${logPath()}`
      );
      app.quit();
    }
  });

  await waitForServer(serverPort);
}

function stopServer() {
  if (serverProcess) {
    try {
      serverProcess.kill();
    } catch {
      /* already gone */
    }
    serverProcess = null;
  }
}

// ---------------------------------------------------------------------------
// Window and menu
// ---------------------------------------------------------------------------
function isInternal(url) {
  try {
    const u = new URL(url);
    return u.protocol === "http:" && u.hostname === HOST && Number(u.port) === serverPort;
  } catch {
    return false;
  }
}

function openExternal(url) {
  try {
    const u = new URL(url);
    if (u.protocol === "https:" || u.protocol === "http:") shell.openExternal(u.toString());
  } catch {
    /* ignore malformed links */
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 960,
    minHeight: 640,
    backgroundColor: "#0a0f1c",
    title: "SOC Sentinel",
    icon: path.join(__dirname, "icon.png"),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  // Links to other sites (for example a VirusTotal report) open in the normal browser, never in this window.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (!isInternal(url)) openExternal(url);
    return { action: "deny" };
  });
  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (!isInternal(url)) {
      event.preventDefault();
      openExternal(url);
    }
  });

  mainWindow.loadURL(`http://${HOST}:${serverPort}/dashboard`);
  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

function buildMenu() {
  const isMac = process.platform === "darwin";
  const template = [
    ...(isMac ? [{ role: "appMenu" }] : []),
    {
      label: "File",
      submenu: [
        {
          label: "Settings (VirusTotal key, AI co-pilot)…",
          click: () => shell.openPath(ensureConfigFile()),
        },
        {
          label: "Open data folder",
          click: () => shell.openPath(dataDir()),
        },
        {
          label: "Restart",
          click: () => {
            app.relaunch();
            app.quit();
          },
        },
        { type: "separator" },
        isMac ? { role: "close" } : { role: "quit" },
      ],
    },
    { role: "editMenu" },
    {
      label: "View",
      submenu: [{ role: "reload" }, { role: "togglefullscreen" }, { type: "separator" }, { role: "resetZoom" }, { role: "zoomIn" }, { role: "zoomOut" }],
    },
    { role: "windowMenu" },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

// ---------------------------------------------------------------------------
// Lifecycle
// ---------------------------------------------------------------------------
if (!app.requestSingleInstanceLock()) {
  // The data folder can only be open in one copy of the app at a time.
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    // Windows needs this id to show system notifications (and to group them under the app's name).
    app.setAppUserModelId("com.socsentinel.desktop");
    buildMenu();
    try {
      ensureConfigFile();
      await startServer();
      createWindow();
    } catch (err) {
      stopServer();
      dialog.showErrorBox(
        "SOC Sentinel could not start",
        `${err instanceof Error ? err.message : String(err)}\n\nDetails (if any) are in:\n${logPath()}`
      );
      app.quit();
    }
  });

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0 && serverPort) createWindow();
  });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
  });

  app.on("before-quit", () => {
    quitting = true;
    stopServer();
  });
}
