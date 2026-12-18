import "reflect-metadata";
import { Controller, Module, Get, Post, Req, Res, Param } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { NestExpressApplication } from "@nestjs/platform-express";
import { JwtService } from "@nestjs/jwt";
import { randomUUID, createHmac } from "node:crypto";
import type { Request, Response } from "express";
import { Queue, Worker } from "bullmq";
import * as Sentry from "@sentry/node";
import { prisma } from "./store";
const { context } = require("../api/workflows.cjs");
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
)
  throw Error("Set an HTTPS WEB_ORIGIN");
if (!env.DATABASE_URL || !env.JWT_SECRET || env.JWT_SECRET.length < 32)
  throw Error(
    "Set DATABASE_URL and a random JWT_SECRET of at least 32 characters",
  );
if (env.SENTRY_DSN)
  Sentry.init({
    dsn: env.SENTRY_DSN,
    beforeSend(event) {
      delete event.request;
      delete event.user;
      return event;
    },
  });
const jwt = new JwtService({ secret: env.JWT_SECRET });
const cookie = {
  httpOnly: true,
  secure: origin.protocol === "https:",
  sameSite: "strict" as const,
  path: "/",
};
const claims = { issuer: "start-smart", audience: origin.origin };
async function identity(req: Request, res: Response) {
  const token = req.headers.cookie?.match(/(?:^|;\s*)smart=([^;]+)/)?.[1];
  let session;
  if (token) {
    let payload;
    try {
      payload = jwt.verify(token, { ...claims, algorithms: ["HS256"] });
    } catch {}
    if (payload?.jti && payload.sub)
      session = await prisma.session.findFirst({
        where: {
          id: payload.jti,
          userId: payload.sub,
          expires: { gt: new Date() },
        },
      });
  }
  const current = session;
  return {
    local,
    id: session?.userId,
    async logout() {
      if (current)
        await prisma.session.deleteMany({ where: { id: current.id } });
      res.clearCookie("smart", cookie);
    },
    async issue(userId: string) {
      const id = randomUUID(),
        maxAge = 8 * 3600000;
      await prisma.session.create({
        data: { id, userId, expires: new Date(Date.now() + maxAge) },
      });
      const signed = jwt.sign(
        { sub: userId, jti: id },
        { ...claims, algorithm: "HS256", expiresIn: "8h" },
      );
      res.cookie("smart", signed, { ...cookie, maxAge });
    },
  };
}
@Controller()
class Api {
  @Get("health") async health() {
    await prisma.workspace.count();
    return { ok: true };
  }
  @Get("state") state(@Req() req: Request, @Res() res: Response) {
    return this.dispatch("state", req, res);
  }
  @Post(":route") post(
    @Param("route") route: string,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    if (
      req.headers.origin !== origin.origin ||
      !req.is("application/json") ||
      !req.body ||
      route === "state"
    )
      return res.status(403).json({ error: "Request rejected" });
    return this.dispatch(route, req, res);
  }
  private async dispatch(route: string, req: Request, res: Response) {
    res.set({
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
    });
    try {
      const auth = await identity(req, res);
      if (route === "state" && !auth.id)
        return res.json({ setup: local && !(await prisma.account.count()) });
      if (
        !auth.id &&
        !["state", "shared-review", "logout", "login", "setup"].includes(route)
      )
        return res.status(401).json({ error: "Sign in again" });
      // A four-second chat poll must not fetch every client's media.
      if (
        route === "conversation" &&
        !req.body.send &&
        typeof req.body.client === "string"
      ) {
        const [user, client, meta] = await prisma.$transaction([
          prisma.account.findUnique({
            where: { id: auth.id },
            select: { client: true, role: true },
          }),
          prisma.client.findUnique({ where: { id: req.body.client } }),
          prisma.workspace.findUnique({
            where: { id: "agency" },
            select: { rev: true },
          }),
        ]);
        if (
          !user ||
          !client ||
          (user.role !== "Admin" && user.client !== client.id)
        )
          return res.status(403).json({ error: "Action not permitted" });
        const { messages = [] } = client.content as { messages?: unknown[] };
        return res.json({
          messages: messages.slice(
            Number.isSafeInteger(req.body.after) ? req.body.after : 0,
          ),
          rev: meta?.rev,
        });
      }
      const workspace = await context();
      return await workspace.handle(
        "/" + route,
        req.body || {},
        auth,
        (code: number, value: any, type?: string) => {
          if (value?.products)
            for (const client of value.products)
              client.signal = createHmac("sha256", env.JWT_SECRET!)
                .update("chat:" + client.id)
                .digest("hex");
          return type
            ? res.status(code).type(type).send(value)
            : res.status(code).json(value);
        },
      );
    } catch (err: any) {
      if (err.code || err.name !== "Error") {
        Sentry.captureException(err);
        return res
          .status(400)
          .json({ error: "Server operation failed. Reload and try again." });
      }
      return res.status(400).json({ error: err.message });
    }
  }
}
@Module({ controllers: [Api] })
class App {}
async function start() {
  const app = await NestFactory.create<NestExpressApplication>(App, {
    bodyParser: false,
  });
  app.useBodyParser("json", { limit: 14000000 });
  await (await context()).bootstrap();
  const run = async () => {
    await prisma.session.deleteMany({ where: { expires: { lt: new Date() } } });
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
  } else
    setInterval(
      () =>
        run().catch((e) => {
          Sentry.captureException(e);
          console.error("Scheduler failed");
        }),
      30000,
    ).unref();
  await app.listen(Number(env.PORT || 4189), local ? "127.0.0.1" : "0.0.0.0");
}
start().catch((e) => {
  console.error(
    "Backend startup failed:",
    e.name,
    e.code || e.message.split("\n")[0],
  );
  process.exit(1);
});
