const express = require("express");
const jwt = require("jsonwebtoken");
const { randomUUID, createHmac } = require("node:crypto");
const { Queue, Worker } = require("bullmq");
const Sentry = require("@sentry/node");
const { connect, collections, withTransaction, get } = require("./store");
const { verifyMediaSignature } = require("./meta");
const { context } = require("./workflows.cjs");

const env = process.env;
const rawOrigins = (env.WEB_ORIGIN || "http://localhost:3000")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
const parsedOrigins = rawOrigins.map((u) => new URL(u));
const origin = parsedOrigins[0];
const local =
  ["localhost", "127.0.0.1"].includes(origin.hostname) && !env.RENDER;
const allowedOrigins = new Set(parsedOrigins.map((u) => u.origin));
if (!local) {
  allowedOrigins.add("https://marketing.seenterprises.in");
  allowedOrigins.add("https://marketingplatform-eight.vercel.app");
}

if (
  !local &&
  (!env.WEB_ORIGIN ||
    parsedOrigins.some(
      (u) =>
        u.protocol !== "https:" ||
        u.hostname === "localhost" ||
        u.hostname === "127.0.0.1",
    ))
) {
  throw Error("Set an HTTPS WEB_ORIGIN");
}

if (!env.DATABASE_URL || !env.JWT_SECRET || env.JWT_SECRET.length < 32) {
  throw Error(
    "Set DATABASE_URL and a random JWT_SECRET of at least 32 characters",
  );
}

if (env.SENTRY_DSN) {
  Sentry.init({
    dsn: env.SENTRY_DSN,
    beforeSend(event) {
      delete event.request;
      delete event.user;
      return event;
    },
  });
}

const cookie = {
  httpOnly: true,
  secure: origin.protocol === "https:",
  sameSite: "strict",
  path: "/",
};

const claims = { issuer: "start-smart", audience: origin.origin };

// In-memory sliding-window rate limiter (OWASP A07 / MITRE ATT&CK T1110 / MITRE ATLAS AML.T0029)
const rateBuckets = new Map();
function checkRateLimit(key, maxReqs, windowMs) {
  const now = Date.now();
  const list = (rateBuckets.get(key) || []).filter((t) => now - t < windowMs);
  if (list.length >= maxReqs) return false;
  list.push(now);
  rateBuckets.set(key, list);
  if (rateBuckets.size > 5000) {
    for (const [k, v] of rateBuckets) {
      if (!v.length || now - v[v.length - 1] > 300000) rateBuckets.delete(k);
    }
  }
  return true;
}

function setSecurityHeaders(res, isLocal) {
  res.set({
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "same-origin",
    "Cross-Origin-Resource-Policy": "same-origin",
    "Permissions-Policy":
      "camera=(), geolocation=(), payment=(), usb=(), microphone=(self)",
    "Content-Security-Policy":
      "default-src 'self'; img-src 'self' data: blob: https:; media-src 'self' data: blob: https://res.cloudinary.com; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
    ...(!isLocal
      ? { "Strict-Transport-Security": "max-age=31536000; includeSubDomains" }
      : {}),
  });
}

async function auditEvent(action, details = {}) {
  try {
    const db = await connect();
    await db.collection("AuditLog").insertOne({
      action,
      at: new Date(),
      ...details,
    });
  } catch {}
}

async function identity(req, res) {
  const col = await collections();
  const token = req.headers.cookie?.match(/(?:^|;\s*)smart=([^;]+)/)?.[1];
  let session;
  if (token) {
    let payload;
    try {
      payload = jwt.verify(token, env.JWT_SECRET, {
        ...claims,
        algorithms: ["HS256"],
      });
    } catch {}
    if (payload?.jti && payload.sub) {
      session = await col.session.findOne({
        _id: payload.jti,
        userId: payload.sub,
        expires: { $gt: new Date() },
      });
    }
  }
  const current = session;
  return {
    local,
    id: session?.userId,
    async logout() {
      if (current) {
        await col.session.deleteMany({ _id: current._id });
        await auditEvent("logout", { userId: current.userId });
      }
      res.clearCookie("smart", cookie);
    },
    async revokeUser(userId) {
      if (userId) {
        await col.session.deleteMany({ userId });
      }
    },
    async audit(action, details = {}) {
      await auditEvent(action, { userId: current?.userId || null, ...details });
    },
    async issue(userId) {
      const id = randomUUID();
      const maxAge = 8 * 3600000;
      await col.session.insertOne({
        _id: id,
        userId,
        expires: new Date(Date.now() + maxAge),
      });
      await auditEvent("login", { userId });
      const signed = jwt.sign({ sub: userId, jti: id }, env.JWT_SECRET, {
        ...claims,
        algorithm: "HS256",
        expiresIn: "8h",
      });
      res.cookie("smart", signed, { ...cookie, maxAge });
    },
  };
}

async function dispatch(route, req, res) {
  setSecurityHeaders(res, local);
  const ip =
    req.headers["x-forwarded-for"]?.toString().split(",")[0].trim() ||
    req.socket?.remoteAddress ||
    "unknown";
  const isAuthRoute = ["login", "reset-password", "quick-login", "setup"].includes(
    route,
  );
  const isAiOrMailRoute = [
    "draft",
    "content-ideas",
    "brand-kit-analyze",
    "mom-generate",
    "report-send",
    "mom-send",
  ].includes(route);
  if (isAuthRoute && !checkRateLimit(`auth:${ip}:${route}`, 20, 60000)) {
    return res
      .status(429)
      .json({ error: "Too many authentication attempts. Try again in a minute." });
  }
  if (isAiOrMailRoute && !checkRateLimit(`ai:${ip}:${route}`, 30, 60000)) {
    return res
      .status(429)
      .json({ error: "Rate limit exceeded. Please wait a moment and retry." });
  }
  try {
    const col = await collections();
    const auth = await identity(req, res);
    if (route === "state" && !auth.id) {
      return res.json({
        setup: local && !(await col.account.countDocuments()),
      });
    }
    if (
      !auth.id &&
      ![
        "state",
        "shared-review",
        "logout",
        "login",
        "setup",
        "quick-login",
        "reset-password",
      ].includes(route)
    ) {
      return res.status(401).json({ error: "Sign in again" });
    }
    // A four-second chat poll must not fetch every client's media.
    if (
      route === "conversation" &&
      !req.body.send &&
      typeof req.body.client === "string"
    ) {
      const [user, client, meta] = await withTransaction(async (session) => {
        const u = await col.account.findOne(
          { _id: auth.id },
          { projection: { client: 1, role: 1 }, session },
        );
        const c = await col.client.findOne(
          { _id: req.body.client },
          { session },
        );
        const m = await col.workspace.findOne(
          { _id: "agency" },
          { projection: { rev: 1 }, session },
        );
        return [u, c, m];
      });
      if (
        !user ||
        !client ||
        (user.role !== "Admin" &&
          !(user.role === "Creator" && !user.client) &&
          user.client !== client._id)
      ) {
        return res.status(403).json({ error: "Action not permitted" });
      }
      const { messages = [] } = client.content || {};
      const slice = messages.slice(
        Number.isSafeInteger(req.body.after) ? req.body.after : 0,
      );
      const hydrated = await Promise.all(
        slice.map(async (m) => {
          if (m.voice && typeof m.voice === "string" && m.voice.startsWith("blob:")) {
            try {
              const raw = await get(m.voice.slice(5));
              return { ...m, voice: raw.toString() };
            } catch {
              return m;
            }
          }
          return m;
        }),
      );
      return res.json({
        messages: hydrated,
        rev: meta?.rev,
      });
    }
    const workspace = await context();
    return await workspace.handle(
      "/" + route,
      req.body || {},
      auth,
      (code, value, type) => {
        if (value?.products) {
          for (const client of value.products) {
            client.signal = createHmac("sha256", env.JWT_SECRET)
              .update("chat:" + client.id)
              .digest("hex");
          }
        }
        return type
          ? res.status(code).type(type).send(value)
          : res.status(code).json(value);
      },
    );
  } catch (err) {
    if (err.code || err.name !== "Error") {
      Sentry.captureException(err);
      return res
        .status(400)
        .json({ error: "Server operation failed. Reload and try again." });
    }
    return res.status(400).json({ error: err.message });
  }
}

function stripUnsafeKeys(value, depth = 0) {
  if (!value || typeof value !== "object" || depth > 12) return value;
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) stripUnsafeKeys(value[i], depth + 1);
    return value;
  }
  for (const key of Object.keys(value)) {
    if (key === "__proto__" || key === "constructor" || key === "prototype") {
      delete value[key];
      continue;
    }
    stripUnsafeKeys(value[key], depth + 1);
  }
  return value;
}

async function start() {
  await connect();
  const app = express();
  app.disable("x-powered-by");
  if (!local) app.set("trust proxy", 1);
  app.use((_req, res, next) => {
    setSecurityHeaders(res, local);
    next();
  });
  app.use(express.json({ limit: "14mb" }));
  app.use((req, _res, next) => {
    if (req.body && typeof req.body === "object") stripUnsafeKeys(req.body);
    next();
  });

  app.get("/health", async (_req, res) => {
    try {
      const col = await collections();
      await col.workspace.countDocuments();
      res.json({ ok: true });
    } catch (err) {
      Sentry.captureException(err);
      res.status(503).json({ ok: false });
    }
  });

  app.get("/media/:id", async (req, res) => {
    const { id } = req.params;
    const { exp, sig } = req.query;
    res.set({
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cross-Origin-Resource-Policy": "cross-origin",
    });
    if (!verifyMediaSignature(id, exp, sig)) {
      return res.status(403).json({ error: "Invalid or expired media link" });
    }
    try {
      const raw = await get(id);
      const text = raw.toString("utf8");
      const match = text.match(
        /^data:((?:image\/(?:jpeg|png|webp|gif)|video\/(?:mp4|webm)|audio\/(?:webm|ogg|mp4|mpeg|wav)));base64,([\s\S]+)$/i,
      );
      if (match) {
        return res
          .type(match[1])
          .set("Cache-Control", "private, max-age=300")
          .send(Buffer.from(match[2], "base64"));
      }
      return res
        .type("application/octet-stream")
        .set("Cache-Control", "private, max-age=300")
        .send(raw);
    } catch {
      return res.status(404).json({ error: "Media not found" });
    }
  });

  app.get("/state", (req, res) => dispatch("state", req, res));

  app.post("/:route", (req, res) => {
    const route = req.params.route;
    const reqOrigin = req.headers.origin;
    const allowedOrigin =
      (reqOrigin && allowedOrigins.has(reqOrigin)) ||
      (local &&
        reqOrigin &&
        (reqOrigin === `http://localhost:${origin.port || 3000}` ||
          reqOrigin === `http://127.0.0.1:${origin.port || 3000}`));
    if (
      !allowedOrigin ||
      !req.is("application/json") ||
      !req.body ||
      route === "state"
    ) {
      return res.status(403).json({ error: "Request rejected" });
    }
    return dispatch(route, req, res);
  });

  await (await context()).bootstrap();

  const run = async () => {
    const col = await collections();
    await col.session.deleteMany({ expires: { $lt: new Date() } });
    await (await context()).tick();
  };

  if (env.REDIS_URL) {
    const connection = { url: env.REDIS_URL, maxRetriesPerRequest: null };
    const queue = new Queue("smart-scheduler", { connection });
    await queue.upsertJobScheduler(
      "scheduler",
      { every: 30000 },
      { name: "tick", opts: { removeOnComplete: 10, removeOnFail: 20 } },
    );
    const worker = new Worker("smart-scheduler", run, { connection });
    worker.on("failed", (_, err) => Sentry.captureException(err));
  } else {
    setInterval(
      () =>
        run().catch((e) => {
          Sentry.captureException(e);
          console.error("Scheduler failed");
        }),
      30000,
    ).unref();
  }

  const port = Number(env.PORT || 4189);
  const host = local ? "127.0.0.1" : "0.0.0.0";
  await new Promise((resolve) => app.listen(port, host, resolve));
}

start().catch((e) => {
  console.error(
    "Backend startup failed:",
    e.name,
    e.code || e.message.split("\n")[0],
  );
  process.exit(1);
});
