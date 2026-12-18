const { chromium } = require("playwright-core"),
  fs = require("fs"),
  assert = require("node:assert/strict");
const { MongoMemoryReplSet } = require("mongodb-memory-server-core");
const { spawn } = require("node:child_process"),
  crypto = require("node:crypto");
const url = "http://127.0.0.1:4298";
const api = "http://127.0.0.1:4189";
const children = [];
async function launch(args, env, health) {
  try {
    await fetch(health);
    throw Error("Test port busy");
  } catch (e) {
    if (e.message === "Test port busy") throw e;
  }
  const child = spawn(process.execPath, args, {
    env,
    windowsHide: true,
    stdio: ["ignore", "ignore", "inherit"],
  });
  children.push(child);
  for (let i = 0; i < 130; i++) {
    if (child.exitCode !== null) throw Error("Service exited: " + args[0]);
    try {
      if ((await fetch(health)).ok) return child;
    } catch {}
    await new Promise((r) => setTimeout(r, 300));
  }
  throw Error("Server not ready");
}
(async () => {
  let mongo, b;
  try {
    mongo = await MongoMemoryReplSet.create({
      binary: { version: "8.3.16" },
      replSet: { count: 1 },
    });
    console.log("Mongo ready");
    const env = {
      ...process.env,
      WEB_ORIGIN: url,
      DATABASE_URL: mongo.getUri("testsmart"),
      JWT_SECRET: crypto.randomBytes(36).toString("hex"),
      PORT: "4189",
    };
    for (const k in env)
      if (
        /^(ADMIN_|SMART_|S3_|REDIS_|SENTRY_|OPENAI_|RENDER|SUPABASE_)/.test(k)
      )
        delete env[k];
    let backend = await launch(["api/main.js"], env, api + "/health");
    await launch(
      [
        require("node:path").resolve("node_modules/vite/bin/vite.js"),
        "preview",
        "--config",
        "web/vite.config.mjs",
        "--port",
        "4298",
        "--host",
        "127.0.0.1",
      ],
      env,
      url,
    );
    b = await chromium.launch({
      executablePath:
        process.env.CHROMIUM_PATH ||
        process.env.LOCALAPPDATA +
          "/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-win64/chrome-headless-shell.exe",
    });
    let t = await b.newPage(),
      c = await b.newPage();
    for (const a of [t, c]) {
      a.on("pageerror", (e) => console.error(e.message));
      a.on("response", async (r) => {
        if (r.status() >= 400 && r.status() !== 403)
          console.log(
            r.url(),
            r.status(),
            (await r.text().catch(() => "")).slice(0, 120),
          );
      });
    }
    let errors = [];
    for (let a of [t, c]) {
      a.on("pageerror", (e) => errors.push(e.message));
      a.setDefaultTimeout(9500);
    }
    async function login(a, n) {
      await a.goto(url);
      await a.fill("[name=name]", n);
      await a.fill("[name=password]", "test-login-only");
      await a.click("form .primary");
      await a.waitForSelector("nav");
    }
    console.log("Browser ready");
    await login(t, "Agency");
    console.log("Admin ready");
    let another = await t.evaluate(async () => {
      await act("profile", { name: "Other", audience: "test", value: "test" });
      let other = p.id;
      await act("profile", {
        name: "Studio",
        audience: "teams",
        value: "work",
      });
      await act(
        "campaign",
        {
          name: "Winter shoot",
          brief: "PRIVATE",
          channel: "Instagram",
          target: 25,
        },
        null,
        1,
      );
      await act("task", { title: "PRIVATE", owner: "Maya", date: day() });
      let item = {
        c: 0,
        title: "Reel",
        date: day(1),
        time: "16:00",
        format: "Reel",
        copy: "Approved by manager",
      };
      await act("post", item);
      await act("post", { ...item, title: "Not ready", copy: "PRIVATE" });
      let id = p.posts[0].id;
      await act("transition", { next: 1 }, id);
      await act("transition", { next: 5 }, id);
      await api("user", {
        name: "Client",
        role: "Client",
        client: p.id,
        password: "test-login-only",
      });
      go(12);
      return other;
    });
    await t.click("#clientButton");
    await t
      .locator("#clientOptions button")
      .filter({ hasText: "Other" })
      .click();
    assert.equal(await t.textContent("h1"), "Client portal");
    assert.equal(await t.locator("#items .deliverable").count(), 0);
    await t.click("#clientButton");
    await t
      .locator("#clientOptions button")
      .filter({ hasText: "Studio" })
      .click();
    assert.equal(await t.textContent("h1"), "Client portal");
    assert.equal(await t.locator("#items .deliverable").count(), 2);
    await login(c, "Client");
    await c.click('nav > button[onclick="go(3)"]');
    await c.goBack();
    await c.waitForSelector("#discussion");
    await c.goForward();
    await c.waitForFunction(() => page === 3);
    await c.goBack();
    await c.waitForSelector("#discussion");
    assert.equal(await c.locator("#items .deliverable").count(), 2);
    assert.equal(
      await c.evaluate(() => JSON.stringify(db).includes("PRIVATE")),
      false,
    );
    assert.equal(
      await c.evaluate(async (client) => {
        try {
          await api("conversation", { client });
          return false;
        } catch {
          return true;
        }
      }, another),
      true,
    );
    await c.fill("#compose", "Check timing");
    await c.click(".compose button.primary");
    await t.waitForSelector("text=Check timing");
    await t.click("button.reply");
    await t.fill("#compose", "Friday");
    await t.click(".compose .primary");
    await c.waitForSelector("text=Friday");
    await c.click(".deliverable:first-child .discuss");
    await c.fill("#compose", "Proof looks good.");
    await c.click(".compose .primary");
    await t.click(".deliverable:first-child .discuss");
    await t.waitForSelector("text=Proof looks good.");
    await c.click(".review");
    await c.getByRole("button", { name: "Approve", exact: true }).click();
    await c.click("form > .primary");
    await t.waitForFunction(() => p.posts[0].state === 2);
    await c.reload();
    await c.waitForSelector("text=Friday");
    assert.deepEqual(errors, []);
    console.log(
      "Passed two-way conversation, topic, reply, progress, approval, privacy, isolation and reload",
    );
    const token = (await t.context().cookies()).find((v) => v.name === "smart");
    assert(token.httpOnly && token.value.split(".").length === 3);
    await t.evaluate(() => act("examples", {}, null, 0));
    await t.evaluate(() => pick(2));
    const state = await t.evaluate(() => db);
    const old = await b.newPage();
    await old.route("http://baseline.local/**", (r) =>
      r.request().url().endsWith("/conversation")
        ? r.fulfill({ json: { rev: state.rev, messages: [] } })
        : r.request().url().endsWith("/state")
          ? r.fulfill({ json: state })
          : r.fulfill({ contentType: "text/html", path: "outputs/Orbit.html" }),
    );
    await old.goto("http://baseline.local/");
    await old.waitForSelector("nav");
    for (const a of [old, t])
      await a.evaluate(async () => {
        await document.fonts.ready;
        await pick(2);
      });
    for (const viewport of [
      { width: 1280, height: 720 },
      { width: 390, height: 844 },
    ]) {
      for (const a of [old, t]) await a.setViewportSize(viewport);
      for (let i = 0; i < 15; i++) {
        const render = async (a) => {
          await a.mouse.move(0, 0);
          await a.evaluate((i) => go(i), i);
          await a.evaluate(async () => {
            await document.fonts.ready;
            for (const image of document.images) image.loading = "eager";
            await Promise.all(
              [...document.images].map((im) => im.decode().catch(() => {})),
            );
          });
          return a.screenshot({ animations: "disabled" });
        };
        const one = await render(old),
          two = await render(t);

        const layout = (a) =>
          a.evaluate(() => [
            document.body.innerText,
            ...[
              ...document.querySelectorAll("button,input,select,h1,h2,table"),
            ].map((el) => el.getBoundingClientRect().toJSON()),
          ]);
        assert.deepEqual(
          await layout(old),
          await layout(t),
          "Text or geometry changed on page " + i,
        );
        const [x, y] = await Promise.all(
          [one, two].map((bytes) => require("sharp")(bytes).raw().toBuffer()),
        );
        let count = 0;
        for (let k = 0; k < x.length; k++)
          if (Math.abs(x[k] - y[k]) > 3) count++;
        console.log(
          "Section",
          i,
          "channels differing by more than 3/255:",
          count,
        );
        if (count > 0) {
          fs.writeFileSync("dist/original" + i + ".png", one);
          fs.writeFileSync("dist/current" + i + ".png", two);
          throw Error("Visual mismatch on page " + i);
        }
      }
      console.log("15 matching screenshots", viewport);
    }
    await old.close();
    await c.close();
    await t.goto("about:blank");
    backend.kill();
    await new Promise((resolve) => backend.once("exit", resolve));
    backend = await launch(["api/main.js"], env, api + "/health");
    await t.goto(url);
    await t.waitForSelector("#clientButton");
    assert.equal(await t.evaluate(() => db.products.length), 11);
    await t.evaluate(() => api("logout", {}));
    const replay = await fetch(url + "/state", {
      headers: { Cookie: "smart=" + token.value },
    });
    assert(!(await replay.json()).user);
    console.log("Passed JWT restart, persistence and revocation");
  } finally {
    await b?.close();
    for (const child of children) child.kill();
    await mongo?.stop();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});

