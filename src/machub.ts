import { getPlanLimits, isLimitExceeded, isPlaygroundTenant, normalizePlan, STRIPE_ENTERPRISE_URL, STRIPE_PRO_URL } from "./plans";
import { Hono } from "hono";

type MacHubBindings = {
  DB: D1Database;
  CACHE?: KVNamespace;
  ADMIN_SECRET?: string;
  RESEND_API_KEY?: string;
  RESEND_FROM?: string;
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

const ALLOWED_OPS_ACTIONS = new Set([
  "reboot_worker",
  "rotate_vnc",
  "collect_telemetry",
  "reset_user_session",
]);

const SNIPPETS_JSON = JSON.stringify({
  daemon: [
    "# Run once on your dedicated Control Host Mac mini (macOS launchd daemon)",
    "git clone https://github.com/bubu629/Universal-License-Infrastructure.git",
    "cd Universal-License-Infrastructure",
    'MACHUB_AGENT_TOKEN="mch_control_xxx" \\',
    'MACHUB_TAILSCALE_IP="100.64.0.10" \\',
    "  bash tools/install-control-host.sh",
    "",
    "# Outbound HTTPS only - zero inbound firewall ports needed in your rack",
  ].join("\n"),
  bootstrap: [
    "# 1. Create a rack cluster (starts in pending_control state)",
    `curl -X POST ${MACHUB_URL}/v1/machub/clusters \\`,
    '  -H "Authorization: Bearer YOUR_TENANT_KEY" \\',
    '  -H "Content-Type: application/json" \\',
    '  -d \'{"name":"sudbury-rack-01","region":"ca-east-sudbury"}\'',
    "",
    "# 2. Register mandatory Control Mac mini (unlocks worker onboarding)",
    `curl -X POST ${MACHUB_URL}/v1/machub/nodes/register \\`,
    '  -H "Authorization: Bearer YOUR_TENANT_KEY" \\',
    '  -H "Content-Type: application/json" \\',
    '  -d \'{"cluster_id":"cls_xxx","role":"control","hostname":"mac-ctrl-01","chip_model":"Apple M4"}\'',
  ].join("\n"),
  lease: [
    "# Provision a Mac mini worker to a paying customer (requires online Control Host)",
    `curl -X POST ${MACHUB_URL}/v1/machub/leases \\`,
    '  -H "Authorization: Bearer YOUR_TENANT_KEY" \\',
    '  -H "Content-Type: application/json" \\',
    '  -d \'{"cluster_id":"cls_xxx","node_id":"mac_worker_01","customer_email":"renter@machub.co","plan_tier":"monthly","duration_days":30}\'',
    "",
    "# Reclaim & wipe worker when subscription expires or refunds",
    `curl -X POST ${MACHUB_URL}/v1/machub/leases/lse_xxx/reclaim \\`,
    '  -H "Authorization: Bearer YOUR_TENANT_KEY"',
  ].join("\n"),
  ops: [
    "# Dispatch remote maintenance via your Control Host Mac mini",
    `curl -X POST ${MACHUB_URL}/v1/machub/nodes/mac_worker_01/command \\`,
    '  -H "Authorization: Bearer YOUR_TENANT_KEY" \\',
    '  -H "Content-Type: application/json" \\',
    '  -d \'{"action":"rotate_vnc","payload":{"reason":"customer_request"}}\'',
    "",
    "# Supported actions: reboot_worker | rotate_vnc | collect_telemetry | reset_user_session",
  ].join("\n"),
}).replace(/</g, "\\u003c");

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

// 0. 在线沙盒初始化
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

// 仅限沙盒租户：模拟管理员主机心跳超时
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

// 0.5 运营方身份自检（供 /console 登录校验）
machubRoutes.get("/me", requireTenantAuth, async (c) => {
  const tenant = c.get("tenant");
  return c.json({ ok: true, tenant });
});

// 0.6 一键开通付费服务商租户（生成 uli_live_ 密钥、可选预建首机柜并经 Resend 发欢迎邮件）
machubRoutes.post("/admin/operators", async (c) => {
  if (!c.env.ADMIN_SECRET || c.req.header("X-Admin-Secret") !== c.env.ADMIN_SECRET) {
    return c.json({ ok: false, error: "UNAUTHORIZED" }, 401);
  }
  const body = await c.req.json<{
    name?: string;
    email?: string;
    plan?: string;
    cluster_name?: string;
    region?: string;
    send_email?: boolean;
  }>().catch(() => ({} as any));

  const name = (body.name || "").trim();
  const email = (body.email || "").trim().toLowerCase();
  if (!name || !email || !email.includes("@")) {
    return c.json({ ok: false, error: "Valid name and email are required" }, 400);
  }

  const rawApiKey = `uli_live_${crypto.randomUUID().replace(/-/g, "")}${crypto.randomUUID().slice(0, 8)}`;
  const apiKeyHash = await sha256Hex(rawApiKey);
  const plan = (body.plan || "pro").trim();

  let existing = await c.env.DB.prepare(`SELECT id FROM tenants WHERE email = ?`).bind(email).first<{ id: string }>();
  let tenantId = existing?.id || `ten_${crypto.randomUUID().slice(0, 8)}`;

  if (existing) {
    await c.env.DB.prepare(
      `UPDATE tenants SET name = ?, api_key_hash = ?, plan = ? WHERE id = ?`
    ).bind(name, apiKeyHash, plan, tenantId).run();
  } else {
    const { publicKey, privateKey } = await generateEd25519KeyPair();
    await c.env.DB.prepare(
      `INSERT INTO tenants (id, name, email, api_key_hash, signing_public_key, signing_private_key, plan)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).bind(tenantId, name, email, apiKeyHash, publicKey, privateKey, plan).run();
  }

  let clusterId: string | null = null;
  if (body.cluster_name && body.cluster_name.trim()) {
    clusterId = `cls_${crypto.randomUUID().slice(0, 8)}`;
    await c.env.DB.prepare(
      `INSERT INTO machub_clusters (id, tenant_id, name, region, status) VALUES (?, ?, ?, ?, 'pending_control')`
    ).bind(clusterId, tenantId, body.cluster_name.trim(), (body.region || "ca-east-sudbury").trim()).run();
  }

  let emailSent = false;
  if (body.send_email !== false && c.env.RESEND_API_KEY) {
    const fromAddr = c.env.RESEND_FROM || "MacHub Fleet <ops@aiptv.io>";
    const html = [
      `<h2>Welcome to MacHub Fleet Control, ${name}!</h2>`,
      `<p>Your Operator account (<strong>${plan.toUpperCase()}</strong>) is ready.</p>`,
      `<p><strong>Console URL:</strong> <a href="${MACHUB_URL}/console">${MACHUB_URL}/console</a></p>`,
      `<p><strong>Operator API Key (save securely):</strong><br/><code>${rawApiKey}</code></p>`,
      clusterId ? `<p><strong>Pre-created Cluster:</strong> <code>${clusterId}</code></p>` : "",
      `<p>Next step: sign in at the console above, bind your dedicated Control Host Mac mini, and run the one-line <code>launchd</code> installer.</p>`,
    ].join("");
    const er = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${c.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from: fromAddr, to: [email], subject: "Your MacHub Fleet Operator Key & Console Access", html }),
    }).catch(() => null);
    emailSent = Boolean(er && er.ok);
  }

  return c.json({
    ok: true,
    tenant_id: tenantId,
    name,
    email,
    plan,
    api_key: rawApiKey,
    cluster_id: clusterId,
    console_url: `${MACHUB_URL}/console`,
    email_sent: emailSent,
  });
});

// 0.7 安全移除空闲节点（禁止删除仍有子节点的主控或处于租期中的工作机）
machubRoutes.delete("/nodes/:id", requireTenantAuth, async (c) => {
  const tenant = c.get("tenant");
  const nodeId = c.req.param("id");
  const node = await c.env.DB.prepare(
    `SELECT * FROM machub_nodes WHERE id = ? AND tenant_id = ?`
  ).bind(nodeId, tenant.id).first<any>();
  if (!node) return c.json({ ok: false, error: "NODE_NOT_FOUND" }, 404);

  if (node.role === "control") {
    const wrk = await c.env.DB.prepare(
      `SELECT COUNT(*) AS cnt FROM machub_nodes WHERE cluster_id = ? AND role = 'worker'`
    ).bind(node.cluster_id).first<{ cnt: number }>();
    if (wrk && wrk.cnt > 0) {
      return c.json({ ok: false, error: "REMOVE_WORKERS_FIRST" }, 409);
    }
    await c.env.DB.prepare(
      `UPDATE machub_clusters SET control_host_id = NULL, status = 'pending_control', updated_at = ? WHERE id = ?`
    ).bind(Math.floor(Date.now() / 1000), node.cluster_id).run();
  } else {
    const activeLease = await c.env.DB.prepare(
      `SELECT id FROM machub_leases WHERE node_id = ? AND status IN ('provisioning', 'active', 'reclaiming') LIMIT 1`
    ).bind(nodeId).first<any>();
    if (activeLease) {
      return c.json({ ok: false, error: "NODE_HAS_ACTIVE_LEASE", lease_id: activeLease.id }, 409);
    }
  }

  await c.env.DB.prepare(`DELETE FROM machub_nodes WHERE id = ? AND tenant_id = ?`).bind(nodeId, tenant.id).run();
  return c.json({ ok: true, deleted_node_id: nodeId });
});

// 1. 列出当前租户的所有机柜集群及节点/租约统计
machubRoutes.get("/clusters", requireTenantAuth, async (c) => {
  const tenant = c.get("tenant");
  const rows = await c.env.DB.prepare(
    `SELECT c.*,
       (SELECT COUNT(*) FROM machub_nodes n WHERE n.cluster_id = c.id AND n.role = 'worker') AS worker_count,
       (SELECT COUNT(*) FROM machub_leases l WHERE l.cluster_id = c.id AND l.status IN ('provisioning', 'active')) AS active_leases,
       (SELECT last_heartbeat_at FROM machub_nodes n WHERE n.id = c.control_host_id) AS control_last_heartbeat_at
     FROM machub_clusters c
     WHERE c.tenant_id = ?
     ORDER BY c.created_at DESC LIMIT 50`
  ).bind(tenant.id).all<any>();

  const now = Math.floor(Date.now() / 1000);
  const clusters = (rows.results || []).map((r: any) => ({
    ...r,
    control_host_online: Boolean(r.control_last_heartbeat_at && now - r.control_last_heartbeat_at <= CONTROL_TIMEOUT_SEC),
  }));

  return c.json({ ok: true, count: clusters.length, clusters });
});

// 2. 创建机群
machubRoutes.post("/clusters", requireTenantAuth, async (c) => {
  const tenant = c.get("tenant");
  const body = await c.req.json<{ name?: string; region?: string }>().catch(() => ({} as { name?: string; region?: string }));
  const name = (body.name || "").trim();
  if (!name) return c.json({ ok: false, error: "name is required" }, 400);

  const cLimit = getPlanLimits(tenant.plan).machub_clusters;
  const cCnt = await c.env.DB.prepare(`SELECT COUNT(*) AS cnt FROM machub_clusters WHERE tenant_id = ?`).bind(tenant.id).first<{ cnt: number }>();
  if (isLimitExceeded(cCnt?.cnt || 0, cLimit)) {
    return c.json({
      ok: false,
      error: "PLAN_CLUSTER_LIMIT",
      limit: cLimit,
      message: `Your plan allows up to ${cLimit} MacHub clusters. Upgrade to expand capacity.`,
    }, 402);
  }
  const clusterId = `cls_${crypto.randomUUID().slice(0, 8)}`;
  const region = (body.region || "global").trim().slice(0, 48);
  await c.env.DB.prepare(
    `INSERT INTO machub_clusters (id, tenant_id, name, region, status) VALUES (?, ?, ?, ?, 'pending_control')`
  ).bind(clusterId, tenant.id, name.slice(0, 80), region).run();

  return c.json({
    ok: true,
    cluster_id: clusterId,
    name: name.slice(0, 80),
    region,
    status: "pending_control",
  });
});

// 3. 注册物理 Mac mini 节点（管理员主机 / 工作节点）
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
  const hostname = (body.hostname || "").trim();
  const role: "control" | "worker" = body.role === "control" ? "control" : "worker";
  if (!clusterId || !hostname) {
    return c.json({ ok: false, error: "cluster_id and hostname are required" }, 400);
  }

  const cluster = await c.env.DB.prepare(
    `SELECT id FROM machub_clusters WHERE id = ? AND tenant_id = ?`
  ).bind(clusterId, tenant.id).first<any>();
  if (!cluster) return c.json({ ok: false, error: "CLUSTER_NOT_FOUND" }, 404);

  const nLimit = getPlanLimits(tenant.plan).machub_nodes;
  const nCnt = await c.env.DB.prepare(
    `SELECT COUNT(*) AS cnt FROM machub_nodes WHERE tenant_id = ?`
  ).bind(tenant.id).first<{ cnt: number }>();
  if (isLimitExceeded(nCnt?.cnt || 0, nLimit)) {
    return c.json({
      ok: false,
      error: "PLAN_NODE_LIMIT",
      limit: nLimit,
      message: `Your plan allows up to ${nLimit} Mac mini nodes. Upgrade to expand capacity.`,
    }, 402);
  }

  if (role === "worker") {
    const ctrl = await c.env.DB.prepare(
      `SELECT id FROM machub_nodes WHERE cluster_id = ? AND role = 'control' LIMIT 1`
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
    hostname.slice(0, 80),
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

// 4. 节点心跳上报（管理员主机同时拉取待执行指令队列）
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
      `SELECT c.id, c.target_node_id, c.action, c.payload, c.created_at,
              t.hostname AS target_hostname, t.tailscale_ip AS target_ip
       FROM machub_commands c
       LEFT JOIN machub_nodes t ON t.id = c.target_node_id
       WHERE c.control_node_id = ? AND c.status = 'queued' ORDER BY c.created_at ASC LIMIT 20`
    ).bind(node.id).all();
    queuedCommands = cmds.results || [];
    if (queuedCommands.length > 0) {
      const ids = queuedCommands.map((cmd: any) => cmd.id);
      const placeholders = ids.map(() => "?").join(",");
      await c.env.DB.prepare(
        `UPDATE machub_commands SET status = 'dispatched' WHERE control_node_id = ? AND status = 'queued' AND id IN (${placeholders})`
      ).bind(node.id, ...ids).run();
    }
  }

  return c.json({
    ok: true,
    node_id: node.id,
    role: node.role,
    server_time: now,
    commands: queuedCommands,
  });
});

// 5. 通过管理员主机向指定 Worker 下发运维指令（重启、轮换 VNC、采集遥测、重置会话）
machubRoutes.post("/nodes/:id/command", requireTenantAuth, async (c) => {
  const tenant = c.get("tenant");
  const nodeId = c.req.param("id");
  const body = await c.req.json<{ action?: string; payload?: Record<string, any> }>().catch(() => ({} as any));
  const action = (body.action || "").trim();

  if (!ALLOWED_OPS_ACTIONS.has(action)) {
    return c.json({
      ok: false,
      error: "UNSUPPORTED_ACTION",
      allowed: [...ALLOWED_OPS_ACTIONS],
    }, 400);
  }

  const target = await c.env.DB.prepare(
    `SELECT * FROM machub_nodes WHERE id = ? AND tenant_id = ?`
  ).bind(nodeId, tenant.id).first<any>();
  if (!target) return c.json({ ok: false, error: "NODE_NOT_FOUND" }, 404);

  const now = Math.floor(Date.now() / 1000);
  const ctrl = await c.env.DB.prepare(
    `SELECT id, last_heartbeat_at FROM machub_nodes WHERE cluster_id = ? AND role = 'control' LIMIT 1`
  ).bind(target.cluster_id).first<any>();

  if (!ctrl || !ctrl.last_heartbeat_at || now - ctrl.last_heartbeat_at > CONTROL_TIMEOUT_SEC) {
    return c.json({
      ok: false,
      error: "CONTROL_HOST_OFFLINE",
      message: "Control Mac mini must be online within 180s to dispatch node commands.",
    }, 423);
  }

  const sshRow = await c.env.DB.prepare(
    `SELECT ssh_user FROM machub_node_ssh WHERE node_id = ? LIMIT 1`
  ).bind(target.id).first<any>();
  const enrichedPayload = {
    ...(body.payload || {}),
    worker_ip: target.tailscale_ip || null,
    worker_hostname: target.hostname || null,
    worker_ssh_user: sshRow?.ssh_user || null,
  };
  const cmdId = `cmd_${crypto.randomUUID().slice(0, 8)}`;
  await c.env.DB.prepare(
    `INSERT INTO machub_commands (id, cluster_id, control_node_id, target_node_id, action, payload)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).bind(cmdId, target.cluster_id, ctrl.id, target.id, action, JSON.stringify(enrichedPayload)).run();

  return c.json({
    ok: true,
    command_id: cmdId,
    cluster_id: target.cluster_id,
    control_node_id: ctrl.id,
    target_node_id: target.id,
    action,
    status: "queued",
  });
});

// 6. 管理员主机回传指令执行结果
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

  let payload: any = {};
  try { payload = JSON.parse(cmd.payload || "{}"); } catch {}
  const resObj = (body.result && typeof body.result === "object") ? body.result : {};
  const leaseIdFromCmd = payload.lease_id || resObj.lease_id || null;

  if (finalStatus === "completed" && cmd.action === "reclaim_iphone" && payload.udid) {
    await c.env.DB.prepare(
      `UPDATE machub_iphones SET status = 'ready', current_lease_id = NULL, customer_email = NULL, portal_token = NULL, expires_at = NULL, updated_at = ? WHERE udid = ?`
    ).bind(now, String(payload.udid)).run();
  }

    if (finalStatus === "completed" && leaseIdFromCmd) {
    if (cmd.action === "provision_lease") {
      const endpoint = body.remote_endpoint || resObj.remote_endpoint || null;
      await c.env.DB.batch([
        c.env.DB.prepare(
          `UPDATE machub_leases SET status = 'active', remote_endpoint = COALESCE(?, remote_endpoint), updated_at = ? WHERE id = ?`
        ).bind(endpoint, now, leaseIdFromCmd),
        c.env.DB.prepare(
          `UPDATE machub_lease_portals
           SET mac_username = COALESCE(?, mac_username),
               mac_password = COALESCE(?, mac_password),
               remote_endpoint = COALESCE(?, remote_endpoint),
               ssh_cmd = COALESCE(?, ssh_cmd),
               vnc_url = COALESCE(?, vnc_url),
               provision_note = COALESCE(?, provision_note),
               updated_at = ?
           WHERE lease_id = ?`
        ).bind(
          resObj.mac_username || null,
          resObj.mac_password || null,
          endpoint,
          resObj.ssh_cmd || null,
          resObj.vnc_url || null,
          resObj.message || null,
          now,
          leaseIdFromCmd
        ),
      ]);
    } else if (cmd.action === "reclaim_lease") {
      await c.env.DB.batch([
        c.env.DB.prepare(
          `UPDATE machub_leases SET status = 'reclaimed', updated_at = ? WHERE id = ?`
        ).bind(now, leaseIdFromCmd),
        c.env.DB.prepare(
          `UPDATE machub_lease_portals
           SET mac_password = NULL, ssh_cmd = NULL, provision_note = 'Lease reclaimed and user account purged.', updated_at = ?
           WHERE lease_id = ?`
        ).bind(now, leaseIdFromCmd),
      ]);
    } else if (cmd.action === "freeze_lease") {
      await c.env.DB.batch([
        c.env.DB.prepare(`UPDATE machub_leases SET status = 'frozen', updated_at = ? WHERE id = ?`).bind(now, leaseIdFromCmd),
        c.env.DB.prepare(`UPDATE machub_lease_portals SET provision_note = 'Frozen (remote login locked, data preserved for 48h grace period).', updated_at = ? WHERE lease_id = ?`).bind(now, leaseIdFromCmd),
      ]);
    } else if (cmd.action === "unfreeze_lease") {
      await c.env.DB.batch([
        c.env.DB.prepare(`UPDATE machub_leases SET status = 'active', updated_at = ? WHERE id = ?`).bind(now, leaseIdFromCmd),
        c.env.DB.prepare(`UPDATE machub_lease_portals SET provision_note = 'Unfrozen and remote access restored.', updated_at = ? WHERE lease_id = ?`).bind(now, leaseIdFromCmd),
      ]);
    }
  } else if (finalStatus === "failed" && cmd.action === "provision_lease" && leaseIdFromCmd) {
    const errNote = String(resObj.message || "Provisioning failed on Control Host. Check /var/log/machub-agent.log.").slice(0, 400);
    await c.env.DB.prepare(
      `UPDATE machub_lease_portals SET provision_note = ?, updated_at = ? WHERE lease_id = ?`
    ).bind(errNote, now, leaseIdFromCmd).run();
  }

  return c.json({ ok: true, command_id: cmdId, status: finalStatus });
});

// 7. 机群总览
machubRoutes.get("/clusters/:id/fleet", requireTenantAuth, async (c) => {
  const tenant = c.get("tenant");
  const clusterId = c.req.param("id");
  const cluster = await c.env.DB.prepare(
    `SELECT * FROM machub_clusters WHERE id = ? AND tenant_id = ?`
  ).bind(clusterId, tenant.id).first<any>();
  if (!cluster) return c.json({ ok: false, error: "CLUSTER_NOT_FOUND" }, 404);

  if (!isPlaygroundTenant(tenant.id)) {
    const planKey = normalizePlan(tenant.plan);
    const limit = getPlanLimits(planKey).machub_nodes;
    const nCnt = await c.env.DB.prepare(`SELECT COUNT(*) AS cnt FROM machub_nodes WHERE tenant_id = ?`).bind(tenant.id).first<{ cnt: number }>();
    if (isLimitExceeded(nCnt?.cnt || 0, limit)) {
      return c.json({
        ok: false,
        error: "PLAN_NODE_LIMIT",
        plan: planKey,
        limit,
        message: `Your ${planKey.toUpperCase()} plan allows up to ${limit} Mac mini nodes. Upgrade to expand capacity.`,
        upgrade_url: planKey === "pro" ? STRIPE_ENTERPRISE_URL : STRIPE_PRO_URL,
      }, 402);
    }
  }

  const [nodes, leases, commands] = await Promise.all([
    c.env.DB.prepare(
      `SELECT id, role, hostname, chip_model, ram_gb, storage_gb, tailscale_ip, status, load_1m, last_heartbeat_at
       FROM machub_nodes WHERE cluster_id = ? ORDER BY role ASC, created_at ASC`
    ).bind(clusterId).all<any>(),
    c.env.DB.prepare(
      `SELECT l.id, l.node_id, l.customer_email, l.plan_tier, l.remote_endpoint, l.status, l.expires_at, l.created_at,
              p.portal_token, p.mac_username,
              CASE WHEN p.mac_username IS NOT NULL AND p.mac_password IS NOT NULL THEN 1 ELSE 0 END AS credentials_ready
       FROM machub_leases l
       LEFT JOIN machub_lease_portals p ON p.lease_id = l.id
       WHERE l.cluster_id = ? ORDER BY l.created_at DESC LIMIT 20`
    ).bind(clusterId).all<any>(),
    c.env.DB.prepare(
      `SELECT id, target_node_id, action, status, result, created_at, completed_at
       FROM machub_commands WHERE cluster_id = ? ORDER BY created_at DESC LIMIT 25`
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
    leases: (leases.results || []).map((l: any) => ({
      ...l,
      credentials_ready: Boolean(l.credentials_ready),
      portal_url: l.portal_token ? `https://machub.aiptv.io/my/${l.portal_token}` : null,
    })),
    commands: commands.results || [],
  });
});

// 8. 分配远程租赁席位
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
    `SELECT id, role, hostname, tailscale_ip FROM machub_nodes WHERE id = ? AND cluster_id = ?`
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

  const sshRow = await c.env.DB.prepare(
    `SELECT ssh_user FROM machub_node_ssh WHERE node_id = ? LIMIT 1`
  ).bind(body.node_id).first<any>();

  const leaseId = `lse_${crypto.randomUUID().slice(0, 8)}`;
  const cmdId = `cmd_${crypto.randomUUID().slice(0, 8)}`;
  const portalToken = `mlp_${crypto.randomUUID().replace(/-/g, "")}`;
  const portalUrl = `https://machub.aiptv.io/my/${portalToken}`;
  const macUsername = `rent_${leaseId.slice(4)}`;
  const customerEmail = body.customer_email.trim().toLowerCase();
  const expiresAt = now + Math.max(1, Number(body.duration_days) || 30) * 86400;

  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO machub_leases (id, cluster_id, node_id, customer_email, plan_tier, remote_endpoint, status, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, 'provisioning', ?)`
    ).bind(leaseId, body.cluster_id, body.node_id, customerEmail, body.plan_tier || "monthly", worker.tailscale_ip || null, expiresAt),
    c.env.DB.prepare(
      `INSERT INTO machub_lease_portals (lease_id, portal_token, tenant_id, cluster_id, node_id, customer_email, mac_username, remote_endpoint, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(leaseId, portalToken, tenant.id, body.cluster_id, body.node_id, customerEmail, macUsername, worker.tailscale_ip || null, now, now),
    c.env.DB.prepare(
      `INSERT INTO machub_commands (id, cluster_id, control_node_id, target_node_id, action, payload)
       VALUES (?, ?, ?, ?, 'provision_lease', ?)`
    ).bind(
      cmdId,
      body.cluster_id,
      ctrl.id,
      body.node_id,
      JSON.stringify({
        lease_id: leaseId,
        customer_email: customerEmail,
        mac_username: macUsername,
        worker_ip: worker.tailscale_ip || null,
        worker_hostname: worker.hostname || null,
        worker_ssh_user: sshRow?.ssh_user || null,
        portal_url: portalUrl,
      })
    ),
  ]);

  return c.json({
    ok: true,
    lease_id: leaseId,
    command_id: cmdId,
    status: "provisioning",
    mac_username: macUsername,
    portal_token: portalToken,
    portal_url: portalUrl,
    dispatched_via_control_host: ctrl.id,
    expires_at: expiresAt,
  });
});

// 9. 回收租约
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
  if (lease.status === "reclaiming" || lease.status === "reclaimed") {
    return c.json({ ok: true, lease_id: leaseId, status: lease.status, already_queued: true });
  }

  const now = Math.floor(Date.now() / 1000);
  const ctrl = await c.env.DB.prepare(
    `SELECT id, last_heartbeat_at FROM machub_nodes WHERE id = ?`
  ).bind(lease.control_host_id).first<any>();
  if (!ctrl || !ctrl.last_heartbeat_at || now - ctrl.last_heartbeat_at > CONTROL_TIMEOUT_SEC) {
    return c.json({
      ok: false,
      error: "CONTROL_HOST_OFFLINE",
      message: "Control Mac mini must send a heartbeat within 180s to provision or modify leases.",
    }, 423);
  }

  const [workerNode, sshRow, portalRow] = await Promise.all([
    c.env.DB.prepare(`SELECT hostname, tailscale_ip FROM machub_nodes WHERE id = ? LIMIT 1`).bind(lease.node_id).first<any>(),
    c.env.DB.prepare(`SELECT ssh_user FROM machub_node_ssh WHERE node_id = ? LIMIT 1`).bind(lease.node_id).first<any>(),
    c.env.DB.prepare(`SELECT mac_username FROM machub_lease_portals WHERE lease_id = ? LIMIT 1`).bind(leaseId).first<any>(),
  ]);
  const cmdId = `cmd_${crypto.randomUUID().slice(0, 8)}`;
  await c.env.DB.batch([
    c.env.DB.prepare(`UPDATE machub_leases SET status = 'reclaiming', updated_at = ? WHERE id = ?`).bind(now, leaseId),
    c.env.DB.prepare(
      `INSERT INTO machub_commands (id, cluster_id, control_node_id, target_node_id, action, payload)
       VALUES (?, ?, ?, ?, 'reclaim_lease', ?)`
    ).bind(
      cmdId,
      lease.cluster_id,
      lease.control_host_id,
      lease.node_id,
      JSON.stringify({
        lease_id: leaseId,
        worker_ip: workerNode?.tailscale_ip || lease.remote_endpoint || null,
        worker_hostname: workerNode?.hostname || null,
        worker_ssh_user: sshRow?.ssh_user || null,
        mac_username: portalRow?.mac_username || null,
      })
    ),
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
  <meta name="description" content="Edge control plane for Mac mini rental & hosting providers. Requires a dedicated Mac mini control host to orchestrate worker fleets, leases, and automated recovery." />
  <style>
    :root {
      --bg: #060912; --surface: #0e1526; --surface-2: #162038;
      --border: rgba(148,163,184,0.16); --text: #f8fafc; --muted: #94a3b8;
      --accent: #3b82f6; --green: #10b981; --amber: #f59e0b; --red: #ef4444;
    }
    * { box-sizing: border-box; }
    html { scroll-behavior: smooth; }
    body {
      margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif;
      background: radial-gradient(920px 460px at 50% -120px, rgba(59,130,246,0.22), transparent 68%), var(--bg);
      color: var(--text); line-height: 1.6;
    }
    a { color: inherit; text-decoration: none; }
    code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; background: rgba(148,163,184,0.12); padding: 2px 6px; border-radius: 5px; font-size: 0.9em; }
    .container { max-width: 1080px; margin: 0 auto; padding: 0 24px; }
    .nav { position: sticky; top: 0; z-index: 20; backdrop-filter: blur(12px); background: rgba(6,9,18,0.85); border-bottom: 1px solid var(--border); }
    .nav-inner { display: flex; align-items: center; justify-content: space-between; height: 64px; gap: 16px; }
    .brand { font-weight: 700; display: flex; align-items: center; gap: 10px; }
    .mark { width: 28px; height: 28px; border-radius: 8px; background: linear-gradient(135deg,#3b82f6,#10b981); display: inline-flex; align-items: center; justify-content: center; font-weight: 800; font-size: 12px; color: #fff; }
    .nav-links { display: flex; gap: 20px; font-size: 14px; color: var(--muted); }
    .nav-links a:hover { color: var(--text); }
    .btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; padding: 9px 15px; border-radius: 9px; font-weight: 600; font-size: 13px; border: 1px solid transparent; cursor: pointer; transition: opacity 0.15s, border-color 0.15s; }
    .btn:disabled { opacity: 0.4; cursor: not-allowed; }
    .btn-primary { background: var(--accent); color: #fff; }
    .btn-secondary { background: var(--surface-2); color: var(--text); border-color: rgba(148,163,184,0.28); }
    .btn-danger { background: rgba(239,68,68,0.14); color: #fca5a5; border-color: rgba(239,68,68,0.4); }
    .btn-green { background: rgba(16,185,129,0.14); color: #6ee7b7; border-color: rgba(16,185,129,0.4); }
    .btn-amber { background: rgba(245,158,11,0.14); color: #fcd34d; border-color: rgba(245,158,11,0.4); }
    .hero { padding: 58px 0 28px; text-align: center; }
    .pill { display: inline-flex; align-items: center; gap: 8px; padding: 6px 14px; border-radius: 99px; background: rgba(245,158,11,0.12); border: 1px solid rgba(245,158,11,0.35); color: #fcd34d; font-size: 13px; margin-bottom: 16px; }
    h1 { font-size: clamp(30px,4.8vw,50px); line-height: 1.12; letter-spacing: -0.03em; margin: 0 auto 16px; max-width: 840px; }
    .sub { color: var(--muted); max-width: 720px; margin: 0 auto 22px; font-size: 17px; }
    .trust-bar { display: flex; justify-content: center; flex-wrap: wrap; gap: 18px; font-size: 13.5px; color: #cbd5e1; margin: 18px 0 8px; }
    .trust-bar span { color: var(--green); font-weight: 700; margin-right: 4px; }
    section { padding: 48px 0 0; }
    .sec-eyebrow { text-align: center; font-size: 12px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: #60a5fa; margin-bottom: 8px; }
    .sec-title { text-align: center; font-size: clamp(24px,3.2vw,34px); letter-spacing: -0.02em; margin: 0 0 10px; }
    .sec-sub { text-align: center; color: var(--muted); max-width: 660px; margin: 0 auto 26px; font-size: 15.5px; }
    .playground { margin: 22px auto 0; background: var(--surface); border: 1px solid rgba(59,130,246,0.35); border-radius: 16px; padding: 22px; text-align: left; }
    .pg-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; padding-bottom: 14px; border-bottom: 1px solid var(--border); }
    .pg-title { font-weight: 700; font-size: 15px; display: flex; align-items: center; gap: 8px; }
    .dot { width: 9px; height: 9px; border-radius: 50%; background: var(--green); display: inline-block; }
    .badge { padding: 4px 10px; border-radius: 99px; font-size: 12px; font-weight: 600; background: rgba(148,163,184,0.14); color: var(--muted); }
    .badge-ok { background: rgba(16,185,129,0.16); color: #34d399; }
    .badge-warn { background: rgba(245,158,11,0.16); color: #fbbf24; }
    .badge-err { background: rgba(239,68,68,0.16); color: #f87171; }
    .pg-actions { display: flex; flex-wrap: wrap; gap: 8px; margin: 14px 0; }
    .rack-grid { display: grid; grid-template-columns: 1.1fr 1.3fr; gap: 14px; margin: 12px 0; }
    .rack-panel { background: #0a0f1d; border: 1px solid var(--border); border-radius: 12px; padding: 14px; }
    .rack-panel-title { font-size: 11.5px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #93c5fd; margin-bottom: 10px; display: flex; justify-content: space-between; align-items: center; }
    .node-row { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 8px 10px; border-radius: 8px; background: rgba(255,255,255,0.03); border: 1px solid rgba(148,163,184,0.12); margin-bottom: 8px; font-size: 12.5px; }
    .node-row:last-child { margin-bottom: 0; }
    .node-role { font-size: 10.5px; font-weight: 700; padding: 2px 7px; border-radius: 99px; text-transform: uppercase; }
    .role-ctrl { background: rgba(16,185,129,0.18); color: #34d399; }
    .role-wrk { background: rgba(59,130,246,0.18); color: #93c5fd; }
    .pg-out { margin: 0; background: #070b14; border: 1px solid var(--border); border-radius: 10px; padding: 14px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; color: #cbd5e1; white-space: pre-wrap; max-height: 240px; overflow: auto; }
    .arch-flow { display: grid; grid-template-columns: repeat(4,minmax(0,1fr)); gap: 14px; }
    .arch-step { background: var(--surface); border: 1px solid var(--border); border-radius: 14px; padding: 18px; text-align: left; }
    .arch-num { font-size: 11px; font-weight: 700; color: #60a5fa; text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 6px; }
    .arch-step h4 { margin: 0 0 6px; font-size: 15.5px; }
    .arch-step p { margin: 0; font-size: 13px; color: var(--muted); }
    .grid-3 { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); gap: 18px; }
    .card { background: var(--surface); border: 1px solid var(--border); border-radius: 14px; padding: 22px; text-align: left; }
    .card h3 { margin: 0 0 8px; font-size: 17px; }
    .card p { margin: 0; color: var(--muted); font-size: 14px; }
    .tabs { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }
    .tab-btn { padding: 7px 13px; border-radius: 8px; font-size: 13px; font-weight: 600; background: var(--surface-2); color: var(--muted); border: 1px solid var(--border); cursor: pointer; }
    .tab-btn.active { background: var(--accent); color: #fff; border-color: var(--accent); }
    .box { background: #0a0f1d; border: 1px solid var(--border); border-radius: 14px; padding: 20px; text-align: left; }
    pre { margin: 0; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12.5px; color: #cbd5e1; white-space: pre-wrap; }
    .table-wrap { overflow-x: auto; background: var(--surface); border: 1px solid var(--border); border-radius: 14px; }
    table { width: 100%; border-collapse: collapse; font-size: 14px; text-align: left; }
    th, td { padding: 13px 16px; border-bottom: 1px solid var(--border); }
    th { color: #cbd5e1; font-size: 12.5px; text-transform: uppercase; letter-spacing: 0.05em; background: rgba(255,255,255,0.02); }
    tr:last-child td { border-bottom: none; }
    .hl-col { background: rgba(59,130,246,0.08); color: #e2e8f0; font-weight: 600; }
    .price-card { background: var(--surface); border: 1px solid var(--border); border-radius: 16px; padding: 24px; text-align: left; display: flex; flex-direction: column; }
    .price-card.featured { background: linear-gradient(180deg, rgba(59,130,246,0.16), rgba(14,21,38,0.98) 48%); border-color: rgba(59,130,246,0.62); }
    .price-num { font-size: 32px; font-weight: 800; margin: 8px 0 4px; }
    .price-list { list-style: none; padding: 0; margin: 14px 0 20px; font-size: 13.5px; color: #cbd5e1; flex: 1; }
    .price-list li { margin-bottom: 8px; }
    .cta-box { background: linear-gradient(135deg, rgba(59,130,246,0.16), rgba(16,185,129,0.1)); border: 1px solid rgba(59,130,246,0.35); border-radius: 18px; padding: 32px 24px; text-align: center; }
    .wl-form { display: flex; justify-content: center; flex-wrap: wrap; gap: 10px; max-width: 640px; margin: 18px auto 0; }
    .wl-form input, .wl-form select { background: #0a0f1d; border: 1px solid rgba(148,163,184,0.3); color: var(--text); border-radius: 9px; padding: 10px 14px; font-size: 14px; min-width: 210px; }
    footer { margin-top: 64px; border-top: 1px solid var(--border); padding: 28px 0; color: var(--muted); font-size: 13.5px; }
    @media (max-width: 860px) { .nav-links { display: none; } .rack-grid, .arch-flow, .grid-3 { grid-template-columns: 1fr; } }
  </style>
</head>
<body>
  <header class="nav">
    <div class="container nav-inner">
      <a href="${HUB_URL}" class="brand"><span class="mark">M</span><span>MacHub Fleet · AIPTV.io</span></a>
      <nav class="nav-links">
        <a href="#sandbox">Live Rack</a>
        <a href="#architecture">Architecture</a>
        <a href="#compare">Compare</a>
        <a href="#pricing">Pricing</a>
        <a href="${KEYS_URL}">keys.aiptv.io</a>
        <a href="${AGENTS_URL}">agents.aiptv.io</a>
      </nav>
      <div style="display:flex;gap:8px;">
        <a href="/console" class="btn btn-green">Operator Console</a>
        <a href="${STRIPE_FOUNDING_URL}" target="_blank" rel="noopener" class="btn btn-primary">Founding $99</a>
      </div>
    </div>
  </header>

  <main class="container">
    <div class="hero">
      <div class="pill">Control Host Required · Built for Mac mini Rental & Hosting Operators</div>
      <h1>Multi-Mac mini Fleet Orchestration for Rental Providers.</h1>
      <p class="sub">
        Purpose-built for providers like <code>machub.co</code>. Every cluster enforces <strong>one dedicated Mac mini Control Host</strong> inside your rack or LAN to coordinate worker onboarding, lease provisioning, VNC/SSH rotation, heartbeats, and automated recovery.
      </p>
      <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap;">
        <a href="${STRIPE_FOUNDING_URL}" target="_blank" rel="noopener" class="btn btn-primary">$99 Founding Operator Bundle →</a>
        <a href="#sandbox" class="btn btn-secondary">Test Live Rack Control ↓</a>
      </div>
      <div class="trust-bar">
        <div><span>✓</span>Mandatory Control Mac mini Guard (412 / 423)</div>
        <div><span>✓</span>Zero Inbound Rack Ports</div>
        <div><span>✓</span>Cloudflare D1 Global Control Plane</div>
        <div><span>✓</span>0% Lease Revenue Cut</div>
      </div>

      <div class="playground" id="sandbox">
        <div class="pg-head">
          <div class="pg-title"><span class="dot"></span><span>Live MacHub Rack & Control Host Playground</span><span style="color:var(--muted);font-weight:400;font-size:13px;">(Real D1 API on machub.aiptv.io)</span></div>
          <div style="display:flex;align-items:center;gap:10px;">
            <span id="pg-lat" style="font-size:12.5px;color:var(--muted);">-- ms</span>
            <span id="pg-badge" class="badge">Ready</span>
          </div>
        </div>

        <div class="pg-actions">
          <button type="button" class="btn btn-primary" id="b-init" onclick="mhInit()">1. New Sandbox Rack</button>
          <button type="button" class="btn btn-danger" id="b-412" onclick="mhAddWorker('mac-m4-worker-01')" disabled>2. Add Worker First (412)</button>
          <button type="button" class="btn btn-green" id="b-ctrl" onclick="mhRegisterControl()" disabled>3. Bind Control Mac mini</button>
          <button type="button" class="btn btn-secondary" id="b-hb" onclick="mhControlHeartbeat()" disabled>4. Control Heartbeat</button>
          <button type="button" class="btn btn-secondary" id="b-wrk" onclick="mhAddWorker('mac-m4-worker-01')" disabled>5. Onboard M4 Worker</button>
          <button type="button" class="btn btn-secondary" id="b-lease" onclick="mhProvisionLease()" disabled>6. Provision Lease</button>
          <button type="button" class="btn btn-green" id="b-ack" onclick="mhPullAndAck()" disabled>7. Control Pull & Ack</button>
          <button type="button" class="btn btn-amber" id="b-reclaim" onclick="mhReclaimLease()" disabled>8. Reclaim Lease</button>
          <button type="button" class="btn btn-danger" id="b-off" onclick="mhSimulateOffline()" disabled>9. Control Offline (423)</button>
        </div>

        <div class="rack-grid">
          <div class="rack-panel">
            <div class="rack-panel-title">
              <span>Live Rack Topology</span>
              <span id="pg-cluster-tag" style="color:var(--muted);font-weight:500;">Not initialized</span>
            </div>
            <div id="rack-nodes">
              <div class="node-row" style="color:var(--muted);">Click "1. New Sandbox Rack" to create a real D1 cluster and inspect node guardrails.</div>
            </div>
          </div>
          <div class="rack-panel">
            <div class="rack-panel-title">
              <span>Leases & Control Command Queue</span>
              <span id="pg-ctrl-tag" style="color:var(--muted);font-weight:500;">Control: None</span>
            </div>
            <div id="rack-queue">
              <div class="node-row" style="color:var(--muted);">No leases or queued control commands yet.</div>
            </div>
          </div>
        </div>

        <pre class="pg-out" id="pg-out">// Click "1. New Sandbox Rack" to run real API calls against Cloudflare D1.</pre>
      </div>
    </div>

    <section id="architecture">
      <div class="sec-eyebrow">CONTROL HOST ARCHITECTURE</div>
      <h2 class="sec-title">Why Every Cluster Requires a Dedicated Control Mac mini</h2>
      <p class="sec-sub">Your rack stays completely private behind NAT. Only your Control Host Mac mini talks outbound to Cloudflare Edge, keeping SSH/MDM/VNC credentials inside your local network.</p>
      <div class="arch-flow">
        <div class="arch-step">
          <div class="arch-num">Step 01 · Gate</div>
          <h4>Bind Control Host</h4>
          <p>Worker onboarding is hard-blocked (<code>412</code>) until a <code>role: "control"</code> Mac mini is bound to the rack.</p>
        </div>
        <div class="arch-step">
          <div class="arch-num">Step 02 · Heartbeat</div>
          <h4>30s Outbound Poll</h4>
          <p>The Control Mac mini runs <code>launchd</code>, reporting load & pulling queued tasks over HTTPS with zero open ports.</p>
        </div>
        <div class="arch-step">
          <div class="arch-num">Step 03 · Execute</div>
          <h4>LAN Provision & Wipe</h4>
          <p>Control Host configures local Worker Mac minis over LAN SSH/Tailscale, returns VNC endpoints, and ACKs completion.</p>
        </div>
        <div class="arch-step">
          <div class="arch-num">Step 04 · Safety</div>
          <h4>180s Offline Lock</h4>
          <p>If the Control Host stops pulsing, lease assignment automatically locks (<code>423</code>) so customers never get stuck on dead racks.</p>
        </div>
      </div>
    </section>

    <section id="quickstart">
      <div class="sec-eyebrow">OPERATOR QUICKSTART</div>
      <h2 class="sec-title">Deploy Your Control Host in Under 2 Minutes</h2>
      <p class="sec-sub">Zero external dependencies on macOS. Native support for all Apple Silicon Mac mini (M1–M6 & future M-Series).</p>
      <div class="tabs">
        <button type="button" class="tab-btn active" onclick="showSnippet('daemon', this)">1. Control Daemon (launchd)</button>
        <button type="button" class="tab-btn" onclick="showSnippet('bootstrap', this)">2. Rack & Control Bind</button>
        <button type="button" class="tab-btn" onclick="showSnippet('lease', this)">3. Lease & Reclaim</button>
        <button type="button" class="tab-btn" onclick="showSnippet('ops', this)">4. Remote Node Ops</button>
      </div>
      <div class="box"><pre id="snippet-code"></pre></div>
    </section>

    <section id="compare">
      <div class="sec-eyebrow">OPERATOR COMPARISON</div>
      <h2 class="sec-title">Built for Independent Bare-Metal Mac mini Hosts</h2>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Capability</th>
              <th>Manual SSH + Spreadsheets</th>
              <th>AWS EC2 Mac Dedicated</th>
              <th class="hl-col">MacHub Fleet (machub.aiptv.io)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Dedicated Control Mac mini Guard</td>
              <td>None (ad-hoc scripts)</td>
              <td>AWS Nitro hardware</td>
              <td class="hl-col">Enforced in D1 (412 / 423 API locks)</td>
            </tr>
            <tr>
              <td>Inbound Rack Firewall Exposure</td>
              <td>Public SSH/VNC ports exposed</td>
              <td>VPC / Bastion setup</td>
              <td class="hl-col">Zero inbound ports (Outbound poll)</td>
            </tr>
            <tr>
              <td>Hardware Economics</td>
              <td>Own Mac minis</td>
              <td>~$1.08+/hr ($780+/mo min 24h)</td>
              <td class="hl-col">Bring your own Apple Silicon Mac minis ($0 markup)</td>
            </tr>
            <tr>
              <td>Lease Lifecycle & Reclaim Queue</td>
              <td>Manual user deletion</td>
              <td>Manual AMI scrub</td>
              <td class="hl-col">Queued provision / reclaim + ACK trail</td>
            </tr>
            <tr>
              <td>Licensing & Billing Integration</td>
              <td>Disconnected</td>
              <td>AWS Marketplace fees</td>
              <td class="hl-col">Native share with keys.aiptv.io (0% cut)</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section id="pricing">
      <div class="sec-eyebrow">FOUNDING 100 & TWO PAID TIERS</div>
      <h2 class="sec-title">First 100 Customers Unlimited Free — 0% Cut on Leases</h2>
      <p class="sec-sub">First 100 Founding customers enjoy unlimited free trial across Keys, Agents & MacHub. After 100 seats fill, free accounts include up to 10 Mac minis, followed by PRO & Enterprise paid tiers.</p>
      <div class="grid-3">
        <div class="price-card featured">
          <div style="font-size:13px;color:#34d399;font-weight:700;">FOUNDING 100 (FIRST 100)</div>
          <div class="price-num">$0<span style="font-size:15px;font-weight:500;color:var(--muted);"> / unlimited trial</span></div>
          <p style="margin:0;color:#cbd5e1;font-size:13.5px;">Unlimited access for the first 100 customers. After 100 seats fill, free tier covers up to 10 Mac minis.</p>
          <ul class="price-list">
            <li>✓ Unlimited Mac mini nodes & rack clusters</li>
            <li>✓ Unlimited Keys licenses & AI Agent wallets</li>
            <li>✓ Full 412 / 423 Control Host guardrails</li>
            <li>✓ No credit card required to start</li>
          </ul>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:auto;">
            <a href="/console#trial" class="btn btn-green" style="flex:1;">Claim Free Spot →</a>
            <a href="https://buy.stripe.com/5kQ28r8U10vSdyy2qFdwc0G" target="_blank" rel="noopener" class="btn btn-secondary">Founding Pass</a>
          </div>
        </div>

        <div class="price-card">
          <div style="font-size:13px;color:#93c5fd;font-weight:700;">PRO TIER (PAID LEVEL 1)</div>
          <div class="price-num">PRO<span style="font-size:15px;font-weight:500;color:var(--muted);"> / Paid Tier 1</span></div>
          <p style="margin:0;color:var(--muted);font-size:13.5px;">For growing Mac mini rental studios and indie SaaS teams.</p>
          <ul class="price-list">
            <li>✓ Up to 5 rack clusters & 30 Mac mini nodes</li>
            <li>✓ Up to 10 products & 2,000 Keys licenses</li>
            <li>✓ Up to 50 AI Agent wallets on agents.aiptv.io</li>
            <li>✓ Automated Stripe webhook → Lease & Key delivery</li>
          </ul>
          <a href="https://buy.stripe.com/14A3cv3zH1zWfGG8P3dwc0J" target="_blank" rel="noopener" class="btn btn-primary">Upgrade Pro →</a>
        </div>

        <div class="price-card">
          <div style="font-size:13px;color:#fcd34d;font-weight:700;">ENTERPRISE TIER (PAID LEVEL 2)</div>
          <div class="price-num">ENT<span style="font-size:15px;font-weight:500;color:var(--muted);"> / Paid Tier 2</span></div>
          <p style="margin:0;color:var(--muted);font-size:13.5px;">For colocation Mac clouds, multi-rack fleets & high-volume APIs.</p>
          <ul class="price-list">
            <li>✓ Unlimited rack clusters & unlimited Mac mini nodes</li>
            <li>✓ Unlimited Keys licenses & unlimited AI Agents</li>
            <li>✓ Custom MDM / Tart VM wipe hooks & Telegram alerts</li>
            <li>✓ Priority engineering onboarding</li>
          </ul>
          <a href="https://buy.stripe.com/4gMbJ19Y52E00LM7KZdwc0K" target="_blank" rel="noopener" class="btn btn-secondary">Go Enterprise →</a>
        </div>
      </div>
    </section>

    <section id="onboarding">
      <div class="cta-box">
        <div class="sec-eyebrow">OPERATOR ONBOARDING</div>
        <h2 class="sec-title" style="margin-bottom:8px;">Get Your Production Operator API Key</h2>
        <p class="sec-sub" style="margin-bottom:0;">Tell us how many Mac minis you run (minimum 1 Control Host Mac mini required) and we will email your tenant key & Tailscale setup guide.</p>
        <form id="mh-wl" class="wl-form">
          <input type="email" id="mh-email" required placeholder="operator@machub.co" />
          <select id="mh-size">
            <option value="machub_1_5">1 Control + 2-5 Worker Mac minis</option>
            <option value="machub_6_25">1 Control + 6-25 Worker Mac minis</option>
            <option value="machub_25_plus">Multi-Rack (25+ Mac minis)</option>
          </select>
          <button type="submit" id="mh-wl-btn" class="btn btn-primary">Request Operator Key</button>
        </form>
        <div id="mh-wl-msg" style="margin-top:12px;font-size:13.5px;min-height:20px;"></div>
      </div>
    </section>
  </main>

  <footer style="padding-bottom:92px;">
    <div class="container foot-inner" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:14px;">
      <div>© 2026 AIPTV.io · MacHub Fleet Control</div>
      <div class="foot-links" style="display:flex;gap:16px;flex-wrap:wrap;align-items:center;">
        <a href="https://aiptv.io">aiptv.io</a>
        <a href="https://keys.aiptv.io">keys.aiptv.io</a>
        <a href="https://agents.aiptv.io">agents.aiptv.io</a>
        <a href="https://machub.aiptv.io">machub.aiptv.io</a>
        <a href="https://reseller.aiptv.io">reseller.aiptv.io</a>
        <a href="https://byok.aiptv.io">byok.aiptv.io</a>
        <a href="/terms">Terms / 用户协议</a>
        <a href="/privacy">Privacy / 隐私说明</a>
        <a href="https://github.com/bubu629/Universal-License-Infrastructure" target="_blank" rel="noopener">GitHub</a>
        <a href="mailto:licenses@aiptv.io">licenses@aiptv.io</a>
      </div>
    </div>
  </footer>

  <script>
    var SNIPPETS = ${SNIPPETS_JSON};
    var st = { clusterId: "", apiKey: "", controlId: "", controlToken: "", workerId: "", leaseId: "", ctrlOnline: false, pendingCmdId: "" };

    function esc(v) {
      return String(v == null ? "" : v).replace(/&/g, "&").replace(/</g, "<").replace(/>/g, ">");
    }

    function showSnippet(key, btn) {
      document.getElementById("snippet-code").textContent = SNIPPETS[key] || "";
      var btns = document.querySelectorAll(".tab-btn");
      for (var i = 0; i < btns.length; i++) btns[i].classList.remove("active");
      if (btn) btn.classList.add("active");
    }
    showSnippet("daemon", document.querySelector(".tab-btn"));

    function setBtns(enabled) {
      var ids = ["b-412", "b-ctrl", "b-hb", "b-wrk", "b-lease", "b-ack", "b-reclaim", "b-off"];
      for (var i = 0; i < ids.length; i++) {
        var el = document.getElementById(ids[i]);
        if (el) el.disabled = !enabled;
      }
      if (enabled) {
        document.getElementById("b-412").disabled = Boolean(st.controlId);
        document.getElementById("b-ctrl").disabled = Boolean(st.controlId);
        document.getElementById("b-hb").disabled = !st.controlToken;
        document.getElementById("b-wrk").disabled = !st.controlId;
        document.getElementById("b-lease").disabled = !st.workerId;
        document.getElementById("b-ack").disabled = !st.controlToken || !st.pendingCmdId;
        document.getElementById("b-reclaim").disabled = !st.leaseId;
        document.getElementById("b-off").disabled = !st.controlId;
      }
    }

    function renderFleet(fleet) {
      document.getElementById("pg-cluster-tag").textContent = st.clusterId ? st.clusterId : "Not initialized";
      document.getElementById("pg-ctrl-tag").textContent = st.controlId
        ? ("Control: " + (fleet.control_host_online ? "ONLINE" : "OFFLINE"))
        : "Control: None (Locked)";

      var nodesEl = document.getElementById("rack-nodes");
      var nodes = fleet.nodes || [];
      if (!nodes.length) {
        nodesEl.innerHTML = '<div class="node-row" style="color:var(--muted);">No Mac minis registered yet. Bind a Control Host first.</div>';
      } else {
        var html = "";
        for (var i = 0; i < nodes.length; i++) {
          var n = nodes[i];
          var isCtrl = n.role === "control";
          var statusText = isCtrl ? (fleet.control_host_online ? "ONLINE" : "OFFLINE") : n.status.toUpperCase();
          var badgeCls = (isCtrl && fleet.control_host_online) || n.status === "online" ? "badge-ok" : (isCtrl ? "badge-err" : "badge-warn");
          html += '<div class="node-row"><div><span class="node-role ' + (isCtrl ? "role-ctrl" : "role-wrk") + '">' + esc(n.role) + '</span> <strong>' + esc(n.hostname) + '</strong> <span style="color:var(--muted);">(' + esc(n.chip_model) + ' / ' + esc(n.ram_gb) + 'GB)</span></div><span class="badge ' + badgeCls + '">' + esc(statusText) + '</span></div>';
        }
        nodesEl.innerHTML = html;
      }

      var qEl = document.getElementById("rack-queue");
      var leases = fleet.leases || [];
      var cmds = fleet.commands || [];
      if (!leases.length && !cmds.length) {
        qEl.innerHTML = '<div class="node-row" style="color:var(--muted);">No leases or control commands dispatched yet.</div>';
      } else {
        var qHtml = "";
        for (var j = 0; j < leases.length; j++) {
          var l = leases[j];
          var lCls = l.status === "active" ? "badge-ok" : (l.status === "reclaimed" ? "badge" : "badge-warn");
          qHtml += '<div class="node-row"><div><strong>Lease ' + esc(l.id) + '</strong> <span style="color:var(--muted);">' + esc(l.customer_email) + (l.remote_endpoint ? (" · " + esc(l.remote_endpoint)) : "") + '</span></div><span class="badge ' + lCls + '">' + esc(l.status) + '</span></div>';
        }
        for (var k = 0; k < Math.min(cmds.length, 4); k++) {
          var cm = cmds[k];
          var cCls = cm.status === "completed" ? "badge-ok" : "badge-warn";
          qHtml += '<div class="node-row"><div><code>' + esc(cm.action) + '</code> <span style="color:var(--muted);">' + esc(cm.id) + '</span></div><span class="badge ' + cCls + '">' + esc(cm.status) + '</span></div>';
        }
        qEl.innerHTML = qHtml;
      }
    }

    async function refreshFleet() {
      if (!st.clusterId || !st.apiKey) return;
      try {
        var res = await fetch("/v1/machub/clusters/" + encodeURIComponent(st.clusterId) + "/fleet", {
          headers: { "Authorization": "Bearer " + st.apiKey }
        });
        var data = await res.json();
        if (data.ok) {
          st.ctrlOnline = Boolean(data.control_host_online);
          var cmds = data.commands || [];
          st.pendingCmdId = "";
          for (var i = 0; i < cmds.length; i++) {
            if (cmds[i].status === "queued") { st.pendingCmdId = cmds[i].id; break; }
          }
          renderFleet(data);
        }
      } catch (e) {}
    }

    function setOut(label, cls, ms, data, note) {
      var b = document.getElementById("pg-badge");
      b.textContent = label;
      b.className = "badge " + cls;
      document.getElementById("pg-lat").textContent = ms;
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
        st = { clusterId: r.data.cluster_id || "", apiKey: r.data.demo_api_key || "", controlId: "", controlToken: "", workerId: "", leaseId: "", ctrlOnline: false, pendingCmdId: "" };
        await refreshFleet();
        setBtns(true);
        setOut("200 Rack Ready", "badge-ok", r.ms, r.data, "HTTP " + r.status + " - Cluster created in pending_control state");
      } catch (e) {
        setOut("Network Error", "badge-err", "-- ms", { error: String(e) }, "Error");
      }
    }

    async function mhAddWorker(hostname) {
      setBtns(false);
      try {
        var idx = st.workerId ? "-02" : "-01";
        var hname = hostname.replace(/-01$/, "") + idx;
        var r = await apiCall("/v1/machub/nodes/register", "POST", {
          "Content-Type": "application/json",
          "Authorization": "Bearer " + st.apiKey
        }, { cluster_id: st.clusterId, role: "worker", hostname: hname, chip_model: "Apple M4", ram_gb: 24, storage_gb: 512 });
        if (r.status === 200 && r.data.node_id) st.workerId = r.data.node_id;
        await refreshFleet();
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
        }
        await refreshFleet();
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
        await refreshFleet();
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
        if (r.status === 200 && r.data.lease_id) st.leaseId = r.data.lease_id;
        await refreshFleet();
        setBtns(true);
        if (r.status === 423) {
          setOut("423 Control Offline", "badge-err", r.ms, r.data, "HTTP 423 - Provisioning locked because Control Mac mini heartbeat expired");
        } else if (r.status === 409) {
          setOut("409 Node Leased", "badge-warn", r.ms, r.data, "HTTP 409 - Worker already has an active lease (reclaim or add another worker)");
        } else {
          setOut("200 Lease Queued", "badge-ok", r.ms, r.data, "HTTP " + r.status + " - Lease queued; click Step 7 to simulate Control Host ACK");
        }
      } catch (e) {
        setBtns(true);
        setOut("Network Error", "badge-err", "-- ms", { error: String(e) }, "Error");
      }
    }

    async function mhPullAndAck() {
      setBtns(false);
      try {
        var hb = await apiCall("/v1/machub/nodes/heartbeat", "POST", {
          "Content-Type": "application/json",
          "Authorization": "Bearer " + st.controlToken
        }, { load_1m: 0.44 });
        var cmds = hb.data.commands || [];
        if (!cmds.length) {
          await refreshFleet();
          setBtns(true);
          setOut("No Queued Cmds", "badge-warn", hb.ms, hb.data, "No queued commands pending for Control Host");
          return;
        }
        var cmd = cmds[0];
        var ack = await apiCall("/v1/machub/commands/" + encodeURIComponent(cmd.id) + "/ack", "POST", {
          "Content-Type": "application/json",
          "Authorization": "Bearer " + st.controlToken
        }, {
          status: "completed",
          remote_endpoint: cmd.action === "provision_lease" ? "vnc://100.64.0.21:5900" : undefined,
          result: { executed_by: "mac-ctrl-m4-01", action: cmd.action }
        });
        await refreshFleet();
        setBtns(true);
        setOut("200 Command ACKed", "badge-ok", ack.ms, { pulled: cmd, ack: ack.data }, "HTTP " + ack.status + " - Control Host executed " + cmd.action + " & updated lease status");
      } catch (e) {
        setBtns(true);
        setOut("Network Error", "badge-err", "-- ms", { error: String(e) }, "Error");
      }
    }

    async function mhReclaimLease() {
      setBtns(false);
      try {
        var r = await apiCall("/v1/machub/leases/" + encodeURIComponent(st.leaseId) + "/reclaim", "POST", {
          "Content-Type": "application/json",
          "Authorization": "Bearer " + st.apiKey
        });
        await refreshFleet();
        setBtns(true);
        if (r.status === 423) {
          setOut("423 Control Offline", "badge-err", r.ms, r.data, "HTTP 423 - Reclaim blocked because Control Mac mini heartbeat expired");
        } else if (r.data.already_queued) {
          setOut("Already Reclaiming", "badge-warn", r.ms, r.data, "HTTP 200 - Reclaim already queued for this lease (idempotent)");
        } else {
          setOut("200 Reclaim Queued", "badge-warn", r.ms, r.data, "HTTP " + r.status + " - Reclaim queued; click Step 7 to ACK wipe on Control Host");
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
        var r = await apiCall("/v1/machub/leases", "POST", {
          "Content-Type": "application/json",
          "Authorization": "Bearer " + st.apiKey
        }, { cluster_id: st.clusterId, node_id: st.workerId || "mac_dummy", customer_email: "blocked@machub.co", plan_tier: "monthly" });
        await refreshFleet();
        setBtns(true);
        setOut("423 Control Offline", "badge-err", r.ms, r.data, "HTTP " + r.status + " - Control host heartbeat timed out (>180s), lease blocked");
      } catch (e) {
        setBtns(true);
        setOut("Network Error", "badge-err", "-- ms", { error: String(e) }, "Error");
      }
    }

    document.getElementById("mh-wl").addEventListener("submit", async function (e) {
      e.preventDefault();
      var btn = document.getElementById("mh-wl-btn");
      var msg = document.getElementById("mh-wl-msg");
      btn.disabled = true;
      btn.textContent = "Submitting...";
      try {
        var res = await fetch("/v1/waitlist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: document.getElementById("mh-email").value,
            current_provider: document.getElementById("mh-size").value
          })
        });
        var data = await res.json();
        msg.style.color = data.ok ? "#34d399" : "#f87171";
        msg.textContent = data.ok ? "Request received! We will email your MacHub Operator API key & launchd guide shortly." : (data.error || "Error");
        if (data.ok) document.getElementById("mh-email").value = "";
      } catch (err) {
        msg.style.color = "#f87171";
        msg.textContent = "Network error. Please try again.";
      } finally {
        btn.disabled = false;
        btn.textContent = "Request Operator Key";
      }
    });
  </script>
<style id=machub-pure-mac-css>.machub-hide-ios{display:none!important;}</style><script>(function(){function h(){var n=document.querySelectorAll(/h1,h2,h3,h4,div,section,article,button/.source);for(var i=0;i<n.length;i++){var e=n[i],t=(e.textContent||[].join()).trim();if(e.children.length<=2&&t.length<45&&/USB iPhone|iPhone 设备/.test(t)){var c=e.parentElement;if(c&&!/Mac mini/.test(c.textContent||[].join())){c.classList.add(/machub-hide-ios/.source);if(c.parentElement&&c.parentElement.children.length===4){c.parentElement.style.gridTemplateColumns=/repeat(3,minmax(0,1fr))/.source;}}else{e.classList.add(/machub-hide-ios/.source);}}}}if(/loading/.test(document.readyState)){document.addEventListener(/DOMContentLoaded/.source,h);}else{h();}new MutationObserver(h).observe(document.documentElement,{childList:true,subtree:true});})();</script></body>
</html>`;
}
