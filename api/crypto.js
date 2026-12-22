const {
  createHash,
  createCipheriv,
  createDecipheriv,
  randomBytes,
} = require("node:crypto");

function deriveKey() {
  const secret = process.env.JWT_SECRET || "";
  if (!secret || secret.length < 16) {
    throw Error("JWT_SECRET is required to encrypt account credentials");
  }
  return createHash("sha256").update("start-smart-creds:" + secret).digest();
}

function encryptSecret(plain) {
  if (!plain || typeof plain !== "string") return "";
  if (plain.startsWith("enc:")) return plain;
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", deriveKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(plain, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `enc:${iv.toString("base64")}:${tag.toString("base64")}:${encrypted.toString("base64")}`;
}

function decryptSecret(value) {
  if (!value || typeof value !== "string") return "";
  if (!value.startsWith("enc:")) return value;
  const parts = value.split(":");
  if (parts.length !== 4) return "";
  const iv = Buffer.from(parts[1], "base64");
  const tag = Buffer.from(parts[2], "base64");
  const data = Buffer.from(parts[3], "base64");
  const decipher = createDecipheriv("aes-256-gcm", deriveKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString(
    "utf8",
  );
}

module.exports = { encryptSecret, decryptSecret };
