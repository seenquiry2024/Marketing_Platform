const { createHash, createHmac, timingSafeEqual } = require("node:crypto");
const { put } = require("./store");

const GRAPH = "https://graph.facebook.com/v21.0";

function config(creds = {}) {
  const env = process.env;
  return {
    token: creds.token || env.META_PAGE_ACCESS_TOKEN || "",
    igUserId: creds.igUserId || env.META_IG_USER_ID || "",
    fbPageId: creds.fbPageId || env.META_FB_PAGE_ID || "",
    publicUrl: (env.API_PUBLIC_URL || env.RENDER_EXTERNAL_URL || "").replace(
      /\/+$/,
      "",
    ),
    secret: env.JWT_SECRET || "",
  };
}

function status() {
  const c = config();
  return {
    instagram: Boolean(c.token && c.igUserId),
    facebook: Boolean(c.token && c.fbPageId),
  };
}

function canAutoPublish(channel) {
  const s = status();
  if (channel === "Instagram") return s.instagram;
  if (channel === "Facebook") return s.facebook;
  return false;
}

function signMedia(id, exp) {
  const { secret } = config();
  return createHmac("sha256", secret)
    .update(`media:${id}:${exp}`)
    .digest("hex");
}

function verifyMediaSignature(id, exp, sig) {
  if (!id || !exp || !sig) return false;
  const expiry = Number(exp);
  if (!Number.isFinite(expiry) || Date.now() > expiry) return false;
  const expected = signMedia(id, String(expiry));
  const a = Buffer.from(String(sig));
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

function isVideo(src = "", format = "") {
  return (
    format === "Reel" ||
    /^data:video\//i.test(src) ||
    /\.(mp4|mov|webm)(\?|$)/i.test(src)
  );
}

async function resolveMediaUrl(src) {
  if (!src) return "";
  if (/^https:\/\//i.test(src)) return src;
  const { publicUrl } = config();
  if (!publicUrl || !/^https:\/\//i.test(publicUrl)) {
    throw Error(
      "Set API_PUBLIC_URL (HTTPS) on the backend so Meta can fetch uploaded media",
    );
  }
  const key = createHash("sha256").update(src).digest("hex");
  await put(key, Buffer.from(src));
  const exp = String(Date.now() + 15 * 60 * 1000);
  const sig = signMedia(key, exp);
  return `${publicUrl}/media/${key}?exp=${exp}&sig=${sig}`;
}

async function graphPost(endpoint, params, tokenOverride) {
  const token = tokenOverride || config().token;
  const body = new URLSearchParams({ ...params, access_token: token });
  const res = await fetch(`${GRAPH}/${endpoint}`, {
    method: "POST",
    body,
    signal: AbortSignal.timeout(45000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) {
    throw Error(data.error?.message || `Meta API error (${res.status})`);
  }
  return data;
}

async function waitForContainer(containerId, tokenOverride) {
  const token = tokenOverride || config().token;
  for (let i = 0; i < 30; i++) {
    const res = await fetch(
      `${GRAPH}/${containerId}?fields=status_code&access_token=${encodeURIComponent(token)}`,
      { signal: AbortSignal.timeout(15000) },
    );
    const data = await res.json().catch(() => ({}));
    if (data.status_code === "FINISHED") return;
    if (data.status_code === "ERROR" || data.status_code === "EXPIRED") {
      throw Error("Instagram media processing failed: " + data.status_code);
    }
    await new Promise((r) => setTimeout(r, 3000));
  }
  throw Error("Timed out waiting for Instagram media processing");
}

function buildCaption(caption, hashtags) {
  return [caption, hashtags].filter((s) => s && s.trim()).join("\n\n");
}

async function publishInstagram(
  { caption, hashtags, firstComment, format, media, additionalMedia = [] },
  creds = {},
) {
  const { igUserId, token } = config(creds);
  if (!igUserId || !token) throw Error("Instagram API is not configured for this client");
  const fullCaption = buildCaption(caption, hashtags);
  const extras = (additionalMedia || []).filter(Boolean);
  let creationId;

  if (extras.length > 0 && media) {
    // Carousel post
    const items = [media, ...extras];
    const childIds = [];
    for (const item of items) {
      const url = await resolveMediaUrl(item);
      const video = isVideo(item);
      const child = await graphPost(
        `${igUserId}/media`,
        {
          ...(video ? { media_type: "VIDEO", video_url: url } : { image_url: url }),
          is_carousel_item: "true",
        },
        token,
      );
      if (video) await waitForContainer(child.id, token);
      childIds.push(child.id);
    }
    const parent = await graphPost(
      `${igUserId}/media`,
      {
        media_type: "CAROUSEL",
        children: childIds.join(","),
        caption: fullCaption,
      },
      token,
    );
    creationId = parent.id;
  } else {
    if (!media) {
      throw Error("Instagram posts and reels require an attached image or video");
    }
    const url = await resolveMediaUrl(media);
    const video = isVideo(media, format);
    const container = await graphPost(
      `${igUserId}/media`,
      {
        ...(video
          ? { media_type: "REELS", video_url: url, share_to_feed: "true" }
          : { image_url: url }),
        caption: fullCaption,
      },
      token,
    );
    if (video) await waitForContainer(container.id, token);
    creationId = container.id;
  }

  const published = await graphPost(
    `${igUserId}/media_publish`,
    { creation_id: creationId },
    token,
  );

  if (firstComment && firstComment.trim() && published.id) {
    await graphPost(
      `${published.id}/comments`,
      { message: firstComment.trim() },
      token,
    ).catch(() => {});
  }

  return { remoteId: String(published.id) };
}

async function publishFacebook(
  { caption, hashtags, format, media },
  creds = {},
) {
  const { fbPageId, token } = config(creds);
  if (!fbPageId || !token) throw Error("Facebook API is not configured for this client");
  const message = buildCaption(caption, hashtags);

  if (media) {
    const url = await resolveMediaUrl(media);
    if (isVideo(media, format)) {
      const res = await graphPost(
        `${fbPageId}/videos`,
        { file_url: url, description: message },
        token,
      );
      return { remoteId: String(res.id) };
    }
    const res = await graphPost(
      `${fbPageId}/photos`,
      { url, caption: message, published: "true" },
      token,
    );
    return { remoteId: String(res.post_id || res.id) };
  }

  const res = await graphPost(`${fbPageId}/feed`, { message }, token);
  return { remoteId: String(res.id) };
}

async function publishPost(channel, payload, creds = {}) {
  if (channel === "Instagram") return publishInstagram(payload, creds);
  if (channel === "Facebook") return publishFacebook(payload, creds);
  throw Error("Unsupported Meta channel: " + channel);
}

module.exports = {
  status,
  canAutoPublish,
  verifyMediaSignature,
  resolveMediaUrl,
  publishPost,
};
