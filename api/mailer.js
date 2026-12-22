const nodemailer = require("nodemailer");

const FOUNDER_EMAIL = process.env.FOUNDER_EMAIL || "shriram.hr@seenterprises.in";
const DEFAULT_SMTP_HOST = "smtp.office365.com";
const DEFAULT_SMTP_PORT = 587;

function mailerStatus() {
  const env = process.env;
  if (env.AZURE_TENANT_ID && env.AZURE_CLIENT_ID && env.AZURE_CLIENT_SECRET) {
    return {
      configured: true,
      mode: "Microsoft Graph",
      from: `Shriram · Start Smart <${FOUNDER_EMAIL}>`,
      founderEmail: FOUNDER_EMAIL,
    };
  }
  const host = env.SMTP_HOST || DEFAULT_SMTP_HOST;
  const user = env.SMTP_USER || FOUNDER_EMAIL;
  if (host && user && env.SMTP_PASS) {
    return {
      configured: true,
      mode: "Outlook SMTP",
      host,
      from: env.SMTP_FROM || `Shriram · Start Smart <${FOUNDER_EMAIL}>`,
      founderEmail: FOUNDER_EMAIL,
    };
  }
  if (env.RESEND_API_KEY) {
    return {
      configured: true,
      mode: "Resend",
      from: env.SMTP_FROM || `Shriram · Start Smart <${FOUNDER_EMAIL}>`,
      founderEmail: FOUNDER_EMAIL,
    };
  }
  return {
    configured: false,
    mode: null,
    host,
    from: `Shriram · Start Smart <${FOUNDER_EMAIL}>`,
    founderEmail: FOUNDER_EMAIL,
  };
}

function buildReportHtml(rep, note = "", senderName = "Shriram") {
  const d = rep.delivery || {};
  const t = rep.total || {};
  const esc = (s) =>
    String(s ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");

  const verdictColor =
    d.verdict === "On Track"
      ? "#1b7f37"
      : d.verdict === "Needs Attention"
        ? "#9a5b00"
        : "#c62828";

  const rowsHtml = (rep.rows || [])
    .map(
      (r) => `
      <tr>
        <td style="padding:8px 10px;border-bottom:1px solid #e5e7eb">${esc(r.name)}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e5e7eb;text-align:center">${r.Planned ?? r.Published}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e5e7eb;text-align:center">${r.Published}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e5e7eb;text-align:right">${Number(r.Reach || 0).toLocaleString()}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e5e7eb;text-align:right">${Number(r.Impressions || 0).toLocaleString()}</td>
        <td style="padding:8px 10px;border-bottom:1px solid #e5e7eb;text-align:right">${esc(r["Engagement rate"] || "0%")}</td>
      </tr>`,
    )
    .join("");

  return `
  <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:680px;margin:0 auto;color:#1d1d1f;line-height:1.5">
    <div style="padding:20px 24px;background:#f5f5f7;border-radius:14px;margin-bottom:18px">
      <div style="font-size:11px;font-weight:700;letter-spacing:0.08em;color:#6e6e73;text-transform:uppercase">Start Smart · Performance &amp; Delivery Report</div>
      <h1 style="margin:6px 0 4px;font-size:22px">${esc(rep.name)}</h1>
      <div style="font-size:13px;color:#6e6e73">Period: ${esc(rep.from)} to ${esc(rep.to)} · Status: <b style="color:${verdictColor}">${esc(d.verdict || "On Track")}</b></div>
    </div>
    ${note ? `<p style="padding:12px 16px;background:#ffffff;border:1px solid #e5e7eb;border-radius:10px;margin:0 0 18px">${esc(note).replace(/\n/g, "<br>")}</p>` : ""}
    <h2 style="font-size:15px;margin:0 0 10px">Activities Given vs. Completed &amp; Deadlines</h2>
    <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:18px;background:#fff;border:1px solid #e5e7eb;border-radius:10px">
      <tr>
        <td style="padding:10px;border-bottom:1px solid #e5e7eb"><b>Content Deliverables (Given vs Done)</b></td>
        <td style="padding:10px;border-bottom:1px solid #e5e7eb;text-align:right">${d.postsDone || 0} / ${d.postsPlanned || 0} (${d.postCompletionPct || 0}%)</td>
      </tr>
      <tr>
        <td style="padding:10px;border-bottom:1px solid #e5e7eb"><b>Deadline Adherence (On-time vs Delayed)</b></td>
        <td style="padding:10px;border-bottom:1px solid #e5e7eb;text-align:right">${d.postsOnTime || 0} on time · ${d.postsDelayed || 0} delayed (${d.onTimePct || 0}% on-time)</td>
      </tr>
      <tr>
        <td style="padding:10px;border-bottom:1px solid #e5e7eb"><b>Team Tasks (Given vs Done)</b></td>
        <td style="padding:10px;border-bottom:1px solid #e5e7eb;text-align:right">${d.tasksDone || 0} / ${d.tasksGiven || 0} (${d.taskCompletionPct || 0}%) · ${d.tasksOverdue || 0} overdue</td>
      </tr>
      <tr>
        <td style="padding:10px"><b>Priority SLA Breakdown</b></td>
        <td style="padding:10px;text-align:right">P1 (6h): ${d.p1Done || 0}/${d.p1Given || 0} · P2 (24h): ${d.p2Done || 0}/${d.p2Given || 0} · P3 (48h): ${d.p3Done || 0}/${d.p3Given || 0}</td>
      </tr>
    </table>

    <h2 style="font-size:15px;margin:0 0 10px">Key Performance Metrics</h2>
    <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:18px">
      <tr>
        <td style="padding:10px;background:#f5f5f7;border-radius:8px;text-align:center"><div style="font-size:11px;color:#6e6e73">Published</div><b style="font-size:16px">${t.Published || 0}</b></td>
        <td style="width:8px"></td>
        <td style="padding:10px;background:#f5f5f7;border-radius:8px;text-align:center"><div style="font-size:11px;color:#6e6e73">Total Reach</div><b style="font-size:16px">${Number(t.Reach || 0).toLocaleString()}</b></td>
        <td style="width:8px"></td>
        <td style="padding:10px;background:#f5f5f7;border-radius:8px;text-align:center"><div style="font-size:11px;color:#6e6e73">Impressions</div><b style="font-size:16px">${Number(t.Impressions || 0).toLocaleString()}</b></td>
        <td style="width:8px"></td>
        <td style="padding:10px;background:#f5f5f7;border-radius:8px;text-align:center"><div style="font-size:11px;color:#6e6e73">Engagement</div><b style="font-size:16px">${esc(t["Engagement rate"] || "0%")}</b></td>
      </tr>
    </table>

    ${
      rowsHtml
        ? `<h2 style="font-size:15px;margin:0 0 10px">Campaign Breakdown</h2>
    <table style="width:100%;border-collapse:collapse;font-size:12.5px;margin-bottom:18px">
      <thead>
        <tr style="background:#f5f5f7">
          <th style="padding:8px 10px;text-align:left">Campaign</th>
          <th style="padding:8px 10px;text-align:center">Given</th>
          <th style="padding:8px 10px;text-align:center">Done</th>
          <th style="padding:8px 10px;text-align:right">Reach</th>
          <th style="padding:8px 10px;text-align:right">Impressions</th>
          <th style="padding:8px 10px;text-align:right">Engagement</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>`
        : ""
    }

    <p style="font-size:12.5px;color:#6e6e73;margin-top:20px">
      The full PDF report is attached to this email.<br>
      Sent by ${esc(senderName)} via Start Smart (<a href="mailto:${FOUNDER_EMAIL}">${FOUNDER_EMAIL}</a>).
    </p>
  </div>`;
}

async function sendReportEmail({
  to,
  cc = "",
  subject,
  note = "",
  reportData,
  pdfBytes,
  filename,
  senderRole = "Admin",
  senderName = "Shriram",
}) {
  const status = mailerStatus();
  if (!status.configured) {
    throw Error(
      `Email SMTP is not configured yet. Add SMTP_HOST, SMTP_PORT, SMTP_USER=${FOUNDER_EMAIL}, and SMTP_PASS (or RESEND_API_KEY) in .env / Render to send directly from ${FOUNDER_EMAIL}.`,
    );
  }
  const fromAddress =
    senderRole === "Admin"
      ? process.env.SMTP_FROM || `Shriram · Start Smart <${FOUNDER_EMAIL}>`
      : process.env.SMTP_FROM || `Start Smart Creative Team <${FOUNDER_EMAIL}>`;

  const html = buildReportHtml(reportData, note, senderName);
  const pdfBuffer = Buffer.from(pdfBytes);

  if (status.mode === "Microsoft Graph") {
    const tokenRes = await fetch(
      `https://login.microsoftonline.com/${encodeURIComponent(process.env.AZURE_TENANT_ID)}/oauth2/v2.0/token`,
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: process.env.AZURE_CLIENT_ID,
          client_secret: process.env.AZURE_CLIENT_SECRET,
          scope: "https://graph.microsoft.com/.default",
          grant_type: "client_credentials",
        }),
      },
    );
    const tokenData = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !tokenData.access_token) {
      throw Error(
        tokenData.error_description ||
          tokenData.error ||
          `Microsoft OAuth failed (${tokenRes.status})`,
      );
    }
    const toList = to
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .map((address) => ({ emailAddress: { address } }));
    const ccList = cc
      ? cc
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
          .map((address) => ({ emailAddress: { address } }))
      : [];
    const sendRes = await fetch(
      `https://graph.microsoft.com/v1.0/users/${encodeURIComponent(FOUNDER_EMAIL)}/sendMail`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: {
            subject,
            body: { contentType: "HTML", content: html },
            toRecipients: toList,
            ...(ccList.length ? { ccRecipients: ccList } : {}),
            attachments: [
              {
                "@odata.type": "#microsoft.graph.fileAttachment",
                name: filename,
                contentType: "application/pdf",
                contentBytes: pdfBuffer.toString("base64"),
              },
            ],
          },
          saveToSentItems: true,
        }),
      },
    );
    if (!sendRes.ok) {
      const errData = await sendRes.json().catch(() => ({}));
      throw Error(
        errData.error?.message || `Microsoft Graph sendMail failed (${sendRes.status})`,
      );
    }
    return {
      ok: true,
      mode: "Microsoft Graph",
      from: fromAddress,
      to,
    };
  }

  if (status.mode === "Outlook SMTP") {
    const host = process.env.SMTP_HOST || DEFAULT_SMTP_HOST;
    const port = Number(process.env.SMTP_PORT || DEFAULT_SMTP_PORT);
    const user = process.env.SMTP_USER || FOUNDER_EMAIL;
    const isOffice365 = /office365|outlook\.com/i.test(host);
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: process.env.SMTP_SECURE === "true" || port === 465,
      requireTLS: isOffice365 || port === 587,
      tls: { minVersion: "TLSv1.2" },
      auth: {
        user,
        pass: process.env.SMTP_PASS,
      },
    });
    const info = await transporter.sendMail({
      from: fromAddress,
      replyTo: FOUNDER_EMAIL,
      to,
      ...(cc ? { cc } : {}),
      subject,
      html,
      attachments: [
        {
          filename,
          content: pdfBuffer,
          contentType: "application/pdf",
        },
      ],
    });
    return {
      ok: true,
      mode: "Outlook SMTP",
      from: fromAddress,
      to,
      messageId: info.messageId,
    };
  }

  // Resend fallback
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: fromAddress,
      reply_to: FOUNDER_EMAIL,
      to: to.split(",").map((s) => s.trim()).filter(Boolean),
      ...(cc
        ? { cc: cc.split(",").map((s) => s.trim()).filter(Boolean) }
        : {}),
      subject,
      html,
      attachments: [
        {
          filename,
          content: pdfBuffer.toString("base64"),
        },
      ],
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw Error(data.message || data.error || `Email API failed (${res.status})`);
  }
  return {
    ok: true,
    mode: "Resend",
    from: fromAddress,
    to,
    messageId: data.id,
  };
}

function buildMomHtml(mom, clientName = "", note = "", senderName = "Shriram") {
  const esc = (s) =>
    String(s ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
  const formatBlock = (txt) =>
    esc(txt || "")
      .split(/\r?\n/)
      .filter((l) => l.trim())
      .map((l) => `<div style="margin:0 0 6px">${l}</div>`)
      .join("");

  return `
  <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:680px;margin:0 auto;color:#1d1d1f;line-height:1.55">
    <div style="padding:20px 24px;background:#f5f5f7;border-radius:14px;margin-bottom:18px">
      <div style="font-size:11px;font-weight:700;letter-spacing:0.08em;color:#6e6e73;text-transform:uppercase">Start Smart · Minutes of Meeting (MOM)</div>
      <h1 style="margin:6px 0 4px;font-size:21px">${esc(mom.title || `${clientName} · Minutes of Meeting`)}</h1>
      <div style="font-size:13px;color:#6e6e73">Client: <b>${esc(clientName)}</b> · Date: ${esc(mom.date || "")}${mom.attendees ? ` · Attendees: ${esc(mom.attendees)}` : ""}</div>
    </div>
    ${note ? `<p style="padding:12px 16px;background:#ffffff;border:1px solid #e5e7eb;border-radius:10px;margin:0 0 18px">${esc(note).replace(/\n/g, "<br>")}</p>` : ""}
    ${
      mom.summary
        ? `<div style="padding:16px 18px;background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;margin-bottom:14px">
      <h2 style="font-size:14px;margin:0 0 10px;text-transform:uppercase;letter-spacing:0.04em;color:#6e6e73">Summary &amp; Key Decisions</h2>
      <div style="font-size:13.5px">${formatBlock(mom.summary)}</div>
    </div>`
        : ""
    }
    ${
      mom.actions
        ? `<div style="padding:16px 18px;background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;margin-bottom:14px">
      <h2 style="font-size:14px;margin:0 0 10px;text-transform:uppercase;letter-spacing:0.04em;color:#6e6e73">Action Items &amp; Owners</h2>
      <div style="font-size:13.5px">${formatBlock(mom.actions)}</div>
    </div>`
        : ""
    }
    <p style="font-size:12.5px;color:#6e6e73;margin-top:18px">
      The formatted MOM PDF is attached to this email.<br>
      Sent by ${esc(senderName)} via Start Smart (<a href="mailto:${FOUNDER_EMAIL}">${FOUNDER_EMAIL}</a>).
    </p>
  </div>`;
}

async function sendMomEmail({
  to,
  cc = "",
  subject,
  note = "",
  mom,
  clientName = "",
  pdfBytes,
  filename,
  senderRole = "Admin",
  senderName = "Shriram",
}) {
  const status = mailerStatus();
  if (!status.configured) {
    throw Error(
      `Email is not configured yet. Set AZURE_TENANT_ID, AZURE_CLIENT_ID, and AZURE_CLIENT_SECRET (or SMTP_PASS) in .env / Render to send from ${FOUNDER_EMAIL}.`,
    );
  }
  const fromAddress =
    senderRole === "Admin"
      ? process.env.SMTP_FROM || `Shriram · Start Smart <${FOUNDER_EMAIL}>`
      : process.env.SMTP_FROM || `Start Smart Creative Team <${FOUNDER_EMAIL}>`;

  const html = buildMomHtml(mom, clientName, note, senderName);
  const pdfBuffer = Buffer.from(pdfBytes);

  if (status.mode === "Microsoft Graph") {
    const tokenRes = await fetch(
      `https://login.microsoftonline.com/${encodeURIComponent(process.env.AZURE_TENANT_ID)}/oauth2/v2.0/token`,
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_id: process.env.AZURE_CLIENT_ID,
          client_secret: process.env.AZURE_CLIENT_SECRET,
          scope: "https://graph.microsoft.com/.default",
          grant_type: "client_credentials",
        }),
      },
    );
    const tokenData = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !tokenData.access_token) {
      throw Error(
        tokenData.error_description ||
          tokenData.error ||
          `Microsoft OAuth failed (${tokenRes.status})`,
      );
    }
    const parseList = (s) =>
      String(s || "")
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean)
        .map((address) => ({ emailAddress: { address } }));
    const sendRes = await fetch(
      `https://graph.microsoft.com/v1.0/users/${encodeURIComponent(FOUNDER_EMAIL)}/sendMail`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: {
            subject,
            body: { contentType: "HTML", content: html },
            toRecipients: parseList(to),
            ...(cc ? { ccRecipients: parseList(cc) } : {}),
            attachments: [
              {
                "@odata.type": "#microsoft.graph.fileAttachment",
                name: filename,
                contentType: "application/pdf",
                contentBytes: pdfBuffer.toString("base64"),
              },
            ],
          },
          saveToSentItems: true,
        }),
      },
    );
    if (!sendRes.ok) {
      const errData = await sendRes.json().catch(() => ({}));
      throw Error(
        errData.error?.message || `Microsoft Graph sendMail failed (${sendRes.status})`,
      );
    }
    return { ok: true, mode: "Microsoft Graph", from: fromAddress, to };
  }

  if (status.mode === "Outlook SMTP") {
    const host = process.env.SMTP_HOST || DEFAULT_SMTP_HOST;
    const port = Number(process.env.SMTP_PORT || DEFAULT_SMTP_PORT);
    const user = process.env.SMTP_USER || FOUNDER_EMAIL;
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: process.env.SMTP_SECURE === "true" || port === 465,
      requireTLS: /office365|outlook\.com/i.test(host) || port === 587,
      tls: { minVersion: "TLSv1.2" },
      auth: { user, pass: process.env.SMTP_PASS },
    });
    const info = await transporter.sendMail({
      from: fromAddress,
      replyTo: FOUNDER_EMAIL,
      to,
      ...(cc ? { cc } : {}),
      subject,
      html,
      attachments: [{ filename, content: pdfBuffer, contentType: "application/pdf" }],
    });
    return { ok: true, mode: "Outlook SMTP", from: fromAddress, to, messageId: info.messageId };
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: fromAddress,
      reply_to: FOUNDER_EMAIL,
      to: to.split(",").map((s) => s.trim()).filter(Boolean),
      ...(cc ? { cc: cc.split(",").map((s) => s.trim()).filter(Boolean) } : {}),
      subject,
      html,
      attachments: [{ filename, content: pdfBuffer.toString("base64") }],
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Error(data.message || data.error || `Email API failed (${res.status})`);
  return { ok: true, mode: "Resend", from: fromAddress, to, messageId: data.id };
}

module.exports = { mailerStatus, sendReportEmail, sendMomEmail, FOUNDER_EMAIL };
