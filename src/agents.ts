import { Hono } from "hono";

type AgentBindings = {
  DB: D1Database;
};

type AgentVariables = {
  tenant: { id: string; name: string; email: string; plan: string };
};

const API_BASE = "https://agents.aiptv.io";
const HUB_URL = "https://aiptv.io";
const KEYS_URL = "https://keys.aiptv.io";
const STRIPE_FOUNDING_URL = "https://buy.stripe.com/5kQ28r8U10vSdyy2qFdwc0G";
const GITHUB_URL = "https://github.com/bubu629/Universal-License-Infrastructure";

async function sha256Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function isScopeAllowed(allowedScopes: string[], requestedScope: string): boolean {
  if (allowedScopes.includes("*")) return true;
  if (allowedScopes.includes(requestedScope)) return true;
  return allowedScopes.some((rule) => rule.endsWith(":*") && requestedScope.startsWith(rule.slice(0, -1)));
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

export const agentRoutes = new Hono<{ Bindings: AgentBindings; Variables: AgentVariables }>();

// 1. 签发 AI Agent 身份凭证与消费护栏（商户调用）
agentRoutes.post("/credentials", requireTenantAuth, async (c) => {
  const tenant = c.get("tenant");
  const body = await c.req.json<{
    agent_name?: string;
    allowed_scopes?: string[];
    call_limit?: number | null;
    spending_limit_cents?: number;
    payment_protocol?: string;
    payment_ref_id?: string;
  }>();

  const agentName = (body.agent_name || "").trim();
  if (!agentName) return c.json({ ok: false, error: "agent_name is required" }, 400);

  const allowedScopes = Array.isArray(body.allowed_scopes) && body.allowed_scopes.length > 0 ? body.allowed_scopes : ["*"];
  const callLimit = body.call_limit === undefined || body.call_limit === null ? null : Math.max(1, Math.floor(Number(body.call_limit)));
  const spendingLimitCents = body.spending_limit_cents === undefined ? 1000 : Math.max(0, Math.floor(Number(body.spending_limit_cents)));
  const paymentProtocol = (body.payment_protocol || "stripe").toLowerCase();

  const agentId = `agt_${crypto.randomUUID().slice(0, 8)}`;
  const rawToken = `agt_live_${crypto.randomUUID().replace(/-/g, "")}`;
  const tokenHash = await sha256Hex(rawToken);

  await c.env.DB.prepare(
    `INSERT INTO agent_credentials (id, tenant_id, agent_name, agent_token_hash, allowed_scopes, status, call_limit, spending_limit_cents, payment_protocol, payment_ref_id)
     VALUES (?, ?, ?, ?, ?, 'active', ?, ?, ?, ?)`
  ).bind(
    agentId,
    tenant.id,
    agentName,
    tokenHash,
    JSON.stringify(allowedScopes),
    callLimit,
    spendingLimitCents,
    paymentProtocol,
    body.payment_ref_id || null
  ).run();

  return c.json({
    ok: true,
    agent_id: agentId,
    agent_name: agentName,
    agent_token: rawToken,
    allowed_scopes: allowedScopes,
    call_limit: callLimit,
    spending_limit_cents: spendingLimitCents,
    payment_protocol: paymentProtocol,
    note: "Save agent_token now; it is only shown once.",
  });
});

// 2. 查看商户名下所有 Agent 凭证与剩余额度（商户调用）
agentRoutes.get("/credentials", requireTenantAuth, async (c) => {
  const tenant = c.get("tenant");
  const rows = await c.env.DB.prepare(
    `SELECT id, agent_name, allowed_scopes, status, call_limit, calls_used, spending_limit_cents, spending_used_cents, payment_protocol, created_at, updated_at
     FROM agent_credentials WHERE tenant_id = ? ORDER BY created_at DESC LIMIT 100`
  ).bind(tenant.id).all<any>();

  const agents = (rows.results || []).map((r) => ({
    ...r,
    allowed_scopes: JSON.parse(r.allowed_scopes || '["*"]'),
    remaining_calls: r.call_limit === null ? null : Math.max(0, r.call_limit - r.calls_used),
    remaining_cents: Math.max(0, r.spending_limit_cents - r.spending_used_cents),
  }));

  return c.json({ ok: true, count: agents.length, agents });
});

// 3. 给 Agent 充值额度 / 调整限额 / 暂停或吊销（商户调用）
agentRoutes.post("/credentials/:id/topup", requireTenantAuth, async (c) => {
  const tenant = c.get("tenant");
  const agentId = c.req.param("id");
  const body = await c.req.json<{ add_cents?: number; add_calls?: number; status?: string }>();

  const existing = await c.env.DB.prepare(
    `SELECT * FROM agent_credentials WHERE id = ? AND tenant_id = ?`
  ).bind(agentId, tenant.id).first<any>();

  if (!existing) return c.json({ ok: false, error: "AGENT_NOT_FOUND" }, 404);

  const newSpendingLimit = existing.spending_limit_cents + Math.max(0, Math.floor(Number(body.add_cents || 0)));
  const newCallLimit = existing.call_limit === null
    ? (body.add_calls ? Math.max(1, Math.floor(Number(body.add_calls))) : null)
    : existing.call_limit + Math.max(0, Math.floor(Number(body.add_calls || 0)));
  const newStatus = body.status && ["active", "suspended", "revoked"].includes(body.status) ? body.status : existing.status;

  await c.env.DB.prepare(
    `UPDATE agent_credentials SET spending_limit_cents = ?, call_limit = ?, status = ?, updated_at = ? WHERE id = ? AND tenant_id = ?`
  ).bind(newSpendingLimit, newCallLimit, newStatus, Math.floor(Date.now() / 1000), agentId, tenant.id).run();

  return c.json({
    ok: true,
    agent_id: agentId,
    status: newStatus,
    spending_limit_cents: newSpendingLimit,
    remaining_cents: Math.max(0, newSpendingLimit - existing.spending_used_cents),
    call_limit: newCallLimit,
  });
});

// 4. 查看 Agent 调用与消费审计日志（商户调用）
agentRoutes.get("/usage", requireTenantAuth, async (c) => {
  const tenant = c.get("tenant");
  const rows = await c.env.DB.prepare(
    `SELECT l.id, l.agent_id, a.agent_name, l.scope, l.cost_cents, l.units, l.decision, l.request_id, l.created_at
     FROM agent_usage_logs l
     JOIN agent_credentials a ON l.agent_id = a.id
     WHERE l.tenant_id = ?
     ORDER BY l.created_at DESC LIMIT 100`
  ).bind(tenant.id).all();
  return c.json({ ok: true, logs: rows.results });
});

// 5. 核心运行时鉴权 + 消费护栏 + 实时计量（API 网关或 Agent 运行时调用）
agentRoutes.post("/authorize", async (c) => {
  const auth = c.req.header("Authorization") || "";
  const body = await c.req.json<{
    agent_token?: string;
    scope?: string;
    cost_cents?: number;
    units?: number;
    request_id?: string;
    metadata?: Record<string, unknown>;
  }>();

  const rawToken = auth.startsWith("Bearer ") ? auth.slice(7).trim() : (body.agent_token || "").trim();
  if (!rawToken) return c.json({ allowed: false, error: "MISSING_AGENT_TOKEN" }, 401);

  const scope = (body.scope || "default").trim();
  const costCents = Math.max(0, Math.floor(Number(body.cost_cents || 0)));
  const units = Math.max(1, Math.floor(Number(body.units || 1)));
  const requestId = body.request_id ? String(body.request_id).trim() : null;

  const tokenHash = await sha256Hex(rawToken);
  const agent = await c.env.DB.prepare(`SELECT * FROM agent_credentials WHERE agent_token_hash = ?`).bind(tokenHash).first<any>();
  if (!agent) return c.json({ allowed: false, error: "INVALID_AGENT_TOKEN" }, 401);

  if (agent.status !== "active") {
    return c.json({ allowed: false, error: "AGENT_INACTIVE", status: agent.status }, 403);
  }

  // 幂等检查：相同 request_id 重试时不重复扣款
  if (requestId) {
    const dup = await c.env.DB.prepare(
      `SELECT id, decision, cost_cents, units FROM agent_usage_logs WHERE agent_id = ? AND request_id = ?`
    ).bind(agent.id, requestId).first<any>();
    if (dup) {
      return c.json({
        allowed: dup.decision === "allowed",
        idempotent_replay: true,
        agent_id: agent.id,
        scope,
        charged_cents: dup.decision === "allowed" ? dup.cost_cents : 0,
        remaining_cents: Math.max(0, agent.spending_limit_cents - agent.spending_used_cents),
        remaining_calls: agent.call_limit === null ? null : Math.max(0, agent.call_limit - agent.calls_used),
      }, dup.decision === "allowed" ? 200 : 402);
    }
  }

  const allowedScopes: string[] = JSON.parse(agent.allowed_scopes || '["*"]');
  if (!isScopeAllowed(allowedScopes, scope)) {
    await c.env.DB.prepare(
      `INSERT INTO agent_usage_logs (id, tenant_id, agent_id, scope, cost_cents, units, decision, request_id, metadata)
       VALUES (?, ?, ?, ?, ?, ?, 'denied_scope', ?, ?)`
    ).bind(`log_${crypto.randomUUID().slice(0, 8)}`, agent.tenant_id, agent.id, scope, costCents, units, requestId, JSON.stringify(body.metadata || {})).run();

    return c.json({ allowed: false, error: "SCOPE_FORBIDDEN", scope, allowed_scopes: allowedScopes }, 403);
  }

  const now = Math.floor(Date.now() / 1000);

  // 原子条件更新：同时校验调用次数上限与消费金额护栏，防止高并发超支
  const inc = await c.env.DB.prepare(
    `UPDATE agent_credentials
     SET calls_used = calls_used + ?,
         spending_used_cents = spending_used_cents + ?,
         updated_at = ?
     WHERE id = ?
       AND status = 'active'
       AND (call_limit IS NULL OR calls_used + ? <= call_limit)
       AND spending_used_cents + ? <= spending_limit_cents`
  ).bind(units, costCents, now, agent.id, units, costCents).run();

  if (!inc.meta.changes) {
    await c.env.DB.prepare(
      `INSERT INTO agent_usage_logs (id, tenant_id, agent_id, scope, cost_cents, units, decision, request_id, metadata)
       VALUES (?, ?, ?, ?, ?, ?, 'denied_limit', ?, ?)`
    ).bind(`log_${crypto.randomUUID().slice(0, 8)}`, agent.tenant_id, agent.id, scope, costCents, units, requestId, JSON.stringify(body.metadata || {})).run();

    return c.json({
      allowed: false,
      error: "GUARDRAIL_LIMIT_EXCEEDED",
      payment_required: true,
      payment_protocol: agent.payment_protocol,
      remaining_cents: Math.max(0, agent.spending_limit_cents - agent.spending_used_cents),
      remaining_calls: agent.call_limit === null ? null : Math.max(0, agent.call_limit - agent.calls_used),
    }, 402);
  }

  const logId = `log_${crypto.randomUUID().slice(0, 8)}`;
  await c.env.DB.prepare(
    `INSERT INTO agent_usage_logs (id, tenant_id, agent_id, scope, cost_cents, units, decision, request_id, metadata)
     VALUES (?, ?, ?, ?, ?, ?, 'allowed', ?, ?)`
  ).bind(logId, agent.tenant_id, agent.id, scope, costCents, units, requestId, JSON.stringify(body.metadata || {})).run();

  const remainingCents = Math.max(0, agent.spending_limit_cents - (agent.spending_used_cents + costCents));
  const remainingCalls = agent.call_limit === null ? null : Math.max(0, agent.call_limit - (agent.calls_used + units));

  return c.json({
    allowed: true,
    audit_id: logId,
    agent_id: agent.id,
    scope,
    charged_cents: costCents,
    remaining_cents: remainingCents,
    remaining_calls: remainingCalls,
    payment_protocol: agent.payment_protocol,
  });
});

// ==========================================
// agents.aiptv.io 专属产品官网
// ==========================================
export function renderAgentLandingPage(): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Agent Commerce Infrastructure — Identity, Guardrails &amp; Metering on Edge</title>
  <meta name="description" content="Edge-native identity, authorization, spending limits, and usage metering for autonomous AI Agents calling paid APIs." />
  <style>
    :root {
      --bg: #070913;
      --surface: #101526;
      --surface-2: #171f36;
      --border: rgba(148, 163, 184, 0.17);
      --border-strong: rgba(168, 85, 247, 0.38);
      --text: #f8fafc;
      --muted: #94a3b8;
      --accent: #8b5cf6;
      --accent-hover: #7c3aed;
      --green: #10b981;
    }
    * { box-sizing: border-box; }
    html { scroll-behavior: smooth; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif;
      background:
        radial-gradient(920px 500px at 50% -130px, rgba(139, 92, 246, 0.22), transparent 68%),
        var(--bg);
      color: var(--text);
      line-height: 1.6;
      -webkit-font-smoothing: antialiased;
    }
    a { color: inherit; text-decoration: none; }
    .container { max-width: 1060px; margin: 0 auto; padding: 0 24px; }

    .nav {
      position: sticky;
      top: 0;
      z-index: 50;
      backdrop-filter: blur(12px);
      background: rgba(7, 9, 19, 0.82);
      border-bottom: 1px solid var(--border);
    }
    .nav-inner { display: flex; align-items: center; justify-content: space-between; height: 64px; gap: 16px; }
    .brand { display: flex; align-items: center; gap: 10px; font-weight: 700; font-size: 15.5px; }
    .brand-dot {
      width: 26px; height: 26px; border-radius: 7px;
      background: linear-gradient(135deg, #8b5cf6, #3b82f6);
      display: inline-flex; align-items: center; justify-content: center;
      font-size: 12px; font-weight: 800; color: #fff;
    }
    .nav-links { display: flex; gap: 22px; font-size: 14px; color: var(--muted); }
    .nav-links a:hover { color: var(--text); }

    .btn {
      display: inline-flex; align-items: center; justify-content: center; gap: 8px;
      padding: 10px 18px; border-radius: 9px; font-size: 14px; font-weight: 600;
      border: 1px solid transparent; cursor: pointer; transition: all 0.16s ease;
    }
    .btn-primary { background: var(--accent); color: #fff; box-shadow: 0 6px 22px rgba(139, 92, 246, 0.34); }
    .btn-primary:hover { background: var(--accent-hover); transform: translateY(-1px); }
    .btn-secondary { background: var(--surface-2); color: var(--text); border-color: rgba(148, 163, 184, 0.3); }
    .btn-secondary:hover { background: #1f2a47; }
    .btn-sm { padding: 8px 14px; font-size: 13px; }
    .btn-lg { padding: 13px 24px; font-size: 15px; }

    .hero { padding: 84px 0 60px; text-align: center; }
    .pill {
      display: inline-flex; align-items: center; gap: 8px;
      padding: 6px 14px; border-radius: 999px;
      background: rgba(139, 92, 246, 0.14);
      border: 1px solid rgba(168, 85, 247, 0.38);
      color: #ddd6fe; font-size: 13px; font-weight: 500; margin-bottom: 22px;
    }
    h1 {
      font-size: clamp(32px, 5vw, 54px); line-height: 1.09; letter-spacing: -0.03em;
      margin: 0 auto 20px; max-width: 820px;
      background: linear-gradient(180deg, #ffffff 35%, #a78bfa 100%);
      -webkit-background-clip: text; -webkit-text-fill-color: transparent;
    }
    .hero-sub { font-size: clamp(16px, 2vw, 18.5px); color: var(--muted); max-width: 680px; margin: 0 auto 32px; }
    .hero-cta { display: flex; flex-wrap: wrap; justify-content: center; gap: 14px; margin-bottom: 36px; }

    .arch-box {
      max-width: 860px; margin: 0 auto;
      background: var(--surface); border: 1px solid var(--border-strong);
      border-radius: 16px; padding: 24px; text-align: left;
    }
    .arch-row { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin-top: 14px; }
    .arch-node {
      background: #090d1a; border: 1px solid var(--border); border-radius: 10px; padding: 14px;
    }
    .arch-title { font-size: 12px; text-transform: uppercase; letter-spacing: 0.06em; color: #c4b5fd; font-weight: 700; margin-bottom: 6px; }
    .arch-desc { font-size: 13px; color: var(--muted); }

    .code-shell {
      max-width: 860px; margin: 28px auto 0;
      background: #090d18; border: 1px solid var(--border); border-radius: 14px; overflow: hidden; text-align: left;
    }
    .code-header {
      display: flex; align-items: center; justify-content: space-between;
      padding: 10px 14px; background: #12182b; border-bottom: 1px solid var(--border); gap: 10px; flex-wrap: wrap;
    }
    .tab-btn {
      background: transparent; color: var(--muted); border: 1px solid transparent;
      padding: 6px 12px; border-radius: 7px; font-size: 13px; font-weight: 500; cursor: pointer;
    }
    .tab-btn.active { background: rgba(139, 92, 246, 0.18); border-color: rgba(168, 85, 247, 0.45); color: #ddd6fe; }
    .code-body {
      margin: 0; padding: 20px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 13px; line-height: 1.6; color: #cbd5e1; overflow-x: auto;
    }

    section { padding: 68px 0; border-top: 1px solid var(--border); }
    .grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; }
    .card { background: var(--surface); border: 1px solid var(--border); border-radius: 14px; padding: 24px; }
    .card h3 { margin: 0 0 8px; font-size: 17.5px; }
    .card p { margin: 0; color: var(--muted); font-size: 14px; }

    .cta-box {
      max-width: 720px; margin: 0 auto; background: var(--surface);
      border: 1px solid var(--border-strong); border-radius: 16px; padding: 34px; text-align: center;
    }
    .wl-form { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 20px; }
    .wl-form input, .wl-form select {
      flex: 1; min-width: 210px; padding: 12px 14px; border-radius: 9px;
      border: 1px solid rgba(148, 163, 184, 0.3); background: var(--bg); color: var(--text); font-size: 14.5px;
    }
    #msg { margin-top: 12px; font-size: 14px; min-height: 20px; }

    footer { border-top: 1px solid var(--border); padding: 32px 0 44px; color: var(--muted); font-size: 13.5px; }
    .foot-inner { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 14px; }
    .foot-links { display: flex; gap: 18px; }
    .foot-links a:hover { color: var(--text); }

    @media (max-width: 820px) {
      .nav-links { display: none; }
      .arch-row, .grid-2 { grid-template-columns: 1fr; }
    }
  </style>
</head>
<body>
  <header class="nav">
    <div class="container nav-inner">
      <a href="${HUB_URL}" class="brand">
        <span class="brand-dot">AC</span>
        <span>Agent Commerce &middot; AIPTV.io</span>
      </a>
      <nav class="nav-links">
        <a href="${HUB_URL}">All Products</a>
        <a href="${KEYS_URL}">License API</a>
        <a href="#guardrails">Guardrails</a>
        <a href="${GITHUB_URL}" target="_blank" rel="noopener">GitHub</a>
      </nav>
      <a href="${STRIPE_FOUNDING_URL}" target="_blank" rel="noopener" class="btn btn-primary btn-sm">Founding Access $99</a>
    </div>
  </header>

  <main>
    <div class="container hero">
      <div class="pill">Live Preview on Cloudflare Edge &middot; Built on Universal Entitlement Ledger</div>
      <h1>Authorization, Spending Guardrails &amp; Metering for AI Agents.</h1>
      <p class="hero-sub">
        Give autonomous agents scoped credentials, atomic call &amp; cent-level spending limits, HTTP 402 payment triggers, and full usage audit trails — ready for Stripe, Coinbase, and x402 protocols.
      </p>
      <div class="hero-cta">
        <a href="#early" class="btn btn-primary btn-lg">Request Agent Sandbox Key &rarr;</a>
        <a href="${KEYS_URL}" class="btn btn-secondary btn-lg">See Software Licensing (keys.aiptv.io)</a>
      </div>

      <div class="arch-box">
        <div style="font-size:13px;font-weight:700;color:#e2e8f0;">AGENT COMMERCE EXECUTION LAYER</div>
        <div class="arch-row">
          <div class="arch-node">
            <div class="arch-title">1. Identity &amp; Scopes</div>
            <div class="arch-desc">Per-agent <code>agt_live_</code> keys with fine-grained scopes (e.g. <code>search:*</code>, <code>pdf:parse</code>).</div>
          </div>
          <div class="arch-node">
            <div class="arch-title">2. Atomic Guardrails</div>
            <div class="arch-desc">Enforce call quotas and cent-level spending caps atomically in D1. Returns HTTP <code>402</code> when exhausted.</div>
          </div>
          <div class="arch-node">
            <div class="arch-title">3. Payment &amp; Audit</div>
            <div class="arch-desc">Idempotent <code>request_id</code> metering ready for Stripe, Coinbase wallets, and x402 auto top-ups.</div>
          </div>
        </div>
      </div>

      <div class="code-shell">
        <div class="code-header">
          <div>
            <button type="button" class="tab-btn active" onclick="showTab('issue', this)">1. Issue Agent Credential</button>
            <button type="button" class="tab-btn" onclick="showTab('auth', this)">2. Authorize &amp; Meter Call</button>
          </div>
          <span style="font-size:12px;color:#c4b5fd;">Live Endpoint: ${API_BASE}/v1/agents/authorize</span>
        </div>
        <pre id="code-display" class="code-body"></pre>
      </div>
    </div>

    <section id="guardrails">
      <div class="container">
        <div class="grid-2">
          <div class="card">
            <h3>Prevent Runaway Agent Loops</h3>
            <p>Never hand raw credit cards or unlimited API keys to an LLM loop. Cap every agent by exact dollar budget and request count before forwarding traffic.</p>
          </div>
          <div class="card">
            <h3>HTTP 402 Payment-Ready</h3>
            <p>When an agent hits its budget guardrail, the edge responds with HTTP 402 and structured payment metadata so your client can trigger Stripe or x402 top-ups.</p>
          </div>
          <div class="card">
            <h3>Idempotent Usage Metering</h3>
            <p>Pass a unique request_id on every tool call. Network retries return the exact prior authorization decision without double-charging the agent budget.</p>
          </div>
          <div class="card">
            <h3>Unified Entitlement Backbone</h3>
            <p>Shares the exact same Cloudflare D1 tenant model as keys.aiptv.io — sell human desktop licenses and paid AI Agent API quotas from one platform.</p>
          </div>
        </div>
      </div>
    </section>

    <section id="early">
      <div class="container">
        <div class="cta-box">
          <h2 style="margin:0 0 10px;">Build with Agent Commerce Infrastructure</h2>
          <p style="color:var(--muted);margin:0;">Founding Deal ($99) holders get early access to both keys.aiptv.io and agents.aiptv.io.</p>
          <form id="ag-wl" class="wl-form">
            <input type="email" id="ag-email" required placeholder="builder@yourdomain.com" />
            <select id="ag-proto">
              <option value="agent_stripe">Billing via Stripe</option>
              <option value="agent_x402">x402 / Crypto Micropayments</option>
              <option value="agent_internal">Internal Agent Budget Guardrails</option>
            </select>
            <button type="submit" id="ag-btn" class="btn btn-primary">Request Sandbox</button>
          </form>
          <div id="msg"></div>
        </div>
      </div>
    </section>
  </main>

  <footer>
    <div class="container foot-inner">
      <div>&copy; 2026 AIPTV.io &middot; Agent Commerce Infrastructure</div>
      <div class="foot-links">
        <a href="${HUB_URL}">aiptv.io</a>
        <a href="${KEYS_URL}">keys.aiptv.io</a>
        <a href="${GITHUB_URL}" target="_blank" rel="noopener">GitHub</a>
      </div>
    </div>
  </footer>

  <script>
    var SNIPPETS = {
      issue: "curl -X POST ${API_BASE}/v1/agents/credentials \\\\\\n"
        + "  -H 'Authorization: Bearer YOUR_TENANT_API_KEY' \\\\\\n"
        + "  -H 'Content-Type: application/json' \\\\\\n"
        + "  -d '{\\n"
        + "    \"agent_name\": \"procurement-bot-01\",\\n"
        + "    \"allowed_scopes\": [\"pdf:parse\", \"search:*\"],\\n"
        + "    \"call_limit\": 500,\\n"
        + "    \"spending_limit_cents\": 2500,\\n"
        + "    \"payment_protocol\": \"x402\"\\n"
        + "  }'",
      auth: "// Gate paid tool calls in <50ms with atomic budget enforcement\\n"
        + "const res = await fetch('${API_BASE}/v1/agents/authorize', {\\n"
        + "  method: 'POST',\\n"
        + "  headers: {\\n"
        + "    'Authorization': 'Bearer agt_live_...',\\n"
        + "    'Content-Type': 'application/json'\\n"
        + "  },\\n"
        + "  body: JSON.stringify({\\n"
        + "    scope: 'pdf:parse',\\n"
        + "    cost_cents: 5,\\n"
        + "    request_id: 'req_20261220_001'\\n"
        + "  })\\n"
        + "});\\n"
        + "// 200 OK -> { allowed: true, remaining_cents: 2495 }\\n"
        + "// 402 Payment Required -> { allowed: false, payment_required: true }"
    };
    function showTab(key, btn) {
      document.getElementById("code-display").textContent = SNIPPETS[key];
      var btns = document.querySelectorAll(".tab-btn");
      for (var i = 0; i < btns.length; i++) btns[i].classList.remove("active");
      if (btn) btn.classList.add("active");
    }
    showTab("issue", document.querySelector(".tab-btn"));

    document.getElementById("ag-wl").addEventListener("submit", async function (e) {
      e.preventDefault();
      var btn = document.getElementById("ag-btn");
      var msg = document.getElementById("msg");
      btn.disabled = true;
      btn.textContent = "Submitting...";
      try {
        var res = await fetch("/v1/waitlist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: document.getElementById("ag-email").value,
            current_provider: document.getElementById("ag-proto").value
          })
        });
        var data = await res.json();
        msg.style.color = data.ok ? "#34d399" : "#f87171";
        msg.textContent = data.ok ? "Request received! We will email your Agent Commerce sandbox key shortly." : (data.error || "Error");
        if (data.ok) document.getElementById("ag-email").value = "";
      } catch (err) {
        msg.style.color = "#f87171";
        msg.textContent = "Network error. Please try again.";
      } finally {
        btn.disabled = false;
        btn.textContent = "Request Sandbox";
      }
    });
  </script>
</body>
</html>`;
}
