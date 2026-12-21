import { deliverLicense, DeliveryEnv } from "./delivery";

type WebhookEnv = DeliveryEnv & {
  CACHE: KVNamespace;
};

async function sha256Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// 原生 Web Crypto 校验 Stripe-Signature，无需笨重的 stripe-node SDK
export async function verifyStripeSignature(rawBody: string, sigHeader: string | undefined, secret: string): Promise<boolean> {
  if (!sigHeader || !secret) return false;
  const parts = sigHeader.split(",").map((s) => s.trim());
  const timestamp = parts.find((p) => p.startsWith("t="))?.slice(2);
  const signatures = parts.filter((p) => p.startsWith("v1=")).map((p) => p.slice(3));
  if (!timestamp || signatures.length === 0) return false;

  // 防止超过 5 分钟的重放攻击
  const age = Math.abs(Math.floor(Date.now() / 1000) - Number(timestamp));
  if (Number.isNaN(age) || age > 300) return false;

  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sigBuf = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${timestamp}.${rawBody}`));
  const expectedHex = [...new Uint8Array(sigBuf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return signatures.some((sig) => timingSafeEqualHex(sig, expectedHex));
}

function generateLicenseKey(prefix = "ULI"): string {
  const seg = () => crypto.randomUUID().replace(/-/g, "").slice(0, 4).toUpperCase();
  return `${prefix}-${seg()}-${seg()}-${seg()}-${seg()}`;
}

// 吊销权益时主动清空该 Key 在边缘 KV 中所有已绑定设备的校验缓存
async function purgeEntitlementCache(env: WebhookEnv, tenantId: string, entitlementId: string, keyHash: string) {
  const acts = await env.DB.prepare(`SELECT device_uuid FROM activations WHERE entitlement_id = ?`).bind(entitlementId).all<{ device_uuid: string }>();
  await Promise.all((acts.results || []).map((a) => env.CACHE.delete(`val:${tenantId}:${keyHash}:${a.device_uuid}`)));
}

export async function handleStripeWebhook(
  env: WebhookEnv,
  ctx: ExecutionContext,
  tenantId: string,
  rawBody: string,
  sigHeader: string | undefined
): Promise<{ status: number; body: Record<string, unknown> }> {
  const providerCfg = await env.DB.prepare(
    `SELECT webhook_secret FROM payment_providers WHERE tenant_id = ? AND provider = 'stripe' AND is_active = 1`
  ).bind(tenantId).first<{ webhook_secret: string }>();

  if (!providerCfg) return { status: 404, body: { ok: false, error: "STRIPE_PROVIDER_NOT_CONFIGURED" } };

  const valid = await verifyStripeSignature(rawBody, sigHeader, providerCfg.webhook_secret);
  if (!valid) return { status: 401, body: { ok: false, error: "INVALID_STRIPE_SIGNATURE" } };

  const event = JSON.parse(rawBody);
  const eventId: string = event.id;
  const stripeType: string = event.type;
  const obj = event.data?.object || {};

  // 归一化事件类型
  const typeMap: Record<string, string> = {
    "checkout.session.completed": "order.paid",
    "invoice.paid": "sub.renewed",
    "invoice.payment_failed": "sub.past_due",
    "charge.refunded": "order.refunded",
    "customer.subscription.deleted": "sub.canceled",
  };
  const normalizedType = typeMap[stripeType] || "ignored";
  const refId = obj.subscription || obj.payment_intent || obj.id || "";
  const customerEmail = obj.customer_details?.email || obj.customer_email || obj.receipt_email || "";

  // 1. 幂等锁：同一事件重复送达直接安全返回 200
  const insertEvent = await env.DB.prepare(
    `INSERT INTO payment_events (id, tenant_id, provider, provider_event_id, event_type, external_order_id, customer_email, raw_payload, status)
     VALUES (?, ?, 'stripe', ?, ?, ?, ?, ?, ?)
     ON CONFLICT(tenant_id, provider, provider_event_id) DO NOTHING`
  ).bind(`evt_${crypto.randomUUID().slice(0, 8)}`, tenantId, eventId, normalizedType, String(refId), customerEmail, rawBody, normalizedType === "ignored" ? "ignored" : "processed").run();

  if (!insertEvent.meta.changes) {
    return { status: 200, body: { ok: true, duplicate: true } };
  }
  if (normalizedType === "ignored") {
    return { status: 200, body: { ok: true, ignored: stripeType } };
  }

  const now = Math.floor(Date.now() / 1000);

  // 2. 新购发码与自动交付
  if (normalizedType === "order.paid") {
    const product = await env.DB.prepare(`SELECT * FROM products WHERE tenant_id = ? ORDER BY created_at ASC LIMIT 1`).bind(tenantId).first<any>();
    if (!product) return { status: 400, body: { ok: false, error: "NO_PRODUCT_CONFIGURED" } };

    const licenseKey = generateLicenseKey();
    const keyHash = await sha256Hex(licenseKey);
    const entId = `ent_${crypto.randomUUID().slice(0, 8)}`;
    const expiresAt = product.default_validity_days ? now + product.default_validity_days * 86400 : null;
    const tgChatId = obj.metadata?.telegram_id || null;

    await env.DB.prepare(
      `INSERT INTO entitlements (id, tenant_id, product_id, license_key, key_hash, customer_email, customer_telegram_id, source_provider, source_ref_id, status, max_activations, expires_at, metadata)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'stripe', ?, 'active', ?, ?, ?)`
    ).bind(entId, tenantId, product.id, licenseKey, keyHash, customerEmail || "unknown@customer.local", tgChatId, String(refId), product.max_activations, expiresAt, JSON.stringify({ stripe_event_id: eventId })).run();

    ctx.waitUntil(
      deliverLicense(env, {
        tenantId,
        entitlementId: entId,
        productName: product.name,
        licenseKey,
        customerEmail,
        customerTelegramId: tgChatId,
      })
    );
    return { status: 200, body: { ok: true, action: "entitlement_created", entitlement_id: entId } };
  }

  // 查找已关联权益用于续期、宽限或吊销
  const existing = await env.DB.prepare(
    `SELECT * FROM entitlements WHERE tenant_id = ? AND source_provider = 'stripe' AND source_ref_id = ?`
  ).bind(tenantId, String(refId)).first<any>();

  if (!existing) {
    return { status: 200, body: { ok: true, note: "no_matching_entitlement_for_ref" } };
  }

  if (normalizedType === "sub.renewed") {
    const newExpiry = obj.lines?.data?.[0]?.period?.end || now + 31 * 86400;
    await env.DB.prepare(`UPDATE entitlements SET status = 'active', expires_at = ?, updated_at = ? WHERE id = ?`)
      .bind(newExpiry, now, existing.id).run();
    await purgeEntitlementCache(env, tenantId, existing.id, existing.key_hash);
    return { status: 200, body: { ok: true, action: "entitlement_renewed" } };
  }

  if (normalizedType === "sub.past_due") {
    await env.DB.prepare(`UPDATE entitlements SET status = 'grace_period', updated_at = ? WHERE id = ?`)
      .bind(now, existing.id).run();
    await purgeEntitlementCache(env, tenantId, existing.id, existing.key_hash);
    return { status: 200, body: { ok: true, action: "entered_grace_period" } };
  }

  if (normalizedType === "order.refunded" || normalizedType === "sub.canceled") {
    await env.DB.prepare(`UPDATE entitlements SET status = 'revoked', updated_at = ? WHERE id = ?`)
      .bind(now, existing.id).run();
    await purgeEntitlementCache(env, tenantId, existing.id, existing.key_hash);
    return { status: 200, body: { ok: true, action: "entitlement_revoked" } };
  }

  return { status: 200, body: { ok: true } };
}
