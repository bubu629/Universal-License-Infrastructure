import { Hono } from "hono";
import { verifyStripeSignature } from "./webhooks";
import {
  FOUNDING_CAP,
  PLAN_META,
  STRIPE_ENTERPRISE_URL,
  STRIPE_FOUNDING_URL,
  STRIPE_PRO_URL,
  getFoundingStatus,
  getPlanLimits,
  isLimitExceeded,
  isPlaygroundTenant,
  normalizePlan,
} from "./plans";

type ProdBindings = {
  DB: D1Database;
  CACHE?: KVNamespace;
  ADMIN_SECRET?: string;
  RESEND_API_KEY?: string;
  RESEND_FROM?: string;
  PLATFORM_STRIPE_WEBHOOK_SECRET?: string;
  STRIPE_PLINK_FOUNDING?: string;
  STRIPE_PLINK_PRO?: string;
  STRIPE_PLINK_ENTERPRISE?: string;
  ENTERPRISE_MIN_CENTS?: string;
  TELEGRAM_BOT_TOKEN?: string;
  ADMIN_TELEGRAM_CHAT_ID?: string;
};

type ProdVariables = {
  tenant: {
    id: string;
    name: string;
    email: string;
    plan: string;
    signing_public_key: string;
  };
};

async function sha256Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function toBase64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function generateEd25519KeyPair() {
  const kp = (await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"])) as CryptoKeyPair;
  const pub = new Uint8Array((await crypto.subtle.exportKey("spki", kp.publicKey)) as ArrayBuffer);
  const priv = new Uint8Array((await crypto.subtle.exportKey("pkcs8", kp.privateKey)) as ArrayBuffer);
  return { publicKey: toBase64Url(pub), privateKey: toBase64Url(priv) };
}

function generateLicenseKey(prefix = "ULI"): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const segs: string[] = [];
  for (let s = 0; s < 4; s++) {
    let seg = "";
    for (let i = 0; i < 4; i++) seg += alphabet[bytes[s * 4 + i] % alphabet.length];
    segs.push(seg);
  }
  return `${prefix}-${segs.join("-")}`;
}

async function requireTenantAuth(c: any, next: any) {
  const auth = c.req.header("Authorization") || "";
  if (!auth.startsWith("Bearer ")) {
    return c.json({ ok: false, error: "MISSING_BEARER_TOKEN" }, 401);
  }
  const keyHash = await sha256Hex(auth.slice(7).trim());
  const tenant = await c.env.DB.prepare(
    `SELECT id, name, email, plan, signing_public_key FROM tenants WHERE api_key_hash = ?`
  ).bind(keyHash).first();
  if (!tenant) return c.json({ ok: false, error: "INVALID_API_KEY" }, 401);
  c.set("tenant", tenant);
  await next();
}

function requireAdmin(c: any): Response | null {
  if (!c.env.ADMIN_SECRET || c.req.header("X-Admin-Secret") !== c.env.ADMIN_SECRET) {
    return c.json({ ok: false, error: "UNAUTHORIZED" }, 401);
  }
  return null;
}

async function sendResendEmail(env: ProdBindings, to: string, subject: string, html: string): Promise<boolean> {
  if (!env.RESEND_API_KEY || !to) return false;
  const fromAddr = env.RESEND_FROM || "AIPTV.io Infrastructure <ops@aiptv.io>";
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from: fromAddr, to: [to], subject, html }),
  }).catch(() => null);
  return Boolean(res && res.ok);
}

export const prodRoutes = new Hono<{ Bindings: ProdBindings; Variables: ProdVariables }>();

// ===================== 0. 创始 100 名实时名额、自助免费开通与配额查询 =====================

prodRoutes.get("/founding/status", async (c) => {
  const status = await getFoundingStatus(c.env.DB);
  return c.json({
    ok: true,
    ...status,
    checkout_urls: {
      founding: STRIPE_FOUNDING_URL,
      pro: STRIPE_PRO_URL,
      enterprise: STRIPE_ENTERPRISE_URL,
    },
  });
});

prodRoutes.post("/trial/signup", async (c) => {
  const body = await c.req.json<{ name?: string; email?: string }>().catch(() => ({} as any));
  const name = (body.name || "").trim().slice(0, 80);
  const email = (body.email || "").trim().toLowerCase().slice(0, 160);
  if (!name || !email || !email.includes("@")) {
    return c.json({ ok: false, error: "INVALID_INPUT", message: "Please provide a valid name and email address." }, 400);
  }

  const ip = c.req.header("CF-Connecting-IP") || "unknown";
  if (c.env.CACHE && ip !== "unknown") {
    const rlKey = `trial_rl:${ip}`;
    const cur = Number((await c.env.CACHE.get(rlKey)) || "0");
    if (cur >= 5) {
      return c.json({ ok: false, error: "RATE_LIMITED", message: "Too many free trial signups from this IP today." }, 429);
    }
    await c.env.CACHE.put(rlKey, String(cur + 1), { expirationTtl: 86400 });
  }

  const existing = await c.env.DB.prepare(`SELECT id FROM tenants WHERE email = ?`).bind(email).first<{ id: string }>();
  if (existing) {
    return c.json({
      ok: false,
      error: "EMAIL_ALREADY_REGISTERED",
      message: "This email already has an account. Sign in with your existing API key or contact support.",
    }, 409);
  }

  const founding = await getFoundingStatus(c.env.DB);
  const assignedPlan = founding.open ? "founding" : "free";
  const foundingSeat = founding.open ? founding.claimed + 1 : null;
  const limits = getPlanLimits(assignedPlan);

  const tenantId = `ten_${crypto.randomUUID().slice(0, 8)}`;
  const rawApiKey = `uli_live_${crypto.randomUUID().replace(/-/g, "")}${crypto.randomUUID().slice(0, 8)}`;
  const keyHash = await sha256Hex(rawApiKey);
  const { publicKey, privateKey } = await generateEd25519KeyPair();

  await c.env.DB.prepare(
    `INSERT INTO tenants (id, name, email, api_key_hash, signing_public_key, signing_private_key, plan)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).bind(tenantId, name, email, keyHash, publicKey, privateKey, assignedPlan).run();

  const prodId = `prod_${crypto.randomUUID().slice(0, 8)}`;
  const clusterId = `cls_${crypto.randomUUID().slice(0, 8)}`;
  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO products (id, tenant_id, name, external_price_map, entitlement_type, max_activations, default_validity_days, grace_period_days, revoke_on_refund, delivery_channels)
       VALUES (?, ?, 'Starter Product', '{}', 'license_key', 2, 365, 7, 1, '["email"]')`
    ).bind(prodId, tenantId),
    c.env.DB.prepare(
      `INSERT INTO machub_clusters (id, tenant_id, name, region, status)
       VALUES (?, ?, 'rack-01', 'global', 'pending_control')`
    ).bind(clusterId, tenantId),
  ]);

  const isFounding = assignedPlan === "founding";
  const subject = isFounding
    ? `Welcome Founding Customer #${foundingSeat}/${FOUNDING_CAP} — Unlimited Free Trial Key`
    : "Your AIPTV.io Free Limited Trial API Key (Keys + Agents + MacHub)";
  const html = isFounding
    ? [
        `<h2>Welcome Founding Customer #${foundingSeat} / ${FOUNDING_CAP}, ${name}!</h2>`,
        `<p>You have claimed one of the first ${FOUNDING_CAP} Founding seats with <strong>Unlimited Free Trial</strong> across all three services:</p>`,
        `<p><strong>Unified API Key (save securely):</strong><br/><code>${rawApiKey}</code></p>`,
        `<ul>`,
        `<li><strong>Universal License:</strong> <a href="https://keys.aiptv.io/console">keys.aiptv.io/console</a> (Unlimited products & licenses)</li>`,
        `<li><strong>Agent Commerce:</strong> <a href="https://agents.aiptv.io/console">agents.aiptv.io/console</a> (Unlimited AI agents)</li>`,
        `<li><strong>MacHub Fleet Control:</strong> <a href="https://machub.aiptv.io/console">machub.aiptv.io/console</a> (Unlimited Mac mini nodes; starter cluster <code>${clusterId}</code> ready)</li>`,
        `</ul>`,
        `<p>Want to lock permanent Founding Pass perks? <a href="${STRIPE_FOUNDING_URL}">Founding Checkout</a>.</p>`,
      ].join("")
    : [
        `<h2>Welcome to AIPTV.io Free Trial, ${name}!</h2>`,
        `<p>All ${FOUNDING_CAP} Founding unlimited seats have been claimed. Your account starts on the <strong>Free Limited Trial</strong> tier:</p>`,
        `<p><strong>Unified API Key (save securely):</strong><br/><code>${rawApiKey}</code></p>`,
        `<ul>`,
        `<li><strong>Universal License:</strong> <a href="https://keys.aiptv.io/console">keys.aiptv.io/console</a> (Up to ${limits.keys_products} products & ${limits.keys_entitlements} licenses)</li>`,
        `<li><strong>Agent Commerce:</strong> <a href="https://agents.aiptv.io/console">agents.aiptv.io/console</a> (Up to ${limits.agents_credentials} AI agents)</li>`,
        `<li><strong>MacHub Fleet Control:</strong> <a href="https://machub.aiptv.io/console">machub.aiptv.io/console</a> (Up to ${limits.machub_nodes} Mac mini nodes; starter cluster <code>${clusterId}</code> ready)</li>`,
        `</ul>`,
        `<p>Upgrade anytime: <a href="${STRIPE_PRO_URL}">PRO Tier</a> | <a href="${STRIPE_ENTERPRISE_URL}">Enterprise Tier</a>.</p>`,
      ].join("");

  const emailSent = await sendResendEmail(c.env, email, subject, html);

  if (c.env.TELEGRAM_BOT_TOKEN && c.env.ADMIN_TELEGRAM_CHAT_ID) {
    const tag = isFounding ? `🎉 Founding #${foundingSeat}/${FOUNDING_CAP} (Unlimited)` : "🆓 Free Limited Trial";
    c.executionCtx.waitUntil(
      fetch(`https://api.telegram.org/bot${c.env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: c.env.ADMIN_TELEGRAM_CHAT_ID,
          text: `${tag}\nName: ${name}\nEmail: ${email}\nTenant: ${tenantId}`,
        }),
      }).catch(() => {})
    );
  }

  return c.json({
    ok: true,
    tenant_id: tenantId,
    name,
    email,
    plan: assignedPlan,
    founding_seat: foundingSeat,
    remaining_founding_seats: Math.max(0, founding.remaining - (isFounding ? 1 : 0)),
    api_key: rawApiKey,
    product_id: prodId,
    cluster_id: clusterId,
    limits,
    email_sent: emailSent,
  });
});

prodRoutes.get("/usage", requireTenantAuth, async (c) => {
  const tenant = c.get("tenant");
  const planKey = normalizePlan(tenant.plan);
  const meta = PLAN_META[planKey];

  const [prods, ents, agts, clss, nodes, founding] = await Promise.all([
    c.env.DB.prepare(`SELECT COUNT(*) AS cnt FROM products WHERE tenant_id = ?`).bind(tenant.id).first<{ cnt: number }>(),
    c.env.DB.prepare(`SELECT COUNT(*) AS cnt FROM entitlements WHERE tenant_id = ?`).bind(tenant.id).first<{ cnt: number }>(),
    c.env.DB.prepare(`SELECT COUNT(*) AS cnt FROM agent_credentials WHERE tenant_id = ?`).bind(tenant.id).first<{ cnt: number }>(),
    c.env.DB.prepare(`SELECT COUNT(*) AS cnt FROM machub_clusters WHERE tenant_id = ?`).bind(tenant.id).first<{ cnt: number }>(),
    c.env.DB.prepare(`SELECT COUNT(*) AS cnt FROM machub_nodes WHERE tenant_id = ?`).bind(tenant.id).first<{ cnt: number }>(),
    getFoundingStatus(c.env.DB),
  ]);

  return c.json({
    ok: true,
    plan: planKey,
    plan_label: meta.label,
    is_unlimited: meta.unlimited,
    is_free: planKey === "free",
    upgrade_url: planKey === "pro" ? STRIPE_ENTERPRISE_URL : STRIPE_PRO_URL,
    upgrade_urls: {
      founding: STRIPE_FOUNDING_URL,
      pro: STRIPE_PRO_URL,
      enterprise: STRIPE_ENTERPRISE_URL,
    },
    founding,
    usage: {
      keys_products: prods?.cnt || 0,
      keys_entitlements: ents?.cnt || 0,
      agents_credentials: agts?.cnt || 0,
      machub_clusters: clss?.cnt || 0,
      machub_nodes: nodes?.cnt || 0,
    },
    limits: meta.limits,
  });
});

// ===================== 1. KEYS 生产管理接口 =====================

prodRoutes.get("/keys/overview", requireTenantAuth, async (c) => {
  const tenant = c.get("tenant");
  const [products, providers, entitlements, activations, deliveries] = await Promise.all([
    c.env.DB.prepare(
      `SELECT id, name, external_price_map, entitlement_type, max_activations, default_validity_days, revoke_on_refund, created_at
       FROM products WHERE tenant_id = ? ORDER BY created_at DESC LIMIT 50`
    ).bind(tenant.id).all<any>(),
    c.env.DB.prepare(
      `SELECT id, provider, is_active, created_at FROM payment_providers WHERE tenant_id = ? ORDER BY created_at DESC`
    ).bind(tenant.id).all<any>(),
    c.env.DB.prepare(
      `SELECT id, product_id, license_key, customer_email, source_provider, status, max_activations, active_activations_count, expires_at, created_at
       FROM entitlements WHERE tenant_id = ? ORDER BY created_at DESC LIMIT 100`
    ).bind(tenant.id).all<any>(),
    c.env.DB.prepare(
      `SELECT a.id, a.entitlement_id, a.device_uuid, a.device_name, a.ip_address, a.app_version, a.status, a.activated_at, a.last_seen_at, e.license_key
       FROM activations a LEFT JOIN entitlements e ON e.id = a.entitlement_id
       WHERE a.tenant_id = ? ORDER BY a.activated_at DESC LIMIT 100`
    ).bind(tenant.id).all<any>(),
    c.env.DB.prepare(
      `SELECT id, entitlement_id, channel, recipient, status, error_message, sent_at
       FROM delivery_logs WHERE tenant_id = ? ORDER BY sent_at DESC LIMIT 40`
    ).bind(tenant.id).all<any>(),
  ]);

  return c.json({
    ok: true,
    tenant,
    webhook_url: `https://keys.aiptv.io/v1/webhooks/stripe/${tenant.id}`,
    products: products.results || [],
    providers: providers.results || [],
    entitlements: entitlements.results || [],
    activations: activations.results || [],
    deliveries: deliveries.results || [],
  });
});

prodRoutes.post("/keys/products", requireTenantAuth, async (c) => {
  const tenant = c.get("tenant");
  const body = await c.req.json<{
    name?: string;
    max_activations?: number;
    default_validity_days?: number;
    external_price_id?: string;
  }>().catch(() => ({} as any));

  const name = (body.name || "").trim();
  if (!name) return c.json({ ok: false, error: "Product name is required" }, 400);

  if (!isPlaygroundTenant(tenant.id)) {
    const planKey = normalizePlan(tenant.plan);
    const limit = getPlanLimits(planKey).keys_products;
    const cnt = await c.env.DB.prepare(`SELECT COUNT(*) AS cnt FROM products WHERE tenant_id = ?`).bind(tenant.id).first<{ cnt: number }>();
    if (isLimitExceeded(cnt?.cnt || 0, limit)) {
      return c.json({
        ok: false,
        error: "PLAN_PRODUCT_LIMIT",
        plan: planKey,
        limit,
        message: `Your ${planKey.toUpperCase()} plan allows up to ${limit} products. Upgrade to expand capacity.`,
        upgrade_url: planKey === "pro" ? STRIPE_ENTERPRISE_URL : STRIPE_PRO_URL,
      }, 402);
    }
  }

  const id = `prod_${crypto.randomUUID().slice(0, 8)}`;
  const maxAct = Math.max(1, Number(body.max_activations) || 2);
  const days = Math.max(0, Number(body.default_validity_days) || 365);
  const priceMap = body.external_price_id ? JSON.stringify({ stripe: body.external_price_id.trim() }) : "{}";

  await c.env.DB.prepare(
    `INSERT INTO products (id, tenant_id, name, external_price_map, entitlement_type, max_activations, default_validity_days, grace_period_days, revoke_on_refund, delivery_channels)
     VALUES (?, ?, ?, ?, 'license_key', ?, ?, 7, 1, '["email"]')`
  ).bind(id, tenant.id, name, priceMap, maxAct, days).run();

  return c.json({ ok: true, product_id: id, name, max_activations: maxAct, default_validity_days: days });
});

prodRoutes.post("/keys/entitlements", requireTenantAuth, async (c) => {
  const tenant = c.get("tenant");
  const body = await c.req.json<{
    product_id?: string;
    customer_email?: string;
    max_activations?: number;
    validity_days?: number;
    send_email?: boolean;
  }>().catch(() => ({} as any));

  const email = (body.customer_email || "").trim().toLowerCase();
  if (!email || !email.includes("@")) {
    return c.json({ ok: false, error: "Valid customer_email is required" }, 400);
  }

  if (!isPlaygroundTenant(tenant.id)) {
    const planKey = normalizePlan(tenant.plan);
    const limit = getPlanLimits(planKey).keys_entitlements;
    const cnt = await c.env.DB.prepare(`SELECT COUNT(*) AS cnt FROM entitlements WHERE tenant_id = ?`).bind(tenant.id).first<{ cnt: number }>();
    if (isLimitExceeded(cnt?.cnt || 0, limit)) {
      return c.json({
        ok: false,
        error: "PLAN_LICENSE_LIMIT",
        plan: planKey,
        limit,
        message: `Your ${planKey.toUpperCase()} plan allows up to ${limit} license keys. Upgrade to expand capacity.`,
        upgrade_url: planKey === "pro" ? STRIPE_ENTERPRISE_URL : STRIPE_PRO_URL,
      }, 402);
    }
  }

  let productId = (body.product_id || "").trim();
  let defaultSeats = 2;
  let defaultDays = 365;

  if (productId) {
    const prod = await c.env.DB.prepare(
      `SELECT id, max_activations, default_validity_days FROM products WHERE id = ? AND tenant_id = ?`
    ).bind(productId, tenant.id).first<any>();
    if (!prod) return c.json({ ok: false, error: "PRODUCT_NOT_FOUND" }, 404);
    defaultSeats = Number(prod.max_activations) || 2;
    defaultDays = Number(prod.default_validity_days) || 365;
  } else {
    const existingProd = await c.env.DB.prepare(
      `SELECT id, max_activations, default_validity_days FROM products WHERE tenant_id = ? ORDER BY created_at ASC LIMIT 1`
    ).bind(tenant.id).first<any>();
    if (existingProd) {
      productId = existingProd.id;
      defaultSeats = Number(existingProd.max_activations) || 2;
      defaultDays = Number(existingProd.default_validity_days) || 365;
    } else {
      productId = `prod_${crypto.randomUUID().slice(0, 8)}`;
      await c.env.DB.prepare(
        `INSERT INTO products (id, tenant_id, name, external_price_map, entitlement_type, max_activations, default_validity_days, grace_period_days, revoke_on_refund, delivery_channels)
         VALUES (?, ?, 'Default Product', '{}', 'license_key', 2, 365, 7, 1, '["email"]')`
      ).bind(productId, tenant.id).run();
    }
  }

  const maxSeats = Math.max(1, Number(body.max_activations) || defaultSeats);
  const validityDays = body.validity_days === 0 ? 0 : Math.max(1, Number(body.validity_days) || defaultDays);
  const now = Math.floor(Date.now() / 1000);
  const expiresAt = validityDays > 0 ? now + validityDays * 86400 : null;
  const entId = `ent_${crypto.randomUUID().slice(0, 8)}`;
  const licenseKey = generateLicenseKey("ULI");
  const keyHash = await sha256Hex(licenseKey);

  await c.env.DB.prepare(
    `INSERT INTO entitlements (id, tenant_id, product_id, license_key, key_hash, customer_email, source_provider, status, max_activations, active_activations_count, expires_at, metadata)
     VALUES (?, ?, ?, ?, ?, ?, 'console', 'active', ?, 0, ?, '{}')`
  ).bind(entId, tenant.id, productId, licenseKey, keyHash, email, maxSeats, expiresAt).run();

  let emailSent = false;
  if (body.send_email && c.env.RESEND_API_KEY) {
    emailSent = await sendResendEmail(
      c.env,
      email,
      `Your License Key from ${tenant.name}`,
      `<h2>Your Software License Key</h2><p><strong>License Key:</strong> <code>${licenseKey}</code></p><p><strong>Max Devices:</strong> ${maxSeats}</p>`
    );
    await c.env.DB.prepare(
      `INSERT INTO delivery_logs (id, tenant_id, entitlement_id, channel, recipient, status) VALUES (?, ?, ?, 'email', ?, ?)`
    ).bind(`dlv_${crypto.randomUUID().slice(0, 8)}`, tenant.id, entId, email, emailSent ? "sent" : "failed").run();
  }

  return c.json({
    ok: true,
    entitlement_id: entId,
    product_id: productId,
    license_key: licenseKey,
    customer_email: email,
    max_activations: maxSeats,
    expires_at: expiresAt,
    email_sent: emailSent,
  });
});

prodRoutes.post("/keys/entitlements/:id/status", requireTenantAuth, async (c) => {
  const tenant = c.get("tenant");
  const entId = c.req.param("id");
  const body = await c.req.json<{ status?: string }>().catch(() => ({} as any));
  const status = body.status === "revoked" || body.status === "suspended" ? body.status : "active";
  const now = Math.floor(Date.now() / 1000);

  const res = await c.env.DB.prepare(
    `UPDATE entitlements SET status = ?, updated_at = ? WHERE id = ? AND tenant_id = ?`
  ).bind(status, now, entId, tenant.id).run();

  if (!res.meta.changes) return c.json({ ok: false, error: "ENTITLEMENT_NOT_FOUND" }, 404);
  return c.json({ ok: true, entitlement_id: entId, status });
});

prodRoutes.post("/keys/activations/:id/revoke", requireTenantAuth, async (c) => {
  const tenant = c.get("tenant");
  const actId = c.req.param("id");
  const act = await c.env.DB.prepare(
    `SELECT id, entitlement_id, status FROM activations WHERE id = ? AND tenant_id = ?`
  ).bind(actId, tenant.id).first<any>();
  if (!act) return c.json({ ok: false, error: "ACTIVATION_NOT_FOUND" }, 404);

  if (act.status === "active") {
    await c.env.DB.batch([
      c.env.DB.prepare(`UPDATE activations SET status = 'deactivated' WHERE id = ?`).bind(actId),
      c.env.DB.prepare(
        `UPDATE entitlements SET active_activations_count = CASE WHEN active_activations_count > 0 THEN active_activations_count - 1 ELSE 0 END, updated_at = ? WHERE id = ?`
      ).bind(Math.floor(Date.now() / 1000), act.entitlement_id),
    ]);
  }
  return c.json({ ok: true, activation_id: actId, status: "deactivated" });
});

// ===================== 2. AGENTS 补充恢复接口 =====================

prodRoutes.post("/agents/credentials/:id/reactivate", requireTenantAuth, async (c) => {
  const tenant = c.get("tenant");
  const agentId = c.req.param("id");
  const res = await c.env.DB.prepare(
    `UPDATE agent_credentials SET status = 'active', updated_at = ? WHERE id = ? AND tenant_id = ?`
  ).bind(Math.floor(Date.now() / 1000), agentId, tenant.id).run();
  if (!res.meta.changes) return c.json({ ok: false, error: "AGENT_NOT_FOUND" }, 404);
  return c.json({ ok: true, agent_id: agentId, status: "active" });
});

// ===================== 3. 平台总控后台接口 (/admin) =====================

function isSystemSandboxTenant(id: string, email?: string): boolean {
  if (isPlaygroundTenant(id)) return true;
  const e = String(email || "").toLowerCase();
  return (
    id === "ten_playground" ||
    id === "ten_lic_playground" ||
    id === "ten_machub_playground" ||
    e.includes("playground@aiptv.io")
  );
}

function isTestTenant(id: string, name?: string, email?: string): boolean {
  if (isSystemSandboxTenant(id, email)) return true;
  const e = String(email || "").toLowerCase();
  const n = String(name || "").toLowerCase();
  return e === "test@aiptv.io" || n === "smoke test";
}

prodRoutes.get("/admin/overview", async (c) => {
  const denied = requireAdmin(c);
  if (denied) return denied;

  const [tenants, waitlist, feedback, founding, deliveries, payments] = await Promise.all([
    c.env.DB.prepare(
      `SELECT t.id, t.name, t.email, t.plan, t.created_at,
        (SELECT COUNT(*) FROM entitlements e WHERE e.tenant_id = t.id) AS license_count,
        (SELECT COUNT(*) FROM agent_credentials a WHERE a.tenant_id = t.id) AS agent_count,
        (SELECT COUNT(*) FROM machub_clusters m WHERE m.tenant_id = t.id) AS cluster_count,
        (SELECT COUNT(*) FROM machub_nodes n WHERE n.tenant_id = t.id) AS node_count
       FROM tenants t ORDER BY t.created_at DESC LIMIT 120`
    ).all<any>(),
    c.env.DB.prepare(
      `SELECT id, email, current_provider, active_keys_estimate, created_at FROM waitlist ORDER BY created_at DESC LIMIT 100`
    ).all<any>(),
    c.env.DB.prepare(
      `SELECT id, site_host, page_path, category, contact, message, lang, status, created_at
       FROM feedback_tickets ORDER BY created_at DESC LIMIT 100`
    ).all<any>(),
    getFoundingStatus(c.env.DB),
    c.env.DB.prepare(
      `SELECT id, tenant_id, entitlement_id, channel, recipient, status, error_message, sent_at
       FROM delivery_logs ORDER BY sent_at DESC LIMIT 80`
    ).all<any>().catch(() => ({ results: [] })),
    c.env.DB.prepare(
      `SELECT id, tenant_id, provider, provider_event_id, event_type, external_order_id, customer_email, status
       FROM payment_events ORDER BY rowid DESC LIMIT 60`
    ).all<any>().catch(() => ({ results: [] })),
  ]);

  const enrichedTenants = (tenants.results || []).map((t: any) => ({
    ...t,
    is_sandbox: isSystemSandboxTenant(t.id, t.email),
    is_test: isTestTenant(t.id, t.name, t.email),
  }));

  return c.json({
    ok: true,
    founding,
    tenants: enrichedTenants,
    waitlist: waitlist.results || [],
    feedback: feedback.results || [],
    deliveries: deliveries.results || [],
    payments: payments.results || [],
  });
});

prodRoutes.get("/admin/tenants/:id/details", async (c) => {
  const denied = requireAdmin(c);
  if (denied) return denied;
  const tenantId = c.req.param("id");
  const tenant = await c.env.DB.prepare(
    `SELECT id, name, email, plan, created_at FROM tenants WHERE id = ?`
  ).bind(tenantId).first<any>();
  if (!tenant) return c.json({ ok: false, error: "TENANT_NOT_FOUND" }, 404);

  const [deliveries, entitlements, payments] = await Promise.all([
    c.env.DB.prepare(
      `SELECT id, entitlement_id, channel, recipient, status, error_message, sent_at
       FROM delivery_logs WHERE tenant_id = ? OR recipient = ? ORDER BY sent_at DESC LIMIT 30`
    ).bind(tenantId, tenant.email).all<any>().catch(() => ({ results: [] })),
    c.env.DB.prepare(
      `SELECT id, license_key, customer_email, source_provider, status, active_activations_count, max_activations, expires_at, created_at
       FROM entitlements WHERE tenant_id = ? ORDER BY created_at DESC LIMIT 30`
    ).bind(tenantId).all<any>().catch(() => ({ results: [] })),
    c.env.DB.prepare(
      `SELECT id, provider, provider_event_id, event_type, external_order_id, customer_email, status
       FROM payment_events WHERE tenant_id = ? OR customer_email = ? ORDER BY rowid DESC LIMIT 20`
    ).bind(tenantId, tenant.email).all<any>().catch(() => ({ results: [] })),
  ]);

  return c.json({
    ok: true,
    tenant,
    deliveries: deliveries.results || [],
    entitlements: entitlements.results || [],
    payments: payments.results || [],
  });
});

prodRoutes.post("/admin/tenants/:id/name", async (c) => {
  const denied = requireAdmin(c);
  if (denied) return denied;
  const tenantId = c.req.param("id");
  if (isSystemSandboxTenant(tenantId)) {
    return c.json({ ok: false, error: "SANDBOX_TENANT_PROTECTED" }, 403);
  }
  const body = await c.req.json<{ name?: string }>().catch(() => ({} as any));
  const name = (body.name || "").trim().slice(0, 80);
  if (!name) return c.json({ ok: false, error: "NAME_REQUIRED" }, 400);
  const res = await c.env.DB.prepare(`UPDATE tenants SET name = ? WHERE id = ?`).bind(name, tenantId).run();
  if (!res.meta.changes) return c.json({ ok: false, error: "TENANT_NOT_FOUND" }, 404);
  return c.json({ ok: true, tenant_id: tenantId, name });
});

prodRoutes.post("/admin/tenants/:id/plan", async (c) => {
  const denied = requireAdmin(c);
  if (denied) return denied;
  const tenantId = c.req.param("id");
  if (isSystemSandboxTenant(tenantId)) {
    return c.json({ ok: false, error: "SANDBOX_TENANT_PROTECTED", message: "System playground tenants are locked." }, 403);
  }
  const body = await c.req.json<{ plan?: string }>().catch(() => ({} as any));
  const plan = normalizePlan(body.plan);
  const res = await c.env.DB.prepare(`UPDATE tenants SET plan = ? WHERE id = ?`).bind(plan, tenantId).run();
  if (!res.meta.changes) return c.json({ ok: false, error: "TENANT_NOT_FOUND" }, 404);
  return c.json({ ok: true, tenant_id: tenantId, plan, limits: getPlanLimits(plan) });
});

prodRoutes.post("/admin/tenants/:id/rotate-key", async (c) => {
  const denied = requireAdmin(c);
  if (denied) return denied;
  const tenantId = c.req.param("id");
  if (isSystemSandboxTenant(tenantId)) {
    return c.json({ ok: false, error: "SANDBOX_TENANT_PROTECTED", message: "System playground tenants are locked." }, 403);
  }
  const tenant = await c.env.DB.prepare(`SELECT id, name, email FROM tenants WHERE id = ?`).bind(tenantId).first<any>();
  if (!tenant) return c.json({ ok: false, error: "TENANT_NOT_FOUND" }, 404);

  const rawApiKey = `uli_live_${crypto.randomUUID().replace(/-/g, "")}${crypto.randomUUID().slice(0, 8)}`;
  const keyHash = await sha256Hex(rawApiKey);
  await c.env.DB.prepare(`UPDATE tenants SET api_key_hash = ? WHERE id = ?`).bind(keyHash, tenantId).run();

  const body = await c.req.json<{ send_email?: boolean }>().catch(() => ({} as any));
  let emailSent = false;
  if (body.send_email) {
    emailSent = await sendResendEmail(
      c.env,
      tenant.email,
      "Your Rotated AIPTV.io Production API Key",
      `<h2>API Key Rotated</h2><p>Hi ${tenant.name}, your new unified production API key is:</p><p><code>${rawApiKey}</code></p><p>Use it across keys.aiptv.io/console, agents.aiptv.io/console, and machub.aiptv.io/console.</p>`
    );
  }

  return c.json({ ok: true, tenant_id: tenantId, api_key: rawApiKey, email_sent: emailSent });
});

prodRoutes.post("/admin/feedback/:id/status", async (c) => {
  const denied = requireAdmin(c);
  if (denied) return denied;
  const fbId = c.req.param("id");
  const body = await c.req.json<{ status?: string }>().catch(() => ({} as any));
  const status = body.status === "resolved" ? "resolved" : "open";
  const res = await c.env.DB.prepare(`UPDATE feedback_tickets SET status = ? WHERE id = ?`).bind(status, fbId).run();
  if (!res.meta.changes) return c.json({ ok: false, error: "TICKET_NOT_FOUND" }, 404);
  return c.json({ ok: true, ticket_id: fbId, status });
});

// ===================== 4. 平台级 Stripe 支付自动开通（精确区分 Founding / Pro / Enterprise） =====================

export async function handlePlatformStripeWebhook(c: any) {
  const secret = c.env.PLATFORM_STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    return c.json({ ok: false, error: "PLATFORM_STRIPE_WEBHOOK_SECRET_NOT_CONFIGURED" }, 503);
  }
  const rawBody = await c.req.text();
  const sig = c.req.header("Stripe-Signature");
  const valid = await verifyStripeSignature(rawBody, sig, secret);
  if (!valid) return c.json({ ok: false, error: "INVALID_STRIPE_SIGNATURE" }, 400);

  let evt: any;
  try { evt = JSON.parse(rawBody); } catch { return c.json({ ok: false, error: "INVALID_JSON" }, 400); }

  if (evt.type !== "checkout.session.completed") {
    return c.json({ ok: true, ignored: true, event_type: evt.type });
  }

  const session = evt.data?.object || {};
  const email = (session.customer_details?.email || session.customer_email || "").trim().toLowerCase();
  const name = (session.customer_details?.name || email.split("@")[0] || "Paid Operator").trim();
  if (!email || !email.includes("@")) {
    return c.json({ ok: true, ignored: true, reason: "no_customer_email" });
  }

  // 严格白名单模式：仅处理属于本平台的 Payment Link 或显式标注的 metadata.plan，防止同 Stripe 账号下其他网站（如 aporn.io）串单
  const metaPlan = String(session.metadata?.plan || "").toLowerCase();
  const metaApp = String(session.metadata?.app || "").toLowerCase();
  const plink = String(session.payment_link || "");
  let assignedPlan: "founding" | "pro" | "enterprise" | null = null;

  if (c.env.STRIPE_PLINK_ENTERPRISE && plink === c.env.STRIPE_PLINK_ENTERPRISE) {
    assignedPlan = "enterprise";
  } else if (c.env.STRIPE_PLINK_FOUNDING && plink === c.env.STRIPE_PLINK_FOUNDING) {
    assignedPlan = "founding";
  } else if (c.env.STRIPE_PLINK_PRO && plink === c.env.STRIPE_PLINK_PRO) {
    assignedPlan = "pro";
  } else if (
    (!metaApp || metaApp === "aiptv" || metaApp === "machub") &&
    (metaPlan === "founding" || metaPlan === "pro" || metaPlan === "enterprise")
  ) {
    assignedPlan = metaPlan;
  }

  if (!assignedPlan) {
    return c.json({
      ok: true,
      ignored: true,
      reason: "non_platform_checkout",
      payment_link: plink || null,
    });
  }

  let existing = await c.env.DB.prepare(`SELECT id FROM tenants WHERE email = ?`).bind(email).first();
  const tenantId = existing?.id || `ten_${crypto.randomUUID().slice(0, 8)}`;

  const dup = await c.env.DB.prepare(
    `SELECT id FROM payment_events WHERE tenant_id = ? AND provider = 'stripe_platform' AND provider_event_id = ?`
  ).bind(tenantId, evt.id).first();
  if (dup) return c.json({ ok: true, duplicate: true, tenant_id: tenantId });

  const rawApiKey = `uli_live_${crypto.randomUUID().replace(/-/g, "")}${crypto.randomUUID().slice(0, 8)}`;
  const keyHash = await sha256Hex(rawApiKey);

  if (existing) {
    await c.env.DB.prepare(
      `UPDATE tenants SET name = ?, api_key_hash = ?, plan = ? WHERE id = ?`
    ).bind(name, keyHash, assignedPlan, tenantId).run();
  } else {
    const { publicKey, privateKey } = await generateEd25519KeyPair();
    await c.env.DB.prepare(
      `INSERT INTO tenants (id, name, email, api_key_hash, signing_public_key, signing_private_key, plan)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).bind(tenantId, name, email, keyHash, publicKey, privateKey, assignedPlan).run();
  }

  await c.env.DB.prepare(
    `INSERT OR IGNORE INTO payment_events (id, tenant_id, provider, provider_event_id, event_type, external_order_id, customer_email, raw_payload, status)
     VALUES (?, ?, 'stripe_platform', ?, ?, ?, ?, ?, 'processed')`
  ).bind(`pe_${crypto.randomUUID().slice(0, 8)}`, tenantId, evt.id, evt.type, session.id || null, email, rawBody.slice(0, 4000)).run();

  const existingProd = await c.env.DB.prepare(`SELECT id FROM products WHERE tenant_id = ? LIMIT 1`).bind(tenantId).first();
  if (!existingProd) {
    const prodId = `prod_${crypto.randomUUID().slice(0, 8)}`;
    await c.env.DB.prepare(
      `INSERT INTO products (id, tenant_id, name, external_price_map, entitlement_type, max_activations, default_validity_days, grace_period_days, revoke_on_refund, delivery_channels)
       VALUES (?, ?, 'Default Production License', '{}', 'license_key', 3, 365, 7, 1, '["email"]')`
    ).bind(prodId, tenantId).run();
  }

  const existingCls = await c.env.DB.prepare(`SELECT id FROM machub_clusters WHERE tenant_id = ? LIMIT 1`).bind(tenantId).first();
  let clusterId = existingCls?.id || "";
  if (!clusterId) {
    clusterId = `cls_${crypto.randomUUID().slice(0, 8)}`;
    await c.env.DB.prepare(
      `INSERT INTO machub_clusters (id, tenant_id, name, region, status) VALUES (?, ?, 'rack-01', 'global', 'pending_control')`
    ).bind(clusterId, tenantId).run();
  }

  const tierLabel = PLAN_META[assignedPlan].label;
  const html = [
    `<h2>Welcome to AIPTV.io — ${tierLabel}!</h2>`,
    `<p>Hi ${name}, your unified <strong>${assignedPlan.toUpperCase()}</strong> account is now active across all three services:</p>`,
    `<p><strong>Unified Production API Key (save securely):</strong><br/><code>${rawApiKey}</code></p>`,
    `<ul>`,
    `<li><strong>Universal License Console:</strong> <a href="https://keys.aiptv.io/console">https://keys.aiptv.io/console</a></li>`,
    `<li><strong>Agent Commerce Console:</strong> <a href="https://agents.aiptv.io/console">https://agents.aiptv.io/console</a></li>`,
    `<li><strong>MacHub Fleet Console:</strong> <a href="https://machub.aiptv.io/console">https://machub.aiptv.io/console</a> (Starter cluster: <code>${clusterId}</code>)</li>`,
    `</ul>`,
  ].join("");

  const emailSent = await sendResendEmail(c.env, email, `Your AIPTV.io ${assignedPlan.toUpperCase()} Production API Key`, html);

  if (c.env.TELEGRAM_BOT_TOKEN && c.env.ADMIN_TELEGRAM_CHAT_ID) {
    c.executionCtx.waitUntil(
      fetch(`https://api.telegram.org/bot${c.env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: c.env.ADMIN_TELEGRAM_CHAT_ID,
          text: `💰 New ${assignedPlan.toUpperCase()} Purchase!\nName: ${name}\nEmail: ${email}\nTenant: ${tenantId}\nPaymentLink: ${plink || "-"}\nEmail Sent: ${emailSent}`,
        }),
      }).catch(() => {})
    );
  }

  return c.json({ ok: true, tenant_id: tenantId, plan: assignedPlan, cluster_id: clusterId, email_sent: emailSent });
}

// ===================== 5-8. 控制台页面导出 =====================

export { renderKeysConsolePage } from "./keys_console";
export { renderAgentsConsolePage } from "./agents_console";
export { renderAdminConsolePage } from "./admin_page";
