import { getPlanLimits, isLimitExceeded, isPlaygroundTenant, normalizePlan, STRIPE_ENTERPRISE_URL, STRIPE_PRO_URL } from "./plans";
import { Hono } from "hono";

type AgentBindings = {
  DB: D1Database;
  CACHE?: KVNamespace;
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

// 0. 公开交互沙盒初始化（严格隔离在 ten_playground，带 KV 限流）
agentRoutes.post("/playground/init", async (c) => {
  const ip = c.req.header("CF-Connecting-IP") || "anon";
  if (c.env.CACHE) {
    const rlKey = `pg_rl:${ip}`;
    const count = Number((await c.env.CACHE.get(rlKey)) || "0");
    if (count >= 30) {
      return c.json({ ok: false, error: "PLAYGROUND_RATE_LIMITED", message: "Too many sandbox resets. Try again in an hour." }, 429);
    }
    await c.env.CACHE.put(rlKey, String(count + 1), { expirationTtl: 3600 });
  }

  await c.env.DB.prepare(
    `INSERT OR IGNORE INTO tenants (id, name, email, api_key_hash, signing_public_key, signing_private_key)
     VALUES ('ten_playground', 'Public Playground', 'playground@aiptv.io', 'disabled_playground_hash', 'playground_pub', 'playground_priv')`
  ).run();

  const agentId = `agt_demo_${crypto.randomUUID().slice(0, 6)}`;
  const rawToken = `agt_demo_${crypto.randomUUID().replace(/-/g, "").slice(0, 24)}`;
  const tokenHash = await sha256Hex(rawToken);
  const allowedScopes = ["pdf:parse", "search:web"];

  await c.env.DB.prepare(
    `INSERT INTO agent_credentials (id, tenant_id, agent_name, agent_token_hash, allowed_scopes, status, call_limit, spending_limit_cents, payment_protocol)
     VALUES (?, 'ten_playground', ?, ?, ?, 'active', 8, 10, 'x402')`
  ).bind(agentId, `sandbox-${agentId.slice(-6)}`, tokenHash, JSON.stringify(allowedScopes)).run();

  return c.json({
    ok: true,
    sandbox: true,
    agent_id: agentId,
    agent_token: rawToken,
    allowed_scopes: allowedScopes,
    call_limit: 8,
    spending_limit_cents: 10,
    payment_protocol: "x402",
  });
});

// 0b. 沙盒模拟充值（仅限 ten_playground 临时凭证）
agentRoutes.post("/playground/topup", async (c) => {
  const auth = c.req.header("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return c.json({ ok: false, error: "MISSING_AGENT_TOKEN" }, 401);
  const tokenHash = await sha256Hex(auth.slice(7).trim());
  const agent = await c.env.DB.prepare(
    `SELECT * FROM agent_credentials WHERE agent_token_hash = ? AND tenant_id = 'ten_playground'`
  ).bind(tokenHash).first<any>();
  if (!agent) return c.json({ ok: false, error: "SANDBOX_AGENT_NOT_FOUND" }, 404);
  if (agent.status === "revoked") return c.json({ ok: false, error: "AGENT_REVOKED" }, 403);

  const newCap = Math.min(100, agent.spending_limit_cents + 10);
  const newCalls = Math.min(50, (agent.call_limit || 8) + 5);
  await c.env.DB.prepare(
    `UPDATE agent_credentials SET spending_limit_cents = ?, call_limit = ?, updated_at = ? WHERE id = ?`
  ).bind(newCap, newCalls, Math.floor(Date.now() / 1000), agent.id).run();

  return c.json({
    ok: true,
    sandbox: true,
    agent_id: agent.id,
    added_cents: 10,
    spending_limit_cents: newCap,
    remaining_cents: Math.max(0, newCap - agent.spending_used_cents),
    remaining_calls: Math.max(0, newCalls - agent.calls_used),
    settlement_protocol: agent.payment_protocol,
  });
});

// 0c. 沙盒模拟急停熔断（仅限 ten_playground 临时凭证）
agentRoutes.post("/playground/revoke", async (c) => {
  const auth = c.req.header("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return c.json({ ok: false, error: "MISSING_AGENT_TOKEN" }, 401);
  const tokenHash = await sha256Hex(auth.slice(7).trim());
  const agent = await c.env.DB.prepare(
    `SELECT id FROM agent_credentials WHERE agent_token_hash = ? AND tenant_id = 'ten_playground'`
  ).bind(tokenHash).first<any>();
  if (!agent) return c.json({ ok: false, error: "SANDBOX_AGENT_NOT_FOUND" }, 404);

  await c.env.DB.prepare(
    `UPDATE agent_credentials SET status = 'revoked', updated_at = ? WHERE id = ?`
  ).bind(Math.floor(Date.now() / 1000), agent.id).run();

  return c.json({ ok: true, sandbox: true, agent_id: agent.id, status: "revoked", kill_switch: "ENGAGED" });
});

// 1. 签发 AI Agent 身份凭证与消费护栏（商户调用）
agentRoutes.post("/credentials", requireTenantAuth, async (c) => {
  const tenant = c.get("tenant");
  if (!isPlaygroundTenant(tenant.id)) {
    const _tPlanRow = await c.env.DB.prepare(`SELECT plan FROM tenants WHERE id = ?`).bind(tenant.id).first<{ plan: string }>();
    const _planKey = normalizePlan(_tPlanRow?.plan);
    const _limit = getPlanLimits(_planKey).agents_credentials;
    const _aCnt = await c.env.DB.prepare(`SELECT COUNT(*) AS cnt FROM agent_credentials WHERE tenant_id = ?`).bind(tenant.id).first<{ cnt: number }>();
    if (isLimitExceeded(_aCnt?.cnt || 0, _limit)) {
      return c.json({
        ok: false,
        error: "PLAN_AGENT_LIMIT",
        plan: _planKey,
        limit: _limit,
        message: `Your ${_planKey.toUpperCase()} plan allows up to ${_limit} AI Agent credentials. Upgrade to expand capacity.`,
        upgrade_url: _planKey === "pro" ? STRIPE_ENTERPRISE_URL : STRIPE_PRO_URL,
      }, 402);
    }
  }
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

// 3. 给 Agent 充值额度 / 调整限额 / 暂停或恢复（商户调用）
agentRoutes.post("/credentials/:id/topup", requireTenantAuth, async (c) => {
  const tenant = c.get("tenant");
  const agentId = c.req.param("id");
  const body = await c.req.json<{ add_cents?: number; add_calls?: number; status?: string }>();

  const rawAddCents = Number(body.add_cents ?? 0);
  const addCents = Number.isFinite(rawAddCents) ? Math.max(0, Math.floor(rawAddCents)) : 0;
  const rawAddCalls = Number(body.add_calls ?? 0);
  const addCalls = Number.isFinite(rawAddCalls) ? Math.max(0, Math.floor(rawAddCalls)) : 0;
  const nextStatus = body.status && ["active", "suspended", "revoked"].includes(body.status) ? body.status : null;
  const nowTs = Math.floor(Date.now() / 1000);

  const upd = await c.env.DB.prepare(
    `UPDATE agent_credentials
     SET spending_limit_cents = spending_limit_cents + ?,
         call_limit = CASE
           WHEN ? > 0 AND call_limit IS NULL THEN ?
           WHEN ? > 0 THEN call_limit + ?
           ELSE call_limit
         END,
         status = COALESCE(?, status),
         updated_at = ?
     WHERE id = ? AND tenant_id = ?`
  ).bind(addCents, addCalls, addCalls, addCalls, addCalls, nextStatus, nowTs, agentId, tenant.id).run();

  if (!upd.meta.changes) return c.json({ ok: false, error: "AGENT_NOT_FOUND" }, 404);

  const existing = await c.env.DB.prepare(
    `SELECT * FROM agent_credentials WHERE id = ? AND tenant_id = ?`
  ).bind(agentId, tenant.id).first<any>();
  const newSpendingLimit = existing.spending_limit_cents;
  const newCallLimit = existing.call_limit;
  const newStatus = existing.status;

  return c.json({
    ok: true,
    agent_id: agentId,
    status: newStatus,
    spending_limit_cents: newSpendingLimit,
    remaining_cents: Math.max(0, newSpendingLimit - existing.spending_used_cents),
    call_limit: newCallLimit,
  });
});

// 4. 急停开关（Kill Switch）：秒级吊销失控 Agent 凭证（商户调用）
agentRoutes.post("/credentials/:id/revoke", requireTenantAuth, async (c) => {
  const tenant = c.get("tenant");
  const agentId = c.req.param("id");
  const res = await c.env.DB.prepare(
    `UPDATE agent_credentials SET status = 'revoked', updated_at = ? WHERE id = ? AND tenant_id = ?`
  ).bind(Math.floor(Date.now() / 1000), agentId, tenant.id).run();

  if (!res.meta.changes) return c.json({ ok: false, error: "AGENT_NOT_FOUND" }, 404);
  return c.json({ ok: true, agent_id: agentId, status: "revoked" });
});

// 5. 查看 Agent 调用与消费审计日志（商户调用）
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

// 6. 核心运行时鉴权 + 消费护栏 + 实时计量（API 网关或 Agent 运行时调用）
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
      const remCents = Math.max(0, agent.spending_limit_cents - agent.spending_used_cents);
      const remCalls = agent.call_limit === null ? null : Math.max(0, agent.call_limit - agent.calls_used);
      if (dup.decision === "allowed") {
        return c.json({
          allowed: true,
          idempotent_replay: true,
          agent_id: agent.id,
          scope,
          charged_cents: dup.cost_cents,
          remaining_cents: remCents,
          remaining_calls: remCalls,
        }, 200);
      }
      if (dup.decision === "denied_scope") {
        return c.json({
          allowed: false,
          idempotent_replay: true,
          error: "SCOPE_FORBIDDEN",
          agent_id: agent.id,
          scope,
          charged_cents: 0,
          remaining_cents: remCents,
          remaining_calls: remCalls,
        }, 403);
      }
      c.header("X-Payment-Required", "true");
      c.header("X-Payment-Protocol", String(agent.payment_protocol));
      c.header("X-Remaining-Cents", String(remCents));
      return c.json({
        allowed: false,
        idempotent_replay: true,
        error: "GUARDRAIL_LIMIT_EXCEEDED",
        payment_required: true,
        payment_protocol: agent.payment_protocol,
        agent_id: agent.id,
        scope,
        charged_cents: 0,
        remaining_cents: remCents,
        remaining_calls: remCalls,
      }, 402);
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
    const remCents = Math.max(0, agent.spending_limit_cents - agent.spending_used_cents);
    const remCalls = agent.call_limit === null ? null : Math.max(0, agent.call_limit - agent.calls_used);
    await c.env.DB.prepare(
      `INSERT INTO agent_usage_logs (id, tenant_id, agent_id, scope, cost_cents, units, decision, request_id, metadata)
       VALUES (?, ?, ?, ?, ?, ?, 'denied_limit', ?, ?)`
    ).bind(`log_${crypto.randomUUID().slice(0, 8)}`, agent.tenant_id, agent.id, scope, costCents, units, requestId, JSON.stringify(body.metadata || {})).run();

    c.header("X-Payment-Required", "true");
    c.header("X-Payment-Protocol", String(agent.payment_protocol));
    c.header("X-Remaining-Cents", String(remCents));

    return c.json({
      allowed: false,
      error: "GUARDRAIL_LIMIT_EXCEEDED",
      payment_required: true,
      payment_protocol: agent.payment_protocol,
      remaining_cents: remCents,
      remaining_calls: remCalls,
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
// agents.aiptv.io 正式产品官网（完整生命周期沙盒 + 审计流水 + 对比表）
// ==========================================
export function renderAgentLandingPage(): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Agent Commerce Infrastructure — Identity, Spending Guardrails &amp; HTTP 402 Metering</title>
  <meta name="description" content="Edge-native identity, scoped authorization, atomic cent-level spending limits, instant kill switches, and HTTP 402 usage metering for autonomous AI Agents calling paid APIs." />
  <style>
    :root {
      --bg: #060812;
      --surface: #0f1424;
      --surface-2: #161d33;
      --border: rgba(148, 163, 184, 0.16);
      --border-strong: rgba(168, 85, 247, 0.42);
      --text: #f8fafc;
      --muted: #94a3b8;
      --accent: #8b5cf6;
      --accent-hover: #7c3aed;
      --green: #10b981;
      --amber: #f59e0b;
      --red: #ef4444;
    }
    * { box-sizing: border-box; }
    html { scroll-behavior: smooth; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif;
      background:
        radial-gradient(960px 520px at 50% -140px, rgba(139, 92, 246, 0.24), transparent 68%),
        radial-gradient(640px 380px at 88% 12%, rgba(59, 130, 246, 0.12), transparent 60%),
        var(--bg);
      color: var(--text);
      line-height: 1.6;
      -webkit-font-smoothing: antialiased;
    }
    a { color: inherit; text-decoration: none; }
    code {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 0.9em;
      background: rgba(148, 163, 184, 0.12);
      padding: 2px 6px;
      border-radius: 5px;
      color: #e2e8f0;
    }
    .container { max-width: 1080px; margin: 0 auto; padding: 0 24px; }

    /* Navbar */
    .nav {
      position: sticky;
      top: 0;
      z-index: 50;
      backdrop-filter: blur(12px);
      background: rgba(6, 8, 18, 0.82);
      border-bottom: 1px solid var(--border);
    }
    .nav-inner { display: flex; align-items: center; justify-content: space-between; height: 64px; gap: 16px; }
    .brand { display: flex; align-items: center; gap: 10px; font-weight: 700; font-size: 15.5px; letter-spacing: -0.02em; }
    .brand-dot {
      width: 27px; height: 27px; border-radius: 7px;
      background: linear-gradient(135deg, #8b5cf6, #3b82f6);
      display: inline-flex; align-items: center; justify-content: center;
      font-size: 12px; font-weight: 800; color: #fff;
    }
    .nav-links { display: flex; gap: 22px; font-size: 14px; color: var(--muted); }
    .nav-links a:hover { color: var(--text); }
    .nav-actions { display: flex; gap: 10px; align-items: center; }

    /* Buttons */
    .btn {
      display: inline-flex; align-items: center; justify-content: center; gap: 8px;
      padding: 10px 18px; border-radius: 9px; font-size: 14px; font-weight: 600;
      border: 1px solid transparent; cursor: pointer; transition: all 0.15s ease;
    }
    .btn:disabled { opacity: 0.42; cursor: not-allowed; transform: none !important; }
    .btn-primary { background: var(--accent); color: #fff; box-shadow: 0 6px 22px rgba(139, 92, 246, 0.34); }
    .btn-primary:hover:not(:disabled) { background: var(--accent-hover); transform: translateY(-1px); }
    .btn-secondary { background: var(--surface-2); color: var(--text); border-color: rgba(148, 163, 184, 0.3); }
    .btn-secondary:hover:not(:disabled) { background: #1f2a47; border-color: rgba(148, 163, 184, 0.45); }
    .btn-success { background: rgba(16, 185, 129, 0.14); color: #6ee7b7; border-color: rgba(16, 185, 129, 0.38); }
    .btn-success:hover:not(:disabled) { background: rgba(16, 185, 129, 0.24); }
    .btn-danger { background: rgba(239, 68, 68, 0.14); color: #fca5a5; border-color: rgba(239, 68, 68, 0.35); }
    .btn-danger:hover:not(:disabled) { background: rgba(239, 68, 68, 0.24); }
    .btn-sm { padding: 8px 13px; font-size: 13px; }
    .btn-lg { padding: 13px 24px; font-size: 15px; }

    /* Hero */
    .hero { padding: 80px 0 56px; text-align: center; }
    .pill {
      display: inline-flex; align-items: center; gap: 8px;
      padding: 6px 14px; border-radius: 999px;
      background: rgba(139, 92, 246, 0.14);
      border: 1px solid rgba(168, 85, 247, 0.38);
      color: #ddd6fe; font-size: 13px; font-weight: 500; margin-bottom: 22px;
    }
    .dot-live {
      width: 7px; height: 7px; border-radius: 50%; background: var(--green);
      box-shadow: 0 0 0 4px rgba(16, 185, 129, 0.22);
    }
    h1 {
      font-size: clamp(32px, 5vw, 56px); line-height: 1.08; letter-spacing: -0.03em;
      margin: 0 auto 20px; max-width: 840px;
      background: linear-gradient(180deg, #ffffff 32%, #c4b5fd 100%);
      -webkit-background-clip: text; -webkit-text-fill-color: transparent;
    }
    .hero-sub { font-size: clamp(16px, 2vw, 18.5px); color: var(--muted); max-width: 690px; margin: 0 auto 30px; }
    .hero-cta { display: flex; flex-wrap: wrap; justify-content: center; gap: 14px; margin-bottom: 26px; }
    .eco-bar {
      display: flex; flex-wrap: wrap; justify-content: center; gap: 10px;
      margin: 0 auto 44px; max-width: 760px;
    }
    .eco-chip {
      font-size: 12px; color: #cbd5e1; background: rgba(255, 255, 255, 0.04);
      border: 1px solid var(--border); padding: 4px 11px; border-radius: 99px;
    }

    /* Interactive Playground */
    .playground {
      max-width: 920px;
      margin: 0 auto;
      background: #0a0e1b;
      border: 1px solid var(--border-strong);
      border-radius: 16px;
      overflow: hidden;
      text-align: left;
      box-shadow: 0 26px 65px rgba(0, 0, 0, 0.55);
    }
    .pg-top {
      display: flex; align-items: center; justify-content: space-between;
      flex-wrap: wrap; gap: 12px;
      padding: 14px 20px;
      background: #12182c;
      border-bottom: 1px solid var(--border);
    }
    .pg-title { font-size: 13.5px; font-weight: 700; display: flex; align-items: center; gap: 8px; }
    .pg-meta { display: flex; align-items: center; gap: 10px; font-size: 12.5px; }
    .status-badge {
      padding: 3px 10px; border-radius: 99px; font-weight: 600; font-size: 12px;
      background: rgba(148, 163, 184, 0.14); color: #cbd5e1;
    }
    .status-ok { background: rgba(16, 185, 129, 0.18); color: #34d399; }
    .status-warn { background: rgba(245, 158, 11, 0.18); color: #fcd34d; }
    .status-err { background: rgba(239, 68, 68, 0.18); color: #fca5a5; }
    .pg-body { padding: 20px; }
    .pg-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 18px; }
    .budget-panel {
      background: #0f1526; border: 1px solid var(--border); border-radius: 10px;
      padding: 13px 16px; margin-bottom: 16px;
    }
    .budget-row { display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 8px; gap: 10px; flex-wrap: wrap; }
    .bar-track { height: 8px; background: rgba(148, 163, 184, 0.16); border-radius: 99px; overflow: hidden; }
    .bar-fill {
      height: 100%; width: 100%;
      background: linear-gradient(90deg, #8b5cf6, #10b981);
      transition: width 0.25s ease, background 0.25s ease;
    }
    .pg-out {
      margin: 0; padding: 16px; border-radius: 10px;
      background: #060912; border: 1px solid var(--border);
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 12.5px; line-height: 1.6; color: #cbd5e1;
      white-space: pre-wrap; word-break: break-word;
      overflow-x: auto; min-height: 150px;
    }
    .audit-strip {
      margin-top: 14px;
      background: #0d1222;
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 10px 14px;
    }
    .audit-head {
      font-size: 11.5px; text-transform: uppercase; letter-spacing: 0.06em;
      color: var(--muted); font-weight: 700; margin-bottom: 6px;
    }
    .audit-list {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 12px; color: #94a3b8;
      display: flex; flex-direction: column; gap: 4px;
    }
    .audit-item { display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; }

    /* Sections */
    section { padding: 72px 0; border-top: 1px solid var(--border); }
    .section-head { text-align: center; max-width: 680px; margin: 0 auto 42px; }
    .eyebrow {
      text-transform: uppercase; letter-spacing: 0.08em; font-size: 12px;
      font-weight: 700; color: #a78bfa; margin-bottom: 10px;
    }
    h2 { font-size: clamp(26px, 3.6vw, 38px); line-height: 1.18; letter-spacing: -0.025em; margin: 0 0 12px; }
    .section-sub { color: var(--muted); margin: 0; font-size: 16px; }

    /* Architecture & Code */
    .arch-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; margin-bottom: 30px; }
    .arch-card { background: var(--surface); border: 1px solid var(--border); border-radius: 14px; padding: 22px; }
    .arch-step { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: #c4b5fd; margin-bottom: 8px; }
    .arch-card h3 { margin: 0 0 8px; font-size: 17px; }
    .arch-card p { margin: 0; color: var(--muted); font-size: 14px; }

    .code-shell {
      background: #090d18; border: 1px solid var(--border); border-radius: 14px; overflow: hidden; text-align: left;
    }
    .code-header {
      display: flex; align-items: center; justify-content: space-between;
      padding: 10px 14px; background: #12182b; border-bottom: 1px solid var(--border); gap: 10px; flex-wrap: wrap;
    }
    .code-tabs { display: flex; gap: 6px; flex-wrap: wrap; }
    .tab-btn {
      background: transparent; color: var(--muted); border: 1px solid transparent;
      padding: 6px 12px; border-radius: 7px; font-size: 13px; font-weight: 500; cursor: pointer;
    }
    .tab-btn.active { background: rgba(139, 92, 246, 0.18); border-color: rgba(168, 85, 247, 0.45); color: #ddd6fe; }
    .code-body {
      margin: 0; padding: 20px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 13px; line-height: 1.62; color: #cbd5e1; white-space: pre-wrap; word-break: break-word; overflow-x: auto;
    }

    /* Comparison Table */
    .table-wrap {
      overflow-x: auto;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 14px;
    }
    table { width: 100%; border-collapse: collapse; font-size: 14px; text-align: left; }
    th, td { padding: 15px 18px; border-bottom: 1px solid var(--border); }
    th { color: var(--muted); font-weight: 600; background: rgba(255, 255, 255, 0.02); }
    tr:last-child td { border-bottom: none; }
    .col-highlight { background: rgba(139, 92, 246, 0.1); color: #fff; font-weight: 600; }

    /* Feature Grid & Pricing */
    .grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; }
    .grid-3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 20px; }
    .card { background: var(--surface); border: 1px solid var(--border); border-radius: 14px; padding: 26px; }
    .card h3 { margin: 0 0 8px; font-size: 18px; }
    .card p { margin: 0; color: var(--muted); font-size: 14.5px; }

    .price-card {
      background: var(--surface); border: 1px solid var(--border); border-radius: 16px;
      padding: 28px; display: flex; flex-direction: column; position: relative;
    }
    .price-card.featured {
      background: linear-gradient(180deg, rgba(139, 92, 246, 0.16), rgba(15, 20, 36, 0.98) 48%);
      border-color: rgba(168, 85, 247, 0.6);
      box-shadow: 0 20px 50px rgba(124, 58, 237, 0.2);
    }
    .ribbon {
      position: absolute; top: -12px; right: 18px; background: var(--accent); color: #fff;
      font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em;
      padding: 4px 10px; border-radius: 99px;
    }
    .price-tier { font-size: 15px; font-weight: 600; color: #c4b5fd; margin-bottom: 10px; }
    .price-num { font-size: 40px; font-weight: 800; letter-spacing: -0.03em; line-height: 1; }
    .price-unit { font-size: 14px; color: var(--muted); font-weight: 500; }
    .price-desc { font-size: 14px; color: var(--muted); margin: 12px 0 20px; min-height: 44px; }
    .feat-list { list-style: none; padding: 0; margin: 0 0 26px; flex: 1; }
    .feat-list li { font-size: 14px; color: #cbd5e1; padding: 6px 0; display: flex; gap: 9px; }
    .check { color: var(--green); font-weight: 700; }

    /* FAQ & Waitlist */
    .faq-list { max-width: 760px; margin: 0 auto; display: flex; flex-direction: column; gap: 12px; }
    details { background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 18px 20px; }
    summary { cursor: pointer; font-weight: 600; font-size: 15.5px; list-style: none; display: flex; justify-content: space-between; align-items: center; }
    summary::-webkit-details-marker { display: none; }
    summary::after { content: "+"; color: var(--muted); font-size: 20px; font-weight: 400; }
    details[open] summary::after { content: "-"; }
    details p { margin: 12px 0 0; color: var(--muted); font-size: 14.5px; }

    .cta-box {
      max-width: 740px; margin: 0 auto; background: var(--surface);
      border: 1px solid var(--border-strong); border-radius: 16px; padding: 34px; text-align: center;
    }
    .wl-form { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 20px; }
    .wl-form input, .wl-form select {
      flex: 1; min-width: 210px; padding: 13px 14px; border-radius: 9px;
      border: 1px solid rgba(148, 163, 184, 0.3); background: var(--bg); color: var(--text); font-size: 14.5px;
    }
    #msg { margin-top: 12px; font-size: 14px; min-height: 20px; }

    footer { border-top: 1px solid var(--border); padding: 34px 0 46px; color: var(--muted); font-size: 13.5px; }
    .foot-inner { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 14px; }
    .foot-links { display: flex; gap: 20px; flex-wrap: wrap; }
    .foot-links a:hover { color: var(--text); }

    @media (max-width: 860px) {
      .nav-links { display: none; }
      .arch-grid, .grid-2, .grid-3 { grid-template-columns: 1fr; }
      .hero { padding: 54px 0 42px; }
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
        <a href="#playground">Live Sandbox</a>
        <a href="#architecture">API Docs</a>
        <a href="#compare">Compare</a>
        <a href="#pricing">Pricing</a>
        <a href="${KEYS_URL}">License API</a>
      </nav>
      <div class="nav-actions">
        <a href="#early" class="btn btn-secondary btn-sm">Free Key</a>
        <a href="${STRIPE_FOUNDING_URL}" target="_blank" rel="noopener" class="btn btn-primary btn-sm">Founding $99</a>
      </div>
    </div>
  </header>

  <main>
    <div class="container hero">
      <div class="pill">
        <span class="dot-live"></span>
        <span>Live on Cloudflare Edge &middot; Atomic D1 Spending Guardrails + HTTP 402 + Kill Switch</span>
      </div>
      <h1>Authorization, Spending Limits &amp; Metering for AI Agents.</h1>
      <p class="hero-sub">
        Stop handing raw API keys or uncapped credit cards to LLM loops. Issue scoped per-agent credentials with cent-level spending caps, idempotent metering, instant kill switches, and HTTP 402 payment triggers.
      </p>
      <div class="hero-cta">
        <a href="#playground" class="btn btn-primary btn-lg">Try Live Guardrail Sandbox &darr;</a>
        <a href="${STRIPE_FOUNDING_URL}" target="_blank" rel="noopener" class="btn btn-secondary btn-lg">Lock $99 Founding Bundle</a>
      </div>
      <div class="eco-bar">
        <span class="eco-chip">MCP Tool Servers</span>
        <span class="eco-chip">OpenAI / Claude Agents</span>
        <span class="eco-chip">Stripe Billing Ready</span>
        <span class="eco-chip">Coinbase &amp; x402 Protocol</span>
        <span class="eco-chip">0% Transaction Cut</span>
      </div>

      <div id="playground" class="playground">
        <div class="pg-top">
          <div class="pg-title">
            <span class="dot-live"></span>
            <span>Live Edge Guardrail Playground</span>
            <span style="font-weight:400;color:var(--muted);">(Real API Calls to agents.aiptv.io)</span>
          </div>
          <div class="pg-meta">
            <span id="pg-latency" style="color:#94a3b8;">-- ms</span>
            <span id="pg-status" class="status-badge">Step 1: Issue Sandbox Agent</span>
          </div>
        </div>
        <div class="pg-body">
          <div class="pg-actions">
            <button type="button" id="btn-pg-init" class="btn btn-primary btn-sm" onclick="pgInit()">1. Issue 10&cent; Agent</button>
            <button type="button" id="btn-pg-spend" class="btn btn-secondary btn-sm" onclick="pgSpend()" disabled>2. Spend 6&cent; (pdf:parse)</button>
            <button type="button" id="btn-pg-replay" class="btn btn-secondary btn-sm" onclick="pgReplay()" disabled>3. Retry req_id (0&cent;)</button>
            <button type="button" id="btn-pg-scope" class="btn btn-secondary btn-sm" onclick="pgScope()" disabled>4. Bad Scope (403)</button>
            <button type="button" id="btn-pg-cap" class="btn btn-danger btn-sm" onclick="pgOverBudget()" disabled>5. Over Cap (402)</button>
            <button type="button" id="btn-pg-topup" class="btn btn-success btn-sm" onclick="pgTopup()" disabled>6. Top-Up +10&cent;</button>
            <button type="button" id="btn-pg-kill" class="btn btn-danger btn-sm" onclick="pgRevoke()" disabled>7. Kill Switch</button>
          </div>

          <div class="budget-panel">
            <div class="budget-row">
              <span id="pg-agent-label" style="color:#cbd5e1;font-weight:600;">No active sandbox agent yet</span>
              <span id="pg-budget-text" style="color:#94a3b8;">Cap: 10&cent; &middot; Allowed Scopes: pdf:parse, search:web</span>
            </div>
            <div class="bar-track">
              <div id="pg-bar-fill" class="bar-fill" style="width:100%;"></div>
            </div>
          </div>

          <pre id="pg-output" class="pg-out">// Click "1. Issue 10c Agent" above to mint a real temporary credential on Cloudflare D1.
// Test the full lifecycle: atomic spend -> idempotent retry -> 403 scope block -> 402 over-cap -> +10c top-up -> Kill Switch.</pre>

          <div class="audit-strip">
            <div class="audit-head">Live Edge Audit Trail (Last 5 Events)</div>
            <div id="pg-audit" class="audit-list">
              <div class="audit-item"><span>Waiting for first sandbox request...</span><span>--</span></div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <section id="architecture">
      <div class="container">
        <div class="section-head">
          <div class="eyebrow">How It Works</div>
          <h2>Drop-in commerce guardrails in 3 steps</h2>
          <p class="section-sub">Sit directly in front of your paid APIs, MCP tools, or internal LLM workflows with sub-50ms edge enforcement.</p>
        </div>

        <div class="arch-grid">
          <div class="arch-card">
            <div class="arch-step">01 &middot; Identity &amp; Scopes</div>
            <h3>Mint Scoped Agent Keys</h3>
            <p>Issue per-agent <code>agt_live_</code> tokens restricted to exact scopes like <code>pdf:parse</code> or <code>search:*</code> with hard call and cent limits.</p>
          </div>
          <div class="arch-card">
            <div class="arch-step">02 &middot; Atomic Guardrails</div>
            <h3>Authorize Before Execution</h3>
            <p>One POST to <code>/v1/agents/authorize</code> verifies scope, deduplicates <code>request_id</code>, and deducts budget atomically in D1.</p>
          </div>
          <div class="arch-card">
            <div class="arch-step">03 &middot; 402 &amp; Payment Bridge</div>
            <h3>Trigger Auto Top-Up</h3>
            <p>When budget hits zero, receive HTTP <code>402</code> with <code>X-Payment-Protocol</code> headers to prompt Stripe, Coinbase, or x402 settlement.</p>
          </div>
        </div>

        <div class="code-shell">
          <div class="code-header">
            <div class="code-tabs">
              <button type="button" class="tab-btn active" onclick="showTab('issue', this)">1. Issue Credential</button>
              <button type="button" class="tab-btn" onclick="showTab('auth', this)">2. Authorize &amp; Meter</button>
              <button type="button" class="tab-btn" onclick="showTab('kill', this)">3. Top-Up &amp; Kill Switch</button>
              <button type="button" class="tab-btn" onclick="showTab('mcp', this)">4. MCP / Node Guard</button>
            </div>
            <a href="${GITHUB_URL}" target="_blank" rel="noopener" style="font-size:12px;color:#c4b5fd;">Inspect Code on GitHub &nearr;</a>
          </div>
          <pre id="code-display" class="code-body"></pre>
        </div>
      </div>
    </section>

    <section id="compare">
      <div class="container">
        <div class="section-head">
          <div class="eyebrow">Why Edge Guardrails</div>
          <h2>Built for external paid APIs &amp; MCP tool calls</h2>
          <p class="section-sub">LLM token caps do not stop an agent from burning thousands of dollars on third-party APIs or data tools.</p>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Capability</th>
                <th>LLM Provider Spend Caps</th>
                <th>Raw Stripe / Crypto Keys</th>
                <th class="col-highlight">Agent Commerce (Edge)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>Protects External Paid APIs / MCP</strong></td>
                <td>No (tokens only)</td>
                <td>No per-call guardrails</td>
                <td class="col-highlight">Yes (Any Tool / Endpoint)</td>
              </tr>
              <tr>
                <td><strong>Atomic Cent-Level Concurrency Cap</strong></td>
                <td>Delayed (minutes)</td>
                <td>Risk of race conditions</td>
                <td class="col-highlight">Atomic D1 SQL Enforcement</td>
              </tr>
              <tr>
                <td><strong>Idempotent Retry Protection</strong></td>
                <td>Not applicable</td>
                <td>DIY ledger required</td>
                <td class="col-highlight">Built-in via request_id</td>
              </tr>
              <tr>
                <td><strong>HTTP 402 + Multi-Protocol Ready</strong></td>
                <td>No</td>
                <td>Single vendor lock-in</td>
                <td class="col-highlight">Stripe, Coinbase &amp; x402</td>
              </tr>
              <tr>
                <td><strong>Instant Kill Switch &amp; Audit Log</strong></td>
                <td>Account-wide only</td>
                <td>Manual key rotation</td>
                <td class="col-highlight">1-Call Per-Agent Revoke</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <section id="pricing">
      <div class="container">
        <div class="section-head">
          <div class="eyebrow">Flat Infrastructure Pricing</div>
          <h2>Keep 100% of your agent API revenue</h2>
          <p class="section-sub">Start free in the sandbox, or grab the $99 Founding Deal to unlock both <strong>keys.aiptv.io</strong> and <strong>agents.aiptv.io</strong> for 2 full years.</p>
        </div>
        <div class="grid-3">
          <div class="price-card">
            <div class="price-tier">Developer Sandbox</div>
            <div><span class="price-num">$0</span> <span class="price-unit">/ month</span></div>
            <p class="price-desc">Prototype scoped agent keys, HTTP 402 flows, and MCP middleware with zero commitment.</p>
            <ul class="feat-list">
              <li><span class="check">&#10003;</span> Up to 25 active agent credentials</li>
              <li><span class="check">&#10003;</span> 10,000 metered authorizations / mo</li>
              <li><span class="check">&#10003;</span> Atomic spending &amp; call guardrails</li>
              <li><span class="check">&#10003;</span> Instant kill switch &amp; audit logs</li>
            </ul>
            <a href="#early" class="btn btn-secondary">Request Free Sandbox</a>
          </div>

          <div class="price-card featured">
            <div class="ribbon">2-in-1 Founding Bundle</div>
            <div class="price-tier">Founding Deal (2 Years)</div>
            <div><span class="price-num">$99</span> <span class="price-unit">one-time</span></div>
            <p class="price-desc">Unlocks 2 years of Indie access across BOTH Agent Commerce &amp; Universal Licensing.</p>
            <ul class="feat-list">
              <li><span class="check">&#10003;</span> Up to 500 active agents + 2,000 license keys</li>
              <li><span class="check">&#10003;</span> 500,000 edge authorizations / mo</li>
              <li><span class="check">&#10003;</span> 0% revenue cut (BYO Stripe / x402 / Crypto)</li>
              <li><span class="check">&#10003;</span> Auto Email &amp; Telegram operational alerts</li>
              <li><span class="check">&#10003;</span> Direct founder onboarding &amp; integration help</li>
            </ul>
            <a href="${STRIPE_FOUNDING_URL}" target="_blank" rel="noopener" class="btn btn-primary">Claim $99 Founding Bundle &rarr;</a>
          </div>

          <div class="price-card">
            <div class="price-tier">Scale API</div>
            <div><span class="price-num">$49</span> <span class="price-unit">/ month</span></div>
            <p class="price-desc">For AI platforms and paid MCP tool providers running high-frequency agent traffic.</p>
            <ul class="feat-list">
              <li><span class="check">&#10003;</span> Up to 10,000 active agent credentials</li>
              <li><span class="check">&#10003;</span> 5,000,000 edge authorizations / mo</li>
              <li><span class="check">&#10003;</span> Custom domain (guard.yourdomain.com)</li>
              <li><span class="check">&#10003;</span> Priority SLA &amp; custom webhook relays</li>
            </ul>
            <a href="#early" class="btn btn-secondary">Contact for Scale</a>
          </div>
        </div>
      </div>
    </section>

    <section id="faq">
      <div class="container">
        <div class="section-head">
          <div class="eyebrow">FAQ</div>
          <h2>Questions from AI builders</h2>
        </div>
        <div class="faq-list">
          <details open>
            <summary>How is this different from OpenAI or Anthropic token spend limits?</summary>
            <p>Model providers only cap LLM inference tokens. Agent Commerce guards what your agents spend on <em>external paid APIs, data enrichment, PDF parsers, browser automation, and MCP tools</em> — enforcing per-agent scope isolation and exact cent-level budgets across any downstream service.</p>
          </details>
          <details>
            <summary>What happens when an agent receives HTTP 402 Payment Required?</summary>
            <p>The response returns <code>allowed: false</code>, <code>payment_required: true</code>, and standard headers (<code>X-Payment-Required</code>, <code>X-Payment-Protocol</code>, <code>X-Remaining-Cents</code>). Your orchestrator can pause the agent, prompt a human approval, trigger a Stripe top-up webhook, or settle via an x402 wallet and call <code>/topup</code>.</p>
          </details>
          <details>
            <summary>Do you custody funds or take a percentage cut?</summary>
            <p>Never. We operate purely as the edge authorization, guardrail, and usage ledger. Connect Stripe, Coinbase, or x402 directly to your own accounts and keep 100% of your revenue.</p>
          </details>
          <details>
            <summary>Can I immediately stop a malfunctioning agent in production?</summary>
            <p>Yes. Calling <code>POST /v1/agents/credentials/:id/revoke</code> sets the credential to <code>revoked</code> immediately in D1 so the very next tool call is rejected with HTTP 403 — test button 7 in the sandbox above to see it live.</p>
          </details>
        </div>
      </div>
    </section>

    <section id="early">
      <div class="container">
        <div class="cta-box">
          <div class="eyebrow">Get Your Production Key</div>
          <h2 style="margin-bottom:10px;">Start guarding your AI agents today</h2>
          <p class="section-sub">Leave your email to get a free tenant API key and MCP integration template, or lock in the $99 Founding Bundle above.</p>
          <form id="ag-wl" class="wl-form">
            <input type="email" id="ag-email" required placeholder="builder@yourdomain.com" />
            <select id="ag-proto">
              <option value="agent_mcp">Monetizing Paid MCP / API Tools</option>
              <option value="agent_stripe">Agent Billing via Stripe</option>
              <option value="agent_x402">x402 / Crypto Agent Micropayments</option>
              <option value="agent_internal">Internal Agent Budget Guardrails</option>
            </select>
            <button type="submit" id="ag-btn" class="btn btn-primary">Get Sandbox Key</button>
          </form>
          <div id="msg"></div>
        </div>
      </div>
    </section>
  </main>

  <footer>
    <div class="container foot-inner">
      <div>&copy; 2026 AIPTV.io &middot; Agent Commerce Infrastructure on Cloudflare Edge</div>
      <div class="foot-links">
        <a href="${HUB_URL}">aiptv.io</a>
        <a href="${KEYS_URL}">keys.aiptv.io</a>
        <a href="${GITHUB_URL}" target="_blank" rel="noopener">GitHub</a>
        <a href="mailto:licenses@aiptv.io">licenses@aiptv.io</a>
      </div>
    </div>
  </footer>

  <script>
    var pgState = {
      token: null,
      agentId: null,
      capCents: 10,
      remCents: 10,
      remCalls: 8,
      lastReqId: null,
      revoked: false,
      logs: []
    };

    function escHtml(v) {
      return String(v == null ? "" : v)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    }

    function pushAudit(action, httpCode, ms, detail) {
      var ts = new Date().toLocaleTimeString();
      pgState.logs.unshift({ ts: ts, action: action, code: httpCode, ms: ms, detail: detail });
      if (pgState.logs.length > 5) pgState.logs.pop();
      var el = document.getElementById("pg-audit");
      el.innerHTML = pgState.logs.map(function (item) {
        var color = item.code === 200 ? "#34d399" : (item.code === 402 ? "#fca5a5" : "#fcd34d");
        return '<div class="audit-item">'
          + '<span>[' + escHtml(item.ts) + '] <strong style="color:' + color + '">HTTP ' + escHtml(item.code) + '</strong> ' + escHtml(item.action) + '</span>'
          + '<span>' + escHtml(item.detail) + ' &middot; ' + escHtml(item.ms) + ' ms</span>'
          + '</div>';
      }).join("");
    }

    function setPgUi(statusText, statusClass, latencyMs, payloadObj, httpCode) {
      var st = document.getElementById("pg-status");
      st.textContent = statusText;
      st.className = "status-badge " + statusClass;
      if (latencyMs !== null) {
        document.getElementById("pg-latency").textContent = latencyMs + " ms (Edge)";
      }
      var pct = pgState.revoked ? 0 : Math.max(0, Math.min(100, (pgState.remCents / pgState.capCents) * 100));
      var bar = document.getElementById("pg-bar-fill");
      bar.style.width = pct + "%";
      bar.style.background = pgState.revoked || pct <= 20 ? "#ef4444" : (pct <= 50 ? "#f59e0b" : "linear-gradient(90deg, #8b5cf6, #10b981)");

      if (pgState.agentId) {
        document.getElementById("pg-agent-label").textContent =
          "Agent: " + pgState.agentId + (pgState.revoked ? " [REVOKED]" : " (Protocol: x402)");
        document.getElementById("pg-budget-text").textContent =
          "Remaining: " + pgState.remCents + "c / " + pgState.capCents + "c  |  Calls Left: " + pgState.remCalls;
      }
      var prefix = httpCode ? ("// HTTP " + httpCode + "\\n") : "";
      document.getElementById("pg-output").textContent = prefix + JSON.stringify(payloadObj, null, 2);
    }

    function setPlaygroundButtons(enabled) {
      document.getElementById("btn-pg-spend").disabled = !enabled;
      document.getElementById("btn-pg-scope").disabled = !enabled;
      document.getElementById("btn-pg-cap").disabled = !enabled;
      document.getElementById("btn-pg-topup").disabled = !enabled;
      document.getElementById("btn-pg-kill").disabled = !enabled;
      document.getElementById("btn-pg-replay").disabled = !(enabled && pgState.lastReqId);
    }

    async function pgInit() {
      var btn = document.getElementById("btn-pg-init");
      btn.disabled = true;
      btn.textContent = "Minting...";
      var t0 = performance.now();
      try {
        var res = await fetch("/v1/agents/playground/init", { method: "POST" });
        var data = await res.json();
        var ms = Math.round(performance.now() - t0);
        if (data.ok) {
          pgState.token = data.agent_token;
          pgState.agentId = data.agent_id;
          pgState.capCents = data.spending_limit_cents;
          pgState.remCents = data.spending_limit_cents;
          pgState.remCalls = data.call_limit;
          pgState.lastReqId = null;
          pgState.revoked = false;
          pgState.logs = [];
          setPlaygroundButtons(true);
          pushAudit("Mint Sandbox Agent", res.status, ms, "Cap 10c");
          setPgUi("200 OK - Sandbox Ready", "status-ok", ms, data, res.status);
        } else {
          setPgUi("HTTP " + res.status, "status-err", ms, data, res.status);
        }
      } catch (e) {
        setPgUi("Network Error", "status-err", null, { error: String(e) }, 0);
      } finally {
        btn.disabled = false;
        btn.textContent = "Reset 10c Agent";
      }
    }

    async function callAuthorize(scope, costCents, reqId, labelOk, auditName) {
      if (!pgState.token) return;
      var t0 = performance.now();
      try {
        var res = await fetch("/v1/agents/authorize", {
          method: "POST",
          headers: {
            "Authorization": "Bearer " + pgState.token,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            scope: scope,
            cost_cents: costCents,
            request_id: reqId
          })
        });
        var data = await res.json();
        var ms = Math.round(performance.now() - t0);
        if (typeof data.remaining_cents === "number") pgState.remCents = data.remaining_cents;
        if (typeof data.remaining_calls === "number") pgState.remCalls = data.remaining_calls;
        var cls = res.status === 200 ? "status-ok" : (res.status === 402 ? "status-err" : "status-warn");
        var txt = res.status === 200 ? labelOk : (res.status === 402 ? "402 Payment Required (Blocked)" : ("403 " + (data.error || "Forbidden")));
        setPlaygroundButtons(true);
        pushAudit(auditName, res.status, ms, data.idempotent_replay ? "0c replay" : (res.status === 200 ? ("-" + costCents + "c") : (data.error || "blocked")));
        setPgUi(txt, cls, ms, data, res.status);
      } catch (e) {
        setPgUi("Network Error", "status-err", null, { error: String(e) }, 0);
      }
    }

    function pgSpend() {
      pgState.lastReqId = "req_" + Date.now();
      callAuthorize("pdf:parse", 6, pgState.lastReqId, "200 Allowed (-6c)", "Authorize pdf:parse");
    }

    function pgReplay() {
      if (!pgState.lastReqId) return;
      callAuthorize("pdf:parse", 6, pgState.lastReqId, "200 Idempotent Replay (0c)", "Idempotent Replay");
    }

    function pgScope() {
      callAuthorize("admin:delete", 1, "req_scope_" + Date.now(), "200 Allowed", "Scope admin:delete");
    }

    function pgOverBudget() {
      callAuthorize("pdf:parse", 6, "req_cap_" + Date.now(), "200 Allowed", "Over-Cap Spend 6c");
    }

    async function pgTopup() {
      if (!pgState.token) return;
      var t0 = performance.now();
      try {
        var res = await fetch("/v1/agents/playground/topup", {
          method: "POST",
          headers: { "Authorization": "Bearer " + pgState.token }
        });
        var data = await res.json();
        var ms = Math.round(performance.now() - t0);
        if (data.ok) {
          pgState.capCents = data.spending_limit_cents;
          pgState.remCents = data.remaining_cents;
          pgState.remCalls = data.remaining_calls;
          pushAudit("Top-Up (+10c x402)", res.status, ms, "Bal " + pgState.remCents + "c");
          setPgUi("200 Topped Up (+10c)", "status-ok", ms, data, res.status);
        } else {
          pushAudit("Top-Up Failed", res.status, ms, data.error || "blocked");
          setPgUi("HTTP " + res.status + " " + (data.error || ""), "status-err", ms, data, res.status);
        }
      } catch (e) {
        setPgUi("Network Error", "status-err", null, { error: String(e) }, 0);
      }
    }

    async function pgRevoke() {
      if (!pgState.token) return;
      var t0 = performance.now();
      try {
        var res = await fetch("/v1/agents/playground/revoke", {
          method: "POST",
          headers: { "Authorization": "Bearer " + pgState.token }
        });
        var data = await res.json();
        var ms = Math.round(performance.now() - t0);
        if (data.ok) {
          pgState.revoked = true;
          pushAudit("Kill Switch Engaged", res.status, ms, "status=revoked");
          setPgUi("Kill Switch Engaged (Revoked)", "status-err", ms, data, res.status);
        }
      } catch (e) {
        setPgUi("Network Error", "status-err", null, { error: String(e) }, 0);
      }
    }

    var SNIPPETS = {
      issue: [
        "curl -X POST ${API_BASE}/v1/agents/credentials \\\\",
        "  -H 'Authorization: Bearer YOUR_TENANT_API_KEY' \\\\",
        "  -H 'Content-Type: application/json' \\\\",
        "  -d '{",
        '    "agent_name": "procurement-bot-01",',
        '    "allowed_scopes": ["pdf:parse", "search:*"],',
        '    "call_limit": 500,',
        '    "spending_limit_cents": 2500,',
        '    "payment_protocol": "x402"',
        "  }'"
      ].join("\\n"),
      auth: [
        "// Gate paid API or MCP tool calls in <50ms",
        "const res = await fetch('${API_BASE}/v1/agents/authorize', {",
        "  method: 'POST',",
        "  headers: {",
        "    'Authorization': 'Bearer agt_live_...',",
        "    'Content-Type': 'application/json'",
        "  },",
        "  body: JSON.stringify({",
        "    scope: 'pdf:parse',",
        "    cost_cents: 5,",
        "    request_id: 'req_20261220_001'",
        "  })",
        "});",
        "// 200 OK -> { allowed: true, remaining_cents: 2495 }",
        "// 402 Payment Required -> X-Payment-Required: true"
      ].join("\\n"),
      kill: [
        "# Top up an agent after Stripe / x402 settlement",
        "curl -X POST ${API_BASE}/v1/agents/credentials/agt_6451796b/topup \\\\",
        "  -H 'Authorization: Bearer YOUR_TENANT_API_KEY' \\\\",
        "  -H 'Content-Type: application/json' \\\\",
        "  -d '{\\"add_cents\\": 5000, \\"add_calls\\": 1000}'",
        "",
        "# Emergency Kill Switch: revoke a runaway agent instantly",
        "curl -X POST ${API_BASE}/v1/agents/credentials/agt_6451796b/revoke \\\\",
        "  -H 'Authorization: Bearer YOUR_TENANT_API_KEY'"
      ].join("\\n"),
      mcp: [
        "// Reusable guard middleware for MCP Tool / Paid API handlers",
        "async function guardToolCall(agentToken, scope, costCents, reqId) {",
        "  const res = await fetch('${API_BASE}/v1/agents/authorize', {",
        "    method: 'POST',",
        "    headers: { Authorization: 'Bearer ' + agentToken, 'Content-Type': 'application/json' },",
        "    body: JSON.stringify({ scope, cost_cents: costCents, request_id: reqId })",
        "  });",
        "  const data = await res.json();",
        "  if (res.status === 402) throw new Error('TOPUP_REQUIRED:' + data.payment_protocol);",
        "  if (!res.ok) throw new Error('AGENT_DENIED:' + data.error);",
        "  return data;",
        "}"
      ].join("\\n")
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
        btn.textContent = "Get Sandbox Key";
      }
    });
  </script>
</body>
</html>`;
}
