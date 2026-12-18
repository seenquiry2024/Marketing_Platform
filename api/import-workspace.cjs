const { collections, disconnect, openWorkspace, put } = require("./store");
const fs = require("node:fs/promises");
const path = require("node:path");

async function run() {
  const dir = process.argv[2];
  if (!dir) throw Error("Supply the existing server data directory.");
  const original = JSON.parse(
    await fs.readFile(path.join(dir, "workspace.json"), "utf8"),
  );
  if (!original.users.some((u) => u.role === "Admin"))
    throw Error("Missing administrator");
  const col = await collections();
  const workspace = await openWorkspace();
  if (
    (await col.workspace.countDocuments()) ||
    (await col.account.countDocuments()) ||
    (await col.client.countDocuments())
  )
    throw Error("Requires an empty database");
  for (const client of original.clients)
    for (const report of client.reports || []) {
      if (report.sample) continue;
      if (path.basename(report.filename) !== report.filename)
        throw Error("Invalid report file name");
      await put(
        report.filename,
        await fs.readFile(path.join(dir, report.filename)),
      );
    }
  await workspace.save(original);
  console.log(
    "Imported",
    original.clients.length,
    "clients and",
    original.users.length,
    "accounts",
  );
}

run()
  .catch((e) => {
    console.error(e.code || e.message);
    process.exitCode = 1;
  })
  .finally(() => disconnect());
