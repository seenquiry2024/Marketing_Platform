const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os");
const { spawn } = require("node:child_process");
const { MongoMemoryReplSet } = require("mongodb-memory-server-core");
const children = [];
let mongo,
  closing = false;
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
  mongo = await MongoMemoryReplSet.create({
    binary,
    instanceOpts: [{ dbPath, port: 27489 }],
    replSet: { count: 1, storageEngine: "wiredTiger", ip: "127.0.0.1" },
  });
  const dev = process.argv.includes("--dev");
  if (dev || !fs.existsSync(path.resolve("web/public/workspace.js"))) {
    require("./build-web.cjs");
  }
  const url = "http://127.0.0.1:3000";
  const env = {
    ...process.env,
    WEB_ORIGIN: url,
    JWT_SECRET: fs.readFileSync(secret, "utf8"),
    DATABASE_URL: mongo.getUri("startsmart"),
    PORT: "4189",
  };
  for (const k in env)
    if (/^(ADMIN_|SMART_|S3_|REDIS_|SENTRY_|OPENAI_|RENDER|SUPABASE_)/.test(k))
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
