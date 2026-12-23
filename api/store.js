const { MongoClient, Binary } = require("mongodb");
const { createHash } = require("node:crypto");
const cloudinary = require("./cloudinary");
const {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
} = require("@aws-sdk/client-s3");

const env = process.env;
const bucket = env.S3_BUCKET;
const s3 = bucket
  ? new S3Client({
      region: env.AWS_REGION || "auto",
      endpoint: env.S3_ENDPOINT,
    })
  : null;

let client = null;
let database = null;

async function connect() {
  if (database) return database;
  if (!env.DATABASE_URL) throw Error("Set DATABASE_URL");
  let lastErr;
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      client = new MongoClient(env.DATABASE_URL, {
        serverSelectionTimeoutMS: 8000,
      });
      await client.connect();
      database = client.db();
      return database;
    } catch (err) {
      lastErr = err;
      await client?.close().catch(() => {});
      client = null;
      if (attempt < 4) await new Promise((r) => setTimeout(r, 1000));
    }
  }
  throw lastErr;
}

async function disconnect() {
  if (client) {
    await client.close();
    client = null;
    database = null;
  }
}

async function collections() {
  const db = await connect();
  return {
    workspace: db.collection("Workspace"),
    client: db.collection("Client"),
    account: db.collection("Account"),
    session: db.collection("Session"),
    media: db.collection("Media"),
  };
}

async function withTransaction(fn) {
  await connect();
  const session = client.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}

async function put(id, bytes) {
  const col = await collections();
  if (await col.media.findOne({ _id: id }, { projection: { _id: 1 } })) return;
  if (s3) {
    await s3.send(
      new PutObjectCommand({ Bucket: bucket, Key: id, Body: bytes }),
    );
  }
  await col.media.updateOne(
    { _id: id },
    {
      $setOnInsert: {
        _id: id,
        bucket: !!s3,
        bytes: s3 ? null : new Binary(bytes),
      },
    },
    { upsert: true },
  );
}

async function get(id) {
  const col = await collections();
  const file = await col.media.findOne({ _id: id });
  if (!file) throw Error("Media not found");
  if (!file.bucket) {
    if (Buffer.isBuffer(file.bytes)) return file.bytes;
    return Buffer.from(
      file.bytes.buffer,
      file.bytes.buffer.byteOffset,
      file.bytes.length(),
    );
  }
  if (!s3) throw Error("Storage unavailable");
  const obj = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: id }));
  return Buffer.from(await obj.Body.transformToByteArray());
}

const where = { _id: "agency" };
const digest = (s) => createHash("sha256").update(s).digest("hex");
const toAccount = ({ _id, ...rest }) => ({ id: _id, ...rest });

async function media(brand, writing) {
  const folder = `start-smart/${brand.id || "workspace"}`;
  async function convert(value) {
    if (!value || typeof value !== "string") return value;
    if (/^https?:\/\//i.test(value)) return value;
    if (!writing) {
      return value.startsWith("blob:")
        ? (await get(value.slice(5))).toString()
        : value;
    }
    const key = digest(value);
    if (cloudinary.isConfigured() && value.startsWith("data:")) {
      try {
        const uploaded = await cloudinary.uploadDataUrl(value, {
          folder,
          publicId: key.slice(0, 24),
        });
        return uploaded.url;
      } catch {}
    }
    await put(key, Buffer.from(value));
    return "blob:" + key;
  }
  if (brand.logo) brand.logo = await convert(brand.logo);
  for (const asset of brand.assets || []) asset.src = await convert(asset.src);
  for (const msg of brand.messages || []) {
    if (msg.voice) msg.voice = await convert(msg.voice);
  }
  for (const entry of brand.inbox || []) {
    if (entry.voice) entry.voice = await convert(entry.voice);
  }
  for (const meeting of brand.meetings || []) {
    if (meeting.voice) meeting.voice = await convert(meeting.voice);
  }
  return brand;
}

// Keep the existing workspace revision for edits and a separate write version for chat.
async function openWorkspace() {
  const col = await collections();
  const snapshot = await withTransaction(async (session) => {
    const meta = await col.workspace.findOne(where, { session });
    const rawUsers = await col.account.find({}, { session }).toArray();
    const clients = await col.client.find({}, { session }).toArray();
    return { meta, users: rawUsers.map(toAccount), clients };
  });

  const { meta, users, clients } = snapshot;
  let version = meta?.version ?? 0;
  const list = [];
  for (const id of meta?.orderIds || []) {
    const raw = clients.find((c) => c._id === id).content;
    list.push(await media(raw, false));
  }
  const hashes = new Map(list.map((c) => [c.id, digest(JSON.stringify(c))]));
  let accounts = JSON.stringify(users);
  const db = {
    rev: meta?.rev ?? 0,
    links: meta?.links ?? [],
    clients: list,
    users,
  };

  async function save(next) {
    const changed = (
      await Promise.all(
        next.clients.map(async (c) => {
          const hash = digest(JSON.stringify(c));
          if (hashes.get(c.id) === hash) return null;
          const content = await media(JSON.parse(JSON.stringify(c)), true);
          return { id: c.id, content, hash };
        }),
      )
    ).filter(Boolean);
    const liveMeta = await col.workspace.findOne(where, {
      projection: { version: 1 },
    });
    const currentVersion = liveMeta?.version ?? 0;
    const nextVersion = Math.max(version, currentVersion) + 1;
    const data = {
      version: nextVersion,
      rev: next.rev,
      links: next.links || [],
      orderIds: next.clients.map((c) => c.id),
    };
    await withTransaction(async (session) => {
      await col.workspace.replaceOne(
        where,
        { ...where, ...data },
        { upsert: true, session },
      );
      for (const { id, content } of changed) {
        await col.client.replaceOne(
          { _id: id },
          { _id: id, content },
          { upsert: true, session },
        );
      }
      if (accounts !== JSON.stringify(next.users)) {
        const keepIds = next.users.map((u) => u.id);
        await col.session.deleteMany(
          { userId: { $nin: keepIds } },
          { session },
        );
        await col.account.deleteMany({ _id: { $nin: keepIds } }, { session });
        for (const { id, ...user } of next.users) {
          await col.account.replaceOne(
            { _id: id },
            { _id: id, ...user },
            { upsert: true, session },
          );
        }
      }
    });
    version = nextVersion;
    accounts = JSON.stringify(next.users);
    for (const c of changed) hashes.set(c.id, c.hash);
  }

  return { db, save };
}

module.exports = {
  connect,
  disconnect,
  collections,
  withTransaction,
  put,
  get,
  openWorkspace,
};
