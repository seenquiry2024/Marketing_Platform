const fs = require("node:fs");
const dir = "web/public";
fs.mkdirSync(dir, { recursive: true });
const html = fs.readFileSync("outputs/Orbit.html", "utf8");
const scripts = [...html.matchAll(/<script>\s*([\s\S]*?)<\/script>/g)].map(
  (m) => m[1],
);
if (scripts.length !== 3)
  throw Error("Expected icons, PDF engine and workspace");
const css = html.split("<style>")[1].split("</style>")[0];
fs.writeFileSync(dir + "/workspace.css", css);
const runtime = scripts
  .join("\n;\n")
  .replace(
    /function login\(first\)\{[\s\S]*?\nfunction go\(/,
    "function login(first){window.startSmartLogin(first,brand,api)}\nfunction go(",
  )
  .replace(
    "function render(){",
    "function render(){window.startSmartAuthed?.();window.smartSignals?.(p?.signal,poll);",
  )
  .replace(
    "let r=await api('conversation',a)",
    "let signal=p.signal,r=await api('conversation',a);window.smartMessageSent?.(signal)",
  );
if (
  !runtime.includes("window.startSmartLogin") ||
  !runtime.includes("window.smartSignals") ||
  !runtime.includes("window.smartMessageSent")
)
  throw Error("Workspace adapter mismatch");
fs.writeFileSync(dir + "/workspace.js", runtime);
if (fs.existsSync("web/favicon.svg"))
  fs.copyFileSync("web/favicon.svg", dir + "/favicon.svg");
if (fs.existsSync("web/logos")) {
  fs.mkdirSync(dir + "/logos", { recursive: true });
  for (const file of fs.readdirSync("web/logos")) {
    fs.copyFileSync("web/logos/" + file, dir + "/logos/" + file);
  }
}
