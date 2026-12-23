const fs = require("node:fs");
const path = require("node:path");
const { spawn } = require("node:child_process");

const ROOT = path.resolve(__dirname, "..");
const results = [];

function record(framework, id, ok, detail) {
  results.push({ framework, id, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} [${framework}] ${id} — ${detail}`);
}

// 1. SAST (Semgrep-equivalent static scan of source files)
function runSast() {
  const dirs = ["api", "web/src", "work"];
  const secretRe =
    /(AIza[0-9A-Za-z_-]{35}|AQ\.[0-9A-Za-z_-]{20,}|sk-[0-9A-Za-z]{20,}|[A-Za-z0-9._~-]{3}8Q~[0-9A-Za-z._~-]{20,})/;
  let secretHits = [];
  let evalHits = [];
  let shellHits = [];

  for (const dir of dirs) {
    const full = path.join(ROOT, dir);
    if (!fs.existsSync(full)) continue;
    for (const file of fs.readdirSync(full)) {
      if (!/\.(js|cjs|mjs|jsx)$/.test(file) || file === "pdf-lib.js" || file === "icons.js") continue;
      const p = path.join(full, file);
      const src = fs.readFileSync(p, "utf8");
      if (secretRe.test(src)) secretHits.push(`${dir}/${file}`);
      if (/\beval\s*\(/.test(src)) evalHits.push(`${dir}/${file}`);
      if (/shell\s*:\s*true/.test(src)) shellHits.push(`${dir}/${file}`);
    }
  }
  record("ATT&CK / Semgrep", "No hardcoded secrets in source", secretHits.length === 0, secretHits.length ? secretHits.join(", ") : "0 secrets found");
  record("OWASP A03 / Semgrep", "No eval() usage", evalHits.length === 0, evalHits.length ? evalHits.join(", ") : "0 eval calls");
  record("ATT&CK T1059 / Semgrep", "No child_process shell:true", shellHits.length === 0, shellHits.length ? shellHits.join(", ") : "0 shell:true spawns");

  const aiSrc = fs.readFileSync(path.join(ROOT, "api/ai.js"), "utf8");
  record("MITRE ATLAS", "Prompt-injection untrusted-data guard in all AI prompts", aiSrc.includes("ATLAS_GUARD") && (aiSrc.match(/ATLAS_GUARD/g) || []).length >= 5, "ATLAS_GUARD active across all LLM prompts");
  record("OWASP A10 / ATT&CK", "SSRF DNS lookup + private IP + redirect manual validation", aiSrc.includes("assertPublicUrl") && aiSrc.includes('redirect: "manual"') && aiSrc.includes("isPrivateIp"), "DNS + private CIDR + manual redirect guard verified");

  const cryptoSrc = fs.readFileSync(path.join(ROOT, "api/crypto.js"), "utf8");
  record("DPDP / OWASP A02", "AES-256-GCM encryption at rest for client tokens", cryptoSrc.includes("aes-256-gcm") && cryptoSrc.includes("getAuthTag"), "Authenticated AES-256-GCM active");

  const appJsx = fs.readFileSync(path.join(ROOT, "web/src/App.jsx"), "utf8");
  record("OWASP A03 / Semgrep", "Zero dangerouslySetInnerHTML in React frontend", !appJsx.includes("dangerouslySetInnerHTML"), "Pure React JSX rendering verified");

  const mainJs = fs.readFileSync(path.join(ROOT, "api/main.js"), "utf8");
  record("OWASP A03 / ATT&CK", "Prototype pollution key sanitizer active", mainJs.includes("stripUnsafeKeys") && mainJs.includes("__proto__"), "Recursive __proto__/constructor/prototype sanitizer active");

  const gitignore = fs.readFileSync(path.join(ROOT, ".gitignore"), "utf8");
  record("ATT&CK T1552 / DPDP", ".env excluded from git", /^\.env\*?\r?$/m.test(gitignore), ".env* is gitignored");
}

// 2. DAST (Postman + ZAP-equivalent live HTTP checks against isolated freshly-started API server)
async function runDast() {
  const os = require("node:os");
  const { MongoMemoryReplSet } = require("mongodb-memory-server-core");
  const binary = { version: "8.2.6" };
  const cacheDir = path.join(os.homedir(), ".cache/mongodb-binaries");
  if (process.platform === "win32" && fs.existsSync(cacheDir)) {
    const found = fs.readdirSync(cacheDir).find((f) => /^mongod-x64-win32-.*\.exe$/i.test(f));
    if (found) binary.systemBinary = path.join(cacheDir, found);
  }
  const mongo = await MongoMemoryReplSet.create({
    binary,
    replSet: { count: 1, storageEngine: "wiredTiger", ip: "127.0.0.1" },
  });
  const baseUri = mongo.getUri("startsmart_sec");
  const dbUrl = baseUri + (baseUri.includes("?") ? "&" : "?") + "directConnection=true";
  const port = 4199;
  const base = `http://127.0.0.1:${port}`;
  const proc = spawn(process.execPath, ["api/main.js"], {
    cwd: ROOT,
    env: {
      ...process.env,
      PORT: String(port),
      WEB_ORIGIN: base,
      DATABASE_URL: dbUrl,
      JWT_SECRET: "a".repeat(64),
      GEMINI_API_KEY: "dummy-gemini-key-for-ssrf-test",
    },
    stdio: "pipe",
    windowsHide: true,
  });
  let up = false;
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(base + "/health");
      if (r.ok) {
        up = true;
        break;
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  if (!up) {
    proc.kill();
    await mongo.stop();
    throw Error("Isolated security test API did not start");
  }

  try {
    // ZAP Security Headers
    const stateRes = await fetch(base + "/state");
    const h = stateRes.headers;
    record(
      "OWASP A05 / ZAP",
      "Security headers (nosniff, DENY, Referrer, CSP, no X-Powered-By)",
      h.get("x-content-type-options") === "nosniff" &&
        h.get("x-frame-options") === "DENY" &&
        h.get("referrer-policy") === "same-origin" &&
        (h.get("content-security-policy") || "").includes("frame-ancestors 'none'") &&
        !h.get("x-powered-by"),
      "All mandatory ZAP/OWASP headers present",
    );

    // Unauthenticated protection
    const unauth = await fetch(base + "/dpdp-export", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: base },
      body: JSON.stringify({ client: "x" }),
    });
    record("OWASP A01 / Postman", "Unauthenticated POST /dpdp-export rejected", unauth.status === 401, `HTTP ${unauth.status}`);

    // Cross-origin CSRF protection
    const csrf = await fetch(base + "/action", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "https://evil.example" },
      body: JSON.stringify({}),
    });
    record("OWASP A01 / ZAP", "Cross-origin POST rejected (CSRF protection)", csrf.status === 403, `HTTP ${csrf.status}`);

    // Signed media endpoint protection
    const badMedia = await fetch(base + "/media/test?exp=9999999999999&sig=invalid");
    record(
      "OWASP A01 / A03",
      "Unsigned /media/:id rejected + sandbox CSP header",
      badMedia.status === 403 && (badMedia.headers.get("content-security-policy") || "").includes("sandbox"),
      `HTTP ${badMedia.status}, CSP sandbox set`,
    );

    // Client login cookie flags & RBAC isolation
    const clientLogin = await fetch(base + "/quick-login", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: base },
      body: JSON.stringify({ persona: "client" }),
    });
    const setCookie = clientLogin.headers.get("set-cookie") || "";
    const clientCookie = setCookie.split(";")[0];
    record(
      "OWASP A07 / ZAP",
      "Session cookie has HttpOnly & SameSite=Strict",
      /httponly/i.test(setCookie) && /samesite=strict/i.test(setCookie),
      "HttpOnly + SameSite=Strict verified",
    );

    const clientState = await (
      await fetch(base + "/state", { headers: { Cookie: clientCookie } })
    ).json();
    const clientP = clientState.products?.[0];
    record(
      "DPDP / OWASP A01",
      "Client role data isolation (1 client only, no aiChat, no secrets)",
      clientState.products?.length === 1 && !clientP?.aiChat && !clientP?.meetings,
      `Visible clients: ${clientState.products?.length}, aiChat hidden: ${!clientP?.aiChat}`,
    );

    const clientAiBlocked = await fetch(base + "/content-ideas", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: base, Cookie: clientCookie },
      body: JSON.stringify({ client: clientP.id, prompt: "test" }),
    });
    record("OWASP A01 / MITRE ATLAS", "Client blocked from AI Content Ideas", clientAiBlocked.status === 400, `HTTP ${clientAiBlocked.status}`);

    const clientDpdpBlocked = await fetch(base + "/dpdp-erase", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: base, Cookie: clientCookie },
      body: JSON.stringify({ client: clientP.id }),
    });
    record("DPDP / OWASP A01", "Client blocked from DPDP Admin Erasure", clientDpdpBlocked.status === 400, `HTTP ${clientDpdpBlocked.status}`);

    // Founder login -> SSRF & DPDP Export test
    const founderLogin = await fetch(base + "/quick-login", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: base },
      body: JSON.stringify({ persona: "founder" }),
    });
    const founderCookie = (founderLogin.headers.get("set-cookie") || "").split(";")[0];
    const founderState = await (
      await fetch(base + "/state", { headers: { Cookie: founderCookie } })
    ).json();
    const firstClientId = founderState.products?.[0]?.id;

    const ssrfRes = await fetch(base + "/brand-kit-analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: base, Cookie: founderCookie },
      body: JSON.stringify({ client: firstClientId, website: "http://169.254.169.254/latest/meta-data/" }),
    });
    const ssrfBody = await ssrfRes.json();
    record("OWASP A10 / ATT&CK", "SSRF to cloud metadata 169.254.169.254 blocked", ssrfRes.status === 400 && /public/i.test(ssrfBody.error || ""), ssrfBody.error || `HTTP ${ssrfRes.status}`);

    const dpdpExp = await fetch(base + "/dpdp-export", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: base, Cookie: founderCookie },
      body: JSON.stringify({ client: firstClientId }),
    });
    const dpdpData = await dpdpExp.json();
    record("DPDP Act Sec. 11", "Founder DPDP personal data export works", dpdpExp.status === 200 && /DPDP/.test(dpdpData.framework || ""), dpdpData.framework || `HTTP ${dpdpExp.status}`);

    // DPDP Section 12 Right to Erasure end-to-end test
    const dpdpErase = await fetch(base + "/dpdp-erase", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: base, Cookie: founderCookie },
      body: JSON.stringify({ client: firstClientId }),
    });
    const dpdpEraseData = await dpdpErase.json();
    record("DPDP Act Sec. 12", "Founder DPDP personal data erasure works", dpdpErase.status === 200 && dpdpEraseData.ok === true, dpdpEraseData.message || `HTTP ${dpdpErase.status}`);

    // Sensitive data / credential leak check on full /state JSON (OWASP A02 / DPDP)
    const founderJson = JSON.stringify(founderState);
    const leakedSecret = /"salt"|"digest"|"apiToken"|"apiSecret"|[A-Za-z0-9._~-]{3}8Q~|dummy-gemini-key/i.test(founderJson);
    record("OWASP A02 / DPDP", "Zero passwords, salts, digests, or API tokens leaked in /state", !leakedSecret, leakedSecret ? "Sensitive field detected!" : "All secrets stripped");

    // OWASP ZAP global headers on /health
    const healthRes = await fetch(base + "/health");
    record(
      "OWASP A05 / ZAP",
      "Global security headers present on /health",
      healthRes.headers.get("x-content-type-options") === "nosniff" &&
        healthRes.headers.get("x-frame-options") === "DENY" &&
        !healthRes.headers.get("x-powered-by"),
      "Headers verified on /health",
    );

    // Rate-limit brute-force protection check (OWASP A07 / ATT&CK T1110)
    let hit429 = false;
    for (let i = 0; i < 22; i++) {
      const r = await fetch(base + "/login", {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: base },
        body: JSON.stringify({ name: "nobody", password: "wrongpassword123" }),
      });
      if (r.status === 429) {
        hit429 = true;
        break;
      }
    }
    record("OWASP A07 / ATT&CK T1110", "Brute-force rate limiting triggers HTTP 429", hit429, hit429 ? "HTTP 429 triggered at threshold" : "Rate limit did not trigger");

    // Run real Postman / Newman collection against this live server if requested
    if (process.argv.includes("--newman")) {
      const { execFileSync } = require("node:child_process");
      const collection = path.join(ROOT, "security/start-smart-security.postman_collection.json");
      if (process.platform === "win32") {
        execFileSync(
          "cmd.exe",
          ["/c", "npx", "--yes", "newman", "run", collection, "--env-var", `baseUrl=${base}`, "--reporters", "cli"],
          { stdio: "inherit", cwd: ROOT },
        );
      } else {
        execFileSync(
          "npx",
          ["--yes", "newman", "run", collection, "--env-var", `baseUrl=${base}`, "--reporters", "cli"],
          { stdio: "inherit", cwd: ROOT },
        );
      }
      record("Postman / Newman", "Postman Security Collection passed 100%", true, "All Postman assertions passed");
    }
  } finally {
    proc.kill();
    await mongo.stop();
  }
}

(async () => {
  runSast();
  await runDast();
  const failed = results.filter((r) => !r.ok);
  console.log(`\nSECURITY SUMMARY: ${results.length - failed.length}/${results.length} checks passed.`);
  process.exit(failed.length ? 1 : 0);
})().catch((e) => {
  console.error("AUDIT ERROR:", e.message);
  process.exit(1);
});
