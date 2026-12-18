import { PrismaClient, Prisma } from "@prisma/client";
import { createHash } from "node:crypto";
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
} from "@aws-sdk/client-s3";
const env = process.env;
const bucket = env.S3_BUCKET;
const s3 = bucket
  ? new S3Client({
      region: env.AWS_REGION || "auto",
      endpoint: env.S3_ENDPOINT,
    })
  : null;
export const prisma = new PrismaClient();
export async function put(id: string, bytes: Buffer) {
  if (await prisma.media.findUnique({ where: { id }, select: { id: true } }))
    return;
  if (s3)
    await s3.send(
      new PutObjectCommand({ Bucket: bucket, Key: id, Body: bytes }),
    );
  await prisma.media.upsert({
    where: { id },
    update: {},
    create: { id, bucket: !!s3, bytes: s3 ? null : new Uint8Array(bytes) },
  });
}
export async function get(id: string) {
  const file = await prisma.media.findUniqueOrThrow({ where: { id } });
  if (!file.bucket) return Buffer.from(file.bytes!);
  if (!s3) throw Error("Storage unavailable");
  const obj = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: id }));
  return Buffer.from(await obj.Body!.transformToByteArray());
}
type Account = {
  id: string;
  name: string;
  role: string;
  client?: string | null;
  salt: string;
  digest: string;
};
type Brand = { id: string; logo?: string; assets: { src: string }[] };
type Workspace = {
  rev: number;
  users: Account[];
  clients: Brand[];
  links?: Prisma.InputJsonValue[];
};
const where = { id: "agency" };
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
async function media(client: Brand, writing: boolean) {
  async function convert(value: string) {
    if (!value) return value;
    if (!writing)
      return value.startsWith("blob:")
        ? (await get(value.slice(5))).toString()
        : value;
    const key = digest(value);
    await put(key, Buffer.from(value));
    return "blob:" + key;
  }
  if (client.logo) client.logo = await convert(client.logo);
  for (const asset of client.assets) asset.src = await convert(asset.src);
  return client;
}
// Keep the existing workspace revision for edits and a separate write version for chat.
export async function openWorkspace() {
  const snapshot = await prisma.$transaction(async (tx) => {
    const meta = await tx.workspace.findUnique({ where });
    const users = await tx.account.findMany();
    const clients = await tx.client.findMany();
    return { meta, users, clients };
  });
  const { meta, users, clients } = snapshot;
  let version = meta?.version ?? 0;
  const list: Brand[] = [];
  for (const id of meta?.orderIds || []) {
    const raw = clients.find((c) => c.id === id)!.content;
    list.push(await media(raw as unknown as Brand, false));
  }
  const hashes = new Map(list.map((c) => [c.id, digest(JSON.stringify(c))]));
  let accounts = JSON.stringify(users);
  const db = {
    rev: meta?.rev ?? 0,
    links: meta?.links ?? [],
    clients: list,
    users,
  };
  async function save(next: Workspace) {
    const changed: { id: string; content: Brand; hash: string }[] = [];
    for (const c of next.clients) {
      const hash = digest(JSON.stringify(c));
      if (hashes.get(c.id) === hash) continue;
      const content = await media(JSON.parse(JSON.stringify(c)), true);
      changed.push({ id: c.id, content, hash });
    }
    const data = {
      version: version + 1,
      rev: next.rev,
      links: next.links || [],
      orderIds: next.clients.map((c) => c.id),
    };
    await prisma.$transaction(async (tx) => {
      if (!version) await tx.workspace.create({ data: { ...where, ...data } });
      else if (
        !(await tx.workspace.updateMany({ where: { ...where, version }, data }))
          .count
      )
        throw Error("Workspace changed. Reload before saving.");
      for (const { id, content } of changed)
        await tx.client.upsert({
          where: { id },
          create: { id, content },
          update: { content },
        });
      if (accounts !== JSON.stringify(next.users)) {
        const removed = { notIn: next.users.map((u) => u.id) };
        await tx.session.deleteMany({ where: { userId: removed } });
        await tx.account.deleteMany({ where: { id: removed } });
        for (const { id, ...user } of next.users)
          await tx.account.upsert({
            where: { id },
            create: { id, ...user },
            update: user,
          });
      }
    });
    version++;
    accounts = JSON.stringify(next.users);
    for (const c of changed) hashes.set(c.id, c.hash);
  }
  return { db, save };
}
