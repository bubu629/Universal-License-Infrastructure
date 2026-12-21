import { Hono } from "hono";

type MacHubBindings = {
  DB: D1Database;
  CACHE?: KVNamespace;
};

type MacHubVariables = {
  tenant: { id: string; name: string; email: string; plan: string };
};

const HUB_URL = "https://aiptv.io";
const KEYS_URL = "https://keys.aiptv.io";
const AGENTS_URL = "https://agents.aiptv.io";
const MACHUB_URL = "https://machub.aiptv.io";
const STRIPE_FOUNDING_URL = "https://buy.stripe.com/5kQ28r8U10vSdyy2qFdwc0G";
const GITHUB_URL = "https://github.com/bubu629/Universal-License-Infrastructure";

const PLAYGROUND_TENANT_ID = "ten_machub_playground";
const PLAYGROUND_EMAIL = "machub-playground@aiptv.io";
const PLAYGROUND_API_KEY = "mch_sandbox_public_operator_key_2026";
const CONTROL_TIMEOUT_SEC = 180;

async function sha256Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function requireTenantAuth(c: any, next: any) {
  const auth = c.req.header("Authorization") || "";
  if (!auth.startsWith("Bearer ")) {
    return c.json({ ok: false, error: "MISSING_BEARER_TOKEN" }, 401);
  }
  const keyHash = await sha256Hex(auth.slice(7).trim());
  const tenant = await c.env.DB.prepare(
    `SELECT id, name, email, plan FROM tenants WHERE api_key_hash = ?`
  ).bind(keyHash).first();
  if (!tenant) {
    return c.json({ ok: false, error: "INVALID_API_KEY" }, 401);
  }
  c.set("tenant", tenant);
  await next();
}

export const machubRoutes = new Hono<{ Bindings: MacHubBindings; Variables: MacHubVariables }>();

// 0. 在线沙盒初始化（用于 machub.aiptv.io 页面直接体验真实 D1 流程）
machubRoutes.post("/playground/init", async (c) => {
  const apiKeyHash = await sha256Hex(PLAYGROUND_API_KEY);
  await c.env.DB.prepare(
    `INSERT OR IGNORE INTO tenants (id, name, email, api_key_hash, signing_public_key, signing_private_key, plan)
     VALUES (?, 'MacHub Sandbox Operator', ?, ?, 'machub_sandbox_pub', 'machub_sandbox_priv', 'pro')`
  ).bind(PLAYGROUND_TENANT_ID, PLAYGROUND_EMAIL, apiKeyHash).run();

  const clusterId = `cls_pg_${crypto.randomUUID().slice(0, 8)}`;
  await c.env.DB.prepare(
    `INSERT INTO machub_clusters (id, tenant_id, name, region, status)
     VALUES (?, ?, 'machub-sandbox-rack', 'ca-east-sudbury', 'pending_control')`
  ).bind(clusterId, PLAYGROUND_TENANT_ID).run();

  return c.json({
    ok: true,
    sandbox: true,
    cluster_id: clusterId,
    status: "pending_control",
    demo_api_key: PLAYGROUND_API_KEY,
    requires_control_mac_mini: true,
  });
});

// 仅限沙盒租户：模拟管理员主机心跳超时，用于验证 423 CONTROL_HOST_OFFLINE
machubRoutes.post("/playground/simulate-offline", async (c) => {
  const body = await c.req.json<{ cluster_id?: string }>().catch(() => ({} as { cluster_id?: string }));
  const clusterId = (body.cluster_id || "").trim();
  if (!clusterId) return c.json({ ok: false, error: "cluster_id is required" }, 400);

  const staleTime = Math.floor(Date.now() / 1000) - (CONTROL_TIMEOUT_SEC + 120);
  const res = await c.env.DB.prepare(
    `UPDATE machub_nodes SET status = 'offline', last_heartbeat_at = ?
     WHERE cluster_id = ? AND tenant_id = ? AND role = 'control'`
  ).bind(staleTime, clusterId, PLAYGROUND_TENANT_ID).run();

  return c.json({ ok: true, simulated_offline: Boolean(res.meta.changes), last_heartbeat_at: staleTime });
});

// 1. 创建机群（初始状态 pending_control，必须先注册管理员 Mac mini）
machubRoutes.post("/clusters", requireTenantAuth, async (c) => {
  const tenant = c.get("tenant");
  const body = await c.req.json<{ name?: string; region?: string }>().catch(() => ({} as { name?: string; region?: string }));
  const name = (body.name || "").trim();
  if (!name) return c.json({ ok: false, error: "name is required" }, 400);

  const id = `cls_${crypto.randomUUID().slice(0, 8)}`;
  await c.env.DB.prepare(
    `INSERT INTO machub_clusters (id, tenant_id, name, region, status) VALUES (?, ?, ?, ?, 'pending_control')`
  ).bind(id, tenant.id, name, (body.region || "ca-east-sudbury").trim()).run();

  return c.json({ ok: true, cluster_id: id, status: "pending_control", requires_control_mac_mini: true });
});

// 2. 注册 Mac mini 节点（worker 节点强校验已存在 control 主机）
machubRoutes.post("/nodes/register", requireTenantAuth, async (c) => {
  const tenant = c.get("tenant");
  const body = await c.req.json<{
    cluster_id?: string;
    role?: "control" | "worker";
    hostname?: string;
    serial_number?: string;
    chip_model?: string;
    ram_gb?: number;
    storage_gb?: number;
    tailscale_ip?: string;
  }>().catch(() => ({} as any));

  const clusterId = (body.cluster_id || "").trim();
  const role = body.role === "control" ? "control" : "worker";
  const hostname = (body.hostname || "").trim();
  if (!clusterId || !hostname) {
    return c.json({ ok: false, error: "cluster_id and hostname are required" }, 400);
  }

  const cluster = await c.env.DB.prepare(
    `SELECT * FROM machub_clusters WHERE id = ? AND tenant_id = ?`
  ).bind(clusterId, tenant.id).first<any>();
  if (!cluster) return c.json({ ok: false, error: "CLUSTER_NOT_FOUND" }, 404);

  if (role === "worker") {
    const ctrl = await c.env.DB.prepare(
      `SELECT id, status, last_heartbeat_at FROM machub_nodes WHERE cluster_id = ? AND role = 'control' LIMIT 1`
    ).bind(clusterId).first<any>();
    if (!ctrl) {
      return c.json({
        ok: false,
        error: "CONTROL_HOST_REQUIRED",
        message: "You must register a dedicated Mac mini control host (role: 'control') before onboarding worker nodes.",
      }, 412);
    }
  }

  const nodeId = `mac_${crypto.randomUUID().slice(0, 8)}`;
  const rawAgentToken = `mch_${role}_${crypto.randomUUID().replace(/-/g, "")}`;
  const tokenHash = await sha256Hex(rawAgentToken);

  await c.env.DB.prepare(
    `INSERT INTO machub_nodes (id, cluster_id, tenant_id, role, hostname, serial_number, chip_model, ram_gb, storage_gb, tailscale_ip, agent_token_hash, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`
  ).bind(
    nodeId,
    clusterId,
    tenant.id,
    role,
    hostname,
    body.serial_number || null,
    body.chip_model || "Apple M4",
    Number(body.ram_gb) || 16,
    Number(body.storage_gb) || 512,
    body.tailscale_ip || null,
    tokenHash
  ).run();

  if (role === "control") {
    await c.env.DB.prepare(
      `UPDATE machub_clusters SET control_host_id = ?, status = 'active', updated_at = ? WHERE id = ?`
    ).bind(nodeId, Math.floor(Date.now() / 1000), clusterId).run();
  }

  return c.json({
    ok: true,
    node_id: nodeId,
    cluster_id: clusterId,
    role,
    agent_token: rawAgentToken,
    note: "Install the Mac mini agent with agent_token; it is shown only once.",
  });
});

// 3. 节点心跳上报（管理员主机同时拉取 queued 指令队列）
machubRoutes.post("/nodes/heartbeat", async (c) => {
  const auth = c.req.header("Authorization") || "";
  if (!auth.startsWith("Bearer ")) {
    return c.json({ ok: false, error: "MISSING_AGENT_TOKEN" }, 401);
  }
  const tokenHash = await sha256Hex(auth.slice(7).trim());
  const node = await c.env.DB.prepare(
    `SELECT * FROM machub_nodes WHERE agent_token_hash = ?`
  ).bind(tokenHash).first<any>();
  if (!node) return c.json({ ok: false, error: "INVALID_AGENT_TOKEN" }, 401);

  const body = await c.req.json<{ load_1m?: number; tailscale_ip?: string }>().catch(() => ({} as { load_1m?: number; tailscale_ip?: string }));
  const now = Math.floor(Date.now() / 1000);

  await c.env.DB.prepare(
    `UPDATE machub_nodes SET status = 'online', load_1m = ?, tailscale_ip = COALESCE(?, tailscale_ip), last_heartbeat_at = ? WHERE id = ?`
  ).bind(Number(body.load_1m) || 0, body.tailscale_ip || null, now, node.id).run();

  let queuedCommands: any[] = [];
  if (node.role === "control") {
    const cmds = await c.env.DB.prepare(
      `SELECT id, target_node_id, action, payload, created_at FROM machub_commands
       WHERE control_node_id = ? AND status = 'queued' ORDER BY created_at ASC LIMIT 20`
    ).bind(node.id).all();
    queuedCommands = cmds.results || [];
  }

  return c.json({
    ok: true,
    node_id: node.id,
    role: node.role,
    server_time: now,
    commands: queuedCommands,
  });
});

// 4. 管理员主机回传指令执行结果（回执后同步更新租约状态）
machubRoutes.post("/commands/:id/ack", async (c) => {
  const auth = c.req.header("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return c.json({ ok: false, error: "MISSING_AGENT_TOKEN" }, 401);
  const tokenHash = await sha256Hex(auth.slice(7).trim());
  const node = await c.env.DB.prepare(
    `SELECT id, role FROM machub_nodes WHERE agent_token_hash = ?`
  ).bind(tokenHash).first<any>();
  if (!node || node.role !== "control") return c.json({ ok: false, error: "CONTROL_AGENT_ONLY" }, 403);

  const cmdId = c.req.param("id");
  const cmd = await c.env.DB.prepare(
    `SELECT * FROM machub_commands WHERE id = ? AND control_node_id = ?`
  ).bind(cmdId, node.id).first<any>();
  if (!cmd) return c.json({ ok: false, error: "COMMAND_NOT_FOUND" }, 404);

  const body = await c.req.json<{
    status?: "completed" | "failed";
    result?: Record<string, any>;
    remote_endpoint?: string;
  }>().catch(() => ({} as any));

  const finalStatus = body.status === "failed" ? "failed" : "completed";
  const now = Math.floor(Date.now() / 1000);

  await c.env.DB.prepare(
    `UPDATE machub_commands SET status = ?, result = ?, completed_at = ? WHERE id = ?`
  ).bind(finalStatus, JSON.stringify(body.result || {}), now, cmdId).run();

  if (finalStatus === "completed") {
    let payload: any = {};
    try { payload = JSON.parse(cmd.payload || "{}"); } catch {}
    if (cmd.action === "provision_lease" && payload.lease_id) {
      await c.env.DB.prepare(
        `UPDATE machub_leases SET status = 'active', remote_endpoint = COALESCE(?, remote_endpoint), updated_at = ? WHERE id = ?`
      ).bind(body.remote_endpoint || null, now, payload.lease_id).run();
    } else if (cmd.action === "reclaim_lease" && payload.lease_id) {
      await c.env.DB.prepare(
        `UPDATE machub_leases SET status = 'reclaimed', updated_at = ? WHERE id = ?`
      ).bind(now, payload.lease_id).run();
    }
  }

  return c.json({ ok: true, command_id: cmdId, status: finalStatus });
});

// 5. 机群总览（含管理员主机在线判定、工作节点、租约与指令队列）
machubRoutes.get("/clusters/:id/fleet", requireTenantAuth, async (c) => {
  const tenant = c.get("tenant");
  const clusterId = c.req.param("id");
  const cluster = await c.env.DB.prepare(
    `SELECT * FROM machub_clusters WHERE id = ? AND tenant_id = ?`
  ).bind(clusterId, tenant.id).first<any>();
  if (!cluster) return c.json({ ok: false, error: "CLUSTER_NOT_FOUND" }, 404);

  const [nodes, leases, commands] = await Promise.all([
    c.env.DB.prepare(
      `SELECT id, role, hostname, chip_model, ram_gb, storage_gb, tailscale_ip, status, load_1m, last_heartbeat_at
       FROM machub_nodes WHERE cluster_id = ? ORDER BY role ASC, created_at ASC`
    ).bind(clusterId).all<any>(),
    c.env.DB.prepare(
      `SELECT id, node_id, customer_email, plan_tier, remote_endpoint, status, expires_at, created_at
       FROM machub_leases WHERE cluster_id = ? ORDER BY created_at DESC LIMIT 20`
    ).bind(clusterId).all<any>(),
    c.env.DB.prepare(
      `SELECT id, target_node_id, action, status, created_at, completed_at
       FROM machub_commands WHERE cluster_id = ? ORDER BY created_at DESC LIMIT 20`
    ).bind(clusterId).all<any>(),
  ]);

  const now = Math.floor(Date.now() / 1000);
  const ctrl = (nodes.results || []).find((n: any) => n.role === "control");
  const controlOnline = Boolean(ctrl && ctrl.last_heartbeat_at && now - ctrl.last_heartbeat_at <= CONTROL_TIMEOUT_SEC);

  return c.json({
    ok: true,
    cluster,
    control_host_online: controlOnline,
    nodes: nodes.results || [],
    leases: leases.results || [],
    commands: commands.results || [],
  });
});

// 6. 分配远程租赁席位（强校验管理员主机在线，并下发 provision_lease 指令）
machubRoutes.post("/leases", requireTenantAuth, async (c) => {
  const tenant = c.get("tenant");
  const body = await c.req.json<{
    cluster_id?: string;
    node_id?: string;
    customer_email?: string;
    plan_tier?: string;
    duration_days?: number;
  }>().catch(() => ({} as any));

  if (!body.cluster_id || !body.node_id || !body.customer_email) {
    return c.json({ ok: false, error: "cluster_id, node_id, and customer_email are required" }, 400);
  }

  const cluster = await c.env.DB.prepare(
    `SELECT * FROM machub_clusters WHERE id = ? AND tenant_id = ?`
  ).bind(body.cluster_id, tenant.id).first<any>();
  if (!cluster) return c.json({ ok: false, error: "CLUSTER_NOT_FOUND" }, 404);

  const now = Math.floor(Date.now() / 1000);
  const ctrl = await c.env.DB.prepare(
    `SELECT id, last_heartbeat_at FROM machub_nodes WHERE cluster_id = ? AND role = 'control' LIMIT 1`
  ).bind(body.cluster_id).first<any>();
  if (!ctrl || !ctrl.last_heartbeat_at || now - ctrl.last_heartbeat_at > CONTROL_TIMEOUT_SEC) {
    return c.json({
      ok: false,
      error: "CONTROL_HOST_OFFLINE",
      message: "Control Mac mini must send a heartbeat within 180s to provision or modify leases.",
    }, 423);
  }

  const worker = await c.env.DB.prepare(
    `SELECT id, role FROM machub_nodes WHERE id = ? AND cluster_id = ?`
  ).bind(body.node_id, body.cluster_id).first<any>();
  if (!worker || worker.role !== "worker") {
    return c.json({ ok: false, error: "WORKER_NODE_NOT_FOUND" }, 404);
  }

  const existingLease = await c.env.DB.prepare(
    `SELECT id FROM machub_leases WHERE node_id = ? AND status IN ('provisioning', 'active') LIMIT 1`
  ).bind(body.node_id).first<any>();
  if (existingLease) {
    return c.json({ ok: false, error: "NODE_ALREADY_LEASED", active_lease_id: existingLease.id }, 409);
  }

  const leaseId = `lse_${crypto.randomUUID().slice(0, 8)}`;
  const cmdId = `cmd_${crypto.randomUUID().slice(0, 8)}`;
  const expiresAt = now + Math.max(1, Number(body.duration_days) || 30) * 86400;

  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO machub_leases (id, cluster_id, node_id, customer_email, plan_tier, status, expires_at)
       VALUES (?, ?, ?, ?, ?, 'provisioning', ?)`
    ).bind(leaseId, body.cluster_id, body.node_id, body.customer_email.trim().toLowerCase(), body.plan_tier || "monthly", expiresAt),
    c.env.DB.prepare(
      `INSERT INTO machub_commands (id, cluster_id, control_node_id, target_node_id, action, payload)
       VALUES (?, ?, ?, ?, 'provision_lease', ?)`
    ).bind(cmdId, body.cluster_id, ctrl.id, body.node_id, JSON.stringify({ lease_id: leaseId, customer_email: body.customer_email })),
  ]);

  return c.json({
    ok: true,
    lease_id: leaseId,
    command_id: cmdId,
    status: "provisioning",
    dispatched_via_control_host: ctrl.id,
    expires_at: expiresAt,
  });
});

// 7. 回收租约（通过管理员主机执行重置/断开）
machubRoutes.post("/leases/:id/reclaim", requireTenantAuth, async (c) => {
  const tenant = c.get("tenant");
  const leaseId = c.req.param("id");
  const lease = await c.env.DB.prepare(
    `SELECT l.*, c.control_host_id FROM machub_leases l
     JOIN machub_clusters c ON c.id = l.cluster_id
     WHERE l.id = ? AND c.tenant_id = ?`
  ).bind(leaseId, tenant.id).first<any>();
  if (!lease) return c.json({ ok: false, error: "LEASE_NOT_FOUND" }, 404);
  if (!lease.control_host_id) return c.json({ ok: false, error: "CONTROL_HOST_REQUIRED" }, 412);

  const cmdId = `cmd_${crypto.randomUUID().slice(0, 8)}`;
  const now = Math.floor(Date.now() / 1000);
  await c.env.DB.batch([
    c.env.DB.prepare(`UPDATE machub_leases SET status = 'reclaiming', updated_at = ? WHERE id = ?`).bind(now, leaseId),
    c.env.DB.prepare(
      `INSERT INTO machub_commands (id, cluster_id, control_node_id, target_node_id, action, payload)
       VALUES (?, ?, ?, ?, 'reclaim_lease', ?)`
    ).bind(cmdId, lease.cluster_id, lease.control_host_id, lease.node_id, JSON.stringify({ lease_id: leaseId })),
  ]);

  return c.json({ ok: true, lease_id: leaseId, command_id: cmdId, status: "reclaiming" });
});

export function renderMacHubPage(): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>MacHub Fleet Control — Multi-Mac mini Orchestration on AIPTV.io</title>
  <meta name="description" content="Edge control plane for Mac mini rental & hosting providers. Requires a dedicated Mac mini control host to orchestrate worker fleets, leases, and recovery." />
  <style>
    :root {
      --bg: #060912; --surface: #0e1526; --surface-2: #162038;
      --border: rgba(148,163,184,0.16); --text: #f8fafc; --muted: #94a3b8;
      --accent: #3b82f6; --green: #10b981; --amber: #f59e0b; --red: #ef4444;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif;
      background: radial-gradient(900px 460px at 50% -120px, rgba(59,130,246,0.22), transparent 68%), var(--bg);
      color: var(--text); line-height: 1.6;
    }
    a { color: inherit; text-decoration: none; }
    code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; background: rgba(148,163,184,0.12); padding: 2px 6px; border-radius: 5px; font-size: 0.9em; }
    .container { max-width: 1080px; margin: 0 auto; padding: 0 24px; }
    .nav { position: sticky; top: 0; z-index: 20; backdrop-filter: blur(12px); background: rgba(6,9,18,0.84); border-bottom: 1px solid var(--border); }
    .nav-inner { display: flex; align-items: center; justify-content: space-between; height: 64px; gap: 16px; }
    .brand { font-weight: 700; display: flex; align-items: center; gap: 10px; }
    .mark { width: 28px; height: 28px; border-radius: 8px; background: linear-gradient(135deg,#3b82f6,#10b981); display: inline-flex; align-items: center; justify-content: center; font-weight: 800; font-size: 12px; color: #fff; }
    .nav-links { display: flex; gap: 20px; font-size: 14px; color: var(--muted); }
    .nav-links a:hover { color: var(--text); }
    .btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; padding: 10px 16px; border-radius: 9px; font-weight: 600; font-size: 13.5px; border: 1px solid transparent; cursor: pointer; transition: opacity 0.15s, border-color 0.15s; }
    .btn:disabled { opacity: 0.45; cursor: not-allowed; }
    .btn-primary { background: var(--accent); color: #fff; }
    .btn-secondary { background: var(--surface-2); color: var(--text); border-color: rgba(148,163,184,0.28); }
    .btn-danger { background: rgba(239,68,68,0.14); color: #fca5a5; border-color: rgba(239,68,68,0.4); }
    .btn-green { background: rgba(16,185,129,0.14); color: #6ee7b7; border-color: rgba(16,185,129,0.4); }
    .hero { padding: 64px 0 36px; text-align: center; }
    .pill { display: inline-flex; align-items: center; gap: 8px; padding: 6px 14px; border-radius: 99px; background: rgba(245,158,11,0.12); border: 1px solid rgba(245,158,11,0.35); color: #fcd34d; font-size: 13px; margin-bottom: 18px; }
    h1 { font-size: clamp(30px,4.8vw,50px); line-height: 1.12; letter-spacing: -0.03em; margin: 0 auto 16px; max-width: 840px; }
    .sub { color: var(--muted); max-width: 720px; margin: 0 auto 26px; font-size: 17px; }
    .playground { margin: 28px auto 0; background: var(--surface); border: 1px solid rgba(59,130,246,0.32); border-radius: 16px; padding: 22px; text-align: left; }
    .pg-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; padding-bottom: 14px; border-bottom: 1px solid var(--border); }
    .pg-title { font-weight: 700; font-size: 15px; display: flex; align-items: center; gap: 8px; }
    .dot { width: 9px; height: 9px; border-radius: 50%; background: var(--green); display: inline-block; }
    .badge { padding: 4px 10px; border-radius: 99px; font-size: 12px; font-weight: 600; background: rgba(148,163,184,0.14); color: var(--muted); }
    .badge-ok { background: rgba(16,185,129,0.16); color: #34d399; }
    .badge-warn { background: rgba(245,158,11,0.16); color: #fbbf24; }
    .badge-err { background: rgba(239,68,68,0.16); color: #f87171; }
    .pg-actions { display: flex; flex-wrap: wrap; gap: 10px; margin: 16px 0; }
    .pg-meta { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 10px; font-size: 13px; color: var(--muted); background: #0a0f1d; border: 1px solid var(--border); border-radius: 10px; padding: 10px 14px; margin-bottom: 12px; }
    .pg-out { margin: 0; background: #070b14; border: 1px solid var(--border); border-radius: 10px; padding: 14px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12.5px; color: #cbd5e1; white-space: pre-wrap; max-height: 300px; overflow: auto; }
    .grid-3 { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 18px; margin-top: 34px; }
    .card { background: var(--surface); border: 1px solid var(--border); border-radius: 14px; padding: 22px; text-align: left; }
    .card h3 { margin: 0 0 8px; font-size: 17px; }
    .card p { margin: 0; color: var(--muted); font-size: 14px; }
    .box { margin-top: 32px; background: #0a0f1d; border: 1px solid var(--border); border-radius: 14px; padding: 22px; text-align: left; }
    pre { margin: 12px 0 0; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12.5px; color: #cbd5e1; white-space: pre-wrap; }
    footer { margin-top: 64px; border-top: 1px solid var(--border); padding: 28px 0; color: var(--muted); font-size: 13.5px; }
    @media (max-width: 820px) { .nav-links { display: none; } .grid-3 { grid-template-columns: 1fr; } }
  </style>
</head>
<body>
  <header class="nav">
    <div class="container nav-inner">
      <a href="${HUB_URL}" class="brand"><span class="mark">M</span><span>MacHub Fleet · AIPTV.io</span></a>
      <nav class="nav-links">
        <a href="${HUB_URL}">Hub</a>
        <a href="${KEYS_URL}">keys.aiptv.io</a>
        <a href="${AGENTS_URL}">agents.aiptv.io</a>
        <a href="${GITHUB_URL}" target="_blank" rel="noopener">GitHub</a>
      </nav>
      <a href="${STRIPE_FOUNDING_URL}" target="_blank" rel="noopener" class="btn btn-primary">Founding $99</a>
    </div>
  </header>

  <main class="container">
    <div class="hero">
      <div class="pill">Control Host Required · Built for Mac mini Rental & Hosting Operators</div>
      <h1>Multi-Mac mini Fleet Orchestration for Rental Providers.</h1>
      <p class="sub">
        Built for providers like <code>machub.co</code>. Every operator must dedicate <strong>one Mac mini as a Control Host</strong> inside their rack or LAN to coordinate worker nodes, lease provisioning, heartbeats, and automated recovery.
      </p>

      <div class="playground" id="sandbox">
        <div class="pg-head">
          <div class="pg-title"><span class="dot"></span><span>Live MacHub Control Host Guard Playground</span><span style="color:var(--muted);font-weight:400;font-size:13px;">(Real D1 API on machub.aiptv.io)</span></div>
          <div style="display:flex;align-items:center;gap:10px;">
            <span id="pg-lat" style="font-size:12.5px;color:var(--muted);">-- ms</span>
            <span id="pg-badge" class="badge">Ready</span>
          </div>
        </div>

        <div class="pg-actions">
          <button type="button" class="btn btn-primary" id="b-init" onclick="mhInit()">1. New Sandbox Cluster</button>
          <button type="button" class="btn btn-danger" id="b-412" onclick="mhAddWorker('mac-m4-worker-01')" disabled>2. Add Worker First (412 Blocked)</button>
          <button type="button" class="btn btn-green" id="b-ctrl" onclick="mhRegisterControl()" disabled>3. Bind Control Mac mini</button>
          <button type="button" class="btn btn-secondary" id="b-hb" onclick="mhControlHeartbeat()" disabled>4. Control Heartbeat (Online)</button>
          <button type="button" class="btn btn-secondary" id="b-wrk" onclick="mhAddWorker('mac-m4-worker-01')" disabled>5. Onboard M4 Worker</button>
          <button type="button" class="btn btn-secondary" id="b-lease" onclick="mhProvisionLease()" disabled>6. Provision Lease</button>
          <button type="button" class="btn btn-danger" id="b-off" onclick="mhSimulateOffline()" disabled>7. Control Offline (423 Guard)</button>
        </div>

        <div class="pg-meta">
          <span id="pg-cluster">Cluster: Not initialized</span>
          <span id="pg-ctrl">Control Host: None (Worker onboarding locked)</span>
        </div>

        <pre class="pg-out" id="pg-out">// Click "1. New Sandbox Cluster" to test real Control Host enforcement against Cloudflare D1.</pre>
      </div>

      <div class="grid-3">
        <div class="card">
          <h3>1. Mandatory Control Mac mini</h3>
          <p>Worker nodes are rejected with <code>412 CONTROL_HOST_REQUIRED</code> until a dedicated <code>role: "control"</code> Mac mini is bound to the cluster.</p>
        </div>
        <div class="card">
          <h3>2. Zero Inbound Rack Exposure</h3>
          <p>The Control Mac mini pulls queued commands (<code>provision_lease</code>, <code>reclaim_lease</code>) over outbound HTTPS and executes LAN SSH/MDM tasks locally.</p>
        </div>
        <div class="card">
          <h3>3. Heartbeat Lease Safety</h3>
          <p>If the Control Mac mini goes silent for more than 180 seconds, new leases are blocked with <code>423 CONTROL_HOST_OFFLINE</code> to prevent orphaned machines.</p>
        </div>
      </div>

      <div class="box">
        <div style="font-weight:700;font-size:13px;color:#93c5fd;">CONTROL HOST BOOTSTRAP COMMANDS</div>
        <pre># 1. Create a rack cluster
curl -X POST ${MACHUB_URL}/v1/machub/clusters -H "Authorization: Bearer YOUR_TENANT_KEY" -H "Content-Type: application/json" -d '{"name":"sudbury-rack-01","region":"ca-east-sudbury"}'

# 2. Register your mandatory Control Mac mini (unlocks worker nodes)
curl -X POST ${MACHUB_URL}/v1/machub/nodes/register -H "Authorization: Bearer YOUR_TENANT_KEY" -H "Content-Type: application/json" -d '{"cluster_id":"cls_xxx","role":"control","hostname":"mac-ctrl-01","chip_model":"Apple M4"}'

# 3. Start the lightweight daemon on your Control Mac mini
MACHUB_AGENT_TOKEN="mch_control_xxx" node tools/machub-control-agent.mjs</pre>
      </div>
    </div>
  </main>

  <footer>
    <div class="container" style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:14px;">
      <span>© 2026 AIPTV.io · MacHub Fleet Control</span>
      <span><a href="${HUB_URL}">aiptv.io</a> · <a href="${KEYS_URL}">keys.aiptv.io</a> · <a href="${AGENTS_URL}">agents.aiptv.io</a></span>
    </div>
  </footer>

  <script>
    var st = { clusterId: "", apiKey: "", controlId: "", controlToken: "", workerId: "", ctrlOnline: false };

    function setBtns(enabled) {
      var ids = ["b-412", "b-ctrl", "b-hb", "b-wrk", "b-lease", "b-off"];
      for (var i = 0; i < ids.length; i++) {
        var el = document.getElementById(ids[i]);
        if (el) el.disabled = !enabled;
      }
      if (enabled) {
        document.getElementById("b-hb").disabled = !st.controlToken;
        document.getElementById("b-lease").disabled = !st.workerId;
        document.getElementById("b-off").disabled = !st.controlId;
      }
    }

    function setOut(label, cls, ms, data, note) {
      var b = document.getElementById("pg-badge");
      b.textContent = label;
      b.className = "badge " + cls;
      document.getElementById("pg-lat").textContent = ms;
      document.getElementById("pg-cluster").textContent = st.clusterId ? ("Cluster: " + st.clusterId) : "Cluster: Not initialized";
      document.getElementById("pg-ctrl").textContent = st.controlId
        ? ("Control Host: " + st.controlId + (st.ctrlOnline ? " (ONLINE)" : " (OFFLINE)"))
        : "Control Host: None (Worker onboarding locked)";
      document.getElementById("pg-out").textContent = "// " + note + String.fromCharCode(10) + JSON.stringify(data, null, 2);
    }

    async function apiCall(path, method, headers, body) {
      var t0 = performance.now();
      var res = await fetch(path, {
        method: method,
        headers: headers,
        body: body ? JSON.stringify(body) : undefined
      });
      var ms = Math.round(performance.now() - t0) + " ms (Edge)";
      var data = await res.json();
      return { status: res.status, ms: ms, data: data };
    }

    async function mhInit() {
      setBtns(false);
      try {
        var r = await apiCall("/v1/machub/playground/init", "POST", { "Content-Type": "application/json" });
        st = { clusterId: r.data.cluster_id || "", apiKey: r.data.demo_api_key || "", controlId: "", controlToken: "", workerId: "", ctrlOnline: false };
        setBtns(true);
        setOut("200 Cluster Ready", "badge-ok", r.ms, r.data, "HTTP " + r.status + " - Cluster created in pending_control state");
      } catch (e) {
        setOut("Network Error", "badge-err", "-- ms", { error: String(e) }, "Error");
      }
    }

    async function mhAddWorker(hostname) {
      setBtns(false);
      try {
        var r = await apiCall("/v1/machub/nodes/register", "POST", {
          "Content-Type": "application/json",
          "Authorization": "Bearer " + st.apiKey
        }, { cluster_id: st.clusterId, role: "worker", hostname: hostname, chip_model: "Apple M4", ram_gb: 24, storage_gb: 512 });
        if (r.status === 200 && r.data.node_id) st.workerId = r.data.node_id;
        setBtns(true);
        if (r.status === 412) {
          setOut("412 Control Required", "badge-err", r.ms, r.data, "HTTP 412 - Server blocked worker onboarding without a Control Mac mini");
        } else {
          setOut("200 Worker Added", "badge-ok", r.ms, r.data, "HTTP " + r.status + " - Worker Mac mini onboarded under control host");
        }
      } catch (e) {
        setBtns(true);
        setOut("Network Error", "badge-err", "-- ms", { error: String(e) }, "Error");
      }
    }

    async function mhRegisterControl() {
      setBtns(false);
      try {
        var r = await apiCall("/v1/machub/nodes/register", "POST", {
          "Content-Type": "application/json",
          "Authorization": "Bearer " + st.apiKey
        }, { cluster_id: st.clusterId, role: "control", hostname: "mac-ctrl-m4-01", chip_model: "Apple M4", ram_gb: 16, storage_gb: 512 });
        if (r.status === 200) {
          st.controlId = r.data.node_id;
          st.controlToken = r.data.agent_token;
          st.ctrlOnline = false;
        }
        setBtns(true);
        setOut("200 Control Bound", "badge-ok", r.ms, r.data, "HTTP " + r.status + " - Dedicated Control Mac mini bound to cluster");
      } catch (e) {
        setBtns(true);
        setOut("Network Error", "badge-err", "-- ms", { error: String(e) }, "Error");
      }
    }

    async function mhControlHeartbeat() {
      setBtns(false);
      try {
        var r = await apiCall("/v1/machub/nodes/heartbeat", "POST", {
          "Content-Type": "application/json",
          "Authorization": "Bearer " + st.controlToken
        }, { load_1m: 0.36, tailscale_ip: "100.64.0.10" });
        if (r.status === 200) st.ctrlOnline = true;
        setBtns(true);
        setOut("200 Control Online", "badge-ok", r.ms, r.data, "HTTP " + r.status + " - Heartbeat accepted & queued commands returned");
      } catch (e) {
        setBtns(true);
        setOut("Network Error", "badge-err", "-- ms", { error: String(e) }, "Error");
      }
    }

    async function mhProvisionLease() {
      setBtns(false);
      try {
        var r = await apiCall("/v1/machub/leases", "POST", {
          "Content-Type": "application/json",
          "Authorization": "Bearer " + st.apiKey
        }, { cluster_id: st.clusterId, node_id: st.workerId, customer_email: "renter@machub.co", plan_tier: "monthly", duration_days: 30 });
        setBtns(true);
        if (r.status === 423) {
          setOut("423 Control Offline", "badge-err", r.ms, r.data, "HTTP 423 - Provisioning locked because Control Mac mini heartbeat expired");
        } else if (r.status === 409) {
          setOut("409 Node Leased", "badge-warn", r.ms, r.data, "HTTP 409 - Worker already has an active lease");
        } else {
          setOut("200 Lease Queued", "badge-ok", r.ms, r.data, "HTTP " + r.status + " - Lease queued for Control Mac mini execution");
        }
      } catch (e) {
        setBtns(true);
        setOut("Network Error", "badge-err", "-- ms", { error: String(e) }, "Error");
      }
    }

    async function mhSimulateOffline() {
      setBtns(false);
      try {
        await apiCall("/v1/machub/playground/simulate-offline", "POST", { "Content-Type": "application/json" }, { cluster_id: st.clusterId });
        st.ctrlOnline = false;
        var r = await apiCall("/v1/machub/leases", "POST", {
          "Content-Type": "application/json",
          "Authorization": "Bearer " + st.apiKey
        }, { cluster_id: st.clusterId, node_id: st.workerId || "mac_dummy", customer_email: "blocked@machub.co", plan_tier: "monthly" });
        setBtns(true);
        setOut("423 Control Offline", "badge-err", r.ms, r.data, "HTTP " + r.status + " - Control host heartbeat timed out (>180s), lease blocked");
      } catch (e) {
        setBtns(true);
        setOut("Network Error", "badge-err", "-- ms", { error: String(e) }, "Error");
      }
    }
  </script>
</body>
</html>`;
}
