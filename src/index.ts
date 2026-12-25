import { machubZtRoutes } from "./machub_zt_routes";
import { renderPortalHtml, sweepExpiredRentals, MacHubNodeRow } from "./machub_lifecycle";
import { renderLegalPage } from "./legal";
import { telegramRoutes } from "./telegram_bot";
import { renderGuidePage } from "./guide_page";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { handleStripeWebhook } from "./webhooks";
import { renderLandingPage } from "./landing";
import { renderHubPage } from "./hub";
import { agentRoutes, renderAgentLandingPage } from "./agents";
import { machubBootstrapRoutes } from "./machub_bootstrap";
import { machubPortalApiRoutes } from "./machub_portal";
import { renderFoolproofPortalPage as renderCustomerPortalPage } from "./machub_portal_ui";
import { machubRoutes, renderMacHubPage } from "./machub";
import { machubGuardRoutes } from "./machub_guard";
import { machubTgRoutes, renderMacHubTgMiniApp } from "./machub_tg_miniapp";
import { renderMacHubConsolePage } from "./machub_console";
import { injectBilingualSupport } from "./i18n";
import { resolveLang, buildLangCookie } from "./i18n_ssr";
import { feedbackRoutes } from "./feedback";
import { geminiRoutes } from "./gemini";
import { prodRoutes, handlePlatformStripeWebhook, renderKeysConsolePage, renderAgentsConsolePage, renderAdminConsolePage } from "./prod_suite";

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

// machub-security-headers: global HTTP security & privacy headers
app.use("*", async (c, next) => {
  await next();
  const path = c.req.path;
  const headers = new Headers(c.res.headers);
  headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "no-referrer");
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");

  const isSensitive =
    path.startsWith("/portal") ||
    path.startsWith("/my/") ||
    path === "/console" ||
    path === "/machub/tg" ||
    path.startsWith("/v1/machub/guard/public-portal") ||
    path.startsWith("/v1/machub/portal") ||
    path.startsWith("/v1/machub/tg");

  if (isSensitive) {
    headers.set("Cache-Control", "no-store, private, max-age=0");
    headers.set("Pragma", "no-cache");
    headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  }

  if (path === "/machub/tg") {
    headers.delete("X-Frame-Options");
    headers.set("Content-Security-Policy", "frame-ancestors https://web.telegram.org https://*.telegram.org");
  } else {
    headers.set("X-Frame-Options", "DENY");
  }

  c.res = new Response(c.res.body, {
    status: c.res.status,
    statusText: c.res.statusText,
    headers,
  });
});

function whiteLabelPlatformHtml(html: string): string {
  const hideCrossLinks = '<style>a[href*="keys.aiptv.io"],a[href*="agents.aiptv.io"],a[href*="reseller.aiptv.io"],a[href*="byok.aiptv.io"],a[href*="github.com"]{display:none!important;}</style>';
  let out = html
    .replaceAll("AIPTV.io", "machub.co")
    .replace(/href=(["'])https:\/\/aiptv\.io\/?\1/g, "href=$1https://machub.co$1")
    .replace(/>(\s*)aiptv\.io(\s*)</gi, ">$1machub.co$2<")
    .replace(/(mailto:)?[a-z0-9._-]+@aiptv\.io/gi, (_, p1) => (p1 || "") + "support@machub.co")
    .replaceAll("*.aiptv.io", "platform.machub.co")
    .replaceAll("git clone https://github.com/bubu629/Universal-License-Infrastructure.git", "# Use the 1-Click Installer inside https://platform.machub.co/console")
    .replaceAll("cd Universal-License-Infrastructure", "# Auto-configures Apple Silicon power, SSH trust & launchd daemon")
    .replaceAll("Native share with keys.aiptv.io (0% cut)", "Native billing & license API (0% cut)")
    .replaceAll("与 keys.aiptv.io 原生互通（0% 抽成）", "原生计费与授权互通（0% 抽成）")
    .replaceAll("Includes keys.aiptv.io &amp; agents.aiptv.io Pro", "Includes full MacHub Pro suite")
    .replaceAll("Includes keys.aiptv.io & agents.aiptv.io Pro", "Includes full MacHub Pro suite")
    .replaceAll("同步包含 keys.aiptv.io 与 agents.aiptv.io 专业版", "同步包含完整 MacHub 专业版能力")
    .replaceAll("on agents.aiptv.io", "for AI automation")
    .replaceAll("All machub.co Portals", "MacHub Portals")
    .replaceAll("machub.co Gemini AI Copilot", "MacHub AI Copilot")
    .replaceAll("machub.co Gemini 智能助手", "MacHub AI 智能助手")
    .replace(/AIPTV(?=\s)/g, "MacHub");

  // 移除非 <script> 区域中的 keys.aiptv.io / agents.aiptv.io / github.com 超链接并清理残留分隔符
  out = out
    .split(/(<script[\s\S]*?<\/script>)/gi)
    .map((part) => {
      if (/^<script/i.test(part)) return part;
      return part
        .replace(/<a\b[^>]*href=(["'])[^"']*(?:keys\.aiptv\.io|agents\.aiptv\.io|github\.com)[^"']*\1[^>]*>[\s\S]*?<\/a>/gi, "")
        .replace(/(\s*(?:·|&middot;)\s*){2,}/g, " · ")
        .replace(/\s*(?:·|&middot;)\s*(<\/span>|<\/div>)/g, "$1");
    })
    .join("");

  if (out.includes("</head>")) {
    out = out.replace("</head>", hideCrossLinks + "\n</head>");
  }
  return out;
}
function isMacHubHost(host: string): boolean {
  const h = host.split(":")[0].toLowerCase();
  return h === "platform.machub.co" || h.startsWith("machub.");
}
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
  const pub = new Uint8Array((await crypto.subtle.exportKey("spki", kp.publicKey)) as ArrayBuffer);
  const priv = new Uint8Array((await crypto.subtle.exportKey("pkcs8", kp.privateKey)) as ArrayBuffer);
  return { publicKey: toBase64Url(pub), privateKey: toBase64Url(priv) };
}

async function signOfflineToken(privateKeyB64: string, payload: Record<string, unknown>): Promise<string> {
  const headerB64 = toBase64Url(new TextEncoder().encode(JSON.stringify({ alg: "EdDSA", typ: "JWT" })));
  const payloadB64 = toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const signingInput = `${headerB64}.${payloadB64}`;
  const key = await crypto.subtle.importKey("pkcs8", fromBase64Url(privateKeyB64) as unknown as BufferSource, { name: "Ed25519" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("Ed25519", key, new TextEncoder().encode(signingInput)));
  return `${signingInput}.${toBase64Url(sig)}`;
}

async function requireTenantAuth(c: any, next: any) {
  const auth = c.req.header("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return c.json({ ok: false, error: "MISSING_BEARER_TOKEN" }, 401);
  const keyHash = await sha256Hex(auth.slice(7).trim());
  const tenant = await c.env.DB.prepare(`SELECT id, name, email, plan FROM tenants WHERE api_key_hash = ?`).bind(keyHash).first();
  if (!tenant) return c.json({ ok: false, error: "INVALID_API_KEY" }, 401);
  c.set("tenant", tenant);
  await next();
}

app.use("*", async (c, next) => {
  await next();
  const host = (c.req.header("host") || "").split(":")[0].toLowerCase();
  const ct = c.res.headers.get("content-type") || "";
  if (c.req.path === "/machub/tg" || c.req.path.startsWith("/portal/")) return;
  const isHtml = c.req.method === "GET" && c.res.status === 200 && ct.includes("text/html");
  const isPlatformMirror =
    host === "platform.machub.co" &&
    c.res.status !== 204 &&
    c.res.status !== 304 &&
    (ct.includes("text/html") || ct.includes("application/json") || ct.includes("text/x-shellscript"));

  if (isHtml || isPlatformMirror) {
    let body = await c.res.text();
    if (isHtml) body = injectBilingualSupport(body);
    if (isPlatformMirror) {
      body = body.replaceAll("machub.aiptv.io", "platform.machub.co").replace(/(?:licenses|ops|machub-playground)@aiptv\.io/gi, "support@machub.co");
      if (ct.includes("text/html")) body = whiteLabelPlatformHtml(body);
    }
    const headers = new Headers(c.res.headers);
    headers.delete("content-length");
    c.res = new Response(body, { status: c.res.status, headers });
  }
});

app.get("/", (c) => {
  const host = (c.req.header("host") || "").toLowerCase();
  if (isMacHubHost(host)) return c.html(renderMacHubPage());
  const { lang, explicit } = resolveLang(c.req.raw);
  c.header("Vary", "Cookie, Accept-Language");
  c.header("Cache-Control", "private, no-cache");
  if (explicit) c.header("Set-Cookie", buildLangCookie(lang, c.req.raw));
  if (host.startsWith("keys.")) return c.html(renderLandingPage(lang));
  if (host.startsWith("agents.")) return c.html(renderAgentLandingPage(lang));
  return c.html(renderHubPage(lang));
});

app.route("/v1/agents", agentRoutes);
app.route("/v1/machub/bootstrap", machubBootstrapRoutes);
app.route("/v1/machub/portal", machubPortalApiRoutes);
app.get("/my/:token", (c) => c.redirect("/portal/" + encodeURIComponent(c.req.param("token")), 302));
app.route("/v1/machub/zt", machubZtRoutes);
app.route("/v1/machub", machubRoutes);
app.route("/v1/machub/guard", machubGuardRoutes);
app.route("/v1/machub/tg", machubTgRoutes);
app.get("/machub/tg", (c) => c.html(renderMacHubTgMiniApp()));
app.get("/portal", (c) => c.html(renderCustomerPortalPage()));
app.get("/portal/:token", async (c) => {
  const token = c.req.param("token");
  const ztNode = await c.env.DB.prepare(
    "SELECT id, hostname, status, cf_policy_id, vnc_url, ssh_url, reset_mode, tenant_email, portal_token, lease_expires_at FROM machub_nodes WHERE portal_token = ? AND status = 'rented'"
  ).bind(token).first<MacHubNodeRow>();
  if (ztNode && (!ztNode.lease_expires_at || ztNode.lease_expires_at > Date.now())) {
    return c.html(renderPortalHtml(ztNode));
  }
  return c.html(renderCustomerPortalPage());
});
app.route("/v1/feedback", feedbackRoutes);
app.route("/v1/ai", geminiRoutes);
app.get("/console", (c) => {
  const rawHost = (c.req.header("host") || "").toLowerCase();
  const cleanHost = rawHost.split(":")[0];
  const { lang, explicit } = resolveLang(c.req.raw);
  c.header("Vary", "Cookie, Accept-Language");
  c.header("Cache-Control", "private, no-cache");
  if (explicit) c.header("Set-Cookie", buildLangCookie(lang, c.req.raw));
  if (isMacHubHost(rawHost)) return c.html(renderMacHubConsolePage(lang, cleanHost === "platform.machub.co"));
  if (rawHost.startsWith("agents.")) return c.html(renderAgentsConsolePage(lang));
  return c.html(renderKeysConsolePage(lang));
});
app.route("/v1/telegram", telegramRoutes);

app.get("/terms", (c) =>
  c.html(
    renderLegalPage("terms", {
      host: c.req.header("host") || "",
      url: c.req.url,
      cookie: c.req.header("cookie") || "",
      acceptLang: c.req.header("accept-language") || "",
    })
  )
);

app.get("/privacy", (c) =>
  c.html(
    renderLegalPage("privacy", {
      host: c.req.header("host") || "",
      url: c.req.url,
      cookie: c.req.header("cookie") || "",
      acceptLang: c.req.header("accept-language") || "",
    })
  )
);

app.get("/v1/platform/pass/verify", requireTenantAuth, (c: any) => {
  const tenant = c.get("tenant") as { id: string; name: string; email: string; plan: string };
  const plan = String(tenant?.plan || "free").toLowerCase();
  const isPaid = plan === "founding" || plan === "pro" || plan === "enterprise";
  return c.json({
    ok: true,
    tenant_id: tenant.id,
    name: tenant.name,
    email: tenant.email,
    plan,
    is_paid: isPaid,
    products: ["keys", "agents", "machub", "byok", "reseller"],
  });
});

app.get("/guide", (c) => {
  const rawHost = (c.req.header("host") || "").toLowerCase();
  const cleanHost = rawHost.split(":")[0];
  const { lang, explicit } = resolveLang(c.req.raw);
  c.header("Vary", "Cookie, Accept-Language");
  c.header("Cache-Control", "private, no-cache");
  if (explicit) c.header("Set-Cookie", buildLangCookie(lang, c.req.raw));
  return c.html(renderGuidePage(lang, cleanHost === "platform.machub.co", cleanHost));
});

app.get("/admin", (c) => {
  const { lang, explicit } = resolveLang(c.req.raw);
  c.header("Vary", "Cookie, Accept-Language");
  c.header("Cache-Control", "private, no-cache");
  if (explicit) c.header("Set-Cookie", buildLangCookie(lang, c.req.raw));
  return c.html(renderAdminConsolePage(lang));
});
app.route("/v1/prod", prodRoutes);
app.post("/v1/webhooks/platform/stripe", handlePlatformStripeWebhook);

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

app.get("/v1/manage/entitlements", requireTenantAuth, async (c) => {
  const tenant = c.get("tenant");
  const rows = await c.env.DB.prepare(
    `SELECT id, license_key, customer_email, source_provider, status, active_activations_count, max_activations, expires_at, created_at
     FROM entitlements WHERE tenant_id = ? ORDER BY created_at DESC LIMIT 100`
  ).bind(tenant.id).all();
  return c.json({ ok: true, entitlements: rows.results });
});

app.post("/v1/webhooks/stripe/:tenant_id", async (c) => {
  const tenantId = c.req.param("tenant_id");
  const rawBody = await c.req.text();
  const sigHeader = c.req.header("Stripe-Signature");
  const result = await handleStripeWebhook(c.env, c.executionCtx as any, tenantId, rawBody, sigHeader);
  return c.json(result.body, result.status as any);
});

app.post("/v1/licenses/playground/init", async (c) => {
  let pgTenant = await c.env.DB.prepare(
    `SELECT id, signing_public_key FROM tenants WHERE id = ?`
  ).bind("ten_lic_playground").first<{ id: string; signing_public_key: string }>();

  if (!pgTenant) {
    const { publicKey, privateKey } = await generateEd25519KeyPair();
    await c.env.DB.batch([
      c.env.DB.prepare(
        `INSERT OR IGNORE INTO tenants (id, name, email, api_key_hash, signing_public_key, signing_private_key)
         VALUES ('ten_lic_playground', 'License Playground', 'lic-playground@aiptv.io', 'disabled_lic_playground_hash', ?, ?)`
      ).bind(publicKey, privateKey),
      c.env.DB.prepare(
        `INSERT OR IGNORE INTO products (id, tenant_id, name, max_activations)
         VALUES ('prod_lic_playground', 'ten_lic_playground', 'Sandbox Desktop App', 2)`
      ),
    ]);
    pgTenant = await c.env.DB.prepare(
      `SELECT id, signing_public_key FROM tenants WHERE id = ?`
    ).bind("ten_lic_playground").first<{ id: string; signing_public_key: string }>();
  }

  const licenseKey = `ULI-DEMO-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const entId = `ent_pg_${crypto.randomUUID().slice(0, 8)}`;
  await c.env.DB.prepare(
    `INSERT INTO entitlements (id, tenant_id, product_id, license_key, key_hash, customer_email, source_provider, max_activations)
     VALUES (?, 'ten_lic_playground', 'prod_lic_playground', ?, ?, 'sandbox@aiptv.io', 'playground', 2)`
  ).bind(entId, licenseKey, await sha256Hex(licenseKey)).run();

  return c.json({
    ok: true,
    sandbox: true,
    tenant_id: "ten_lic_playground",
    license_key: licenseKey,
    max_activations: 2,
    signing_public_key: pgTenant!.signing_public_key,
  });
});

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
      `UPDATE entitlements
       SET active_activations_count = active_activations_count + 1, updated_at = ?
       WHERE id = ?
         AND active_activations_count < max_activations
         AND NOT EXISTS (SELECT 1 FROM activations WHERE entitlement_id = ? AND device_uuid = ? AND status = 'active')`
    ).bind(now, ent.id, ent.id, body.device_uuid).run();

    if (!inc.meta.changes) {
      const raced = await c.env.DB.prepare(
        `SELECT id FROM activations WHERE entitlement_id = ? AND device_uuid = ? AND status = 'active'`
      ).bind(ent.id, body.device_uuid).first<any>();
      if (!raced) {
        return c.json({ valid: false, error: "SEAT_LIMIT_REACHED", seats: { used: ent.active_activations_count, max: ent.max_activations } }, 403);
      }
    } else {
      usedCount += 1;
    }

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

export default {
  fetch: app.fetch,
  async scheduled(
    _event: unknown,
    env: { DB: D1Database; CF_ZT_TOKEN?: string; CF_ACCOUNT_ID?: string },
    ctx: { waitUntil(promise: Promise<unknown>): void }
  ) {
    if (env.CF_ZT_TOKEN && env.CF_ACCOUNT_ID) {
      ctx.waitUntil(
        sweepExpiredRentals(
          { CF_ZT_TOKEN: env.CF_ZT_TOKEN, CF_ACCOUNT_ID: env.CF_ACCOUNT_ID },
          env.DB
        )
      );
    }
  },
};
