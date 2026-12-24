import { Hono } from "hono";

export type GuardBindings = {
  DB: D1Database;
  CACHE?: KVNamespace;
  TELEGRAM_BOT_TOKEN?: string;
  ADMIN_TELEGRAM_CHAT_ID?: string;
};

type GuardVars = {
  tenant: { id: string; name: string; email: string; plan: string };
};

export const MIN_LEASE_DAYS = 90;
export const GRACE_FREEZE_HOURS = 48;
const HARDCODED_ADMIN_TG_ID = "7162563887";

export async function sha256Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function randHex(bytesLen: number): string {
  const b = new Uint8Array(bytesLen);
  crypto.getRandomValues(b);
  return [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
}

function escXml(s: string): string {
  return String(s || "")
    .replace(/&/g, "\x26amp;")
    .replace(/</g, "\x26lt;")
    .replace(/>/g, "\x26gt;")
    .replace(/"/g, "\x26quot;");
}

export async function sendTelegramAlert(env: GuardBindings, tenantId: string, text: string) {
  if (!env.TELEGRAM_BOT_TOKEN) return;
  const targets = new Set<string>();
  const adminChat = String(env.ADMIN_TELEGRAM_CHAT_ID || HARDCODED_ADMIN_TG_ID).trim();
  if (adminChat) targets.add(adminChat);

  try {
    const linked = await env.DB.prepare(
      `SELECT tg_user_id FROM machub_tg_links WHERE tenant_id = ? AND role = 'admin'`
    ).bind(tenantId).all<{ tg_user_id: string }>();
    for (const row of linked.results || []) {
      if (row.tg_user_id) targets.add(String(row.tg_user_id));
    }
  } catch {}

  for (const chatId of targets) {
    await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        disable_web_page_preview: true,
      }),
    }).catch(() => {});
  }
}

export async function requireGuardTenant(c: any, next: any) {
  const auth = c.req.header("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return c.json({ ok: false, error: "MISSING_BEARER_TOKEN" }, 401);
  const keyHash = await sha256Hex(auth.slice(7).trim());
  const tenant = await c.env.DB.prepare(
    `SELECT id, name, email, plan FROM tenants WHERE api_key_hash = ?`
  ).bind(keyHash).first();
  if (!tenant) return c.json({ ok: false, error: "INVALID_API_KEY" }, 401);
  c.set("tenant", tenant);
  await next();
}

export async function getFleetGuardOverview(db: D1Database, tenantId: string) {
  const now = Math.floor(Date.now() / 1000);
  const [clustersRes, nodesRes, secRes, leasesRes, iphonesRes] = await Promise.all([
    db.prepare(`SELECT * FROM machub_clusters WHERE tenant_id = ? ORDER BY created_at DESC`).bind(tenantId).all<any>(),
    db.prepare(`SELECT id, cluster_id, role, hostname, serial_number, chip_model, ram_gb, storage_gb, tailscale_ip, status, load_1m, last_heartbeat_at FROM machub_nodes WHERE tenant_id = ? ORDER BY role ASC, created_at DESC`).bind(tenantId).all<any>(),
    db.prepare(`SELECT * FROM machub_node_security WHERE tenant_id = ?`).bind(tenantId).all<any>(),
    db.prepare(
      `SELECT l.*, p.portal_token, p.mac_username, p.mac_password, p.ssh_cmd, p.vnc_url, p.provision_note
       FROM machub_leases l
       LEFT JOIN machub_lease_portals p ON p.lease_id = l.id
       INNER JOIN machub_clusters c ON c.id = l.cluster_id
       WHERE c.tenant_id = ?
       ORDER BY l.created_at DESC LIMIT 100`
    ).bind(tenantId).all<any>(),
    db.prepare(`SELECT * FROM machub_iphones WHERE tenant_id = ? ORDER BY updated_at DESC`).bind(tenantId).all<any>(),
  ]);

  const secMap = new Map<string, any>();
  for (const s of secRes.results || []) secMap.set(s.node_id, s);

  const nodes = (nodesRes.results || []).map((n: any) => {
    const online = !!(n.last_heartbeat_at && now - Number(n.last_heartbeat_at) <= 180);
    const sec = secMap.get(n.id) || {
      activation_lock: "unknown",
      mdm_enrolled: 0,
      supervised: 0,
      filevault: "unknown",
      extra_admins_json: "[]",
      alert_level: "warn",
      security_note: "Pending first security telemetry check",
    };
    return { ...n, online, security: sec };
  });

  const iphones = (iphonesRes.results || []).map((p: any) => ({
    ...p,
    online: !!(p.last_seen_at && now - Number(p.last_seen_at) <= 240),
  }));

  return {
    min_lease_days: MIN_LEASE_DAYS,
    grace_freeze_hours: GRACE_FREEZE_HOURS,
    clusters: clustersRes.results || [],
    nodes,
    leases: leasesRes.results || [],
    iphones,
  };
}

export async function createGuardedMacLease(
  db: D1Database,
  tenantId: string,
  input: { cluster_id: string; node_id: string; customer_email: string; duration_days?: number; plan_tier?: string; force?: boolean }
) {
  const durationDays = Number(input.duration_days ?? MIN_LEASE_DAYS);
  if (!Number.isFinite(durationDays) || durationDays < MIN_LEASE_DAYS) {
    return { ok: false, status: 400, error: "MIN_LEASE_90_DAYS_REQUIRED", message: `Minimum lease duration is ${MIN_LEASE_DAYS} days (3 months).` };
  }
  const email = String(input.customer_email || "").trim().toLowerCase();
  if (!email || !email.includes("@")) {
    return { ok: false, status: 400, error: "INVALID_CUSTOMER_EMAIL" };
  }

  const worker = await db.prepare(
    `SELECT * FROM machub_nodes WHERE id = ? AND cluster_id = ? AND tenant_id = ? AND role = 'worker'`
  ).bind(input.node_id, input.cluster_id, tenantId).first<any>();
  if (!worker) return { ok: false, status: 404, error: "WORKER_NODE_NOT_FOUND" };

  const ctrl = await db.prepare(
    `SELECT * FROM machub_nodes WHERE cluster_id = ? AND tenant_id = ? AND role = 'control' ORDER BY last_heartbeat_at DESC LIMIT 1`
  ).bind(input.cluster_id, tenantId).first<any>();
  const now = Math.floor(Date.now() / 1000);
  if (!ctrl || !ctrl.last_heartbeat_at || now - Number(ctrl.last_heartbeat_at) > 180) {
    return { ok: false, status: 409, error: "CONTROL_HOST_OFFLINE", message: "Your Control Mac mini must be online to provision a worker." };
  }

  const activeLease = await db.prepare(
    `SELECT id FROM machub_leases WHERE node_id = ? AND status IN ('provisioning','active','frozen','reclaiming') LIMIT 1`
  ).bind(worker.id).first<any>();
  if (activeLease) {
    return { ok: false, status: 409, error: "NODE_ALREADY_LEASED", lease_id: activeLease.id };
  }

  const sec = await db.prepare(`SELECT * FROM machub_node_security WHERE node_id = ?`).bind(worker.id).first<any>();
  if (sec && sec.alert_level === "critical" && !input.force) {
    return {
      ok: false,
      status: 409,
      error: "NODE_SECURITY_LOCK_ALERT",
      message: sec.security_note || "Activation Lock or unauthorized admin detected. Clear before renting.",
    };
  }

  const sshInfo = await db.prepare(`SELECT ssh_user FROM machub_node_ssh WHERE node_id = ?`).bind(worker.id).first<any>();
  const leaseId = `lse_${randHex(8)}`;
  const portalToken = `mpt_${randHex(12)}`;
  const cmdId = `cmd_${randHex(8)}`;
  const macUser = `rent_${randHex(3)}`;
  const macPass = `Mh${randHex(6)}!9`;
  const expiresAt = now + Math.floor(durationDays * 86400);
  const planTier = String(input.plan_tier || (durationDays >= 360 ? "annual" : durationDays >= 180 ? "semiannual" : "quarterly"));

  const payload = JSON.stringify({
    lease_id: leaseId,
    worker_ip: worker.tailscale_ip || "",
    worker_ssh_user: sshInfo?.ssh_user || "",
    mac_username: macUser,
    mac_password: macPass,
    customer_email: email,
    duration_days: durationDays,
  });

  await db.batch([
    db.prepare(
      `INSERT INTO machub_leases (id, cluster_id, node_id, customer_email, plan_tier, remote_endpoint, status, expires_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'provisioning', ?, ?, ?)`
    ).bind(leaseId, input.cluster_id, worker.id, email, planTier, worker.tailscale_ip || null, expiresAt, now, now),
    db.prepare(
      `INSERT INTO machub_lease_portals (lease_id, portal_token, tenant_id, cluster_id, node_id, customer_email, mac_username, mac_password, remote_endpoint, provision_note, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Queued on Control Mac mini (minimum 90-day lease).', ?, ?)`
    ).bind(leaseId, portalToken, tenantId, input.cluster_id, worker.id, email, macUser, macPass, worker.tailscale_ip || null, now, now),
    db.prepare(
      `INSERT INTO machub_commands (id, cluster_id, control_node_id, target_node_id, action, payload, status, created_at)
       VALUES (?, ?, ?, ?, 'provision_lease', ?, 'queued', ?)`
    ).bind(cmdId, input.cluster_id, ctrl.id, worker.id, payload, now),
  ]);

  return {
    ok: true,
    lease_id: leaseId,
    portal_token: portalToken,
    portal_url: `https://machub.aiptv.io/portal/${portalToken}`,
    tg_renter_url: `https://machub.aiptv.io/machub/tg?portal=${portalToken}`,
    command_id: cmdId,
    expires_at: expiresAt,
    duration_days: durationDays,
  };
}

export async function dispatchLeaseLifecycle(
  db: D1Database,
  tenantId: string,
  leaseId: string,
  mode: "freeze" | "unfreeze" | "reclaim",
  opts: { extend_days?: number; reboot?: boolean } = {}
) {
  const lease = await db.prepare(
    `SELECT l.*, c.tenant_id, n.tailscale_ip, p.mac_username
     FROM machub_leases l
     INNER JOIN machub_clusters c ON c.id = l.cluster_id
     INNER JOIN machub_nodes n ON n.id = l.node_id
     LEFT JOIN machub_lease_portals p ON p.lease_id = l.id
     WHERE l.id = ? AND c.tenant_id = ?`
  ).bind(leaseId, tenantId).first<any>();
  if (!lease) return { ok: false, status: 404, error: "LEASE_NOT_FOUND" };

  const ctrl = await db.prepare(
    `SELECT id, last_heartbeat_at FROM machub_nodes WHERE cluster_id = ? AND role = 'control' ORDER BY last_heartbeat_at DESC LIMIT 1`
  ).bind(lease.cluster_id).first<any>();
  const now = Math.floor(Date.now() / 1000);
  if (!ctrl) return { ok: false, status: 409, error: "CONTROL_HOST_MISSING" };

  const sshInfo = await db.prepare(`SELECT ssh_user FROM machub_node_ssh WHERE node_id = ?`).bind(lease.node_id).first<any>();
  const cmdId = `cmd_${randHex(8)}`;
  const action = mode === "freeze" ? "freeze_lease" : mode === "unfreeze" ? "unfreeze_lease" : "reclaim_lease";
  const nextStatus = mode === "freeze" ? "frozen" : mode === "unfreeze" ? "active" : "reclaiming";

  let newExpiresAt = lease.expires_at;
  if (mode === "unfreeze" && opts.extend_days && Number(opts.extend_days) > 0) {
    if (Number(opts.extend_days) < MIN_LEASE_DAYS) {
      return { ok: false, status: 400, error: "MIN_RENEWAL_90_DAYS_REQUIRED" };
    }
    const baseTs = Math.max(now, Number(lease.expires_at || now));
    newExpiresAt = baseTs + Math.floor(Number(opts.extend_days) * 86400);
  }

  const note =
    mode === "freeze"
      ? `Frozen (48h grace period until ${new Date((now + GRACE_FREEZE_HOURS * 3600) * 1000).toISOString().slice(0, 16)}Z). Data preserved; remote login locked.`
      : mode === "unfreeze"
      ? "Unfrozen and restored remote SSH/VNC access."
      : "Deep reclaim queued: purging tenant user, /tmp, /Users/Shared, crontab & verifying anti-lock state.";

  const payload = JSON.stringify({
    lease_id: lease.id,
    worker_ip: lease.tailscale_ip || "",
    worker_ssh_user: sshInfo?.ssh_user || "",
    mac_username: lease.mac_username || "",
    reboot: opts.reboot === true,
  });

  await db.batch([
    db.prepare(`UPDATE machub_leases SET status = ?, expires_at = ?, updated_at = ? WHERE id = ?`)
      .bind(nextStatus, newExpiresAt, now, lease.id),
    db.prepare(`UPDATE machub_lease_portals SET provision_note = ?, updated_at = ? WHERE lease_id = ?`)
      .bind(note, now, lease.id),
    db.prepare(
      `INSERT INTO machub_commands (id, cluster_id, control_node_id, target_node_id, action, payload, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'queued', ?)`
    ).bind(cmdId, lease.cluster_id, ctrl.id, lease.node_id, action, payload, now),
  ]);

  return { ok: true, lease_id: lease.id, status: nextStatus, action, command_id: cmdId, expires_at: newExpiresAt };
}

export async function assignGuardedIphone(
  db: D1Database,
  tenantId: string,
  udid: string,
  input: { customer_email: string; duration_days?: number; force?: boolean }
) {
  const durationDays = Number(input.duration_days ?? MIN_LEASE_DAYS);
  if (!Number.isFinite(durationDays) || durationDays < MIN_LEASE_DAYS) {
    return { ok: false, status: 400, error: "MIN_LEASE_90_DAYS_REQUIRED" };
  }
  const email = String(input.customer_email || "").trim().toLowerCase();
  if (!email || !email.includes("@")) return { ok: false, status: 400, error: "INVALID_CUSTOMER_EMAIL" };

  const dev = await db.prepare(`SELECT * FROM machub_iphones WHERE udid = ? AND tenant_id = ?`).bind(udid, tenantId).first<any>();
  if (!dev) return { ok: false, status: 404, error: "IPHONE_NOT_FOUND" };
  if (dev.activation_lock === "enabled" && !input.force) {
    return { ok: false, status: 409, error: "IPHONE_ACTIVATION_LOCK_ENABLED" };
  }

  const now = Math.floor(Date.now() / 1000);
  const leaseId = `ilse_${randHex(6)}`;
  const portalToken = `ipt_${randHex(10)}`;
  const expiresAt = now + Math.floor(durationDays * 86400);

  await db.prepare(
    `UPDATE machub_iphones SET status = 'leased', current_lease_id = ?, customer_email = ?, portal_token = ?, expires_at = ?, updated_at = ?
     WHERE udid = ? AND tenant_id = ?`
  ).bind(leaseId, email, portalToken, expiresAt, now, udid, tenantId).run();

  return {
    ok: true,
    udid,
    lease_id: leaseId,
    portal_token: portalToken,
    tg_renter_url: `https://machub.aiptv.io/machub/tg?portal=${portalToken}`,
    expires_at: expiresAt,
    duration_days: durationDays,
  };
}

export async function reclaimGuardedIphone(
  db: D1Database,
  tenantId: string,
  udid: string,
  blueprintName = ""
) {
  const dev = await db.prepare(`SELECT * FROM machub_iphones WHERE udid = ? AND tenant_id = ?`).bind(udid, tenantId).first<any>();
  if (!dev) return { ok: false, status: 404, error: "IPHONE_NOT_FOUND" };

  const now = Math.floor(Date.now() / 1000);
  const cmdId = `cmd_${randHex(8)}`;
  const payload = JSON.stringify({
    udid: dev.udid,
    ecid: dev.ecid || "",
    blueprint: blueprintName,
  });

  await db.batch([
    db.prepare(`UPDATE machub_iphones SET status = 'reclaiming', updated_at = ? WHERE udid = ?`).bind(now, udid),
    db.prepare(
      `INSERT INTO machub_commands (id, cluster_id, control_node_id, target_node_id, action, payload, status, created_at)
       VALUES (?, ?, ?, NULL, 'reclaim_iphone', ?, 'queued', ?)`
    ).bind(cmdId, dev.cluster_id, dev.control_node_id, payload, now),
  ]);

  return { ok: true, udid, status: "reclaiming", command_id: cmdId };
}

export const machubGuardRoutes = new Hono<{ Bindings: GuardBindings; Variables: GuardVars }>();

// 1. 下载防锁机 Apple Configuration Profile (.mobileconfig) — 可导入 ABM/MDM 或本地预装
machubGuardRoutes.get("/antilock.mobileconfig", (c) => {
  const org = escXml(c.req.query("org") || "MacHub Fleet Operations");
  const plist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>PayloadContent</key>
  <array>
    <dict>
      <key>PayloadType</key>
      <string>com.apple.applicationaccess</string>
      <key>PayloadVersion</key>
      <integer>1</integer>
      <key>PayloadIdentifier</key>
      <string>io.aiptv.machub.antilock.restrictions</string>
      <key>PayloadUUID</key>
      <string>7B5D4A10-9F21-4F7D-8C22-112233445501</string>
      <key>PayloadDisplayName</key>
      <string>MacHub Anti-Lock Restrictions</string>
      <key>allowEraseContentAndSettings</key>
      <false/>
      <key>allowAccountModification</key>
      <false/>
      <key>allowFindMyDevice</key>
      <false/>
      <key>allowFindMyFriendsModification</key>
      <false/>
      <key>allowCloudDocumentSync</key>
      <false/>
    </dict>
    <dict>
      <key>PayloadType</key>
      <string>com.apple.systempreferences</string>
      <key>PayloadVersion</key>
      <integer>1</integer>
      <key>PayloadIdentifier</key>
      <string>io.aiptv.machub.antilock.sysprefs</string>
      <key>PayloadUUID</key>
      <string>7B5D4A10-9F21-4F7D-8C22-112233445502</string>
      <key>PayloadDisplayName</key>
      <string>Lock Sensitive System Settings</string>
      <key>DisabledPreferencePanes</key>
      <array>
        <string>com.apple.preferences.AppleIDPrefPane</string>
        <string>com.apple.preferences.icloud</string>
        <string>com.apple.preference.startupdisk</string>
        <string>com.apple.preferences.users</string>
      </array>
    </dict>
  </array>
  <key>PayloadDescription</key>
  <string>Prevents rental tenants from enabling Activation Lock, modifying Apple ID/Find My, or erasing fleet hardware. Deploy via ABM + MDM Supervised mode for hardware-level lock prevention.</string>
  <key>PayloadDisplayName</key>
  <string>MacHub Anti-Lock Guard Profile</string>
  <key>PayloadIdentifier</key>
  <string>io.aiptv.machub.antilock.profile</string>
  <key>PayloadOrganization</key>
  <string>${org}</string>
  <key>PayloadRemovalDisallowed</key>
  <true/>
  <key>PayloadScope</key>
  <string>System</string>
  <key>PayloadType</key>
  <string>Configuration</string>
  <key>PayloadUUID</key>
  <string>7B5D4A10-9F21-4F7D-8C22-112233445500</string>
  <key>PayloadVersion</key>
  <integer>1</integer>
</dict>
</plist>`;

  return new Response(plist, {
    status: 200,
    headers: {
      "Content-Type": "application/x-apple-aspen-config; charset=utf-8",
      "Content-Disposition": 'attachment; filename="machub-antilock.mobileconfig"',
      "Cache-Control": "no-store",
    },
  });
});

// 2. Agent 防锁遥测 + USB iPhone 拓扑上报（由 Control / Worker 节点携带 agent_token 调用）
machubGuardRoutes.post("/telemetry", async (c) => {
  const auth = c.req.header("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return c.json({ ok: false, error: "MISSING_AGENT_TOKEN" }, 401);
  const tokenHash = await sha256Hex(auth.slice(7).trim());
  const node = await c.env.DB.prepare(
    `SELECT id, cluster_id, tenant_id, role, hostname, cf_policy_id, reset_mode FROM machub_nodes WHERE agent_token_hash = ?`
  ).bind(tokenHash).first<any>();
  if (!node) return c.json({ ok: false, error: "INVALID_AGENT_TOKEN" }, 401);

  const b = await c.req.json<any>().catch(() => ({}));
  const now = Math.floor(Date.now() / 1000);
  const activationLock = String(b.activation_lock || "unknown").toLowerCase();
  const mdmEnrolled = b.mdm_enrolled ? 1 : 0;
  const supervised = b.supervised ? 1 : 0;
  const filevault = String(b.filevault || "unknown").toLowerCase();
  const recoveryLock = String(b.recovery_lock || "unknown").toLowerCase();
  const extraAdmins = Array.isArray(b.extra_admins) ? b.extra_admins.map(String).slice(0, 20) : [];

  const issues: string[] = [];
  let alertLevel: "ok" | "warn" | "critical" = "ok";
  if (activationLock === "enabled") {
    if (node.role === "worker") {
      alertLevel = "critical";
      issues.push("Activation Lock ENABLED");
    } else {
      issues.push("Owner Find My ON (Control Host normal)");
    }
  }
  if (extraAdmins.length > 0) {
    alertLevel = "critical";
    issues.push(`Unexpected admin(s): ${extraAdmins.join(",")}`);
  }
  const isControl = node.role === "control";
  const isZtTart = Boolean(node.cf_policy_id) && String(node.reset_mode || "") === "tart_vm";
  if (alertLevel !== "critical") {
    if (isControl) {
      if (!issues.length) issues.push("Control Host healthy");
    } else {
      if (!mdmEnrolled && !isZtTart) {
        alertLevel = "warn";
        issues.push("MDM not enrolled (recommend ABM+MDM)");
      } else if (isZtTart && !mdmEnrolled) {
        issues.push("Zero Trust + Tart VM isolated");
      }
      if (filevault === "on") {
        alertLevel = "warn";
        issues.push("FileVault ON");
      }
    }
  }
  const securityNote = issues.length ? issues.join(" | ") : "All anti-lock checks passed";

  await c.env.DB.prepare(
    `INSERT INTO machub_node_security (node_id, cluster_id, tenant_id, activation_lock, mdm_enrolled, supervised, filevault, recovery_lock, extra_admins_json, alert_level, security_note, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(node_id) DO UPDATE SET
       activation_lock=excluded.activation_lock,
       mdm_enrolled=excluded.mdm_enrolled,
       supervised=excluded.supervised,
       filevault=excluded.filevault,
       recovery_lock=excluded.recovery_lock,
       extra_admins_json=excluded.extra_admins_json,
       alert_level=excluded.alert_level,
       security_note=excluded.security_note,
       updated_at=excluded.updated_at`
  ).bind(
    node.id,
    node.cluster_id,
    node.tenant_id,
    activationLock,
    mdmEnrolled,
    supervised,
    filevault,
    recoveryLock,
    JSON.stringify(extraAdmins),
    alertLevel,
    securityNote,
    now
  ).run();

  if (alertLevel === "critical") {
    const throttleKey = `machub_alert:${node.id}:${alertLevel}`;
    const recent = c.env.CACHE ? await c.env.CACHE.get(throttleKey) : null;
    if (!recent) {
      if (c.env.CACHE) await c.env.CACHE.put(throttleKey, "1", { expirationTtl: 1800 });
      c.executionCtx.waitUntil(
        sendTelegramAlert(
          c.env,
          node.tenant_id,
          `🚨 MacHub 防锁红色告警\n节点: ${node.hostname} (${node.id})\n异常: ${securityNote}\n请立即打开 Telegram Mini App 冻结或核查该机器。`
        )
      );
    }
  }

  // 若为 Control 管理机，同步上报 USB 挂载的 iPhone 集群列表
  let iphoneCount = 0;
  if (node.role === "control" && Array.isArray(b.iphones)) {
    for (const raw of b.iphones.slice(0, 64)) {
      const udid = String(raw.udid || "").trim();
      if (!udid) continue;
      iphoneCount++;
      const ecid = raw.ecid ? String(raw.ecid).trim() : null;
      const modelName = String(raw.model_name || "iPhone").slice(0, 80);
      const iosVersion = raw.ios_version ? String(raw.ios_version).slice(0, 32) : null;
      const devSup = raw.supervised ? 1 : 0;
      const devAct = String(raw.activation_lock || "unknown").toLowerCase();
      const bat = Number.isFinite(Number(raw.battery_pct)) ? Number(raw.battery_pct) : null;

      await c.env.DB.prepare(
        `INSERT INTO machub_iphones (udid, ecid, cluster_id, control_node_id, tenant_id, model_name, ios_version, supervised, activation_lock, battery_pct, status, last_seen_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ready', ?, ?)
         ON CONFLICT(udid) DO UPDATE SET
           ecid=COALESCE(excluded.ecid, machub_iphones.ecid),
           control_node_id=excluded.control_node_id,
           model_name=excluded.model_name,
           ios_version=COALESCE(excluded.ios_version, machub_iphones.ios_version),
           supervised=excluded.supervised,
           activation_lock=excluded.activation_lock,
           battery_pct=COALESCE(excluded.battery_pct, machub_iphones.battery_pct),
           last_seen_at=excluded.last_seen_at,
           updated_at=excluded.updated_at`
      ).bind(udid, ecid, node.cluster_id, node.id, node.tenant_id, modelName, iosVersion, devSup, devAct, bat, now, now).run();

      if (devAct === "enabled") {
        const k = `machub_iphone_alert:${udid}`;
        const hit = c.env.CACHE ? await c.env.CACHE.get(k) : null;
        if (!hit) {
          if (c.env.CACHE) await c.env.CACHE.put(k, "1", { expirationTtl: 1800 });
          c.executionCtx.waitUntil(
            sendTelegramAlert(
              c.env,
              node.tenant_id,
              `🚨 MacHub iPhone 防锁告警\n设备: ${modelName} (${udid.slice(-8)})\n管理机: ${node.hostname}\n状态: Activation Lock 已开启，请通过 ABM/MDM 核查。`
            )
          );
        }
      }
    }
  }

  return c.json({ ok: true, node_id: node.id, alert_level: alertLevel, iphones_synced: iphoneCount });
});

// 3. 租户鉴权接口：集群安全总览、90天起租、冻结/解冻/深度回收、iPhone 分配与擦除
machubGuardRoutes.get("/overview", requireGuardTenant, async (c) => {
  const tenant = c.get("tenant");
  const data = await getFleetGuardOverview(c.env.DB, tenant.id);
  return c.json({ ok: true, ...data });
});

machubGuardRoutes.post("/leases", requireGuardTenant, async (c) => {
  const tenant = c.get("tenant");
  const body = await c.req.json<any>().catch(() => ({}));
  const res = await createGuardedMacLease(c.env.DB, tenant.id, body);
  return c.json(res, (res.status || 200) as any);
});

machubGuardRoutes.post("/leases/:id/freeze", requireGuardTenant, async (c) => {
  const tenant = c.get("tenant");
  const res = await dispatchLeaseLifecycle(c.env.DB, tenant.id, c.req.param("id"), "freeze");
  return c.json(res, (res.status || 200) as any);
});

machubGuardRoutes.post("/leases/:id/unfreeze", requireGuardTenant, async (c) => {
  const tenant = c.get("tenant");
  const body = await c.req.json<any>().catch(() => ({}));
  const res = await dispatchLeaseLifecycle(c.env.DB, tenant.id, c.req.param("id"), "unfreeze", {
    extend_days: body.extend_days ? Number(body.extend_days) : 0,
  });
  return c.json(res, (res.status || 200) as any);
});

machubGuardRoutes.post("/leases/:id/reclaim", requireGuardTenant, async (c) => {
  const tenant = c.get("tenant");
  const body = await c.req.json<any>().catch(() => ({}));
  const res = await dispatchLeaseLifecycle(c.env.DB, tenant.id, c.req.param("id"), "reclaim", {
    reboot: body.reboot === true,
  });
  return c.json(res, (res.status || 200) as any);
});

machubGuardRoutes.post("/iphones/:udid/assign", requireGuardTenant, async (c) => {
  const tenant = c.get("tenant");
  const body = await c.req.json<any>().catch(() => ({}));
  const res = await assignGuardedIphone(c.env.DB, tenant.id, c.req.param("udid"), body);
  return c.json(res, (res.status || 200) as any);
});

machubGuardRoutes.post("/iphones/:udid/reclaim", requireGuardTenant, async (c) => {
  const tenant = c.get("tenant");
  const body = await c.req.json<any>().catch(() => ({}));
  const res = await reclaimGuardedIphone(c.env.DB, tenant.id, c.req.param("udid"), String(body.blueprint || ""));
  return c.json(res, (res.status || 200) as any);
});

// 4. 自动到期检查：将已过期租约自动切入 48h 冻结态（不直接删数据）并推送 Telegram 提醒
machubGuardRoutes.post("/sweep-expired", requireGuardTenant, async (c) => {
  const tenant = c.get("tenant");
  const now = Math.floor(Date.now() / 1000);
  const expired = await c.env.DB.prepare(
    `SELECT l.id, l.customer_email, l.node_id FROM machub_leases l
     INNER JOIN machub_clusters cl ON cl.id = l.cluster_id
     WHERE cl.tenant_id = ? AND l.status = 'active' AND l.expires_at IS NOT NULL AND l.expires_at <= ?`
  ).bind(tenant.id, now).all<any>();

  const frozenIds: string[] = [];
  for (const row of expired.results || []) {
    const r = await dispatchLeaseLifecycle(c.env.DB, tenant.id, row.id, "freeze");
    if (r.ok) frozenIds.push(row.id);
  }
  if (frozenIds.length) {
    c.executionCtx.waitUntil(
      sendTelegramAlert(
        c.env,
        tenant.id,
        `⏸ MacHub 到期自动冻结提醒\n已将 ${frozenIds.length} 条到期租约切入 48 小时宽限冻结态（数据保留，远程已锁定）。\n租约 ID: ${frozenIds.join(", ")}\n宽限期满后请在 Telegram Mini App 一键回收复原。`
      )
    );
  }
  return c.json({ ok: true, frozen_count: frozenIds.length, frozen_ids: frozenIds });
});


// 5. 电脑浏览器租客交付页公开接口（凭高熵 portal_token 鉴权，兼容 Mac mini 与 iPhone）
machubGuardRoutes.get("/public-portal/:token", async (c) => {
  const token = String(c.req.param("token") || "").trim();
  if (!token || token.length < 8) return c.json({ ok: false, error: "PORTAL_NOT_FOUND" }, 404);
  const now = Math.floor(Date.now() / 1000);

  const mac = await c.env.DB.prepare(
    `SELECT p.lease_id, p.portal_token, p.customer_email, p.mac_username, p.mac_password,
            p.remote_endpoint, p.ssh_cmd, p.vnc_url, p.provision_note, p.last_reboot_at,
            l.status AS lease_status, l.plan_tier, l.expires_at,
            n.hostname, n.chip_model, n.ram_gb, n.storage_gb, n.tailscale_ip, n.last_heartbeat_at
     FROM machub_lease_portals p
     INNER JOIN machub_leases l ON l.id = p.lease_id
     INNER JOIN machub_nodes n ON n.id = p.node_id
     WHERE p.portal_token = ?`
  ).bind(token).first<any>();

  if (mac) {
    const locked = ["frozen", "reclaimed", "reclaiming"].includes(String(mac.lease_status || ""));
    const hostIp = mac.remote_endpoint || mac.tailscale_ip || "";
    const online = !!(mac.last_heartbeat_at && now - Number(mac.last_heartbeat_at) <= 180);
    return c.json({
      ok: true,
      kind: "mac",
      now,
      lease_id: mac.lease_id,
      portal_token: mac.portal_token,
      lease_status: mac.lease_status,
      plan_tier: mac.plan_tier,
      expires_at: mac.expires_at,
      hostname: mac.hostname,
      chip_model: mac.chip_model,
      ram_gb: mac.ram_gb,
      storage_gb: mac.storage_gb,
      online,
      mac_username: mac.mac_username || null,
      mac_password: locked ? null : (mac.mac_password || null),
      remote_endpoint: hostIp || null,
      ssh_cmd: locked ? null : (mac.ssh_cmd || (mac.mac_username && hostIp ? `ssh ${mac.mac_username}@${hostIp}` : null)),
      vnc_url: locked ? null : (mac.vnc_url || (hostIp ? `vnc://${hostIp}` : null)),
      provision_note: mac.provision_note || "",
      last_reboot_at: Number(mac.last_reboot_at || 0),
    });
  }

  const iphone = await c.env.DB.prepare(
    `SELECT udid, model_name, ios_version, supervised, battery_pct, status, customer_email, portal_token, expires_at, last_seen_at
     FROM machub_iphones WHERE portal_token = ?`
  ).bind(token).first<any>();

  if (iphone) {
    return c.json({
      ok: true,
      kind: "iphone",
      now,
      portal_token: iphone.portal_token,
      udid: iphone.udid,
      model_name: iphone.model_name,
      ios_version: iphone.ios_version || "",
      supervised: !!iphone.supervised,
      battery_pct: iphone.battery_pct,
      status: iphone.status,
      expires_at: iphone.expires_at,
      online: !!(iphone.last_seen_at && now - Number(iphone.last_seen_at) <= 240),
    });
  }

  return c.json({ ok: false, error: "PORTAL_NOT_FOUND" }, 404);
});

machubGuardRoutes.post("/public-portal/:token/reboot", async (c) => {
  const token = String(c.req.param("token") || "").trim();
  if (!token) return c.json({ ok: false, error: "PORTAL_NOT_FOUND" }, 404);

  const p = await c.env.DB.prepare(
    `SELECT p.lease_id, p.cluster_id, p.node_id, p.last_reboot_at, l.status AS lease_status, n.tailscale_ip
     FROM machub_lease_portals p
     INNER JOIN machub_leases l ON l.id = p.lease_id
     INNER JOIN machub_nodes n ON n.id = p.node_id
     WHERE p.portal_token = ?`
  ).bind(token).first<any>();

  if (!p) return c.json({ ok: false, error: "PORTAL_NOT_FOUND" }, 404);
  if (p.lease_status !== "active") {
    return c.json({ ok: false, error: "LEASE_NOT_ACTIVE", message: "Only active leases can be rebooted." }, 409);
  }

  const now = Math.floor(Date.now() / 1000);
  if (p.last_reboot_at && now - Number(p.last_reboot_at) < 300) {
    const waitSec = 300 - (now - Number(p.last_reboot_at));
    return c.json({ ok: false, error: "REBOOT_COOLDOWN", wait_sec: waitSec, message: `Please wait ${waitSec}s before next reboot.` }, 429);
  }

  const ctrl = await c.env.DB.prepare(
    `SELECT id FROM machub_nodes WHERE cluster_id = ? AND role = 'control' ORDER BY last_heartbeat_at DESC LIMIT 1`
  ).bind(p.cluster_id).first<any>();
  if (!ctrl) return c.json({ ok: false, error: "CONTROL_HOST_OFFLINE" }, 409);

  const sshInfo = await c.env.DB.prepare(`SELECT ssh_user FROM machub_node_ssh WHERE node_id = ?`).bind(p.node_id).first<any>();
  const cmdId = `cmd_${randHex(8)}`;

  await c.env.DB.batch([
    c.env.DB.prepare(`UPDATE machub_lease_portals SET last_reboot_at = ?, updated_at = ? WHERE lease_id = ?`).bind(now, now, p.lease_id),
    c.env.DB.prepare(
      `INSERT INTO machub_commands (id, cluster_id, control_node_id, target_node_id, action, payload, status, created_at)
       VALUES (?, ?, ?, ?, 'reboot_worker', ?, 'queued', ?)`
    ).bind(
      cmdId,
      p.cluster_id,
      ctrl.id,
      p.node_id,
      JSON.stringify({ lease_id: p.lease_id, worker_ip: p.tailscale_ip || "", worker_ssh_user: sshInfo?.ssh_user || "" }),
      now
    ),
  ]);

  return c.json({ ok: true, command_id: cmdId, message: "Soft reboot dispatched. Machine will be back in ~40 seconds." });
});
