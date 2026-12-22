import { getPlanLimits, isLimitExceeded, isPlaygroundTenant, normalizePlan, STRIPE_ENTERPRISE_URL, STRIPE_PRO_URL } from "./plans";
import { Hono } from "hono";

type AgentBindings = {
  DB: D1Database;
  CACHE?: KVNamespace;
};

type AgentVariables = {
  tenant: { id: string; name: string; email: string; plan: string };
};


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

export { renderAgentLandingPage } from "./agents_landing";
