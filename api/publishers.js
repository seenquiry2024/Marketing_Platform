const { createHmac, randomBytes } = require("node:crypto");
const meta = require("./meta");
const { decryptSecret } = require("./crypto");

const GRAPH = "https://graph.facebook.com/v21.0";

function buildCaption(caption, hashtags) {
  return [caption, hashtags].filter((s) => s && s.trim()).join("\n\n");
}

function parseDataUrl(src = "") {
  const match = String(src).match(/^data:([^;]+);base64,([\s\S]+)$/);
  if (!match) return null;
  return {
    mime: match[1],
    base64: match[2],
    buffer: Buffer.from(match[2], "base64"),
  };
}

function isVideo(src = "", format = "") {
  return (
    format === "Reel" ||
    format === "Video" ||
    /^data:video\//i.test(src) ||
    /\.(mp4|mov|webm)(\?|$)/i.test(src)
  );
}

function status() {
  const env = process.env;
  const m = meta.status();
  return {
    instagram: m.instagram,
    facebook: m.facebook,
    linkedin: Boolean(env.LINKEDIN_ACCESS_TOKEN && env.LINKEDIN_AUTHOR_URN),
    x: Boolean(
      env.X_BEARER_USER_TOKEN ||
        (env.X_API_KEY &&
          env.X_API_SECRET &&
          env.X_ACCESS_TOKEN &&
          env.X_ACCESS_SECRET),
    ),
    whatsapp: Boolean(
      env.WHATSAPP_ACCESS_TOKEN &&
        env.WHATSAPP_PHONE_NUMBER_ID &&
        env.WHATSAPP_RECIPIENT_NUMBERS,
    ),
  };
}

function accountCreds(account) {
  if (!account) return {};
  return {
    token: decryptSecret(account.apiToken || ""),
    target: account.apiTarget || "",
    extra: account.apiExtra || "",
    apiKey: decryptSecret(account.apiKey || ""),
    apiKeySecret: decryptSecret(account.apiKeySecret || ""),
    apiSecret: decryptSecret(account.apiSecret || ""),
  };
}

function accountConnected(account) {
  if (!account) return false;
  const ch = account.channel;
  const hasToken = Boolean(account.apiToken);
  const hasTarget = Boolean(account.apiTarget);
  if (ch === "Instagram" || ch === "Facebook" || ch === "LinkedIn") {
    return hasToken && hasTarget;
  }
  if (ch === "X") {
    return (
      hasToken &&
      Boolean(
        account.apiSecret
          ? account.apiKey && account.apiKeySecret
          : true,
      )
    );
  }
  if (ch === "WhatsApp") {
    return hasToken && hasTarget && Boolean(account.apiExtra);
  }
  return false;
}

function canAutoPublish(channel, account = null) {
  if (accountConnected(account)) return true;
  const s = status();
  if (channel === "Instagram") return s.instagram;
  if (channel === "Facebook") return s.facebook;
  if (channel === "LinkedIn") return s.linkedin;
  if (channel === "X") return s.x;
  if (channel === "WhatsApp") return s.whatsapp;
  return false;
}

function anyConnected() {
  const s = status();
  return s.instagram || s.facebook || s.linkedin || s.x || s.whatsapp;
}

// ---------- LinkedIn REST Posts API ----------
async function publishLinkedIn({ caption, hashtags, format, media }, creds = {}) {
  const env = process.env;
  const token = creds.token || env.LINKEDIN_ACCESS_TOKEN;
  const author = creds.target || env.LINKEDIN_AUTHOR_URN;
  if (!token || !author) throw Error("LinkedIn API is not configured for this client");

  const headers = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    "X-Restli-Protocol-Version": "2.0.0",
    "LinkedIn-Version": "202409",
  };

  const commentary = buildCaption(caption, hashtags);
  let content;

  if (media) {
    const parsed = parseDataUrl(media);
    let bytes;
    let mime = "image/jpeg";
    if (parsed) {
      bytes = parsed.buffer;
      mime = parsed.mime;
    } else if (/^https:\/\//i.test(media)) {
      const dl = await fetch(media, { signal: AbortSignal.timeout(30000) });
      if (!dl.ok) throw Error("Could not fetch media URL for LinkedIn");
      mime = dl.headers.get("content-type") || mime;
      bytes = Buffer.from(await dl.arrayBuffer());
    }

    if (bytes && !isVideo(media, format)) {
      const initRes = await fetch(
        "https://api.linkedin.com/rest/images?action=initializeUpload",
        {
          method: "POST",
          headers,
          body: JSON.stringify({ initializeUploadRequest: { owner: author } }),
          signal: AbortSignal.timeout(20000),
        },
      );
      const initData = await initRes.json().catch(() => ({}));
      if (!initRes.ok || !initData.value?.uploadUrl) {
        throw Error(
          initData.message || `LinkedIn image init failed (${initRes.status})`,
        );
      }
      const putRes = await fetch(initData.value.uploadUrl, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": mime,
        },
        body: bytes,
        signal: AbortSignal.timeout(45000),
      });
      if (!putRes.ok) {
        throw Error(`LinkedIn image upload failed (${putRes.status})`);
      }
      content = { media: { id: initData.value.image } };
    }
  }

  const body = {
    author,
    commentary,
    visibility: "PUBLIC",
    distribution: {
      feedDistribution: "MAIN_FEED",
      targetEntities: [],
      thirdPartyDistributionChannels: [],
    },
    lifecycleState: "PUBLISHED",
    isReshareDisabledByAuthor: false,
    ...(content ? { content } : {}),
  };

  const res = await fetch("https://api.linkedin.com/rest/posts", {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw Error(err.message || `LinkedIn API error (${res.status})`);
  }
  const remoteId =
    res.headers.get("x-restli-id") ||
    res.headers.get("x-linkedin-id") ||
    `li-${Date.now()}`;
  return { remoteId };
}

// ---------- X (Twitter) API v2 with OAuth 1.0a or OAuth 2.0 User Token ----------
function pct(str) {
  return encodeURIComponent(String(str)).replace(
    /[!'()*]/g,
    (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase(),
  );
}

function oauth1Header(method, url, extraParams = {}, creds = {}) {
  const env = process.env;
  const apiKey = creds.apiKey || env.X_API_KEY;
  const apiSecret = creds.apiKeySecret || env.X_API_SECRET;
  const accessToken = creds.token || env.X_ACCESS_TOKEN;
  const accessSecret = creds.apiSecret || env.X_ACCESS_SECRET;
  const oauth = {
    oauth_consumer_key: apiKey,
    oauth_nonce: randomBytes(16).toString("hex"),
    oauth_signature_method: "HMAC-SHA1",
    oauth_timestamp: String(Math.floor(Date.now() / 1000)),
    oauth_token: accessToken,
    oauth_version: "1.0",
  };
  const all = { ...extraParams, ...oauth };
  const baseParams = Object.keys(all)
    .sort()
    .map((k) => `${pct(k)}=${pct(all[k])}`)
    .join("&");
  const baseString = [method.toUpperCase(), pct(url), pct(baseParams)].join(
    "&",
  );
  const signingKey = `${pct(apiSecret)}&${pct(accessSecret)}`;
  oauth.oauth_signature = createHmac("sha1", signingKey)
    .update(baseString)
    .digest("base64");

  return (
    "OAuth " +
    Object.keys(oauth)
      .sort()
      .map((k) => `${pct(k)}="${pct(oauth[k])}"`)
      .join(", ")
  );
}

async function publishX({ caption, hashtags, format, media }, creds = {}) {
  const env = process.env;
  const hasOAuth1 = Boolean(
    (creds.apiKey || env.X_API_KEY) &&
      (creds.apiKeySecret || env.X_API_SECRET) &&
      (creds.token || env.X_ACCESS_TOKEN) &&
      (creds.apiSecret || env.X_ACCESS_SECRET),
  );
  const bearerUser = (!creds.apiSecret && creds.token) || env.X_BEARER_USER_TOKEN;
  if (!hasOAuth1 && !bearerUser) throw Error("X (Twitter) API is not configured for this client");

  let mediaIds = [];
  if (media && hasOAuth1 && !isVideo(media, format)) {
    const parsed = parseDataUrl(media);
    if (parsed) {
      const uploadUrl = "https://upload.twitter.com/1.1/media/upload.json";
      const formParams = { media_data: parsed.base64 };
      const upRes = await fetch(uploadUrl, {
        method: "POST",
        headers: {
          Authorization: oauth1Header("POST", uploadUrl, formParams, creds),
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams(formParams),
        signal: AbortSignal.timeout(45000),
      });
      const upData = await upRes.json().catch(() => ({}));
      if (upRes.ok && upData.media_id_string) {
        mediaIds.push(upData.media_id_string);
      }
    }
  }

  const text = buildCaption(caption, hashtags).slice(0, 280);
  const tweetUrl = "https://api.twitter.com/2/tweets";
  const payload = {
    text,
    ...(mediaIds.length ? { media: { media_ids: mediaIds } } : {}),
  };

  const res = await fetch(tweetUrl, {
    method: "POST",
    headers: {
      Authorization: hasOAuth1
        ? oauth1Header("POST", tweetUrl, {}, creds)
        : `Bearer ${bearerUser}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(30000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.data?.id) {
    throw Error(data.detail || data.title || `X API error (${res.status})`);
  }
  return { remoteId: String(data.data.id) };
}

// ---------- WhatsApp Business Cloud API ----------
async function publishWhatsApp({ caption, hashtags, format, media }, creds = {}) {
  const env = process.env;
  const token = creds.token || env.WHATSAPP_ACCESS_TOKEN;
  const phoneId = creds.target || env.WHATSAPP_PHONE_NUMBER_ID;
  const recipients = (creds.extra || env.WHATSAPP_RECIPIENT_NUMBERS || "")
    .split(",")
    .map((s) => s.replace(/[^\d]/g, ""))
    .filter(Boolean);
  if (!token || !phoneId || !recipients.length) {
    throw Error("WhatsApp Cloud API is not configured for this client");
  }

  const text = buildCaption(caption, hashtags);
  let mediaUrl = "";
  if (media) {
    mediaUrl = await meta.resolveMediaUrl(media);
  }
  const video = isVideo(media, format);
  const ids = [];

  for (const to of recipients) {
    const body = mediaUrl
      ? {
          messaging_product: "whatsapp",
          to,
          type: video ? "video" : "image",
          [video ? "video" : "image"]: { link: mediaUrl, caption: text },
        }
      : {
          messaging_product: "whatsapp",
          to,
          type: "text",
          text: { body: text },
        };
    const res = await fetch(`${GRAPH}/${phoneId}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30000),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.error) {
      throw Error(data.error?.message || `WhatsApp API error (${res.status})`);
    }
    ids.push(data.messages?.[0]?.id || `wa-${Date.now()}`);
  }

  return { remoteId: ids.join(",") };
}

async function publishPost(channel, payload, account = null) {
  const creds = accountCreds(account);
  if (channel === "Instagram") {
    return meta.publishPost(channel, payload, {
      token: creds.token,
      igUserId: creds.target,
    });
  }
  if (channel === "Facebook") {
    return meta.publishPost(channel, payload, {
      token: creds.token,
      fbPageId: creds.target,
    });
  }
  if (channel === "LinkedIn") return publishLinkedIn(payload, creds);
  if (channel === "X") return publishX(payload, creds);
  if (channel === "WhatsApp") return publishWhatsApp(payload, creds);
  throw Error("Direct publishing is not supported for channel: " + channel);
}

module.exports = {
  status,
  accountConnected,
  canAutoPublish,
  anyConnected,
  publishPost,
};
