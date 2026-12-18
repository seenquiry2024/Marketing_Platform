const express = require("express");
const jwt = require("jsonwebtoken");
const { randomUUID, createHmac } = require("node:crypto");
const { Queue, Worker } = require("bullmq");
const Sentry = require("@sentry/node");
const { connect, collections, withTransaction, get } = require("./store");
const { verifyMediaSignature } = require("./meta");
const { context } = require("./workflows.cjs");

const env = process.env;
const origin = new URL(env.WEB_ORIGIN || "http://localhost:3000");
const local =
  ["localhost", "127.0.0.1"].includes(origin.hostname) && !env.RENDER;

if (
  !local &&
  (!env.WEB_ORIGIN ||
    origin.protocol !== "https:" ||
    origin.hostname === "localhost" ||
    origin.hostname === "127.0.0.1")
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
      }
      res.clearCookie("smart", cookie);
    },
    async issue(userId) {
      const id = randomUUID();
      const maxAge = 8 * 3600000;
      await col.session.insertOne({
        _id: id,
        userId,
        expires: new Date(Date.now() + maxAge),
      });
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
  res.set({
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
  });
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
        (user.role !== "Admin" && user.client !== client._id)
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

async function start() {
  await connect();
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "14mb" }));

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
    if (!verifyMediaSignature(id, exp, sig)) {
      return res.status(403).json({ error: "Invalid or expired media link" });
    }
    try {
      const raw = await get(id);
      const text = raw.toString("utf8");
      const match = text.match(/^data:([^;]+);base64,([\s\S]+)$/);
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
      reqOrigin === origin.origin ||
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
