const crypto = require("node:crypto");
const { get, put, openWorkspace } = require("./store");
const publishers = require("./publishers");
const ai = require("./ai");
const mailer = require("./mailer");
const cloudinary = require("./cloudinary");
const { encryptSecret } = require("./crypto");
const {
  populateExamples,
  apply,
  day,
  record,
  roles,
  due,
  report,
  pdf,
  momPdf,
  numbers,
  check,
  uid,
  clean,
  metrics,
} = require("../outputs/lib/core.cjs");
const env = process.env,
  key = env.OPENAI_API_KEY,
  hook = env.SMART_WEBHOOK,
  notify = env.SMART_NOTIFY_URL;
const failures = [],
  server = {};
let busy = false;
async function context() {
  const { db: initial, save } = await openWorkspace();
  let db = initial;
  async function commit(next, version = true) {
    if (version) next.rev++;
    await save(next);
    db = next;
  }
  function hash(password, salt) {
    return crypto.scryptSync(password, salt, 64);
  }
  function sanitizeAccounts(accounts = []) {
    return accounts.map(({ id, channel, name, apiTarget, apiExtra, ...rest }) => ({
      id,
      channel,
      name,
      apiTarget: apiTarget || "",
      apiExtra: apiExtra || "",
      connected: publishers.accountConnected({ channel, apiTarget, apiExtra, ...rest }),
    }));
  }
  const canAccess = (u, cid) =>
    u.role === "Admin" || (u.role === "Creator" && !u.client) || u.client === cid;
  function visible(u) {
    let clients = db.clients
      .filter((p) => canAccess(u, p.id))
      .map((p) => ({ ...p, accounts: sanitizeAccounts(p.accounts) }));
    if (u.role === "Client")
      clients = clients.map((p) => {
        let progress = p.posts.map(
          ({
            id,
            title,
            c,
            date,
            time,
            state,
            format,
            channel,
            published,
            deadline,
          }) => ({
            id,
            title,
            c,
            date,
            time,
            state,
            format,
            channel,
            published,
            deadline,
          }),
        );
        let posts = p.posts
          .filter((t) => [5, 2, 3, 4, 8, 7].includes(t.state))
          .map((t) => ({
            ...t,
            history: t.history.filter((h) => h.state === 5 || h.state === 2),
          }));
        return {
          id: p.id,
          demo: p.demo,
          name: p.name,
          logo: p.logo,
          color: p.color || "",
          brand: p.brand || "",
          brandKit: p.brandKit
            ? {
                palette: p.brandKit.palette || [],
                voice: p.brandKit.voice || "",
                typography: p.brandKit.typography || "",
                hashtags: p.brandKit.hashtags || "",
                pillars: p.brandKit.pillars || [],
              }
            : null,
          progress,
          posts: posts.map((t) => ({
            ...t,
            history: [],
            feedback: undefined,
            label: "",
            direction: "",
            owner: "",
            job: undefined,
            remoteId: undefined,
          })),
          campaigns: p.campaigns.map(({ name, channel }) => ({
            name,
            channel,
          })),
          messages: p.messages || [],
          reports: p.reports,
          assets: p.assets.filter(
            (v) =>
              v.brandAsset ||
              posts.some((t) => t.asset === v.id || t.gallery?.includes(v.id)),
          ),
          tasks: [],
          accounts: p.accounts.map(({ id, channel, name, connected }) => ({
            id,
            channel,
            name,
            connected,
          })),
          benchmarks: [],
          leads: [],
          members: [],
        };
      });
    return {
      products: clients,
      rev: db.rev,
      user: { name: u.name, role: u.role, id: u.id, avatar: u.avatar || "" },
      users:
        u.role === "Admin"
          ? db.users.map(({ name, role, client, id, avatar }) => ({
              name,
              role,
              client,
              id,
              avatar: avatar || "",
            }))
          : [],
      ai: ai.status().enabled,
      aiInfo: ai.status(),
      mailerInfo: mailer.mailerStatus(),
      cloudinary: cloudinary.isConfigured(),
      inboxHook: !!env.SMART_INBOX_URL,
      hook: !!hook || publishers.anyConnected(),
      meta: publishers.status(),
      publishers: publishers.status(),
      notify: !!notify,
    };
  }
  async function automate(event, p, x, extra = {}) {
    check(hook);
    let r = await fetch(hook, {
      method: "POST",
      redirect: "error",
      headers: {
        "Content-Type": "application/json",
        ...(env.SMART_TOKEN
          ? { Authorization: "Bearer " + env.SMART_TOKEN }
          : {}),
      },
      body: JSON.stringify({
        event,
        client: p.id,
        clientName: p.name,
        postId: x.id,
        job: x.job,
        channel: x.channel,
        account: p.accounts.find((a) => a.id === x.account)?.name,
        remoteId: x.remoteId,
        ...extra,
      }),
      signal: AbortSignal.timeout(45000),
    });
    check(r.ok);
    return r.json();
  }
  async function sendNotice(p, details) {
    let r = await fetch(notify, {
      method: "POST",
      redirect: "error",
      headers: {
        "Content-Type": "application/json",
        ...(env.SMART_NOTIFY_TOKEN
          ? { Authorization: "Bearer " + env.SMART_NOTIFY_TOKEN }
          : {}),
      },
      body: JSON.stringify({ client: p.id, clientName: p.name, ...details }),
      signal: AbortSignal.timeout(8000),
    });
    check(r.ok);
  }
  async function tick() {
    if (busy) return;
    busy = true;
    try {
      for (let p of db.clients) {
        if (p.demo) continue;
        for (let x of p.posts) {
          if (x.state === 3 && x.auto && due(x)) {
            x.state = 8;
            record(x, "Scheduler", "Sending");
            await commit(db);
            try {
              const mediaSrc = p.assets.find((a) => a.id === x.asset)?.src;
              const extraMedia = (x.gallery || []).map(
                (id) => p.assets.find((a) => a.id === id)?.src,
              );
              const acc =
                p.accounts.find((v) => v.id === x.account) ||
                p.accounts.find(
                  (v) =>
                    v.channel === x.channel && publishers.accountConnected(v),
                );
              const useDirect = publishers.canAutoPublish(x.channel, acc);
              let r = useDirect
                ? await publishers.publishPost(
                    x.channel,
                    {
                      caption: x.copy,
                      firstComment: x.first,
                      hashtags: x.tags,
                      format: x.format,
                      media: mediaSrc,
                      additionalMedia: extraMedia,
                    },
                    acc,
                  )
                : await automate("publish", p, x, {
                    caption: x.copy,
                    firstComment: x.first,
                    altText: x.alt,
                    hashtags: x.tags,
                    format: x.format,
                    media: mediaSrc,
                    additionalMedia: extraMedia,
                  });
              check(clean(r.remoteId));
              x.remoteId = r.remoteId;
              x.state = 4;
              x.published = day();
              record(
                x,
                "Scheduler",
                useDirect
                  ? `Published automatically via ${x.channel} API`
                  : "Confirmed by connector",
              );
              // Notify both client & agency in the portal thread and update checklist tasks
              p.messages ??= [];
              p.messages.push({
                id: uid(),
                author: "Start Smart Publisher",
                user: "system",
                role: "Automation",
                topic: x.id,
                reply: "",
                at: new Date().toISOString(),
                text: `Published automatically: "${x.title}" is now live on ${x.channel} (${x.format}).`,
              });
              for (const task of p.tasks || []) {
                if (
                  !task.done &&
                  task.title.toLowerCase().includes(x.title.toLowerCase())
                ) {
                  task.done = true;
                }
              }
            } catch (pubErr) {
              x.state = 7;
              record(
                x,
                "Scheduler",
                pubErr?.message ||
                  "Unconfirmed delivery. Check the platform before retrying.",
              );
            }
            await commit(db);
          }
          if (
            notify &&
            [1, 5, 6, 7].includes(x.state) &&
            x.reminder !== day() + "-" + x.state
          ) {
            x.reminder = day() + "-" + x.state;
            try {
              await sendNotice(p, {
                event: "reminder",
                status: {
                  1: "manager review",
                  5: "client review",
                  6: "revision due",
                  7: "delivery failed",
                }[x.state],
                owner: x.owner,
                title: x.title,
                postId: x.id,
                date: x.date,
              });
              x.notifyError = false;
            } catch {
              x.notifyError = true;
            }
            await commit(db);
          }
          if (hook && x.remoteId && x.sync !== day()) {
            x.sync = day();
            try {
              let r = await automate("metrics", p, x);
              check(metrics.some((k) => typeof r.metrics?.[k] === "number"));
              x.metrics = numbers(r.metrics);
              x.syncError = false;
            } catch {
              x.syncError = true;
            }
            await commit(db);
          }
        }
        for (let kind of ["Weekly", "Monthly"]) {
          let now = new Date(),
            start =
              kind === "Weekly"
                ? day(-((now.getDay() + 6) % 7))
                : day(1 - now.getDate()),
            to = day(-1, start);
          let from = kind === "Weekly" ? day(-7, start) : to.slice(0, 8) + "01";
          if (!p.reports.some((r) => r.kind === kind && r.to === to)) {
            let result = report(p, from, to),
              bytes = await pdf(result),
              filename = p.id + "-" + kind + "-" + to + ".pdf";
            await put(filename, Buffer.from(bytes));
            p.reports.unshift({ kind, from, to, filename });
            await commit(db);
            if (notify) {
              try {
                await sendNotice(p, {
                  event: "report",
                  kind,
                  from,
                  to,
                  filename,
                  pdfBase64: Buffer.from(bytes).toString("base64"),
                });
              } catch {
                p.reports[0].notifyError = true;
                await commit(db);
              }
            }
          }
        }
      }
    } finally {
      busy = false;
    }
  }

  async function bootstrap() {
    if (!db.clients.length) {
      apply(db.clients, { name: env.ADMIN_NAME || "Shriram", role: "Admin" }, { op: "examples" });
      await commit(db);
    }
    if (db.clients.map(populateExamples).some(Boolean)) await commit(db);
    if (!db.users.length && env.ADMIN_PASSWORD) {
      check(
        env.ADMIN_PASSWORD.length >= 10,
        "Administrator password too short",
      );
      const salt = uid();
      db.users.push({
        name: env.ADMIN_NAME || "Shriram",
        email: env.FOUNDER_EMAIL || "shriram.hr@seenterprises.in",
        id: uid(),
        role: "Admin",
        salt,
        digest: hash(env.ADMIN_PASSWORD, salt).toString("hex"),
      });
      await commit(db);
    }
    for (let p of db.clients)
      for (let x of p.posts)
        if (x.state === 8) {
          x.state = 7;
          record(
            x,
            "Scheduler",
            "Interrupted. Verify delivery before retrying.",
          );
          await commit(db);
        }
  }
  async function handle(route, a, auth, send) {
    const input = JSON.stringify(a);
    const u = db.users.find((v) => v.id === auth.id);
    if (route === "/shared-review") {
      check(input.length < 8000);
      let { token, comment, author } = JSON.parse(raw);
      let link = db.links?.find(
        (l) => l.token === token && l.until > Date.now(),
      );
      check(link, "Link expired or revoked");
      let p = db.clients.find((v) => v.id === link.client),
        x = p.posts.find((v) => v.id === link.post);
      check(
        x &&
          [2, 3, 4, 5].includes(x.state) &&
          x.history.length === link.version,
        "Review closed. Ask for an updated link.",
      );
      if (comment) {
        check(
          clean(comment) &&
            clean(author) &&
            comment.length <= 2000 &&
            author.length <= 60,
        );
        p.messages ??= [];
        p.messages.push({
          id: uid(),
          author: clean(author),
          user: "guest",
          role: "Link guest",
          topic: x.id,
          reply: "",
          at: new Date().toISOString(),
          text: clean(comment),
        });
        await commit(db, false);
      }
      let {
        channel,
        format,
        title,
        copy,
        tags,
        asset,
        first,
        alt,
        date,
        time,
        gallery,
      } = x;
      return send(200, {
        name: p.name,
        post: {
          channel,
          format,
          title,
          copy,
          tags,
          asset,
          first,
          alt,
          date,
          time,
          gallery,
        },
        assets: p.assets.filter(
          (v) => v.id === asset || gallery?.includes(v.id),
        ),
      });
    }

    if (route === "/state")
      return send(200, u ? visible(u) : { setup: !db.users.length });

    if (route === "/logout") {
      await auth.logout();
      return send(200, {});
    }
    if (route === "/quick-login") {
      check(
        auth.local || process.env.ALLOW_DEMO_LOGIN === "true",
        "Quick role login is disabled in production. Sign in with your workspace credentials.",
      );
      const presets = {
        founder: { name: "Shriram (Founder · Start Smart)", role: "Admin", email: env.FOUNDER_EMAIL || "shriram.hr@seenterprises.in" },
        team: { name: "Maya · Designer & Editor", role: "Creator" },
        client: { name: "Svadhyaya · Client", role: "Client" },
      };
      const target = presets[a.persona];
      check(target, "Select a valid role");
      let dirty = false;
      if (!db.clients.length) {
        apply(db.clients, { name: presets.founder.name, role: "Admin" }, { op: "examples" });
        db.clients.forEach(populateExamples);
        dirty = true;
      }
      const primary = db.clients[0];
      if (primary && !(primary.messages && primary.messages.length)) {
        const reviewPost = primary.posts.find((t) => t.state === 5);
        primary.messages = [
          {
            id: uid(),
            user: "sample0",
            author: presets.client.name,
            role: "Client",
            topic: "",
            reply: "",
            at: new Date(Date.now() - 48 * 60000).toISOString(),
            text: "Can we prioritize the upcoming launch campaign for review this week?",
          },
          {
            id: uid(),
            user: "sample1",
            author: presets.team.name,
            role: "Creator",
            topic: reviewPost ? reviewPost.id : "",
            reply: "",
            at: new Date(Date.now() - 12 * 60000).toISOString(),
            text: "Updated the visuals and caption — ready for your sign-off whenever you have a moment.",
          },
        ];
        dirty = true;
      }
      if (primary) {
        primary.inbox ??= [];
        const samples = [
          {
            channel: "Instagram",
            kind: "DM",
            category: "Grievances",
            author: "Rohan Mehta",
            text: "My promo link from yesterday's story didn't work at checkout — can your team check?",
            sentiment: "Negative",
            owner: "Maya",
            mins: 90,
          },
          {
            channel: "Outlook",
            kind: "Email",
            category: "Complaints",
            author: "Kavita Rao",
            text: "Order #4182 arrived two days late and the gift sleeve was bent.",
            sentiment: "Negative",
            owner: "Maya",
            mins: 65,
          },
          {
            channel: "YouTube",
            kind: "Comment",
            category: "Discussions",
            author: "Priya Nair",
            text: "Love the new product walkthrough! Do you offer team onboarding for agencies?",
            sentiment: "Positive",
            owner: "Alex",
            mins: 45,
          },
          {
            channel: "Phone",
            kind: "Call",
            category: "Approvals",
            author: "Nina · Client",
            text: "Confirmed the final Friday reel copy and thumbnail — ready for scheduling.",
            sentiment: "Neutral",
            owner: "Maya",
            mins: 20,
          },
        ];
        for (const s of samples) {
          if (!primary.inbox.some((item) => item.category === s.category)) {
            primary.inbox.unshift({
              id: uid(),
              channel: s.channel,
              kind: s.kind,
              category: s.category,
              author: s.author,
              text: s.text,
              sentiment: s.sentiment,
              status: "Open",
              owner: s.owner,
              reply: "",
              at: new Date(Date.now() - s.mins * 60000).toISOString(),
            });
            dirty = true;
          }
        }
        primary.meetings ??= [];
        if (!primary.meetings.length) {
          primary.meetings.push({
            id: uid(),
            title: "Weekly campaign & social integration sync",
            date: day(),
            attendees: "Founder, Maya, Nina",
            source: "Direct recording",
            summary:
              "Aligned on 3-level approval flow (Team → Founder → Client), website-informed LinkedIn & Instagram captions, and upcoming Meta auto-publishing tests.",
            actions:
              "1. Confirm test handles for Sharmas and Swati\n2. Finalize Friday reel creative\n3. Review Outlook & YouTube inbox filters",
            by: presets.founder.name,
            at: new Date(Date.now() - 35 * 60000).toISOString(),
          });
          dirty = true;
        }
      }
      const ensureUser = (spec) => {
        let user = db.users.find(
          (v) => v.name.toLowerCase() === spec.name.toLowerCase(),
        );
        if (!user) {
          const salt = uid();
          user = {
            name: spec.name,
            id: uid(),
            role: spec.role,
            client: spec.role === "Admin" ? null : primary?.id || null,
            salt,
            digest: hash(crypto.randomBytes(24).toString("hex"), salt).toString(
              "hex",
            ),
          };
          db.users.push(user);
          dirty = true;
        }
        return user;
      };
      ensureUser(presets.founder);
      ensureUser(presets.team);
      ensureUser(presets.client);
      const found = ensureUser(target);
      if (dirty) await commit(db);
      await auth.issue(found.id);
      return send(200, visible(found));
    }
    if (route === "/reset-password") {
      check(
        auth.local || process.env.ALLOW_DIRECT_PASSWORD_RESET === "true",
        "Self-service password reset requires administrator approval in production. Contact shriram.hr@seenterprises.in.",
      );
      while (failures.length && failures[0] < Date.now() - 60000)
        failures.shift();
      check(failures.length < 10, "Try again in a minute");
      const identifier = clean(a.email || a.name).toLowerCase();
      const password = typeof a.password === "string" ? a.password : "";
      const confirmPassword =
        typeof a.confirmPassword === "string" ? a.confirmPassword : "";
      check(identifier, "Enter your account email or username");
      check(
        password.length >= 10 && password.length <= 1024,
        "New password must be at least 10 characters",
      );
      check(password === confirmPassword, "Passwords do not match");
      const found = db.users.find(
        (v) =>
          (v.email && v.email.toLowerCase() === identifier) ||
          v.name.toLowerCase() === identifier,
      );
      if (!found) {
        failures.push(Date.now());
        throw Error("Unable to reset password. Verify your account details.");
      }
      const salt = uid();
      found.salt = salt;
      found.digest = hash(password, salt).toString("hex");
      if (identifier.includes("@")) found.email = identifier;
      await commit(db);
      await auth.revokeUser?.(found.id);
      await auth.audit?.("password_reset", { targetUser: found.id });
      return send(200, {
        ok: true,
        message: "Password updated and active sessions revoked. Sign in with your new password.",
      });
    }

    if (route === "/setup")
      check(auth.local, "Complete administrator setup on the server first");
    if (["/login", "/setup", "/user"].includes(route))
      check(typeof a.password === "string" && a.password.length <= 1024);
    if (route === "/login" || route === "/setup" || route === "/user") {
      while (failures.length && failures[0] < Date.now() - 60000)
        failures.shift();
      check(failures.length < 10, "Try again in a minute");
      let name = clean(a.name),
        found = db.users.find(
          (v) =>
            v.name.toLowerCase() === name.toLowerCase() ||
            (v.email && v.email.toLowerCase() === name.toLowerCase()),
        );
      if (route === "/login") {
        if (
          !found ||
          !crypto.timingSafeEqual(
            hash(a.password, found.salt),
            Buffer.from(found.digest, "hex"),
          )
        ) {
          failures.push(Date.now());
          throw Error("Invalid login");
        }
      } else {
        check(route === "/setup" ? !db.users.length : u?.role === "Admin");
        check(
          name && !found && a.password.length >= 10,
          "Use a unique name and at least 10 password characters",
        );
        let role = route === "/setup" ? "Admin" : a.role,
          salt = uid();
        check(
          roles.includes(role) &&
            (role === "Admin" || db.clients.some((p) => p.id === a.client)),
        );
        found = {
          name,
          id: uid(),
          client: a.client,
          role,
          salt,
          digest: hash(a.password, salt).toString("hex"),
        };
        db.users.push(found);
        await commit(db);
        if (route === "/user") return send(200, visible(u));
      }

      await auth.issue(found.id);
      return send(200, visible(found));
    }
    if (!u) return send(401, { error: "Sign in again" });
    if (route === "/conversation") {
      let p = db.clients.find((v) => v.id === a.client);
      check(p && canAccess(u, p.id));
      let messages = (p.messages ??= []);
      if (a.send) {
        let text = clean(a.text),
          topic = clean(a.topic),
          reply = clean(a.reply),
          voice = typeof a.voice === "string" ? a.voice : "",
          voiceDuration = Number.isFinite(Number(a.voiceDuration))
            ? Math.max(0, Math.min(600, Math.round(Number(a.voiceDuration))))
            : 0;
        if (voice) {
          check(
            /^data:audio\/[a-z0-9.+-]+(?:;[^;,=]+=[^;,]+)*;base64,[a-zA-Z0-9+/=]+$/i.test(
              voice,
            ) && voice.length < 6000000,
            "Voice note must be a valid audio recording under 4 MB.",
          );
        }
        check(
          (text && text.length <= 4000) || voice,
          "Enter a message or record a voice note.",
        );
        check(!topic || p.posts.some((x) => x.id === topic));
        check(
          !reply || messages.some((m) => m.id === reply && m.topic === topic),
        );
        check(/^[a-f0-9-]{36}$/.test(a.id));
        if (!messages.some((m) => m.id === a.id)) {
          const entry = {
            id: a.id,
            author: u.name,
            user: u.id,
            role: u.role,
            text,
            topic,
            reply,
            at: new Date().toISOString(),
          };
          if (voice) {
            entry.voice = voice;
            entry.voiceDuration = voiceDuration;
          }
          messages.push(entry);
          await commit(db, false);
        }
      }
      return send(200, {
        messages: messages.slice(Number.isSafeInteger(a.after) ? a.after : 0),
        rev: db.rev,
      });
    }
    if (route === "/remove") {
      check(u.role === "Admin" && u.id !== a.id);
      db.users = db.users.filter((x) => x.id !== a.id);
      await commit(db);
      return send(200, visible(u));
    }
    if (route === "/report") {
      let p = db.clients.find((v) => v.id === a.client);
      check(
        canAccess(u, a.client) &&
          p.reports.some((v) => v.filename === a.filename),
      );
      return send(200, await get(a.filename), "application/pdf");
    }
    if (route === "/caption-room") {
      let p = db.clients.find((p) => p.id === a.client),
        t = p?.posts.find((v) => v.id === a.post);
      check(
        p &&
          t &&
          u.role !== "Client" &&
          canAccess(u, p.id) &&
          [0, 6].includes(t.state),
        "Only team members can edit a draft together.",
      );
      check(
        a.version === t.history.length,
        "The saved version changed. Reopen the post.",
      );
      let rooms = (server.captionRooms ??= new Map()),
        now = Date.now();
      for (let [id, room] of rooms)
        if (now - room.at > 600000) rooms.delete(id);
      let room = rooms.get(t.id);
      if (!room || room.version !== a.version) {
        room = {
          at: now,
          version: a.version,
          text: t.copy,
          rev: 0,
          by: "",
          people: new Map(),
        };
        rooms.set(t.id, room);
      }
      room.at = now;
      room.people.set(u.name, now);
      for (let [name, time] of room.people)
        if (now - time > 8000) room.people.delete(name);
      let conflict = false;
      if (typeof a.text === "string") {
        if (a.rev !== room.rev) conflict = true;
        else {
          check(a.text.length < 24000, "Caption too long");
          room.text = a.text;
          room.by = u.name;
          room.rev++;
        }
      }
      return send(200, {
        conflict,
        rev: room.rev,
        text: room.text,
        by: room.by,
        people: Array.from(room.people.keys()),
      });
    }

    if (route === "/review-link") {
      let p = db.clients.find((x) => x.id === a.client),
        t = p?.posts.find((x) => x.id === a.post);
      check(
        (u.role === "Admin" || (u.role === "Manager" && p?.id === u.client)) &&
          t &&
          [2, 3, 4, 5].includes(t.state),
      );
      db.links = (db.links || []).filter(
        (l) => l.until > Date.now() && l.post !== t.id,
      );
      let token = crypto.randomBytes(24).toString("hex");
      if (!a.revoke)
        db.links.push({
          client: p.id,
          post: t.id,
          version: t.history.length,
          token,
          until: Date.now() + 7 * 86400000,
        });
      await commit(db, false);
      return send(200, { token: a.revoke ? "" : token });
    }
    if (route === "/inbox-sync") {
      let p = db.clients.find((x) => x.id === a.client);
      check(
        p &&
          !p.demo &&
          env.SMART_INBOX_URL &&
          (u.role === "Admin" || (u.role === "Manager" && u.client === p.id)),
      );
      let item = p.inbox?.find((v) => v.id === a.id);
      if (a.id)
        check(
          item &&
            item.remoteId &&
            item.reply &&
            !item.delivered &&
            item.kind !== "Mention" &&
            !item.attempt,
          "Reply is unavailable",
        );
      let payload = {
        event: item ? "reply" : "sync",
        client: p.id,
        clientName: p.name,
      };
      if (item) {
        item.attempt = uid();
        await commit(db);
        Object.assign(payload, {
          job: item.attempt,
          remoteId: item.remoteId,
          channel: item.channel,
          kind: item.kind,
          reply: item.reply,
        });
      }
      let result = await fetch(env.SMART_INBOX_URL, {
        method: "POST",
        redirect: "error",
        headers: {
          "Content-Type": "application/json",
          ...(env.SMART_INBOX_TOKEN
            ? { Authorization: "Bearer " + env.SMART_INBOX_TOKEN }
            : {}),
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(30000),
      });
      check(
        result.ok,
        "Connector did not confirm. Check the platform before replying again.",
      );
      let r = await result.json();
      check(db.users.find((v) => v.id === u.id));
      let next = structuredClone(db),
        client = next.clients.find((x) => x.id === p.id);
      if (item) {
        check(
          r.delivered === true,
          "Delivery unconfirmed. Check the platform.",
        );
        let entry = client.inbox.find((v) => v.id === a.id);
        entry.delivered = true;
        entry.status = "Done";
      } else {
        check(
          Array.isArray(r.entries) &&
            r.entries.every(
              (e) => typeof e.remoteId === "string" && e.remoteId.trim(),
            ),
          "Connector must return entries with remoteId",
        );
        apply(next.clients, u, {
          client: p.id,
          op: "inbox",
          d: { entries: r.entries },
        });
        client.synced = new Date().toISOString();
      }
      check(!busy, "Scheduler busy. Check for delivery before trying again.");
      await commit(next);
      return send(200, visible(u));
    }

    if (route === "/content-ideas") {
      check(
        u.role === "Admin" || u.role === "Creator",
        "AI Content Recommendations are available for Founder and Creative Team only.",
      );
      const p = db.clients.find(
        (v) => v.id === a.client && canAccess(u, v.id),
      );
      check(p, "Select a valid client workspace.");
      const byChannel = {};
      const byFormat = {};
      for (const post of p.posts || []) {
        byChannel[post.channel] = (byChannel[post.channel] || 0) + 1;
        byFormat[post.format] = (byFormat[post.format] || 0) + 1;
      }
      const recentPosts = (p.posts || [])
        .slice()
        .sort((x, y) => (y.published || y.date || "").localeCompare(x.published || x.date || ""))
        .slice(0, 25)
        .map((t) => ({
          title: t.title,
          channel: t.channel,
          format: t.format,
          date: t.published || t.date,
          state: t.state,
          metrics: t.metrics || null,
        }));
      const promptText = clean(a.prompt);
      check(promptText, "Enter a message to ask the AI Content Strategist.");
      const priorHistory = Array.isArray(p.aiChat) ? p.aiChat : [];
      const conv =
        Array.isArray(a.conversation) && a.conversation.length
          ? a.conversation
          : priorHistory.map((m) => ({ role: m.role, text: m.text }));
      const result = await ai.recommendContentIdeas({
        client: {
          name: p.name,
          audience: p.audience,
          value: p.value,
          brand: p.brand || "",
          website: p.website || "",
          campaigns: (p.campaigns || []).map((c) => ({
            name: c.name,
            channel: c.channel,
            goal: c.goal,
          })),
        },
        history: {
          totalPosts: (p.posts || []).length,
          channelDistribution: byChannel,
          formatDistribution: byFormat,
          recentAndPublishedPosts: recentPosts,
        },
        prompt: promptText,
        conversation: conv,
      });
      const next = structuredClone(db);
      const target = next.clients.find((v) => v.id === p.id);
      if (target) {
        if (!Array.isArray(target.aiChat)) target.aiChat = [];
        const nowIso = new Date().toISOString();
        target.aiChat.push({
          id: crypto.randomUUID(),
          role: "user",
          text: promptText,
          by: u.name,
          at: nowIso,
        });
        target.aiChat.push({
          id: crypto.randomUUID(),
          role: "assistant",
          text: result.reply,
          ideas: result.ideas || [],
          provider: result.provider,
          model: result.model,
          at: new Date().toISOString(),
        });
        if (target.aiChat.length > 60) {
          target.aiChat = target.aiChat.slice(-60);
        }
        await commit(next);
      }
      return send(200, { ...result, history: target?.aiChat || [] });
    }

    if (route === "/content-ideas-clear") {
      check(
        u.role === "Admin" || u.role === "Creator",
        "AI Content Recommendations are available for Founder and Creative Team only.",
      );
      const p = db.clients.find(
        (v) => v.id === a.client && canAccess(u, v.id),
      );
      check(p, "Select a valid client workspace.");
      const next = structuredClone(db);
      const target = next.clients.find((v) => v.id === p.id);
      if (target) {
        target.aiChat = [];
        await commit(next);
      }
      return send(200, { ok: true, history: [] });
    }

    if (route === "/content-ideas-save") {
      check(
        u.role === "Admin" || u.role === "Creator",
        "AI Content Recommendations are available for Founder and Creative Team only.",
      );
      const p = db.clients.find(
        (v) => v.id === a.client && canAccess(u, v.id),
      );
      check(p, "Select a valid client workspace.");
      const messages = Array.isArray(a.messages) && a.messages.length
        ? a.messages.filter((m) => !m.error)
        : Array.isArray(p.aiChat)
          ? p.aiChat.filter((m) => !m.error)
          : [];
      check(messages.length > 0, "There are no chat messages to save yet.");
      const firstUser = messages.find((m) => m.role === "user")?.text || "AI Strategy Chat";
      const title = clean(a.title) || firstUser.slice(0, 64);
      const next = structuredClone(db);
      const target = next.clients.find((v) => v.id === p.id);
      if (target) {
        if (!Array.isArray(target.savedAiChats)) target.savedAiChats = [];
        target.savedAiChats.unshift({
          id: crypto.randomUUID(),
          title,
          savedBy: u.name,
          savedAt: new Date().toISOString(),
          messages: messages.slice(-60),
        });
        if (target.savedAiChats.length > 30) {
          target.savedAiChats = target.savedAiChats.slice(0, 30);
        }
        await commit(next);
      }
      return send(200, { ok: true, saved: target?.savedAiChats || [] });
    }

    if (route === "/content-ideas-load") {
      check(
        u.role === "Admin" || u.role === "Creator",
        "AI Content Recommendations are available for Founder and Creative Team only.",
      );
      const p = db.clients.find(
        (v) => v.id === a.client && canAccess(u, v.id),
      );
      check(p, "Select a valid client workspace.");
      const saved = (p.savedAiChats || []).find((s) => s.id === a.id);
      check(saved, "Saved chat not found.");
      const next = structuredClone(db);
      const target = next.clients.find((v) => v.id === p.id);
      if (target) {
        target.aiChat = structuredClone(saved.messages || []);
        await commit(next);
      }
      return send(200, { ok: true, history: target?.aiChat || [] });
    }

    if (route === "/content-ideas-delete-saved") {
      check(
        u.role === "Admin" || u.role === "Creator",
        "AI Content Recommendations are available for Founder and Creative Team only.",
      );
      const p = db.clients.find(
        (v) => v.id === a.client && canAccess(u, v.id),
      );
      check(p, "Select a valid client workspace.");
      const next = structuredClone(db);
      const target = next.clients.find((v) => v.id === p.id);
      if (target) {
        target.savedAiChats = (target.savedAiChats || []).filter(
          (s) => s.id !== a.id,
        );
        await commit(next);
      }
      return send(200, { ok: true, saved: target?.savedAiChats || [] });
    }

    if (route === "/mom-generate") {
      check(u.role !== "Client");
      const client = a.client
        ? db.clients.find(
            (v) => v.id === a.client && canAccess(u, v.id),
          )
        : null;
      const transcript = clean(a.transcript);
      const audioSrc = typeof a.voice === "string" ? a.voice : "";
      check(
        transcript || audioSrc,
        "Dictate with Wispr Flow, paste notes, or record a voice clip first.",
      );
      const result = await ai.structureMOM({
        transcript,
        audioSrc,
        clientName: client?.name || "",
        date: clean(a.date) || day(),
      });
      return send(200, result);
    }

    if (route === "/dpdp-export") {
      check(
        u.role === "Admin",
        "Only Founder / Data Fiduciary administrator can export DPDP personal data records.",
      );
      const p = db.clients.find((v) => v.id === a.client);
      check(p, "Select a valid client workspace.");
      await auth.audit?.("dpdp_export", { client: p.id });
      return send(200, {
        exportedAt: new Date().toISOString(),
        framework: "India DPDP Act 2023 (Section 11 - Right to Access)",
        client: {
          id: p.id,
          name: p.name,
          contact: p.contact || "",
          website: p.website || "",
          leadsCount: (p.leads || []).length,
          leads: p.leads || [],
          messagesCount: (p.messages || []).length,
          meetingsCount: (p.meetings || []).length,
          aiChatCount: (p.aiChat || []).length,
        },
      });
    }

    if (route === "/dpdp-erase") {
      check(
        u.role === "Admin",
        "Only Founder / Data Fiduciary administrator can execute DPDP Right to Erasure.",
      );
      const p = db.clients.find((v) => v.id === a.client);
      check(p, "Select a valid client workspace.");
      const next = structuredClone(db);
      const target = next.clients.find((v) => v.id === p.id);
      if (target) {
        target.contact = "";
        target.leads = [];
        target.messages = [];
        target.inbox = [];
        target.meetings = [];
        target.aiChat = [];
        target.savedAiChats = [];
        await commit(next);
      }
      await auth.audit?.("dpdp_erase", { client: p.id });
      return send(200, {
        ok: true,
        message:
          "Personal data (contacts, leads, messages, inbox, meeting recordings, and AI chats) permanently erased under DPDP Act Section 12.",
      });
    }

    if (route === "/mom-send") {
      check(
        u.role === "Admin" || u.role === "Creator" || u.role === "Manager",
        "Only Founder and Creative Team can email meeting minutes.",
      );
      const p = db.clients.find(
        (v) => v.id === a.client && canAccess(u, v.id),
      );
      check(p, "Select a valid client workspace.");
      const to = clean(a.to);
      const emails = to
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      check(
        emails.length > 0 &&
          emails.every((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)),
        "Enter valid recipient email address(es) (comma-separated for multiple).",
      );
      const cc = clean(a.cc);
      const mom = {
        title: clean(a.title) || `${p.name} · Minutes of Meeting`,
        date: /^\d{4}-\d\d-\d\d$/.test(a.date) ? a.date : day(),
        source: clean(a.source) || "Wispr Flow",
        attendees: clean(a.attendees),
        summary: clean(a.summary),
        actions: clean(a.actions),
      };
      check(
        mom.summary || mom.actions,
        "Generate or write the MOM summary / action items before emailing.",
      );
      const pdfBytes = await momPdf(mom, p.name);
      const safeName =
        p.name.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "Client";
      const filename = `Start-Smart-${safeName}-MOM-${mom.date}.pdf`;
      const subject = clean(a.subject) || `${mom.title} (${mom.date})`;
      const note = clean(a.note);
      const sent = await mailer.sendMomEmail({
        to: emails.join(", "),
        cc,
        subject,
        note,
        mom,
        clientName: p.name,
        pdfBytes,
        filename,
        senderRole: u.role,
        senderName:
          u.role === "Admin" ? "Shriram (Founder · Start Smart)" : u.name,
      });
      return send(200, { ...sent, filename });
    }

    if (route === "/report-send") {
      check(
        u.role === "Admin" || u.role === "Creator" || u.role === "Manager",
        "Only Founder and Creative Team can email client performance reports.",
      );
      const p = db.clients.find(
        (v) => v.id === a.client && canAccess(u, v.id),
      );
      check(p, "Select a valid client workspace.");
      const to = clean(a.to);
      check(to && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to), "Enter a valid client email address.");
      const cc = clean(a.cc);
      const fromDate = /^\d{4}-\d\d-\d\d$/.test(a.from) ? a.from : day(-29);
      const toDate = /^\d{4}-\d\d-\d\d$/.test(a.toDate) ? a.toDate : day();
      const rep = report(p, fromDate, toDate);
      const pdfBytes = await pdf(rep);
      const safeName = p.name.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "Client";
      const filename = `Start-Smart-${safeName}-Report-${fromDate}-to-${toDate}.pdf`;
      const subject =
        clean(a.subject) ||
        `${p.name} — Performance & Delivery Report (${fromDate} to ${toDate})`;
      const note = clean(a.note);
      const sent = await mailer.sendReportEmail({
        to,
        cc,
        subject,
        note,
        reportData: rep,
        pdfBytes,
        filename,
        senderRole: u.role,
        senderName: u.role === "Admin" ? "Shriram (Founder · Start Smart)" : u.name,
      });
      return send(200, { ...sent, filename });
    }

    if (route === "/client-brand-kit") {
      const p = db.clients.find((v) => v.id === a.client && canAccess(u, v.id));
      check(p, "Select a valid client workspace.");
      const next = structuredClone(db);
      const target = next.clients.find((v) => v.id === p.id);
      if (target) {
        if (a.logo && typeof a.logo === "string") {
          check(
            /^data:image\/(png|jpeg|webp|gif);base64,[a-zA-Z0-9+/=]+$/.test(a.logo) &&
              a.logo.length < 2200000,
            "Upload a PNG, JPG, or WebP logo up to 1.5 MB.",
          );
          target.logo = a.logo;
        }
        if (a.assetSrc && typeof a.assetSrc === "string") {
          check(
            /^data:(image\/(png|jpeg|webp|gif)|application\/pdf|video\/(mp4|webm));base64,[a-zA-Z0-9+/=]+$/.test(
              a.assetSrc,
            ) && a.assetSrc.length < 12000000,
            "Upload an image, PDF, or MP4/WebM up to 8 MB.",
          );
          target.assets ??= [];
          target.assets.push({
            id: uid(),
            name: clean(a.assetName) || "Brand asset",
            src: a.assetSrc,
            brandAsset: true,
          });
        }
        if (typeof a.color === "string" && /^#[0-9a-fA-F]{3,6}$/.test(a.color.trim())) {
          target.color = a.color.trim();
        }
        if (typeof a.brand === "string" && a.brand.trim()) {
          target.brand = clean(a.brand);
        }
        target.brandKit = target.brandKit || {};
        if (typeof a.voice === "string") target.brandKit.voice = clean(a.voice);
        if (typeof a.typography === "string") target.brandKit.typography = clean(a.typography);
        if (typeof a.hashtags === "string") target.brandKit.hashtags = clean(a.hashtags);
        if (Array.isArray(a.palette)) {
          const cleanPal = a.palette
            .filter((c) => c && /^#[0-9a-fA-F]{3,6}$/.test(String(c.hex || "")))
            .slice(0, 6)
            .map((c) => ({ name: clean(c.name) || "Color", hex: String(c.hex) }));
          if (cleanPal.length) target.brandKit.palette = cleanPal;
        }
        await commit(next);
      }
      return send(200, visible(u));
    }

    if (route === "/brand-kit-analyze") {
      check(u.role !== "Client", "Clients cannot run brand kit analysis.");
      const p = db.clients.find(
        (v) => v.id === a.client && canAccess(u, v.id),
      );
      check(p, "Select a valid client workspace.");
      const siteUrl = clean(a.website) || clean(p.website);
      check(siteUrl, "Enter the company or client website URL first.");
      const kit = await ai.analyzeWebsiteBrandKit({
        clientName: p.name,
        website: siteUrl,
        existingBrand: p.brand || "",
        existingAudience: p.audience || "",
      });
      const next = structuredClone(db);
      const target = next.clients.find((v) => v.id === p.id);
      if (target) {
        target.website = kit.website;
        target.brandKit = kit;
        await commit(next);
      }
      return send(200, { ok: true, website: kit.website, brandKit: kit });
    }

    if (route === "/brand-kit-apply") {
      check(u.role !== "Client", "Clients cannot modify brand profiles.");
      const p = db.clients.find(
        (v) => v.id === a.client && canAccess(u, v.id),
      );
      check(p && p.brandKit, "Analyze a website in Brand Kit first.");
      const next = structuredClone(db);
      const target = next.clients.find((v) => v.id === p.id);
      if (target && target.brandKit) {
        const bk = target.brandKit;
        if (bk.website) target.website = bk.website;
        if (bk.voice) target.brand = bk.voice;
        if (bk.audience) target.audience = bk.audience;
        if (bk.valueProp) target.value = bk.valueProp;
        if (bk.palette?.[0]?.hex) target.color = bk.palette[0].hex;
        await commit(next);
      }
      return send(200, visible(u));
    }

    if (route === "/draft") {
      check(u.role !== "Client" && input.length < 24000);
      const client = a.client
        ? db.clients.find(
            (v) => v.id === a.client && canAccess(u, v.id),
          )
        : null;
      const captionSource = ["website", "post", "both"].includes(a.captionSource)
        ? a.captionSource
        : "both";
      const mediaSrc =
        captionSource === "website"
          ? ""
          : (client && a.asset
              ? client.assets.find((v) => v.id === a.asset)?.src
              : "") || "";
      let siteContext = "";
      const siteUrl =
        clean(a.website) || clean(client?.website) || clean(client?.brandKit?.website);
      if (captionSource === "website" && !siteUrl && !client?.brandKit) {
        throw Error(
          "Add a client website URL in Brand kit & library (or Client Profile) to generate captions from the website.",
        );
      }
      if (captionSource !== "post" && siteUrl) {
        if (client?.brandKit?.siteSummary) {
          siteContext = client.brandKit.siteSummary;
        } else {
          try {
            const info = await ai.fetchWebsiteInfo(siteUrl);
            if (info?.summaryText) siteContext = info.summaryText;
          } catch {}
        }
      }

      const payload = {
        ...a,
        captionSource,
        ...(captionSource !== "post" && siteUrl ? { website: siteUrl } : {}),
        ...(captionSource !== "post" && siteContext
          ? { websiteSummary: siteContext }
          : {}),
        ...(captionSource !== "post" && client?.brandKit
          ? {
              brandKit: {
                summary: client.brandKit.summary,
                voice: client.brandKit.voice,
                audience: client.brandKit.audience,
                valueProp: client.brandKit.valueProp,
                pillars: client.brandKit.pillars,
                hashtags: client.brandKit.hashtags,
              },
            }
          : {}),
      };
      if (captionSource === "post") {
        delete payload.website;
      }
      delete payload.asset;
      const isCampaignPlan = Number(a.count) > 1;
      const result = await ai.generate({
        payload,
        mediaSrc,
        isCampaignPlan,
        captionSource,
      });
      return send(200, result);
    }
    if (route === "/account-connect") {
      const p = db.clients.find((c) => c.id === a.client);
      check(
        p &&
          (u.role === "Admin" || (u.role === "Manager" && u.client === p.id)),
        "Only founders or managers can connect client social APIs.",
      );
      p.accounts ??= [];
      if (a.remove && a.id) {
        p.accounts = p.accounts.filter((v) => v.id !== a.id);
        await commit(db);
        return send(200, visible(u));
      }
      let acc = a.id ? p.accounts.find((v) => v.id === a.id) : null;
      if (!acc) {
        check(clean(a.channel) && clean(a.name), "Channel and handle are required");
        acc = { id: uid(), channel: clean(a.channel), name: clean(a.name) };
        p.accounts.push(acc);
      } else {
        if (clean(a.name)) acc.name = clean(a.name);
        if (clean(a.channel)) acc.channel = clean(a.channel);
      }
      if (a.disconnect) {
        delete acc.apiToken;
        delete acc.apiKey;
        delete acc.apiKeySecret;
        delete acc.apiSecret;
      } else {
        if (typeof a.apiTarget === "string") acc.apiTarget = clean(a.apiTarget);
        if (typeof a.apiExtra === "string") acc.apiExtra = clean(a.apiExtra);
        if (clean(a.apiToken)) acc.apiToken = encryptSecret(clean(a.apiToken));
        if (clean(a.apiKey)) acc.apiKey = encryptSecret(clean(a.apiKey));
        if (clean(a.apiKeySecret))
          acc.apiKeySecret = encryptSecret(clean(a.apiKeySecret));
        if (clean(a.apiSecret)) acc.apiSecret = encryptSecret(clean(a.apiSecret));
      }
      await commit(db);
      return send(200, visible(u));
    }

    if (route === "/publish-now") {
      const p = db.clients.find((c) => c.id === a.client);
      check(
        p &&
          (u.role === "Admin" || (u.role === "Manager" && u.client === p.id)),
        "Only founders or managers can publish directly.",
      );
      let x = a.post ? p.posts.find((t) => t.id === a.post) : null;
      if (x) {
        check(
          [2, 3, 7].includes(x.state),
          "Only approved or scheduled posts can be published directly.",
        );
      } else if (a.quick) {
        check(
          clean(a.quick.channel) && clean(a.quick.copy),
          "Select a channel and enter caption text.",
        );
        x = {
          id: uid(),
          c: 0,
          title: clean(a.quick.title) || `${a.quick.channel} direct post`,
          copy: clean(a.quick.copy),
          tags: clean(a.quick.tags),
          first: clean(a.quick.first),
          format: clean(a.quick.format) || (a.quick.channel === "Instagram" ? "Reel" : "Post"),
          channel: clean(a.quick.channel),
          account: clean(a.quick.account),
          asset: clean(a.quick.asset),
          date: day(),
          time: new Date().toTimeString().slice(0, 5),
          state: 2,
          owner: u.name,
          history: [],
        };
        p.posts.push(x);
      } else {
        check(false, "Select a post to publish.");
      }

      const acc =
        p.accounts.find((v) => v.id === x.account) ||
        p.accounts.find(
          (v) => v.channel === x.channel && publishers.accountConnected(v),
        );
      const useDirect = publishers.canAutoPublish(x.channel, acc);
      check(
        useDirect || hook,
        `Connect ${p.name}'s ${x.channel} API credentials under Clients → Social handles first.`,
      );
      const mediaSrc = p.assets.find((v) => v.id === x.asset)?.src;
      const extraMedia = (x.gallery || []).map(
        (id) => p.assets.find((v) => v.id === id)?.src,
      );
      const r = useDirect
        ? await publishers.publishPost(
            x.channel,
            {
              caption: x.copy,
              firstComment: x.first,
              hashtags: x.tags,
              format: x.format,
              media: mediaSrc,
              additionalMedia: extraMedia,
            },
            acc,
          )
        : await automate("publish", p, x, {
            caption: x.copy,
            firstComment: x.first,
            altText: x.alt,
            hashtags: x.tags,
            format: x.format,
            media: mediaSrc,
            additionalMedia: extraMedia,
          });
      check(clean(r.remoteId));
      x.remoteId = r.remoteId;
      x.state = 4;
      x.published = day();
      x.auto = false;
      record(
        x,
        u.name + " · " + u.role,
        `Published directly via ${x.channel} API${acc ? " (" + acc.name + ")" : ""}`,
      );
      p.messages ??= [];
      p.messages.push({
        id: uid(),
        author: "Start Smart Publisher",
        user: "system",
        role: "Automation",
        topic: x.id,
        reply: "",
        at: new Date().toISOString(),
        text: `Published directly: "${x.title}" is now live on ${x.channel}${acc ? " (" + acc.name + ")" : ""}.`,
      });
      for (const task of p.tasks || []) {
        if (!task.done && task.title.toLowerCase().includes(x.title.toLowerCase())) {
          task.done = true;
        }
      }
      await commit(db);
      return send(200, visible(u));
    }

    if (route === "/profile-avatar") {
      const target = db.users.find((x) => x.id === u.id);
      check(target, "Account not found.");
      const raw = String(a.avatar || "");
      check(
        /^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(raw) &&
          raw.length <= 2.2 * 1024 * 1024,
        "Upload a PNG, JPG, WebP, or GIF image up to 1.5 MB.",
      );
      let finalUrl = raw;
      if (cloudinary.isConfigured()) {
        const uploaded = await cloudinary.uploadDataUrl(raw, {
          folder: "start-smart/avatars",
          publicId: "user-" + String(u.id).replace(/[^a-zA-Z0-9_-]/g, ""),
        });
        finalUrl = uploaded.url;
      }
      target.avatar = finalUrl;
      u.avatar = finalUrl;
      await commit(db);
      return send(200, visible(target));
    }

    check(route === "/action", `Unknown route ${route}. Restart npm run dev to load new routes.`);
    check(a.rev === db.rev, "Workspace changed. Reload before saving.");
    check(!busy, "The scheduler is running. Retry shortly.");
    if (a.op === "transition" && a.d.auto) {
      const targetClient = db.clients.find((c) => c.id === a.client);
      const targetPost = targetClient?.posts.find((t) => t.id === a.id);
      const ch = targetPost?.channel;
      const acc =
        targetClient?.accounts.find((v) => v.id === targetPost?.account) ||
        targetClient?.accounts.find(
          (v) => v.channel === ch && publishers.accountConnected(v),
        );
      check(
        hook || (ch && publishers.canAutoPublish(ch, acc)),
        `Connect ${targetClient?.name || "this client"}'s ${ch || "social"} API credentials first`,
      );
    }
    let next = structuredClone(db);
    apply(next.clients, u, a);
    await commit(next);
    return send(200, visible(u));
  }
  return { handle, tick, bootstrap };
}
module.exports = { context };
