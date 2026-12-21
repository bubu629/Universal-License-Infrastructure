export type DeliveryEnv = {
  DB: D1Database;
  RESEND_API_KEY?: string;
  FROM_EMAIL?: string;
  TELEGRAM_BOT_TOKEN?: string;
};

export async function deliverLicense(
  env: DeliveryEnv,
  params: {
    tenantId: string;
    entitlementId: string;
    productName: string;
    licenseKey: string;
    customerEmail: string;
    customerTelegramId?: string | null;
    downloadUrl?: string | null;
  }
) {
  const { tenantId, entitlementId, productName, licenseKey, customerEmail, customerTelegramId, downloadUrl } = params;

  // 1. 邮件交付（通过 Resend API，零 SDK 依赖）
  if (customerEmail && env.RESEND_API_KEY) {
    const from = env.FROM_EMAIL || "licenses@aiptv.io";
    const downloadHtml = downloadUrl
      ? `<p><strong>Download Link:</strong> <a href="${downloadUrl}">${downloadUrl}</a></p>`
      : "";
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: [customerEmail],
          subject: `Your License Key for ${productName}`,
          html: `
            <div style="font-family:sans-serif;line-height:1.6;max-width:560px">
              <h2>Thank you for your purchase!</h2>
              <p>Here is your license key for <strong>${productName}</strong>:</p>
              <pre style="background:#f4f4f5;padding:14px;border-radius:8px;font-size:16px;font-weight:bold">${licenseKey}</pre>
              ${downloadHtml}
              <p style="color:#666;font-size:13px">Keep this key safe. You can activate it directly inside the app.</p>
            </div>
          `,
        }),
      });
      const ok = res.ok;
      const errText = ok ? null : await res.text();
      await env.DB.prepare(
        `INSERT INTO delivery_logs (id, tenant_id, entitlement_id, channel, recipient, status, error_message) VALUES (?, ?, ?, 'email', ?, ?, ?)`
      ).bind(`dlv_${crypto.randomUUID().slice(0, 8)}`, tenantId, entitlementId, customerEmail, ok ? "sent" : "failed", errText).run();
    } catch (err: any) {
      await env.DB.prepare(
        `INSERT INTO delivery_logs (id, tenant_id, entitlement_id, channel, recipient, status, error_message) VALUES (?, ?, ?, 'email', ?, 'failed', ?)`
      ).bind(`dlv_${crypto.randomUUID().slice(0, 8)}`, tenantId, entitlementId, customerEmail, String(err?.message || err)).run();
    }
  } else {
    // 未配置 Resend 时记一条日志方便排查，不阻塞业务
    await env.DB.prepare(
      `INSERT INTO delivery_logs (id, tenant_id, entitlement_id, channel, recipient, status, error_message) VALUES (?, ?, ?, 'email', ?, 'skipped', 'RESEND_API_KEY not configured')`
    ).bind(`dlv_${crypto.randomUUID().slice(0, 8)}`, tenantId, entitlementId, customerEmail).run();
  }

  // 2. Telegram 自动交付（如果传入了 Telegram Chat ID 且配置了 Bot Token）
  if (customerTelegramId && env.TELEGRAM_BOT_TOKEN) {
    const text = [
      `✅ *License Activated: ${productName}*`,
      ``,
      `🔑 Key: \`${licenseKey}\``,
      downloadUrl ? `📦 Download: ${downloadUrl}` : "",
    ].filter(Boolean).join("\n");

    try {
      const res = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: customerTelegramId, text, parse_mode: "Markdown" }),
      });
      const ok = res.ok;
      const errText = ok ? null : await res.text();
      await env.DB.prepare(
        `INSERT INTO delivery_logs (id, tenant_id, entitlement_id, channel, recipient, status, error_message) VALUES (?, ?, ?, 'telegram', ?, ?, ?)`
      ).bind(`dlv_${crypto.randomUUID().slice(0, 8)}`, tenantId, entitlementId, customerTelegramId, ok ? "sent" : "failed", errText).run();
    } catch (err: any) {
      await env.DB.prepare(
        `INSERT INTO delivery_logs (id, tenant_id, entitlement_id, channel, recipient, status, error_message) VALUES (?, ?, ?, 'telegram', ?, 'failed', ?)`
      ).bind(`dlv_${crypto.randomUUID().slice(0, 8)}`, tenantId, entitlementId, customerTelegramId, String(err?.message || err)).run();
    }
  }
}
