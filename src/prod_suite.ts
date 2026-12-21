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
  const pub = new Uint8Array(await crypto.subtle.exportKey("spki", kp.publicKey));
  const priv = new Uint8Array(await crypto.subtle.exportKey("pkcs8", kp.privateKey));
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

prodRoutes.get("/admin/overview", async (c) => {
  const denied = requireAdmin(c);
  if (denied) return denied;

  const [tenants, waitlist, feedback, founding] = await Promise.all([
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
  ]);

  return c.json({
    ok: true,
    founding,
    tenants: tenants.results || [],
    waitlist: waitlist.results || [],
    feedback: feedback.results || [],
  });
});

prodRoutes.post("/admin/tenants/:id/plan", async (c) => {
  const denied = requireAdmin(c);
  if (denied) return denied;
  const tenantId = c.req.param("id");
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

  // 优先级 1: Stripe Payment Link 元数据 metadata.plan ("founding" | "pro" | "enterprise")
  // 优先级 2: 环境变量绑定 plink_ ID (STRIPE_PLINK_FOUNDING / PRO / ENTERPRISE)
  // 优先级 3: 金额阈值兜底 (默认 >= 9900 美分且为订阅 -> enterprise，或 >= ENTERPRISE_MIN_CENTS)
  const metaPlan = String(session.metadata?.plan || "").toLowerCase();
  const plink = String(session.payment_link || "");
  const entMinCents = Number(c.env.ENTERPRISE_MIN_CENTS || 9900);
  let assignedPlan: "founding" | "pro" | "enterprise" = "pro";

  if (metaPlan === "founding" || metaPlan === "pro" || metaPlan === "enterprise") {
    assignedPlan = metaPlan;
  } else if (c.env.STRIPE_PLINK_ENTERPRISE && plink === c.env.STRIPE_PLINK_ENTERPRISE) {
    assignedPlan = "enterprise";
  } else if (c.env.STRIPE_PLINK_FOUNDING && plink === c.env.STRIPE_PLINK_FOUNDING) {
    assignedPlan = "founding";
  } else if (c.env.STRIPE_PLINK_PRO && plink === c.env.STRIPE_PLINK_PRO) {
    assignedPlan = "pro";
  } else if (Number(session.amount_total || 0) >= entMinCents && session.mode === "subscription") {
    assignedPlan = "enterprise";
  } else if (Number(session.amount_total || 0) >= 19900) {
    assignedPlan = "enterprise";
  } else if (Number(session.amount_total || 0) === 9900 && session.mode === "payment") {
    assignedPlan = "founding";
  } else {
    assignedPlan = "pro";
  }

  let existing = await c.env.DB.prepare(`SELECT id FROM tenants WHERE email = ?`).bind(email).first<{ id: string }>();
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

  const existingProd = await c.env.DB.prepare(`SELECT id FROM products WHERE tenant_id = ? LIMIT 1`).bind(tenantId).first<{ id: string }>();
  if (!existingProd) {
    const prodId = `prod_${crypto.randomUUID().slice(0, 8)}`;
    await c.env.DB.prepare(
      `INSERT INTO products (id, tenant_id, name, external_price_map, entitlement_type, max_activations, default_validity_days, grace_period_days, revoke_on_refund, delivery_channels)
       VALUES (?, ?, 'Default Production License', '{}', 'license_key', 3, 365, 7, 1, '["email"]')`
    ).bind(prodId, tenantId).run();
  }

  const existingCls = await c.env.DB.prepare(`SELECT id FROM machub_clusters WHERE tenant_id = ? LIMIT 1`).bind(tenantId).first<{ id: string }>();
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

// ===================== 5. 共享控制台样式 =====================

const CONSOLE_CSS = `
:root { --bg:#060912; --surface:#0e1526; --surface-2:#162038; --border:rgba(148,163,184,0.16); --text:#f8fafc; --muted:#94a3b8; --accent:#3b82f6; --green:#10b981; --amber:#f59e0b; --red:#ef4444; }
* { box-sizing:border-box; }
body { margin:0; font-family:-apple-system,BlinkMacSystemFont,"Inter","Segoe UI",Roboto,sans-serif; background:radial-gradient(900px 420px at 50% -120px,rgba(59,130,246,0.18),transparent 68%),var(--bg); color:var(--text); line-height:1.5; min-height:100vh; }
a { color:inherit; text-decoration:none; }
code { font-family:ui-monospace,SFMono-Regular,Menlo,monospace; background:rgba(148,163,184,0.14); padding:2px 6px; border-radius:5px; font-size:12px; }
.topbar { position:sticky; top:0; z-index:20; backdrop-filter:blur(12px); background:rgba(6,9,18,0.88); border-bottom:1px solid var(--border); }
.topbar-inner { max-width:1260px; margin:0 auto; padding:0 20px; height:60px; display:flex; align-items:center; justify-content:space-between; gap:12px; }
.brand { font-weight:700; display:flex; align-items:center; gap:9px; font-size:15px; white-space:nowrap; }
.mark { width:26px; height:26px; border-radius:7px; background:linear-gradient(135deg,#3b82f6,#10b981); display:inline-flex; align-items:center; justify-content:center; font-weight:800; font-size:12px; color:#fff; }
.switcher { display:flex; gap:6px; align-items:center; flex-wrap:wrap; }
.sw-link { padding:5px 10px; border-radius:7px; font-size:12px; font-weight:600; color:var(--muted); border:1px solid transparent; }
.sw-link:hover { color:var(--text); background:rgba(255,255,255,0.05); }
.sw-link.active { color:#fff; background:rgba(59,130,246,0.2); border-color:rgba(59,130,246,0.5); }
.wrap { max-width:1260px; margin:0 auto; padding:22px 20px 72px; }
.btn { display:inline-flex; align-items:center; justify-content:center; gap:6px; padding:8px 13px; border-radius:8px; font-weight:600; font-size:12.5px; border:1px solid transparent; cursor:pointer; }
.btn:disabled { opacity:0.42; cursor:not-allowed; }
.btn-sm { padding:5px 10px; font-size:12px; border-radius:7px; }
.btn-primary { background:var(--accent); color:#fff; }
.btn-secondary { background:var(--surface-2); color:var(--text); border-color:rgba(148,163,184,0.28); }
.btn-green { background:rgba(16,185,129,0.15); color:#6ee7b7; border-color:rgba(16,185,129,0.4); }
.btn-amber { background:rgba(245,158,11,0.15); color:#fcd34d; border-color:rgba(245,158,11,0.4); }
.btn-danger { background:rgba(239,68,68,0.14); color:#fca5a5; border-color:rgba(239,68,68,0.4); }
input, select, textarea { background:#090e1b; border:1px solid rgba(148,163,184,0.28); color:var(--text); border-radius:8px; padding:8px 11px; font-size:13px; font-family:inherit; }
input:focus, select:focus, textarea:focus { outline:none; border-color:var(--accent); }
.card { background:var(--surface); border:1px solid var(--border); border-radius:14px; padding:18px; margin-bottom:16px; }
.auth-box { max-width:580px; margin:48px auto; padding:28px; }
.auth-box h1 { margin:0 0 8px; font-size:24px; }
.auth-box p { margin:0 0 18px; color:var(--muted); font-size:14px; }
.kpi-grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:14px; margin-bottom:18px; }
.kpi { background:var(--surface); border:1px solid var(--border); border-radius:12px; padding:14px 16px; }
.kpi-label { font-size:11.5px; color:var(--muted); text-transform:uppercase; letter-spacing:0.06em; }
.kpi-val { font-size:24px; font-weight:800; margin-top:4px; }
.grid-2 { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:16px; }
.sec-head { display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; margin-bottom:12px; }
.sec-head h2, .sec-head h3 { margin:0; font-size:15.5px; }
.form-row { display:flex; flex-wrap:wrap; gap:8px; align-items:center; }
.row-card { background:#0a0f1d; border:1px solid var(--border); border-radius:10px; padding:12px 14px; margin-bottom:10px; }
.row-card:last-child { margin-bottom:0; }
.row-top { display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; }
.row-meta { font-size:12.5px; color:var(--muted); margin-top:4px; word-break:break-word; }
.row-actions { display:flex; flex-wrap:wrap; gap:6px; margin-top:10px; }
.badge { display:inline-flex; align-items:center; padding:2px 8px; border-radius:99px; font-size:11px; font-weight:700; text-transform:uppercase; background:rgba(148,163,184,0.16); color:var(--muted); }
.badge-ok { background:rgba(16,185,129,0.16); color:#34d399; }
.badge-warn { background:rgba(245,158,11,0.16); color:#fbbf24; }
.badge-err { background:rgba(239,68,68,0.16); color:#f87171; }
.banner-ok { border-radius:12px; padding:14px 16px; margin-bottom:16px; border:1px solid rgba(16,185,129,0.45); background:rgba(16,185,129,0.1); font-size:13px; }
.bar-bg { height:7px; border-radius:99px; background:rgba(148,163,184,0.16); overflow:hidden; margin-top:6px; }
.bar-fill { height:100%; background:linear-gradient(90deg,#3b82f6,#10b981); }
pre { margin:8px 0 0; background:#060a14; border:1px solid var(--border); border-radius:8px; padding:10px 12px; font-family:ui-monospace,SFMono-Regular,Menlo,monospace; font-size:12px; color:#cbd5e1; white-space:pre-wrap; word-break:break-all; }
.toast { position:fixed; bottom:20px; left:20px; z-index:40; padding:10px 16px; border-radius:10px; background:#0f172a; border:1px solid rgba(59,130,246,0.5); color:#f8fafc; font-size:13px; box-shadow:0 12px 30px rgba(0,0,0,0.45); display:none; }
.hidden { display:none !important; }
@media (max-width:920px) { .kpi-grid { grid-template-columns:repeat(2,1fr); } .grid-2 { grid-template-columns:1fr; } .switcher { display:none; } }
`;

// ===================== 6. KEYS.AIPTV.IO/CONSOLE =====================

export function renderKeysConsolePage(): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Universal License Console — keys.aiptv.io</title>
  <style>${CONSOLE_CSS}</style>
</head>
<body>
  <header class="topbar">
    <div class="topbar-inner">
      <a href="/" class="brand"><span class="mark">K</span><span>Keys Production Console</span></a>
      <nav class="switcher">
        <a href="https://keys.aiptv.io/console" class="sw-link active">Keys Console</a>
        <a href="https://agents.aiptv.io/console" class="sw-link">Agents Console</a>
        <a href="https://machub.aiptv.io/console" class="sw-link">MacHub Console</a>
        <a href="https://aiptv.io/" class="sw-link">Hub</a>
      </nav>
      <div style="display:flex;align-items:center;gap:8px;">
        <span id="nav-tenant" style="font-size:12px;color:var(--muted);"></span>
        <button type="button" id="btn-refresh" class="btn btn-secondary btn-sm hidden">Refresh</button>
        <button type="button" id="btn-logout" class="btn btn-danger btn-sm hidden">Sign Out</button>
      </div>
    </div>
  </header>

  <main class="wrap">
    <div id="auth-view" class="card auth-box">
      <h1>Keys Production Console Login</h1>
      <p>Sign in with your unified AIPTV.io <code>uli_live_...</code> API key to manage products, mint & revoke license keys, inspect active devices, and configure Stripe webhooks.</p>
      <div class="form-row" style="margin-bottom:12px;">
        <input type="password" id="key-input" placeholder="uli_live_..." style="flex:1;min-width:240px;" />
        <button type="button" id="btn-login" class="btn btn-primary">Connect Console</button>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;font-size:12.5px;color:var(--muted);">
        <span>Stored locally in your browser only.</span>
        <a href="https://keys.aiptv.io/" class="btn btn-secondary btn-sm">Back to Landing</a>
      </div>
      <div id="auth-err" style="color:#f87171;font-size:13px;margin-top:12px;min-height:18px;"></div>

      <div style="border-top:1px solid var(--border);margin-top:18px;padding-top:16px;" id="trial">
        <div id="founding-title" style="font-size:12.5px;font-weight:700;color:#34d399;margin-bottom:6px;">FOUNDING 100 — UNLIMITED FREE TRIAL (NO CREDIT CARD)</div>
        <p id="founding-sub" style="margin:0 0 10px;font-size:12.5px;color:var(--muted);">First 100 customers unlock unlimited free trial across Keys, Agents & MacHub. Paid tiers (Pro & Enterprise) apply after 100 seats fill.</p>
        <div class="form-row">
          <input type="text" id="tr-name" placeholder="Your name / company" style="flex:1;min-width:140px;" />
          <input type="email" id="tr-email" placeholder="you@company.com" style="flex:1;min-width:170px;" />
          <button type="button" id="btn-trial" class="btn btn-green">Claim Free Trial</button>
        </div>
        <div id="tr-msg" style="font-size:12.5px;margin-top:8px;min-height:18px;"></div>
      </div>
    </div>

    <div id="app-view" class="hidden">
      <div id="quota-bar" class="banner-ok hidden" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
        <span id="quota-text"></span>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <a id="quota-up-pro" href="${STRIPE_PRO_URL}" target="_blank" rel="noopener" class="btn btn-primary btn-sm hidden">Upgrade Pro →</a>
          <a id="quota-up-ent" href="${STRIPE_ENTERPRISE_URL}" target="_blank" rel="noopener" class="btn btn-amber btn-sm hidden">Upgrade Enterprise →</a>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi"><div class="kpi-label">Products</div><div class="kpi-val" id="k-prods">0</div></div>
        <div class="kpi"><div class="kpi-label">Active Licenses</div><div class="kpi-val" id="k-ents" style="color:#34d399;">0</div></div>
        <div class="kpi"><div class="kpi-label">Active Devices</div><div class="kpi-val" id="k-acts" style="color:#60a5fa;">0</div></div>
        <div class="kpi"><div class="kpi-label">Webhook Providers</div><div class="kpi-val" id="k-provs">0</div></div>
      </div>

      <div id="mint-reveal" class="banner-ok hidden">
        <div class="sec-head" style="margin-bottom:6px;">
          <strong>Important Key — Copy & Save Securely</strong>
          <button type="button" id="btn-hide-reveal" class="btn btn-secondary btn-sm">Dismiss</button>
        </div>
        <pre id="mint-reveal-text"></pre>
        <div style="margin-top:8px;">
          <button type="button" id="btn-copy-mint" class="btn btn-green btn-sm">Copy Key</button>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="sec-head"><h3>Ed25519 Offline Verification & Stripe Webhook</h3></div>
          <div class="row-meta">Tenant ID: <code id="t-id">--</code> · Plan: <span id="t-plan" class="badge badge-ok">--</span></div>
          <div class="row-meta" style="margin-top:8px;">Ed25519 Public Key (embed in your desktop/CLI app):</div>
          <pre id="t-pubkey">--</pre>
          <div class="row-actions">
            <button type="button" id="btn-copy-pub" class="btn btn-secondary btn-sm">Copy Public Key</button>
          </div>
          <div class="row-meta" style="margin-top:12px;">Your Stripe Webhook Endpoint:</div>
          <pre id="t-whurl">--</pre>
          <div class="form-row" style="margin-top:10px;">
            <input type="password" id="wh-secret" placeholder="whsec_..." style="flex:1;min-width:180px;" />
            <button type="button" id="btn-save-wh" class="btn btn-primary btn-sm">Bind Stripe Secret</button>
          </div>
        </div>

        <div class="card">
          <div class="sec-head"><h3>Mint Production License Key</h3></div>
          <div style="display:flex;flex-direction:column;gap:9px;">
            <select id="mint-prod"></select>
            <input type="email" id="mint-email" placeholder="buyer@company.com" />
            <div class="form-row">
              <input type="number" id="mint-seats" value="2" min="1" placeholder="Max seats" style="width:110px;" />
              <input type="number" id="mint-days" value="365" min="0" placeholder="Days (0=lifetime)" style="width:150px;" />
              <label style="font-size:12.5px;color:var(--muted);display:flex;align-items:center;gap:5px;">
                <input type="checkbox" id="mint-send-email" /> Email Buyer
              </label>
            </div>
            <button type="button" id="btn-mint" class="btn btn-green">Issue License Key</button>
          </div>

          <div style="border-top:1px solid var(--border);margin-top:14px;padding-top:12px;">
            <div style="font-size:12px;font-weight:700;color:#93c5fd;margin-bottom:8px;">+ CREATE PRODUCT</div>
            <div class="form-row">
              <input type="text" id="prod-name" placeholder="Product name (e.g. Desktop Pro)" style="flex:1;min-width:160px;" />
              <input type="number" id="prod-seats" value="2" min="1" style="width:78px;" title="Max seats" />
              <input type="number" id="prod-days" value="365" min="0" style="width:86px;" title="Validity days" />
              <button type="button" id="btn-add-prod" class="btn btn-secondary btn-sm">Add Product</button>
            </div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="sec-head"><h3>Issued License Keys</h3></div>
        <div id="ent-list" style="color:var(--muted);font-size:13px;">No licenses issued yet.</div>
      </div>

      <div class="card">
        <div class="sec-head"><h3>Device Activations</h3></div>
        <div id="act-list" style="color:var(--muted);font-size:13px;">No devices activated yet.</div>
      </div>
    </div>
  </main>
  <div id="toast" class="toast"></div>

  <script>
    function getSsoKey() {
      var m = document.cookie.match(/(?:^|; )aiptv_sso_key=([^;]*)/);
      return m ? decodeURIComponent(m[1]) : "";
    }
    function setSsoKey(k) {
      var dom = (location.hostname || "").endsWith("aiptv.io") ? "; domain=.aiptv.io" : "";
      document.cookie = "aiptv_sso_key=" + encodeURIComponent(k) + "; path=/" + dom + "; max-age=2592000; SameSite=Lax; Secure";
    }
    function clearSsoKey() {
      var dom = (location.hostname || "").endsWith("aiptv.io") ? "; domain=.aiptv.io" : "";
      document.cookie = "aiptv_sso_key=; path=/" + dom + "; max-age=0; SameSite=Lax; Secure";
    }
    var STORE = "aiptv_keys_api_key";
    var st = { apiKey: "", data: null, lastKey: "" };

    function esc(v) {
      return String(v == null ? "" : v).replace(/&/g, "&" + "amp;").replace(/</g, "&" + "lt;").replace(/>/g, "&" + "gt;").replace(/"/g, "&" + "quot;");
    }
    function toast(msg) {
      var el = document.getElementById("toast");
      el.textContent = msg; el.style.display = "block";
      clearTimeout(el._t); el._t = setTimeout(function () { el.style.display = "none"; }, 3200);
    }
    function copyText(txt, label) { navigator.clipboard.writeText(txt).then(function () { toast(label || "Copied"); }); }
    function fmtDate(ts) { return ts ? new Date(Number(ts) * 1000).toISOString().slice(0, 10) : "Lifetime"; }

    async function loadFoundingBadge() {
      try {
        var r = await fetch("/v1/prod/founding/status");
        var d = await r.json();
        if (!d.ok) return;
        if (d.open) {
          document.getElementById("founding-title").textContent = "FOUNDING 100 — UNLIMITED FREE TRIAL (" + d.remaining + " / " + d.cap + " SPOTS LEFT)";
        } else {
          document.getElementById("founding-title").textContent = "FREE LIMITED TRIAL (100 FOUNDING SPOTS CLAIMED)";
          document.getElementById("founding-sub").textContent = "Start free with up to 25 License Keys, 5 AI Agents, and 10 Mac mini nodes on MacHub — upgrade to Pro or Enterprise anytime.";
        }
      } catch (e) {}
    }

    async function api(path, method, body) {
      var res = await fetch(path, {
        method: method || "GET",
        headers: { "Content-Type": "application/json", "Authorization": "Bearer " + st.apiKey },
        body: body ? JSON.stringify(body) : undefined
      });
      var data = await res.json().catch(function () { return {}; });
      return { ok: res.ok, status: res.status, data: data };
    }

    async function loadQuotaBar() {
      var u = await api("/v1/prod/usage", "GET");
      if (!u.ok) return;
      var bar = document.getElementById("quota-bar");
      var txt = document.getElementById("quota-text");
      var btnPro = document.getElementById("quota-up-pro");
      var btnEnt = document.getElementById("quota-up-ent");
      var d = u.data;
      if (d.is_unlimited) {
        txt.textContent = d.plan_label + " — Unlimited Licenses, Products, AI Agents & MacHub Nodes";
        btnPro.classList.add("hidden");
        btnEnt.classList.add("hidden");
      } else {
        txt.textContent = d.plan_label + " — Licenses: " + d.usage.keys_entitlements + "/" + d.limits.keys_entitlements + " · Products: " + d.usage.keys_products + "/" + d.limits.keys_products + " · MacHub Nodes: " + d.usage.machub_nodes + "/" + d.limits.machub_nodes;
        if (d.plan === "free") {
          btnPro.classList.remove("hidden");
          btnEnt.classList.remove("hidden");
        } else {
          btnPro.classList.add("hidden");
          btnEnt.classList.remove("hidden");
        }
      }
      bar.classList.remove("hidden");
    }

    async function connect(key) {
      st.apiKey = (key || "").trim();
      document.getElementById("auth-err").textContent = "";
      if (!st.apiKey) { document.getElementById("auth-err").textContent = "API key required."; return; }
      var r = await api("/v1/prod/keys/overview", "GET");
      if (!r.ok) {
        document.getElementById("auth-err").textContent = "Auth failed (" + r.status + "): " + (r.data.error || "Invalid key");
        return;
      }
      localStorage.setItem(STORE, st.apiKey); setSsoKey(st.apiKey);
      st.data = r.data;
      document.getElementById("auth-view").classList.add("hidden");
      document.getElementById("app-view").classList.remove("hidden");
      document.getElementById("btn-refresh").classList.remove("hidden");
      document.getElementById("btn-logout").classList.remove("hidden");
      render();
      await loadQuotaBar();
    }

    async function refresh() {
      var r = await api("/v1/prod/keys/overview", "GET");
      if (r.ok) { st.data = r.data; render(); await loadQuotaBar(); }
    }

    function render() {
      var d = st.data;
      if (!d) return;
      var t = d.tenant;
      var prods = d.products || [], ents = d.entitlements || [], acts = d.activations || [], provs = d.providers || [];
      var activeEnts = 0, activeActs = 0;
      for (var i = 0; i < ents.length; i++) if (ents[i].status === "active") activeEnts++;
      for (var j = 0; j < acts.length; j++) if (acts[j].status === "active") activeActs++;

      document.getElementById("nav-tenant").textContent = t.name + " (" + String(t.plan || "free").toUpperCase() + ")";
      document.getElementById("k-prods").textContent = String(prods.length);
      document.getElementById("k-ents").textContent = String(activeEnts);
      document.getElementById("k-acts").textContent = String(activeActs);
      document.getElementById("k-provs").textContent = String(provs.length);
      document.getElementById("t-id").textContent = t.id;
      document.getElementById("t-plan").textContent = String(t.plan || "free").toUpperCase();
      document.getElementById("t-pubkey").textContent = t.signing_public_key || "--";
      document.getElementById("t-whurl").textContent = d.webhook_url || "--";

      var sel = document.getElementById("mint-prod");
      var opts = '<option value="">Auto / Default Product</option>';
      for (var p = 0; p < prods.length; p++) {
        opts += '<option value="' + esc(prods[p].id) + '">' + esc(prods[p].name) + ' (' + esc(prods[p].max_activations) + ' seats)</option>';
      }
      sel.innerHTML = opts;

      var eEl = document.getElementById("ent-list");
      if (!ents.length) {
        eEl.innerHTML = '<div style="color:var(--muted);">No license keys issued yet.</div>';
      } else {
        var html = "";
        for (var k = 0; k < ents.length; k++) {
          var e = ents[k];
          var cls = e.status === "active" ? "badge-ok" : "badge-err";
          var nextSt = e.status === "active" ? "revoked" : "active";
          html += '<div class="row-card"><div class="row-top"><div><code>' + esc(e.license_key) + '</code> <strong>' + esc(e.customer_email || "-") + '</strong></div>'
            + '<span class="badge ' + cls + '">' + esc(e.status) + '</span></div>'
            + '<div class="row-meta">Seats: ' + esc(e.active_activations_count) + ' / ' + esc(e.max_activations) + ' · Source: ' + esc(e.source_provider || "manual") + ' · Expires: ' + fmtDate(e.expires_at) + '</div>'
            + '<div class="row-actions">'
            + '<button type="button" class="btn btn-secondary btn-sm" data-act="copy-key" data-val="' + esc(e.license_key) + '">Copy Key</button>'
            + '<button type="button" class="btn ' + (nextSt === "revoked" ? "btn-danger" : "btn-green") + ' btn-sm" data-act="toggle-ent" data-id="' + esc(e.id) + '" data-next="' + nextSt + '">' + (nextSt === "revoked" ? "Revoke" : "Restore") + '</button>'
            + '</div></div>';
        }
        eEl.innerHTML = html;
      }

      var aEl = document.getElementById("act-list");
      if (!acts.length) {
        aEl.innerHTML = '<div style="color:var(--muted);">No device activations recorded yet.</div>';
      } else {
        var aHtml = "";
        for (var m = 0; m < acts.length; m++) {
          var a = acts[m];
          var aCls = a.status === "active" ? "badge-ok" : "badge";
          aHtml += '<div class="row-card"><div class="row-top"><div><strong>' + esc(a.device_name || a.device_uuid) + '</strong> <code>' + esc(a.license_key || a.entitlement_id) + '</code></div>'
            + '<span class="badge ' + aCls + '">' + esc(a.status) + '</span></div>'
            + '<div class="row-meta">UUID: <code>' + esc(a.device_uuid) + '</code> · IP: ' + esc(a.ip_address || "-") + ' · App: ' + esc(a.app_version || "-") + '</div>'
            + (a.status === "active" ? '<div class="row-actions"><button type="button" class="btn btn-danger btn-sm" data-act="revoke-act" data-id="' + esc(a.id) + '">Deactivate Device</button></div>' : '')
            + '</div>';
        }
        aEl.innerHTML = aHtml;
      }
    }

    document.getElementById("btn-login").onclick = function () { connect(document.getElementById("key-input").value); };
    document.getElementById("key-input").addEventListener("keydown", function (e) { if (e.key === "Enter") connect(this.value); });
    document.getElementById("btn-refresh").onclick = refresh;
    document.getElementById("btn-logout").onclick = function () {
      localStorage.removeItem(STORE); clearSsoKey();
      st = { apiKey: "", data: null, lastKey: "" };
      document.getElementById("auth-view").classList.remove("hidden");
      document.getElementById("app-view").classList.add("hidden");
      document.getElementById("btn-refresh").classList.add("hidden");
      document.getElementById("btn-logout").classList.add("hidden");
      document.getElementById("nav-tenant").textContent = "";
    };
    document.getElementById("btn-hide-reveal").onclick = function () { document.getElementById("mint-reveal").classList.add("hidden"); };
    document.getElementById("btn-copy-mint").onclick = function () { copyText(st.lastKey, "Key copied"); };
    document.getElementById("btn-copy-pub").onclick = function () { copyText(document.getElementById("t-pubkey").textContent, "Ed25519 public key copied"); };

    document.getElementById("btn-trial").onclick = async function () {
      var name = document.getElementById("tr-name").value.trim();
      var email = document.getElementById("tr-email").value.trim();
      var msg = document.getElementById("tr-msg");
      if (!name || !email) { msg.style.color = "#f87171"; msg.textContent = "Name and email required."; return; }
      msg.style.color = "#93c5fd"; msg.textContent = "Provisioning account...";
      var res = await fetch("/v1/prod/trial/signup", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name, email: email })
      });
      var d = await res.json().catch(function () { return {}; });
      if (!res.ok) { msg.style.color = "#f87171"; msg.textContent = d.message || d.error || "Signup failed"; return; }
      st.lastKey = d.api_key;
      document.getElementById("key-input").value = d.api_key;
      await connect(d.api_key);
      var note = d.founding_seat ? ("FOUNDING #" + d.founding_seat + "/100 UNLIMITED API KEY: ") : "FREE TRIAL API KEY: ";
      document.getElementById("mint-reveal-text").textContent = note + d.api_key;
      document.getElementById("mint-reveal").classList.remove("hidden");
      toast(d.founding_seat ? ("Claimed Founding Seat #" + d.founding_seat + "!") : "Free Trial activated!");
    };

    document.getElementById("btn-save-wh").onclick = async function () {
      var sec = document.getElementById("wh-secret").value.trim();
      if (!sec) return toast("Enter whsec_... secret");
      var r = await api("/v1/manage/providers", "POST", { provider: "stripe", webhook_secret: sec });
      if (!r.ok) return toast("Error: " + (r.data.error || r.status));
      document.getElementById("wh-secret").value = "";
      toast("Stripe webhook secret bound");
      refresh();
    };

    document.getElementById("btn-add-prod").onclick = async function () {
      var name = document.getElementById("prod-name").value.trim();
      if (!name) return toast("Product name required");
      var r = await api("/v1/prod/keys/products", "POST", {
        name: name,
        max_activations: Number(document.getElementById("prod-seats").value) || 2,
        default_validity_days: Number(document.getElementById("prod-days").value) || 365
      });
      if (!r.ok) return toast(r.data.message || ("Error: " + (r.data.error || r.status)));
      document.getElementById("prod-name").value = "";
      toast("Product created: " + r.data.product_id);
      refresh();
    };

    document.getElementById("btn-mint").onclick = async function () {
      var email = document.getElementById("mint-email").value.trim();
      if (!email) return toast("Customer email required");
      var r = await api("/v1/prod/keys/entitlements", "POST", {
        product_id: document.getElementById("mint-prod").value || undefined,
        customer_email: email,
        max_activations: Number(document.getElementById("mint-seats").value) || 2,
        validity_days: Number(document.getElementById("mint-days").value),
        send_email: document.getElementById("mint-send-email").checked
      });
      if (!r.ok) return toast(r.data.message || ("Error: " + (r.data.error || r.status)));
      st.lastKey = r.data.license_key;
      document.getElementById("mint-reveal-text").textContent = "License Key: " + r.data.license_key + " | Buyer: " + r.data.customer_email + " | Email Sent: " + Boolean(r.data.email_sent);
      document.getElementById("mint-reveal").classList.remove("hidden");
      document.getElementById("mint-email").value = "";
      toast("License minted!");
      refresh();
    };

    document.addEventListener("click", async function (e) {
      var btn = e.target && e.target.closest ? e.target.closest("button[data-act]") : null;
      if (!btn) return;
      var act = btn.getAttribute("data-act");
      if (act === "copy-key") {
        copyText(btn.getAttribute("data-val") || "", "License key copied");
      } else if (act === "toggle-ent") {
        var r = await api("/v1/prod/keys/entitlements/" + encodeURIComponent(btn.getAttribute("data-id")) + "/status", "POST", { status: btn.getAttribute("data-next") });
        if (r.ok) { toast("Updated license status"); refresh(); }
      } else if (act === "revoke-act") {
        var r2 = await api("/v1/prod/keys/activations/" + encodeURIComponent(btn.getAttribute("data-id")) + "/revoke", "POST");
        if (r2.ok) { toast("Device deactivated"); refresh(); }
      }
    });

    loadFoundingBadge();
    var saved = getSsoKey() || localStorage.getItem(STORE);
    if (saved) { document.getElementById("key-input").value = saved; connect(saved); }
  </script>
</body>
</html>`;
}

// ===================== 7. AGENTS.AIPTV.IO/CONSOLE =====================

export function renderAgentsConsolePage(): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Agent Commerce Console — agents.aiptv.io</title>
  <style>${CONSOLE_CSS}</style>
</head>
<body>
  <header class="topbar">
    <div class="topbar-inner">
      <a href="/" class="brand"><span class="mark">A</span><span>Agent Commerce Console</span></a>
      <nav class="switcher">
        <a href="https://keys.aiptv.io/console" class="sw-link">Keys Console</a>
        <a href="https://agents.aiptv.io/console" class="sw-link active">Agents Console</a>
        <a href="https://machub.aiptv.io/console" class="sw-link">MacHub Console</a>
        <a href="https://aiptv.io/" class="sw-link">Hub</a>
      </nav>
      <div style="display:flex;align-items:center;gap:8px;">
        <span id="nav-tenant" style="font-size:12px;color:var(--muted);"></span>
        <button type="button" id="btn-refresh" class="btn btn-secondary btn-sm hidden">Refresh</button>
        <button type="button" id="btn-logout" class="btn btn-danger btn-sm hidden">Sign Out</button>
      </div>
    </div>
  </header>

  <main class="wrap">
    <div id="auth-view" class="card auth-box">
      <h1>Agent Commerce Console Login</h1>
      <p>Sign in with your unified AIPTV.io <code>uli_live_...</code> API key to issue AI Agent wallets, enforce spending & call guardrails, top up balances, trigger kill switches, and inspect real-time metering logs.</p>
      <div class="form-row" style="margin-bottom:12px;">
        <input type="password" id="key-input" placeholder="uli_live_..." style="flex:1;min-width:240px;" />
        <button type="button" id="btn-login" class="btn btn-primary">Connect Console</button>
      </div>
      <div id="auth-err" style="color:#f87171;font-size:13px;margin-top:12px;min-height:18px;"></div>

      <div style="border-top:1px solid var(--border);margin-top:18px;padding-top:16px;" id="trial">
        <div id="founding-title" style="font-size:12.5px;font-weight:700;color:#34d399;margin-bottom:6px;">FOUNDING 100 — UNLIMITED FREE TRIAL (NO CREDIT CARD)</div>
        <p id="founding-sub" style="margin:0 0 10px;font-size:12.5px;color:var(--muted);">First 100 customers unlock unlimited free trial across Keys, Agents & MacHub. Paid tiers (Pro & Enterprise) apply after 100 seats fill.</p>
        <div class="form-row">
          <input type="text" id="tr-name" placeholder="Your name / company" style="flex:1;min-width:140px;" />
          <input type="email" id="tr-email" placeholder="you@company.com" style="flex:1;min-width:170px;" />
          <button type="button" id="btn-trial" class="btn btn-green">Claim Free Trial</button>
        </div>
        <div id="tr-msg" style="font-size:12.5px;margin-top:8px;min-height:18px;"></div>
      </div>
    </div>

    <div id="app-view" class="hidden">
      <div id="quota-bar" class="banner-ok hidden" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
        <span id="quota-text"></span>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <a id="quota-up-pro" href="${STRIPE_PRO_URL}" target="_blank" rel="noopener" class="btn btn-primary btn-sm hidden">Upgrade Pro →</a>
          <a id="quota-up-ent" href="${STRIPE_ENTERPRISE_URL}" target="_blank" rel="noopener" class="btn btn-amber btn-sm hidden">Upgrade Enterprise →</a>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi"><div class="kpi-label">Total AI Agents</div><div class="kpi-val" id="a-total">0</div></div>
        <div class="kpi"><div class="kpi-label">Active Agents</div><div class="kpi-val" id="a-active" style="color:#34d399;">0</div></div>
        <div class="kpi"><div class="kpi-label">Metered Calls</div><div class="kpi-val" id="a-calls" style="color:#60a5fa;">0</div></div>
        <div class="kpi"><div class="kpi-label">Total Spend</div><div class="kpi-val" id="a-spend">$0.00</div></div>
      </div>

      <div id="tok-reveal" class="banner-ok hidden">
        <div class="sec-head" style="margin-bottom:6px;">
          <strong>Important Token — Copy & Save Securely (Shown Once)</strong>
          <button type="button" id="btn-hide-tok" class="btn btn-secondary btn-sm">Dismiss</button>
        </div>
        <pre id="tok-reveal-text"></pre>
        <div style="margin-top:8px;">
          <button type="button" id="btn-copy-tok" class="btn btn-green btn-sm">Copy Token</button>
        </div>
      </div>

      <div class="card">
        <div class="sec-head"><h3>Issue Scoped AI Agent Credential</h3></div>
        <div class="form-row">
          <input type="text" id="ag-name" placeholder="Agent name (e.g. research-bot-01)" style="min-width:200px;" />
          <input type="text" id="ag-scopes" value="search.read,data.extract" placeholder="Scopes (comma separated)" style="min-width:200px;" />
          <input type="number" id="ag-calls" value="500" min="1" placeholder="Call limit" style="width:110px;" title="Call Limit" />
          <input type="number" id="ag-cents" value="2500" min="1" placeholder="Budget cents ($25=2500)" style="width:140px;" title="Spending Limit (cents)" />
          <select id="ag-proto">
            <option value="stripe">Stripe</option>
            <option value="x402">x402</option>
            <option value="coinbase">Coinbase</option>
          </select>
          <button type="button" id="btn-create-ag" class="btn btn-green">Issue Agent Token</button>
        </div>
      </div>

      <div class="card">
        <div class="sec-head"><h3>AI Agent Wallets & Spending Guardrails</h3></div>
        <div id="ag-list" style="color:var(--muted);font-size:13px;">No AI agent credentials issued yet.</div>
      </div>

      <div class="card">
        <div class="sec-head"><h3>Real-Time Authorization & Metering Audit Log</h3></div>
        <div id="log-list" style="color:var(--muted);font-size:13px;">No usage logs yet.</div>
      </div>
    </div>
  </main>
  <div id="toast" class="toast"></div>

  <script>
    function getSsoKey() {
      var m = document.cookie.match(/(?:^|; )aiptv_sso_key=([^;]*)/);
      return m ? decodeURIComponent(m[1]) : "";
    }
    function setSsoKey(k) {
      var dom = (location.hostname || "").endsWith("aiptv.io") ? "; domain=.aiptv.io" : "";
      document.cookie = "aiptv_sso_key=" + encodeURIComponent(k) + "; path=/" + dom + "; max-age=2592000; SameSite=Lax; Secure";
    }
    function clearSsoKey() {
      var dom = (location.hostname || "").endsWith("aiptv.io") ? "; domain=.aiptv.io" : "";
      document.cookie = "aiptv_sso_key=; path=/" + dom + "; max-age=0; SameSite=Lax; Secure";
    }
    var STORE = "aiptv_agents_api_key";
    var st = { apiKey: "", creds: [], logs: [], lastTok: "" };

    function esc(v) {
      return String(v == null ? "" : v).replace(/&/g, "&" + "amp;").replace(/</g, "&" + "lt;").replace(/>/g, "&" + "gt;").replace(/"/g, "&" + "quot;");
    }
    function toast(msg) {
      var el = document.getElementById("toast");
      el.textContent = msg; el.style.display = "block";
      clearTimeout(el._t); el._t = setTimeout(function () { el.style.display = "none"; }, 3200);
    }
    function copyText(txt, label) { navigator.clipboard.writeText(txt).then(function () { toast(label || "Copied"); }); }
    function usd(cents) { return "$" + (Number(cents || 0) / 100).toFixed(2); }

    async function loadFoundingBadge() {
      try {
        var r = await fetch("/v1/prod/founding/status");
        var d = await r.json();
        if (!d.ok) return;
        if (d.open) {
          document.getElementById("founding-title").textContent = "FOUNDING 100 — UNLIMITED FREE TRIAL (" + d.remaining + " / " + d.cap + " SPOTS LEFT)";
        } else {
          document.getElementById("founding-title").textContent = "FREE LIMITED TRIAL (100 FOUNDING SPOTS CLAIMED)";
          document.getElementById("founding-sub").textContent = "Start free with up to 5 AI Agents, 25 License Keys, and 10 Mac mini nodes on MacHub — upgrade to Pro or Enterprise anytime.";
        }
      } catch (e) {}
    }

    async function api(path, method, body) {
      var res = await fetch(path, {
        method: method || "GET",
        headers: { "Content-Type": "application/json", "Authorization": "Bearer " + st.apiKey },
        body: body ? JSON.stringify(body) : undefined
      });
      var data = await res.json().catch(function () { return {}; });
      return { ok: res.ok, status: res.status, data: data };
    }

    async function loadQuotaBar() {
      var u = await api("/v1/prod/usage", "GET");
      if (!u.ok) return;
      var bar = document.getElementById("quota-bar");
      var txt = document.getElementById("quota-text");
      var btnPro = document.getElementById("quota-up-pro");
      var btnEnt = document.getElementById("quota-up-ent");
      var d = u.data;
      if (d.is_unlimited) {
        txt.textContent = d.plan_label + " — Unlimited AI Agents, Licenses & MacHub Nodes";
        btnPro.classList.add("hidden");
        btnEnt.classList.add("hidden");
      } else {
        txt.textContent = d.plan_label + " — AI Agents: " + d.usage.agents_credentials + "/" + d.limits.agents_credentials + " · Licenses: " + d.usage.keys_entitlements + "/" + d.limits.keys_entitlements + " · MacHub Nodes: " + d.usage.machub_nodes + "/" + d.limits.machub_nodes;
        if (d.plan === "free") {
          btnPro.classList.remove("hidden");
          btnEnt.classList.remove("hidden");
        } else {
          btnPro.classList.add("hidden");
          btnEnt.classList.remove("hidden");
        }
      }
      bar.classList.remove("hidden");
    }

    async function connect(key) {
      st.apiKey = (key || "").trim();
      document.getElementById("auth-err").textContent = "";
      if (!st.apiKey) { document.getElementById("auth-err").textContent = "API key required."; return; }
      var me = await api("/v1/machub/me", "GET");
      if (!me.ok) {
        document.getElementById("auth-err").textContent = "Auth failed (" + me.status + "): " + (me.data.error || "Invalid key");
        return;
      }
      localStorage.setItem(STORE, st.apiKey); setSsoKey(st.apiKey);
      document.getElementById("nav-tenant").textContent = me.data.tenant.name + " (" + String(me.data.tenant.plan || "free").toUpperCase() + ")";
      document.getElementById("auth-view").classList.add("hidden");
      document.getElementById("app-view").classList.remove("hidden");
      document.getElementById("btn-refresh").classList.remove("hidden");
      document.getElementById("btn-logout").classList.remove("hidden");
      await refresh();
    }

    async function refresh() {
      var [cRes, uRes] = await Promise.all([
        api("/v1/agents/credentials", "GET"),
        api("/v1/agents/usage", "GET")
      ]);
      st.creds = (cRes.data && cRes.data.credentials) || [];
      st.logs = (uRes.data && uRes.data.logs) || [];
      render();
      await loadQuotaBar();
    }

    function render() {
      var active = 0, calls = 0, spend = 0;
      for (var i = 0; i < st.creds.length; i++) {
        if (st.creds[i].status === "active") active++;
        calls += Number(st.creds[i].calls_used || 0);
        spend += Number(st.creds[i].spending_used_cents || 0);
      }
      document.getElementById("a-total").textContent = String(st.creds.length);
      document.getElementById("a-active").textContent = String(active);
      document.getElementById("a-calls").textContent = String(calls);
      document.getElementById("a-spend").textContent = usd(spend);

      var el = document.getElementById("ag-list");
      if (!st.creds.length) {
        el.innerHTML = '<div style="color:var(--muted);">No AI agents issued yet.</div>';
      } else {
        var html = "";
        for (var j = 0; j < st.creds.length; j++) {
          var a = st.creds[j];
          var cls = a.status === "active" ? "badge-ok" : "badge-err";
          var pct = a.spending_limit_cents > 0 ? Math.min(100, Math.round((a.spending_used_cents / a.spending_limit_cents) * 100)) : 0;
          html += '<div class="row-card"><div class="row-top"><div><strong>' + esc(a.agent_name) + '</strong> <code>' + esc(a.id) + '</code> <span class="badge">' + esc(a.payment_protocol || "stripe") + '</span></div>'
            + '<span class="badge ' + cls + '">' + esc(a.status) + '</span></div>'
            + '<div class="row-meta">Scopes: <code>' + esc(a.allowed_scopes) + '</code> · Calls: <strong>' + esc(a.calls_used) + ' / ' + esc(a.call_limit) + '</strong> · Budget: <strong>' + usd(a.spending_used_cents) + ' / ' + usd(a.spending_limit_cents) + '</strong></div>'
            + '<div class="bar-bg"><div class="bar-fill" style="width:' + pct + '%;"></div></div>'
            + '<div class="row-actions">'
            + '<button type="button" class="btn btn-primary btn-sm" data-act="topup" data-id="' + esc(a.id) + '">+ Top Up ($10 / +500 calls)</button>'
            + (a.status === "active"
                ? '<button type="button" class="btn btn-danger btn-sm" data-act="revoke" data-id="' + esc(a.id) + '">Kill Switch (Revoke)</button>'
                : '<button type="button" class="btn btn-green btn-sm" data-act="reactivate" data-id="' + esc(a.id) + '">Reactivate</button>')
            + '</div></div>';
        }
        el.innerHTML = html;
      }

      var lEl = document.getElementById("log-list");
      if (!st.logs.length) {
        lEl.innerHTML = '<div style="color:var(--muted);">No authorization logs recorded yet.</div>';
      } else {
        var lHtml = "";
        for (var k = 0; k < st.logs.length; k++) {
          var l = st.logs[k];
          var lCls = l.decision === "allow" ? "badge-ok" : "badge-err";
          lHtml += '<div class="row-card"><div class="row-top"><div><code>' + esc(l.scope) + '</code> <span style="color:var(--muted);font-size:12px;">agent: ' + esc(l.agent_id) + '</span></div>'
            + '<span class="badge ' + lCls + '">' + esc(l.decision) + '</span></div>'
            + '<div class="row-meta">Cost: ' + usd(l.cost_cents) + ' · Units: ' + esc(l.units) + ' · Request: <code>' + esc(l.request_id) + '</code></div></div>';
        }
        lEl.innerHTML = lHtml;
      }
    }

    document.getElementById("btn-login").onclick = function () { connect(document.getElementById("key-input").value); };
    document.getElementById("key-input").addEventListener("keydown", function (e) { if (e.key === "Enter") connect(this.value); });
    document.getElementById("btn-refresh").onclick = refresh;
    document.getElementById("btn-logout").onclick = function () {
      localStorage.removeItem(STORE); clearSsoKey();
      st = { apiKey: "", creds: [], logs: [], lastTok: "" };
      document.getElementById("auth-view").classList.remove("hidden");
      document.getElementById("app-view").classList.add("hidden");
      document.getElementById("btn-refresh").classList.add("hidden");
      document.getElementById("btn-logout").classList.add("hidden");
      document.getElementById("nav-tenant").textContent = "";
    };
    document.getElementById("btn-hide-tok").onclick = function () { document.getElementById("tok-reveal").classList.add("hidden"); };
    document.getElementById("btn-copy-tok").onclick = function () { copyText(st.lastTok, "Token copied"); };

    document.getElementById("btn-trial").onclick = async function () {
      var name = document.getElementById("tr-name").value.trim();
      var email = document.getElementById("tr-email").value.trim();
      var msg = document.getElementById("tr-msg");
      if (!name || !email) { msg.style.color = "#f87171"; msg.textContent = "Name and email required."; return; }
      msg.style.color = "#93c5fd"; msg.textContent = "Provisioning account...";
      var res = await fetch("/v1/prod/trial/signup", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name, email: email })
      });
      var d = await res.json().catch(function () { return {}; });
      if (!res.ok) { msg.style.color = "#f87171"; msg.textContent = d.message || d.error || "Signup failed"; return; }
      st.lastTok = d.api_key;
      document.getElementById("key-input").value = d.api_key;
      await connect(d.api_key);
      var note = d.founding_seat ? ("FOUNDING #" + d.founding_seat + "/100 UNLIMITED API KEY: ") : "FREE TRIAL API KEY: ";
      document.getElementById("tok-reveal-text").textContent = note + d.api_key;
      document.getElementById("tok-reveal").classList.remove("hidden");
      toast(d.founding_seat ? ("Claimed Founding Seat #" + d.founding_seat + "!") : "Free Trial activated!");
    };

    document.getElementById("btn-create-ag").onclick = async function () {
      var name = document.getElementById("ag-name").value.trim();
      if (!name) return toast("Agent name required");
      var scopes = document.getElementById("ag-scopes").value.split(",").map(function (x) { return x.trim(); }).filter(Boolean);
      var r = await api("/v1/agents/credentials", "POST", {
        agent_name: name,
        allowed_scopes: scopes.length ? scopes : ["*"],
        call_limit: Number(document.getElementById("ag-calls").value) || 500,
        spending_limit_cents: Number(document.getElementById("ag-cents").value) || 2500,
        payment_protocol: document.getElementById("ag-proto").value
      });
      if (!r.ok) return toast(r.data.message || ("Error: " + (r.data.error || r.status)));
      st.lastTok = r.data.agent_token || r.data.token || "";
      document.getElementById("tok-reveal-text").textContent = "Agent ID: " + (r.data.agent_id || r.data.id) + " | Token: " + st.lastTok;
      document.getElementById("tok-reveal").classList.remove("hidden");
      document.getElementById("ag-name").value = "";
      toast("AI Agent credential issued!");
      refresh();
    };

    document.addEventListener("click", async function (e) {
      var btn = e.target && e.target.closest ? e.target.closest("button[data-act]") : null;
      if (!btn) return;
      var act = btn.getAttribute("data-act");
      var id = btn.getAttribute("data-id");
      if (act === "topup") {
        var r = await api("/v1/agents/credentials/" + encodeURIComponent(id) + "/topup", "POST", { add_calls: 500, add_spending_cents: 1000 });
        if (r.ok) { toast("Added $10 + 500 calls"); refresh(); }
      } else if (act === "revoke") {
        if (!confirm("Trigger Kill Switch for agent " + id + "?")) return;
        var r2 = await api("/v1/agents/credentials/" + encodeURIComponent(id) + "/revoke", "POST");
        if (r2.ok) { toast("Agent revoked"); refresh(); }
      } else if (act === "reactivate") {
        var r3 = await api("/v1/prod/agents/credentials/" + encodeURIComponent(id) + "/reactivate", "POST");
        if (r3.ok) { toast("Agent reactivated"); refresh(); }
      }
    });

    loadFoundingBadge();
    var saved = getSsoKey() || localStorage.getItem(STORE);
    if (saved) { document.getElementById("key-input").value = saved; connect(saved); }
  </script>
</body>
</html>`;
}

// ===================== 8. AIPTV.IO/ADMIN 平台总控后台 =====================

export function renderAdminConsolePage(): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>AIPTV.io Platform Admin</title>
  <style>${CONSOLE_CSS}</style>
</head>
<body>
  <header class="topbar">
    <div class="topbar-inner">
      <a href="/" class="brand"><span class="mark">A</span><span>AIPTV.io Platform Admin</span></a>
      <nav class="switcher">
        <a href="https://keys.aiptv.io/console" class="sw-link">Keys Console</a>
        <a href="https://agents.aiptv.io/console" class="sw-link">Agents Console</a>
        <a href="https://machub.aiptv.io/console" class="sw-link">MacHub Console</a>
        <a href="https://aiptv.io/" class="sw-link">Hub</a>
      </nav>
      <div style="display:flex;align-items:center;gap:8px;">
        <button type="button" id="btn-refresh" class="btn btn-secondary btn-sm hidden">Refresh</button>
        <button type="button" id="btn-logout" class="btn btn-danger btn-sm hidden">Sign Out</button>
      </div>
    </div>
  </header>

  <main class="wrap">
    <div id="auth-view" class="card auth-box">
      <h1>Platform Admin Login</h1>
      <p>Enter your Cloudflare Worker <code>ADMIN_SECRET</code> to manage Founding 100 seats, Pro & Enterprise tiers, waitlist leads, and customer feedback tickets.</p>
      <div class="form-row">
        <input type="password" id="sec-input" placeholder="adm_..." style="flex:1;min-width:240px;" />
        <button type="button" id="btn-login" class="btn btn-primary">Unlock Admin</button>
      </div>
      <div id="auth-err" style="color:#f87171;font-size:13px;margin-top:12px;min-height:18px;"></div>
    </div>

    <div id="app-view" class="hidden">
      <div class="kpi-grid">
        <div class="kpi"><div class="kpi-label">Founding 100 Seats</div><div class="kpi-val" id="ad-founding" style="color:#34d399;">0 / 100</div></div>
        <div class="kpi"><div class="kpi-label">Paid (Pro / Ent)</div><div class="kpi-val" id="ad-paid" style="color:#60a5fa;">0</div></div>
        <div class="kpi"><div class="kpi-label">Total Tenants</div><div class="kpi-val" id="ad-tenants">0</div></div>
        <div class="kpi"><div class="kpi-label">Open Feedback</div><div class="kpi-val" id="ad-fb" style="color:#fbbf24;">0</div></div>
      </div>

      <div id="op-reveal" class="banner-ok hidden">
        <div class="sec-head" style="margin-bottom:6px;">
          <strong>Unified Production Operator Provisioned (Keys + Agents + MacHub)</strong>
          <button type="button" id="btn-hide-op" class="btn btn-secondary btn-sm">Dismiss</button>
        </div>
        <pre id="op-reveal-text"></pre>
        <div style="margin-top:8px;">
          <button type="button" id="btn-copy-op" class="btn btn-green btn-sm">Copy API Key</button>
        </div>
      </div>

      <div class="card">
        <div class="sec-head"><h3>One-Click Provision Customer (All 3 Services + Welcome Email)</h3></div>
        <div class="form-row">
          <input type="text" id="op-name" placeholder="Company / Operator name" style="min-width:180px;" />
          <input type="email" id="op-email" placeholder="founder@company.com" style="min-width:200px;" />
          <select id="op-plan">
            <option value="founding">FOUNDING 100 (Unlimited Free)</option>
            <option value="pro">PRO (Paid Tier 1)</option>
            <option value="enterprise">ENTERPRISE (Paid Tier 2)</option>
            <option value="free">FREE (10 Mac mini Cap)</option>
          </select>
          <input type="text" id="op-cluster" placeholder="Optional MacHub rack (e.g. rack-01)" style="min-width:190px;" />
          <button type="button" id="btn-prov-op" class="btn btn-green">Provision & Email Key</button>
        </div>
      </div>

      <div class="card">
        <div class="sec-head"><h3>Customer Feedback Tickets</h3></div>
        <div id="fb-list"></div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="sec-head"><h3>Tenants Directory</h3></div>
          <div id="ten-list"></div>
        </div>
        <div class="card">
          <div class="sec-head"><h3>Waitlist & Onboarding Requests</h3></div>
          <div id="wl-list"></div>
        </div>
      </div>
    </div>
  </main>
  <div id="toast" class="toast"></div>

  <script>
    var STORE = "aiptv_admin_secret";
    var st = { secret: "", data: null, lastKey: "" };

    function esc(v) {
      return String(v == null ? "" : v).replace(/&/g, "&" + "amp;").replace(/</g, "&" + "lt;").replace(/>/g, "&" + "gt;").replace(/"/g, "&" + "quot;");
    }
    function toast(msg) {
      var el = document.getElementById("toast");
      el.textContent = msg; el.style.display = "block";
      clearTimeout(el._t); el._t = setTimeout(function () { el.style.display = "none"; }, 3200);
    }
    function copyText(txt, label) { navigator.clipboard.writeText(txt).then(function () { toast(label || "Copied"); }); }

    async function api(path, method, body) {
      var res = await fetch(path, {
        method: method || "GET",
        headers: { "Content-Type": "application/json", "X-Admin-Secret": st.secret },
        body: body ? JSON.stringify(body) : undefined
      });
      var data = await res.json().catch(function () { return {}; });
      return { ok: res.ok, status: res.status, data: data };
    }

    async function connect(sec) {
      st.secret = (sec || "").trim();
      document.getElementById("auth-err").textContent = "";
      if (!st.secret) { document.getElementById("auth-err").textContent = "ADMIN_SECRET required."; return; }
      var r = await api("/v1/prod/admin/overview", "GET");
      if (!r.ok) {
        document.getElementById("auth-err").textContent = "Unauthorized (" + r.status + ")";
        return;
      }
      sessionStorage.setItem(STORE, st.secret);
      st.data = r.data;
      document.getElementById("auth-view").classList.add("hidden");
      document.getElementById("app-view").classList.remove("hidden");
      document.getElementById("btn-refresh").classList.remove("hidden");
      document.getElementById("btn-logout").classList.remove("hidden");
      render();
    }

    async function refresh() {
      var r = await api("/v1/prod/admin/overview", "GET");
      if (r.ok) { st.data = r.data; render(); }
    }

    function render() {
      var d = st.data || {};
      var tens = d.tenants || [], wls = d.waitlist || [], fbs = d.feedback || [];
      var fd = d.founding || { claimed: 0, cap: 100 };
      var paidCnt = 0, openFb = 0;
      for (var i = 0; i < tens.length; i++) if (tens[i].plan === "pro" || tens[i].plan === "enterprise") paidCnt++;
      for (var j = 0; j < fbs.length; j++) if (fbs[j].status === "open") openFb++;

      document.getElementById("ad-founding").textContent = fd.claimed + " / " + fd.cap;
      document.getElementById("ad-paid").textContent = String(paidCnt);
      document.getElementById("ad-tenants").textContent = String(tens.length);
      document.getElementById("ad-fb").textContent = String(openFb);

      var fbHtml = fbs.length ? "" : '<div style="color:var(--muted);font-size:13px;">No feedback tickets yet.</div>';
      for (var k = 0; k < fbs.length; k++) {
        var f = fbs[k];
        var next = f.status === "open" ? "resolved" : "open";
        fbHtml += '<div class="row-card"><div class="row-top"><div><code>' + esc(f.id) + '</code> <strong>' + esc(f.site_host + f.page_path) + '</strong> <span class="badge">' + esc(f.category) + '</span></div>'
          + '<span class="badge ' + (f.status === "open" ? "badge-warn" : "badge-ok") + '">' + esc(f.status) + '</span></div>'
          + '<div class="row-meta">Contact: ' + esc(f.contact || "Anonymous") + ' · Lang: ' + esc(f.lang) + '</div>'
          + '<pre>' + esc(f.message) + '</pre>'
          + '<div class="row-actions"><button type="button" class="btn btn-secondary btn-sm" data-act="fb-status" data-id="' + esc(f.id) + '" data-next="' + next + '">' + (next === "resolved" ? "Mark Resolved" : "Reopen") + '</button><button type="button" class="btn btn-primary btn-sm" data-act="fb-ai" data-idx="' + k + '">AI Triage & Draft Reply</button></div><pre id="fb-ai-' + k + '" class="hidden"></pre></div>';
      }
      document.getElementById("fb-list").innerHTML = fbHtml;

      var tHtml = tens.length ? "" : '<div style="color:var(--muted);font-size:13px;">No tenants yet.</div>';
      for (var m = 0; m < tens.length; m++) {
        var t = tens[m];
        var pOpts = ["founding", "free", "pro", "enterprise"].map(function (pl) {
          return '<option value="' + pl + '"' + (t.plan === pl ? " selected" : "") + '>' + pl.toUpperCase() + '</option>';
        }).join("");
        tHtml += '<div class="row-card"><div class="row-top"><div><strong>' + esc(t.name) + '</strong> <code>' + esc(t.id) + '</code></div>'
          + '<span class="badge ' + (t.plan === "free" ? "" : "badge-ok") + '">' + esc(t.plan) + '</span></div>'
          + '<div class="row-meta">' + esc(t.email) + ' · Keys: ' + esc(t.license_count) + ' · Agents: ' + esc(t.agent_count) + ' · Nodes: ' + esc(t.node_count || 0) + '</div>'
          + '<div class="row-actions">'
          + '<select data-plan-for="' + esc(t.id) + '" style="padding:4px 8px;font-size:12px;">' + pOpts + '</select>'
          + '<button type="button" class="btn btn-secondary btn-sm" data-act="save-plan" data-id="' + esc(t.id) + '">Save Plan</button>'
          + '<button type="button" class="btn btn-amber btn-sm" data-act="rotate-key" data-id="' + esc(t.id) + '">Rotate Key</button>'
          + '</div></div>';
      }
      document.getElementById("ten-list").innerHTML = tHtml;

      var wHtml = wls.length ? "" : '<div style="color:var(--muted);font-size:13px;">No waitlist signups yet.</div>';
      for (var p = 0; p < wls.length; p++) {
        var w = wls[p];
        wHtml += '<div class="row-card"><div class="row-top"><strong>' + esc(w.email) + '</strong><span class="badge">' + esc(w.current_provider || "general") + '</span></div>'
          + '<div class="row-actions"><button type="button" class="btn btn-green btn-sm" data-act="fill-op" data-email="' + esc(w.email) + '">Fill Provision Form</button></div></div>';
      }
      document.getElementById("wl-list").innerHTML = wHtml;
    }

    document.getElementById("btn-login").onclick = function () { connect(document.getElementById("sec-input").value); };
    document.getElementById("btn-refresh").onclick = refresh;
    document.getElementById("btn-logout").onclick = function () {
      sessionStorage.removeItem(STORE);
      st = { secret: "", data: null, lastKey: "" };
      document.getElementById("auth-view").classList.remove("hidden");
      document.getElementById("app-view").classList.add("hidden");
      document.getElementById("btn-refresh").classList.add("hidden");
      document.getElementById("btn-logout").classList.add("hidden");
    };
    document.getElementById("btn-hide-op").onclick = function () { document.getElementById("op-reveal").classList.add("hidden"); };
    document.getElementById("btn-copy-op").onclick = function () { copyText(st.lastKey, "API key copied"); };

    document.getElementById("btn-prov-op").onclick = async function () {
      var name = document.getElementById("op-name").value.trim();
      var email = document.getElementById("op-email").value.trim();
      if (!name || !email) return toast("Name and email required");
      var r = await api("/v1/machub/admin/operators", "POST", {
        name: name,
        email: email,
        plan: document.getElementById("op-plan").value,
        cluster_name: document.getElementById("op-cluster").value.trim() || undefined,
        send_email: true
      });
      if (!r.ok) return toast("Error: " + (r.data.error || r.status));
      st.lastKey = r.data.api_key;
      document.getElementById("op-reveal-text").textContent = "Tenant: " + r.data.tenant_id + " (" + r.data.plan + ") | API Key: " + r.data.api_key + " | Emailed: " + Boolean(r.data.email_sent);
      document.getElementById("op-reveal").classList.remove("hidden");
      document.getElementById("op-name").value = "";
      document.getElementById("op-email").value = "";
      toast("Customer provisioned!");
      refresh();
    };

    document.addEventListener("click", async function (e) {
      var btn = e.target && e.target.closest ? e.target.closest("button[data-act]") : null;
      if (!btn) return;
      var act = btn.getAttribute("data-act");
      if (act === "fb-status") {
        var r = await api("/v1/prod/admin/feedback/" + encodeURIComponent(btn.getAttribute("data-id")) + "/status", "POST", { status: btn.getAttribute("data-next") });
        if (r.ok) { toast("Ticket updated"); refresh(); }
      } else if (act === "fb-ai") {
        var idx = Number(btn.getAttribute("data-idx"));
        var f = (st.data && st.data.feedback && st.data.feedback[idx]) || null;
        if (!f) return;
        var out = document.getElementById("fb-ai-" + idx);
        out.classList.remove("hidden");
        out.textContent = "Gemini AI analyzing ticket...";
        var rAi = await api("/v1/ai/triage", "POST", { site_host: f.site_host, page_path: f.page_path, category: f.category, message: f.message, lang: f.lang });
        out.textContent = rAi.ok ? rAi.data.analysis : ("AI Error: " + (rAi.data.error || rAi.status));
      } else if (act === "save-plan") {
        var tid = btn.getAttribute("data-id");
        var sel = document.querySelector('select[data-plan-for="' + tid + '"]');
        var plan = sel ? sel.value : "pro";
        var r2 = await api("/v1/prod/admin/tenants/" + encodeURIComponent(tid) + "/plan", "POST", { plan: plan });
        if (r2.ok) { toast("Plan updated to " + plan.toUpperCase()); refresh(); }
      } else if (act === "rotate-key") {
        if (!confirm("Rotate API key for this tenant? Old key will stop working immediately.")) return;
        var r3 = await api("/v1/prod/admin/tenants/" + encodeURIComponent(btn.getAttribute("data-id")) + "/rotate-key", "POST", { send_email: true });
        if (r3.ok) {
          st.lastKey = r3.data.api_key;
          document.getElementById("op-reveal-text").textContent = "Rotated Key for " + r3.data.tenant_id + ": " + r3.data.api_key + " | Emailed: " + Boolean(r3.data.email_sent);
          document.getElementById("op-reveal").classList.remove("hidden");
          toast("API key rotated!");
        }
      } else if (act === "fill-op") {
        var em = btn.getAttribute("data-email") || "";
        document.getElementById("op-email").value = em;
        document.getElementById("op-name").value = em.split("@")[0] || "Operator";
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    });

    var saved = sessionStorage.getItem(STORE);
    if (saved) { document.getElementById("sec-input").value = saved; connect(saved); }
  </script>
</body>
</html>`;
}
