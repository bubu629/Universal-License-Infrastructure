import { syncPolicyWhitelist, revokeTenantSession, CfZtEnv } from "./cf_zerotrust";

export interface MacHubNodeRow {
  id: string;
  hostname?: string | null;
  status: string;
  cf_policy_id: string | null;
  vnc_url: string | null;
  ssh_url: string | null;
  reset_mode: string | null;
  tenant_email: string | null;
  portal_token: string | null;
  lease_expires_at: number | null;
}

export interface AgentTaskRow {
  id: string;
  node_id: string;
  action: string;
  status: string;
  payload: string | null;
  created_at: number;
  completed_at: number | null;
}

function randomCode(len: number): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

function escapeHtml(input: string): string {
  const amp = String.fromCharCode(38);
  return input
    .replaceAll(amp, amp + "amp;")
    .replaceAll(String.fromCharCode(60), amp + "lt;")
    .replaceAll(String.fromCharCode(62), amp + "gt;")
    .replaceAll(String.fromCharCode(34), amp + "quot;")
    .replaceAll(String.fromCharCode(39), amp + "#39;");
}

export async function startRental(
  env: CfZtEnv,
  db: D1Database,
  nodeId: string,
  tenantEmail: string,
  hours: number
) {
  const node = await db
    .prepare("SELECT id, cf_policy_id, status FROM machub_nodes WHERE id = ?")
    .bind(nodeId)
    .first<MacHubNodeRow>();

  if (!node) throw new Error("Node not found");
  if (!node.cf_policy_id) throw new Error("Node missing cf_policy_id");

  const normalizedEmail = tenantEmail.trim().toLowerCase();
  const zt = await syncPolicyWhitelist(env, node.cf_policy_id, normalizedEmail);
  if (!zt.ok) throw new Error(`CF Access update failed: ${zt.error}`);

  const portalToken = randomCode(24);
  const expiresAt = Date.now() + hours * 3600 * 1000;

  await db
    .prepare(
      `UPDATE machub_nodes
       SET status = 'rented', tenant_email = ?, portal_token = ?, lease_expires_at = ?
       WHERE id = ?`
    )
    .bind(normalizedEmail, portalToken, expiresAt, nodeId)
    .run();

  return {
    nodeId,
    tenantEmail: normalizedEmail,
    portalToken,
    expiresAt,
    portalUrl: `https://machub.aiptv.io/portal/${portalToken}`,
  };
}

export async function reclaimNode(env: CfZtEnv, db: D1Database, nodeId: string) {
  const node = await db
    .prepare("SELECT id, cf_policy_id, tenant_email, reset_mode FROM machub_nodes WHERE id = ?")
    .bind(nodeId)
    .first<MacHubNodeRow>();

  if (!node) throw new Error("Node not found");

  if (node.cf_policy_id) {
    const zt = await syncPolicyWhitelist(env, node.cf_policy_id, null);
    if (!zt.ok) throw new Error(`CF Access revoke whitelist failed: ${zt.error}`);
  }
  if (node.tenant_email) {
    await revokeTenantSession(env, node.tenant_email);
  }

  const taskId = `rst_${randomCode(12)}`;
  const nextVncPassword = randomCode(8);
  const action = node.reset_mode === "standard_user" ? "reset_standard_user" : "reset_tart_vm";

  await db.batch([
    db
      .prepare(
        `UPDATE machub_nodes
         SET status = 'resetting', tenant_email = NULL, portal_token = NULL, lease_expires_at = NULL
         WHERE id = ?`
      )
      .bind(nodeId),
    db
      .prepare(
        `UPDATE machub_leases
         SET status = 'reclaimed', updated_at = ?
         WHERE node_id = ? AND status IN ('provisioning','active','frozen','reclaiming')`
      )
      .bind(Math.floor(Date.now() / 1000), nodeId),
    db
      .prepare(
        `INSERT INTO machub_agent_tasks (id, node_id, action, status, payload, created_at)
         VALUES (?, ?, ?, 'pending', ?, ?)`
      )
      .bind(taskId, nodeId, action, JSON.stringify({ nextVncPassword }), Date.now()),
  ]);

  return { nodeId, taskId, action, status: "resetting" };
}

export async function sweepExpiredRentals(env: CfZtEnv, db: D1Database) {
  const { results } = await db
    .prepare("SELECT id FROM machub_nodes WHERE status = 'rented' AND lease_expires_at <= ?")
    .bind(Date.now())
    .all<{ id: string }>();

  const reclaimed = [];
  for (const row of results) {
    reclaimed.push(await reclaimNode(env, db, row.id));
  }
  return reclaimed;
}

export async function pollAgentTask(db: D1Database, nodeId: string) {
  const task = await db
    .prepare(
      `SELECT id, node_id, action, status, payload, created_at
       FROM machub_agent_tasks
       WHERE node_id = ? AND status = 'pending'
       ORDER BY created_at ASC
       LIMIT 1`
    )
    .bind(nodeId)
    .first<AgentTaskRow>();

  if (!task) return null;

  await db
    .prepare("UPDATE machub_agent_tasks SET status = 'running' WHERE id = ?")
    .bind(task.id)
    .run();

  return {
    id: task.id,
    action: task.action,
    payload: task.payload ? JSON.parse(task.payload) : {},
  };
}

export async function completeAgentTask(
  db: D1Database,
  nodeId: string,
  taskId: string,
  ok: boolean,
  readyStatus = "online"
) {
  const finalTaskStatus = ok ? "completed" : "failed";
  const stmts: D1PreparedStatement[] = [
    db
      .prepare(
        `UPDATE machub_agent_tasks
         SET status = ?, completed_at = ?
         WHERE id = ? AND node_id = ?`
      )
      .bind(finalTaskStatus, Date.now(), taskId, nodeId),
  ];

  if (ok) {
    stmts.push(
      db
        .prepare("UPDATE machub_nodes SET status = ? WHERE id = ? AND status = 'resetting'")
        .bind(readyStatus, nodeId)
    );
  }

  await db.batch(stmts);
  return { taskId, nodeId, status: finalTaskStatus };
}

export function renderPortalHtml(node: MacHubNodeRow): string {
  const expireStr = node.lease_expires_at
    ? new Date(node.lease_expires_at).toLocaleString("zh-CN", { timeZone: "UTC" }) + " UTC"
    : "未知";
  const email = escapeHtml(node.tenant_email || "");
  const vncUrl = escapeHtml(node.vnc_url || "#");
  const sshUrl = escapeHtml(node.ssh_url || "#");

  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>MacHub 租客交付门户</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, sans-serif; background: #0f172a; color: #f8fafc; display: flex; justify-content: center; padding: 40px 16px; margin: 0; }
    .card { background: #1e293b; border-radius: 12px; padding: 28px; max-width: 480px; width: 100%; box-shadow: 0 10px 25px rgba(0,0,0,.3); }
    .btn { display: block; text-align: center; padding: 14px; border-radius: 8px; text-decoration: none; font-weight: 600; margin-top: 12px; }
    .vnc { background: #3b82f6; color: #fff; }
    .ssh { background: #334155; color: #e2e8f0; }
    .meta { font-size: 14px; color: #94a3b8; margin-top: 16px; line-height: 1.6; }
  </style>
</head>
<body>
  <div class="card">
    <h2 style="margin-top:0">Mac mini 专属接入</h2>
    <p class="meta">授权邮箱：<b>${email}</b><br/>租期截止：<b>${escapeHtml(expireStr)}</b></p>
    <a class="btn vnc" href="${vncUrl}" target="_blank" rel="noopener">打开浏览器桌面 (VNC)</a>
    <a class="btn ssh" href="${sshUrl}" target="_blank" rel="noopener">打开浏览器终端 (SSH)</a>
    <p class="meta">首次点击将跳转至 Cloudflare Zero Trust 验证页，输入上方授权邮箱获取 6 位一次性验证码（One-time PIN）即可免客户端直连。</p>
  </div>
</body>
</html>`;
}
