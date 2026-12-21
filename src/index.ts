import { Hono } from "hono";
import { cors } from "hono/cors";
import { handleStripeWebhook } from "./webhooks";

type Bindings = {
  DB: D1Database;
  CACHE: KVNamespace;
  ASSETS: R2Bucket;
  ADMIN_SECRET?: string;
  RESEND_API_KEY?: string;
  FROM_EMAIL?: string;
  TELEGRAM_BOT_TOKEN?: string;
};

type Variables = {
  tenant: { id: string; name: string; email: string; plan: string };
};

const app = new Hono<{ Bindings: Bindings; Variables: Variables }>();
app.use("/v1/*", cors());

async function sha256Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function toBase64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(str: string): Uint8Array {
  const pad = "=".repeat((4 - (str.length % 4)) % 4);
  const bin = atob((str + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

async function generateEd25519KeyPair() {
  const kp = (await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"])) as CryptoKeyPair;
  const pub = new Uint8Array(await crypto.subtle.exportKey("spki", kp.publicKey));
  const priv = new Uint8Array(await crypto.subtle.exportKey("pkcs8", kp.privateKey));
  return { publicKey: toBase64Url(pub), privateKey: toBase64Url(priv) };
}

async function signOfflineToken(privateKeyB64: string, payload: Record<string, unknown>): Promise<string> {
  const headerB64 = toBase64Url(new TextEncoder().encode(JSON.stringify({ alg: "EdDSA", typ: "JWT" })));
  const payloadB64 = toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const signingInput = `${headerB64}.${payloadB64}`;
  const key = await crypto.subtle.importKey("pkcs8", fromBase64Url(privateKeyB64), { name: "Ed25519" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("Ed25519", key, new TextEncoder().encode(signingInput)));
  return `${signingInput}.${toBase64Url(sig)}`;
}

// 商户 API Key 鉴权中间件（管理端路由专用）
async function requireTenantAuth(c: any, next: any) {
  const auth = c.req.header("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return c.json({ ok: false, error: "MISSING_BEARER_TOKEN" }, 401);
  const keyHash = await sha256Hex(auth.slice(7).trim());
  const tenant = await c.env.DB.prepare(`SELECT id, name, email, plan FROM tenants WHERE api_key_hash = ?`).bind(keyHash).first();
  if (!tenant) return c.json({ ok: false, error: "INVALID_API_KEY" }, 401);
  c.set("tenant", tenant);
  await next();
}

// ==========================================
// 1. 英文高转化落地页
// ==========================================
app.get("/", (c) => {
  return c.html(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Universal License Infrastructure — Decouple Keys From Payment Processors</title>
  <style>
    :root { --bg:#0b0f17; --card:#131a27; --border:#233046; --text:#e5edf7; --muted:#94a3b8; --accent:#3b82f6; }
    * { box-sizing:border-box; }
    body { margin:0; font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif; background:var(--bg); color:var(--text); line-height:1.6; }
    .wrap { max-width:860px; margin:0 auto; padding:56px 20px 80px; }
    .badge { display:inline-block; background:#1e293b; border:1px solid #334155; color:#93c5fd; padding:4px 12px; border-radius:99px; font-size:13px; margin-bottom:20px; }
    h1 { font-size:clamp(32px,5vw,48px); line-height:1.15; margin:0 0 18px; letter-spacing:-0.02em; }
    .sub { font-size:18px; color:var(--muted); max-width:680px; margin:0 0 32px; }
    .box { background:var(--card); border:1px solid var(--border); border-radius:12px; padding:24px; margin:28px 0; }
    form { display:flex; flex-wrap:wrap; gap:10px; }
    input, select { flex:1; min-width:200px; padding:12px 14px; border-radius:8px; border:1px solid var(--border); background:#0b0f17; color:var(--text); font-size:15px; }
    button { background:var(--accent); color:#fff; border:none; padding:12px 22px; border-radius:8px; font-size:15px; font-weight:600; cursor:pointer; }
    button:hover { opacity:0.92; }
    pre { background:#070a10; border:1px solid var(--border); padding:16px; border-radius:8px; overflow-x:auto; font-size:13px; color:#cbd5e1; }
    .grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(230px,1fr)); gap:16px; margin-top:28px; }
    .trust { display:flex; flex-wrap:wrap; gap:18px; color:var(--muted); font-size:13px; margin-top:16px; }
    #msg { margin-top:12px; font-size:14px; color:#4ade80; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="badge">Lemon Squeezy stops processing March 31, 2027 — Don't get locked in twice</div>
    <h1>Decouple Your License Keys From Your Payment Processor.</h1>
    <p class="sub">Import existing Lemon Squeezy keys &amp; device UUIDs verbatim. Switch between Stripe, Paddle, Polar, PayPal, or Crypto anytime without breaking a single paying customer's install. $0 transaction fees.</p>

    <div class="box">
      <h3 style="margin-top:0">Get Free Migration Access (or Lock the $99 Founding Deal — 20 Spots)</h3>
      <form id="wl">
        <input type="email" id="email" required placeholder="founder@yourdomain.com" />
        <select id="provider">
          <option value="lemonsqueezy">Migrating from Lemon Squeezy</option>
          <option value="stripe">Using Stripe / Paddle</option>
          <option value="multi">Multi-Gateway (Crypto / PayPal / Alipay)</option>
        </select>
        <button type="submit">Request Early Access →</button>
      </form>
      <div id="msg"></div>
      <div class="trust">
        <span>⚡ Cloudflare Edge (&lt;50ms global)</span>
        <span>🔐 Ed25519 Offline Token Verification</span>
        <span>🛡️ BYO Payments — We Never Touch Your Funds</span>
      </div>
    </div>

    <div class="box">
      <h3 style="margin-top:0">Validate in 5 Lines of Code</h3>
      <pre>const res = await fetch("https://keys.aiptv.io/v1/licenses/validate", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ tenant_id: "ten_demo", license_key: "LS-KEY-1234", device_uuid: "mac-m4-uuid" })
});
const { valid, status, offline_token } = await res.json();</pre>
    </div>

    <div class="grid">
      <div class="box" style="margin:0">
        <strong>1. Zero-Downtime Import</strong>
        <p style="color:var(--muted);font-size:14px">Preserve existing Lemon Squeezy keys &amp; active devices verbatim. Existing users never re-enter a key.</p>
      </div>
      <div class="box" style="margin:0">
        <strong>2. BYO Payment Webhooks</strong>
        <p style="color:var(--muted);font-size:14px">Paid → auto-deliver via Email, R2 download link, or Telegram Bot. Refunded → instant revocation.</p>
      </div>
      <div class="box" style="margin:0">
        <strong>3. Flat $19/mo Pricing</strong>
        <p style="color:var(--muted);font-size:14px">Free up to 50 active keys. $19/mo Indie (2,000 keys). $49/mo Pro with custom domain. Zero revenue cut.</p>
      </div>
    </div>
  </div>
  <script>
    document.getElementById("wl").addEventListener("submit", async (e) => {
      e.preventDefault();
      const res = await fetch("/v1/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: document.getElementById("email").value,
          current_provider: document.getElementById("provider").value
        })
      });
      const data = await res.json();
      document.getElementById("msg").textContent = data.ok
        ? "You're on the list! We'll send your sandbox API key & LS migration script shortly."
        : (data.error || "Something went wrong.");
    });
  </script>
</body>
</html>`);
});

// ==========================================
// 2. Waitlist 与管理员查看接口
// ==========================================
app.post("/v1/waitlist", async (c) => {
  const { email, current_provider } = await c.req.json<{ email?: string; current_provider?: string }>();
  if (!email || !email.includes("@")) return c.json({ ok: false, error: "Valid email required" }, 400);
  await c.env.DB.prepare(
    `INSERT INTO waitlist (id, email, current_provider) VALUES (?, ?, ?) ON CONFLICT(email) DO NOTHING`
  ).bind(`wl_${crypto.randomUUID()}`, email.trim().toLowerCase(), current_provider || "unknown").run();
  return c.json({ ok: true });
});

app.get("/v1/admin/waitlist", async (c) => {
  if (!c.env.ADMIN_SECRET || c.req.header("X-Admin-Secret") !== c.env.ADMIN_SECRET) {
    return c.json({ ok: false, error: "UNAUTHORIZED" }, 401);
  }
  const rows = await c.env.DB.prepare(`SELECT * FROM waitlist ORDER BY created_at DESC LIMIT 200`).all();
  return c.json({ ok: true, count: rows.results.length, waitlist: rows.results });
});

// ==========================================
// 3. 创建商户（若设置了 ADMIN_SECRET 则需鉴权，防公网刷库）
// ==========================================
app.post("/v1/bootstrap/demo", async (c) => {
  if (c.env.ADMIN_SECRET && c.req.header("X-Admin-Secret") !== c.env.ADMIN_SECRET) {
    return c.json({ ok: false, error: "ADMIN_SECRET_REQUIRED" }, 401);
  }
  const { email, name } = await c.req.json<{ email: string; name?: string }>();
  const tenantId = `ten_${crypto.randomUUID().slice(0, 8)}`;
  const productId = `prod_${crypto.randomUUID().slice(0, 8)}`;
  const rawApiKey = `uli_live_${crypto.randomUUID().replace(/-/g, "")}`;
  const demoLicenseKey = `ULI-DEMO-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const { publicKey, privateKey } = await generateEd25519KeyPair();

  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO tenants (id, name, email, api_key_hash, signing_public_key, signing_private_key) VALUES (?, ?, ?, ?, ?, ?)`
    ).bind(tenantId, name || "Demo Studio", email, await sha256Hex(rawApiKey), publicKey, privateKey),
    c.env.DB.prepare(
      `INSERT INTO products (id, tenant_id, name, max_activations) VALUES (?, ?, ?, ?)`
    ).bind(productId, tenantId, "Default Product", 2),
    c.env.DB.prepare(
      `INSERT INTO entitlements (id, tenant_id, product_id, license_key, key_hash, customer_email, max_activations) VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).bind(`ent_${crypto.randomUUID().slice(0, 8)}`, tenantId, productId, demoLicenseKey, await sha256Hex(demoLicenseKey), email, 2),
  ]);

  return c.json({ tenant_id: tenantId, product_id: productId, api_key: rawApiKey, signing_public_key: publicKey, demo_license_key: demoLicenseKey });
});

// ==========================================
// 4. 商户管理接口（需 Bearer API Key）
// ==========================================

// 4.1 绑定 BYO 支付商 Webhook Secret（如 Stripe whsec_...）
app.post("/v1/manage/providers", requireTenantAuth, async (c) => {
  const tenant = c.get("tenant");
  const { provider, webhook_secret } = await c.req.json<{ provider?: string; webhook_secret?: string }>();
  if (!provider || !webhook_secret) return c.json({ ok: false, error: "provider and webhook_secret required" }, 400);

  await c.env.DB.prepare(
    `INSERT INTO payment_providers (id, tenant_id, provider, webhook_secret, is_active)
     VALUES (?, ?, ?, ?, 1)
     ON CONFLICT(tenant_id, provider) DO UPDATE SET webhook_secret = excluded.webhook_secret, is_active = 1`
  ).bind(`prv_${crypto.randomUUID().slice(0, 8)}`, tenant.id, provider.toLowerCase(), webhook_secret).run();

  return c.json({
    ok: true,
    webhook_url: `https://keys.aiptv.io/v1/webhooks/${provider.toLowerCase()}/${tenant.id}`,
  });
});

// 4.2 Lemon Squeezy 批量无损导入（直接对接 tools/ls-exporter.mjs 导出的 JSON）
app.post("/v1/migrations/lemonsqueezy", requireTenantAuth, async (c) => {
  const tenant = c.get("tenant");
  const body = await c.req.json<{ product_id?: string; keys?: any[] }>();
  if (!Array.isArray(body.keys) || body.keys.length === 0) {
    return c.json({ ok: false, error: "keys array is required" }, 400);
  }

  let productId = body.product_id;
  if (!productId) {
    const prod = await c.env.DB.prepare(`SELECT id FROM products WHERE tenant_id = ? LIMIT 1`).bind(tenant.id).first<{ id: string }>();
    if (!prod) return c.json({ ok: false, error: "No product found for tenant" }, 400);
    productId = prod.id;
  }

  let importedKeys = 0;
  let importedInstances = 0;
  const now = Math.floor(Date.now() / 1000);

  for (const item of body.keys) {
    if (!item.license_key) continue;
    // Lemon Squeezy 的 'inactive' 仅表示尚未激活过设备，本质仍属于可用状态
    const status = item.status === "disabled" ? "revoked" : item.status === "expired" ? "expired" : "active";
    const expiresAt = item.expires_at ? Math.floor(new Date(item.expires_at).getTime() / 1000) : null;
    const instances = Array.isArray(item.instances) ? item.instances : [];
    const maxAct = Math.max(Number(item.activation_limit) || 2, instances.length || 1);
    const entId = `ent_${crypto.randomUUID().slice(0, 8)}`;
    const keyHash = await sha256Hex(String(item.license_key).trim());

    const ins = await c.env.DB.prepare(
      `INSERT INTO entitlements (id, tenant_id, product_id, license_key, key_hash, customer_email, source_provider, source_ref_id, status, max_activations, active_activations_count, expires_at, metadata)
       VALUES (?, ?, ?, ?, ?, ?, 'lemonsqueezy_import', ?, ?, ?, ?, ?, ?)
       ON CONFLICT(tenant_id, license_key) DO NOTHING`
    ).bind(
      entId,
      tenant.id,
      productId,
      String(item.license_key).trim(),
      keyHash,
      item.customer_email || "migrated@lemonsqueezy.import",
      String(item.order_id || item.ls_id || ""),
      status,
      maxAct,
      instances.length,
      expiresAt,
      JSON.stringify({ ls_id: item.ls_id, ls_created_at: item.created_at })
    ).run();

    if (ins.meta.changes) {
      importedKeys++;
      for (const inst of instances) {
        const deviceUuid = String(inst.device_uuid || inst.instance_id || crypto.randomUUID());
        await c.env.DB.prepare(
          `INSERT INTO activations (id, entitlement_id, tenant_id, device_uuid, device_name, status, activated_at, last_seen_at)
           VALUES (?, ?, ?, ?, ?, 'active', ?, ?)
           ON CONFLICT(entitlement_id, device_uuid) DO NOTHING`
        ).bind(`act_${crypto.randomUUID().slice(0, 8)}`, entId, tenant.id, deviceUuid, inst.device_name || "LS Migrated Device", now, now).run();
        importedInstances++;
      }
    }
  }

  return c.json({ ok: true, imported_keys: importedKeys, imported_instances: importedInstances });
});

// 4.3 商户查看自己的授权与交付日志
app.get("/v1/manage/entitlements", requireTenantAuth, async (c) => {
  const tenant = c.get("tenant");
  const rows = await c.env.DB.prepare(
    `SELECT id, license_key, customer_email, source_provider, status, active_activations_count, max_activations, expires_at, created_at
     FROM entitlements WHERE tenant_id = ? ORDER BY created_at DESC LIMIT 100`
  ).bind(tenant.id).all();
  return c.json({ ok: true, entitlements: rows.results });
});

// ==========================================
// 5. BYO 支付 Webhook 统一入口
// ==========================================
app.post("/v1/webhooks/stripe/:tenant_id", async (c) => {
  const tenantId = c.req.param("tenant_id");
  const rawBody = await c.req.text();
  const sigHeader = c.req.header("Stripe-Signature");
  const result = await handleStripeWebhook(c.env, c.executionCtx, tenantId, rawBody, sigHeader);
  return c.json(result.body, result.status as any);
});

// ==========================================
// 6. 客户端公开激活 / 校验 / 换机 API
// ==========================================
app.post("/v1/licenses/activate", async (c) => {
  const body = await c.req.json<{ tenant_id?: string; license_key?: string; device_uuid?: string; device_name?: string; app_version?: string }>();
  if (!body.tenant_id || !body.license_key || !body.device_uuid) {
    return c.json({ valid: false, error: "tenant_id, license_key, and device_uuid are required" }, 400);
  }

  const keyHash = await sha256Hex(body.license_key.trim());
  const ent = await c.env.DB.prepare(
    `SELECT e.*, t.signing_private_key FROM entitlements e JOIN tenants t ON e.tenant_id = t.id WHERE e.tenant_id = ? AND e.key_hash = ?`
  ).bind(body.tenant_id, keyHash).first<any>();

  if (!ent) return c.json({ valid: false, error: "LICENSE_NOT_FOUND" }, 404);
  if (!["active", "grace_period"].includes(ent.status)) return c.json({ valid: false, status: ent.status, error: "LICENSE_INACTIVE" }, 403);

  const now = Math.floor(Date.now() / 1000);
  if (ent.expires_at && ent.expires_at < now) return c.json({ valid: false, status: "expired", error: "LICENSE_EXPIRED" }, 403);

  const existing = await c.env.DB.prepare(
    `SELECT * FROM activations WHERE entitlement_id = ? AND device_uuid = ?`
  ).bind(ent.id, body.device_uuid).first<any>();

  let usedCount = ent.active_activations_count;

  if (existing && existing.status === "active") {
    await c.env.DB.prepare(`UPDATE activations SET last_seen_at = ?, app_version = ? WHERE id = ?`)
      .bind(now, body.app_version || existing.app_version, existing.id).run();
  } else {
    const inc = await c.env.DB.prepare(
      `UPDATE entitlements SET active_activations_count = active_activations_count + 1, updated_at = ? WHERE id = ? AND active_activations_count < max_activations`
    ).bind(now, ent.id).run();

    if (!inc.meta.changes) {
      return c.json({ valid: false, error: "SEAT_LIMIT_REACHED", seats: { used: ent.active_activations_count, max: ent.max_activations } }, 403);
    }
    usedCount += 1;

    await c.env.DB.prepare(
      `INSERT INTO activations (id, entitlement_id, tenant_id, device_uuid, device_name, ip_address, app_version, status, activated_at, last_seen_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)
       ON CONFLICT(entitlement_id, device_uuid) DO UPDATE SET status='active', device_name=excluded.device_name, last_seen_at=excluded.last_seen_at`
    ).bind(`act_${crypto.randomUUID().slice(0, 8)}`, ent.id, ent.tenant_id, body.device_uuid, body.device_name || "Unknown", c.req.header("CF-Connecting-IP") || "", body.app_version || "", now, now).run();
  }

  await c.env.CACHE.delete(`val:${body.tenant_id}:${keyHash}:${body.device_uuid}`);

  const offlineToken = await signOfflineToken(ent.signing_private_key, {
    sub: ent.id,
    dev: body.device_uuid,
    st: ent.status,
    iat: now,
    exp: now + 7 * 86400,
  });

  return c.json({ valid: true, status: ent.status, seats: { used: usedCount, max: ent.max_activations }, expires_at: ent.expires_at, offline_token: offlineToken });
});

app.post("/v1/licenses/validate", async (c) => {
  const { tenant_id, license_key, device_uuid } = await c.req.json<{ tenant_id?: string; license_key?: string; device_uuid?: string }>();
  if (!tenant_id || !license_key || !device_uuid) return c.json({ valid: false, error: "Missing fields" }, 400);

  const keyHash = await sha256Hex(license_key.trim());
  const cacheKey = `val:${tenant_id}:${keyHash}:${device_uuid}`;
  const cached = await c.env.CACHE.get(cacheKey);
  if (cached) return c.json(JSON.parse(cached));

  const row = await c.env.DB.prepare(
    `SELECT e.id, e.status, e.expires_at, t.signing_private_key, a.status AS act_status
     FROM entitlements e
     JOIN tenants t ON e.tenant_id = t.id
     LEFT JOIN activations a ON a.entitlement_id = e.id AND a.device_uuid = ?
     WHERE e.tenant_id = ? AND e.key_hash = ?`
  ).bind(device_uuid, tenant_id, keyHash).first<any>();

  if (!row || row.act_status !== "active") return c.json({ valid: false, error: "NOT_ACTIVATED_ON_DEVICE" }, 403);

  const now = Math.floor(Date.now() / 1000);
  if (!["active", "grace_period"].includes(row.status) || (row.expires_at && row.expires_at < now)) {
    return c.json({ valid: false, status: row.status }, 403);
  }

  const offlineToken = await signOfflineToken(row.signing_private_key, {
    sub: row.id,
    dev: device_uuid,
    st: row.status,
    iat: now,
    exp: now + 7 * 86400,
  });

  const payload = { valid: true, status: row.status, expires_at: row.expires_at, offline_token: offlineToken };
  await c.env.CACHE.put(cacheKey, JSON.stringify(payload), { expirationTtl: 300 });
  return c.json(payload);
});

app.post("/v1/licenses/deactivate", async (c) => {
  const { tenant_id, license_key, device_uuid } = await c.req.json<{ tenant_id?: string; license_key?: string; device_uuid?: string }>();
  if (!tenant_id || !license_key || !device_uuid) return c.json({ ok: false, error: "Missing fields" }, 400);

  const keyHash = await sha256Hex(license_key.trim());
  const ent = await c.env.DB.prepare(`SELECT id FROM entitlements WHERE tenant_id = ? AND key_hash = ?`).bind(tenant_id, keyHash).first<any>();
  if (!ent) return c.json({ ok: false, error: "LICENSE_NOT_FOUND" }, 404);

  const res = await c.env.DB.prepare(
    `UPDATE activations SET status = 'deactivated' WHERE entitlement_id = ? AND device_uuid = ? AND status = 'active'`
  ).bind(ent.id, device_uuid).run();

  if (res.meta.changes) {
    await c.env.DB.prepare(
      `UPDATE entitlements SET active_activations_count = MAX(0, active_activations_count - 1), updated_at = ? WHERE id = ?`
    ).bind(Math.floor(Date.now() / 1000), ent.id).run();
    await c.env.CACHE.delete(`val:${tenant_id}:${keyHash}:${device_uuid}`);
  }

  return c.json({ ok: true, deactivated: Boolean(res.meta.changes) });
});

export default app;
