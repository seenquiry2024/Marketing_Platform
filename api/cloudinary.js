const { createHash } = require("node:crypto");

function config() {
  const cloudName = (process.env.CLOUDINARY_CLOUD_NAME || "").trim();
  const apiKey = (process.env.CLOUDINARY_API_KEY || "").trim();
  const apiSecret = (process.env.CLOUDINARY_API_SECRET || "").trim();
  return {
    enabled: Boolean(cloudName && apiKey && apiSecret),
    cloudName,
    apiKey,
    apiSecret,
  };
}

function isConfigured() {
  return config().enabled;
}

function signParams(params, apiSecret) {
  const str = Object.keys(params)
    .filter((k) => params[k] !== undefined && params[k] !== "")
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("&");
  return createHash("sha1")
    .update(str + apiSecret)
    .digest("hex");
}

async function uploadDataUrl(dataUrl, { folder = "start-smart", publicId = "" } = {}) {
  const cfg = config();
  if (!cfg.enabled) throw Error("Cloudinary is not configured");
  const m = String(dataUrl || "").match(/^data:([^;]+);base64,/i);
  if (!m) throw Error("Expected a base64 data URL");
  const mime = m[1].toLowerCase();
  const resourceType = mime.startsWith("image/")
    ? "image"
    : mime.startsWith("video/") || mime.startsWith("audio/")
      ? "video"
      : "raw";

  const timestamp = Math.floor(Date.now() / 1000);
  const signable = {
    folder,
    ...(publicId ? { public_id: publicId, overwrite: "true" } : {}),
    timestamp,
  };
  const signature = signParams(signable, cfg.apiSecret);

  const form = new FormData();
  form.append("file", dataUrl);
  form.append("api_key", cfg.apiKey);
  form.append("timestamp", String(timestamp));
  form.append("folder", folder);
  if (publicId) {
    form.append("public_id", publicId);
    form.append("overwrite", "true");
  }
  form.append("signature", signature);

  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/${resourceType}/upload`;
  const res = await fetch(endpoint, {
    method: "POST",
    body: form,
    signal: AbortSignal.timeout(30000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.secure_url) {
    throw Error(data.error?.message || `Cloudinary upload failed (${res.status})`);
  }
  return {
    url: data.secure_url,
    publicId: data.public_id,
    resourceType,
  };
}

module.exports = { isConfigured, config, uploadDataUrl };
