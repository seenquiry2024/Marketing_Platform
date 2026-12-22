const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os"),
  net = require("node:net");
const { spawn } = require("node:child_process");
const { MongoMemoryReplSet } = require("mongodb-memory-server-core");
const { MongoClient } = require("mongodb");
const children = [];
let mongo,
  closing = false;
async function canPing(uri) {
  const c = new MongoClient(uri, {
    serverSelectionTimeoutMS: 2000,
    connectTimeoutMS: 2000,
  });
  try {
    await c.connect();
    await c.db().admin().ping();
    return true;
  } catch {
    return false;
  } finally {
    await c.close().catch(() => {});
  }
}
function portOpen(port, host = "127.0.0.1") {
  return new Promise((resolve) => {
    const sock = net.createConnection({ port, host });
    const done = (ok) => {
      sock.destroy();
      resolve(ok);
    };
    sock.setTimeout(500);
    sock.once("connect", () => done(true));
    sock.once("error", () => done(false));
    sock.once("timeout", () => done(false));
  });
}
async function stop(code = 0) {
  if (closing) return;
  closing = true;
  for (const child of children) child.kill();
  await mongo?.stop({ doCleanup: false });
  process.exit(code);
}
process.on("SIGINT", () => stop());
process.on("SIGTERM", () => stop());
async function launch(args, env, url) {
  const child = spawn(process.execPath, args, {
    env,
    stdio: "inherit",
    windowsHide: true,
  });
  children.push(child);
  child.once("exit", (code) => {
    if (!closing) stop(code || 1);
  });
  for (let n = 0; n < 120; n++) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {}
    await new Promise((done) => setTimeout(done, 500));
  }
  throw Error("Service failed to start");
}
async function start() {
  const data = path.resolve("data/local");
  const dbPath = path.join(data, "mongo");
  fs.mkdirSync(dbPath, { recursive: true });
  const secret = path.join(data, "signing.key");
  if (!fs.existsSync(secret))
    fs.writeFileSync(
      secret,
      require("crypto").randomBytes(48).toString("hex"),
      { mode: 0o600, flag: "wx" },
    );
  const binary = { version: "8.2.6" };
  const cacheDir = path.join(os.homedir(), ".cache/mongodb-binaries");
  if (
    process.platform === "win32" &&
    fs.existsSync(cacheDir) &&
    !process.env.MONGOMS_SYSTEM_BINARY
  ) {
    const found = fs
      .readdirSync(cacheDir)
      .find((f) => /^mongod-x64-win32-.*\.exe$/i.test(f));
    if (found) binary.systemBinary = path.join(cacheDir, found);
  }
  const dev = process.argv.includes("--dev");
  if (dev || !fs.existsSync(path.resolve("web/public/workspace.js"))) {
    require("./build-web.cjs");
  }
  const mongoPort = 27489;
  // Wait up to 4s for any previous Ctrl+C mongod process to finish shutting down
  for (let i = 0; i < 16 && (await portOpen(mongoPort)); i++) {
    await new Promise((r) => setTimeout(r, 250));
  }
  // If an orphaned mongod is still stuck on 27489 on Windows, cleanly stop it so we start fresh
  if ((await portOpen(mongoPort)) && process.platform === "win32") {
    try {
      require("node:child_process").execFileSync(
        "powershell.exe",
        [
          "-NoProfile",
          "-Command",
          "Get-NetTCPConnection -LocalPort 27489 -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }",
        ],
        { stdio: "ignore", windowsHide: true },
      );
      for (let i = 0; i < 16 && (await portOpen(mongoPort)); i++) {
        await new Promise((r) => setTimeout(r, 250));
      }
    } catch {}
  }
  mongo = await MongoMemoryReplSet.create({
    binary,
    instanceOpts: [{ dbPath, port: mongoPort }],
    replSet: { count: 1, storageEngine: "wiredTiger", ip: "127.0.0.1" },
  });
  const baseUri = mongo.getUri("startsmart");
  const dbUrl =
    baseUri + (baseUri.includes("?") ? "&" : "?") + "directConnection=true";
  let ready = false;
  for (let i = 0; i < 30; i++) {
    if (await canPing(dbUrl)) {
      ready = true;
      break;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  if (!ready) {
    throw Error(
      `Local MongoDB did not become ready at ${dbUrl}. Close any old terminal running npm run dev and retry.`,
    );
  }
  const dotenv = {};
  const envFile = path.resolve(".env");
  if (fs.existsSync(envFile)) {
    for (const line of fs.readFileSync(envFile, "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (m) dotenv[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  }
  const url = "http://127.0.0.1:3000";
  const env = {
    ...dotenv,
    ...process.env,
    WEB_ORIGIN: url,
    JWT_SECRET: fs.readFileSync(secret, "utf8"),
    DATABASE_URL: dbUrl,
    PORT: "4189",
  };
  for (const k in env)
    if (/^(ADMIN_|SMART_|S3_|REDIS_|SENTRY_|RENDER|SUPABASE_)/.test(k))
      delete env[k];
  await launch(["api/main.js"], env, "http://127.0.0.1:4189/health");
  await launch(
    dev
      ? [
          path.resolve("node_modules/vite/bin/vite.js"),
          "--config",
          "web/vite.config.mjs",
          "--port",
          "3000",
          "--host",
          "127.0.0.1",
        ]
      : [
          path.resolve("node_modules/vite/bin/vite.js"),
          "preview",
          "--config",
          "web/vite.config.mjs",
          "--port",
          "3000",
          "--host",
          "127.0.0.1",
        ],
    { ...process.env, PORT: "3000" },
    url,
  );
  console.log(
    "Start Smart is ready at http://localhost:3000 (and " +
      url +
      "). Press Ctrl+C to stop.",
  );
  if (process.argv.includes("--open") && process.platform === "win32")
    require("node:child_process").execFile("explorer.exe", [url]);
  if (process.argv.includes("--check")) {
    const state = await (await fetch(url + "/state")).json();
    if (typeof state.setup !== "boolean")
      throw Error("App did not reach local API");
    await stop();
  }
}
start().catch((e) => {
  console.error(e.message);
  stop(1);
});
