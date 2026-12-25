import { Hono } from "hono";
import {
  GuardBindings,
  MIN_LEASE_DAYS,
  assignGuardedIphone,
  createGuardedMacLease,
  dispatchLeaseLifecycle,
  getFleetGuardOverview,
  randHex,
  reclaimGuardedIphone,
  sha256Hex,
} from "./machub_guard";
import { syncPolicyWhitelist, revokeTenantSession, type CfZtEnv } from "./cf_zerotrust";
import { startRental, reclaimNode } from "./machub_lifecycle";

type TgUser = {
  id: string;
  username: string;
  first_name: string;
};

type TgVars = {
  tgUser: TgUser;
};

async function hmacSha256Bytes(key: ArrayBuffer | Uint8Array, msg: string): Promise<Uint8Array> {
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    key,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", cryptoKey, new TextEncoder().encode(msg));
  return new Uint8Array(sig);
}

function toHex(bytes: Uint8Array): string {
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function verifyTelegramInitData(initData: string, botToken: string): Promise<{ ok: boolean; user?: TgUser; error?: string }> {
  if (!initData || !botToken) return { ok: false, error: "MISSING_TG_INIT_DATA" };
  const params = new URLSearchParams(initData);
  const hash = params.get("hash") || "";
  if (!hash) return { ok: false, error: "MISSING_TG_HASH" };

  const authDate = Number(params.get("auth_date") || 0);
  const now = Math.floor(Date.now() / 1000);
  if (!authDate || Math.abs(now - authDate) > 86400) {
    return { ok: false, error: "TG_INIT_DATA_EXPIRED" };
  }

  const pairs: string[] = [];
  params.forEach((v, k) => {
    if (k !== "hash") pairs.push(`${k}=${v}`);
  });
  pairs.sort();
  const dataCheckString = pairs.join("\n");

  const secretKey = await hmacSha256Bytes(new TextEncoder().encode("WebAppData"), botToken);
  const computed = toHex(await hmacSha256Bytes(secretKey, dataCheckString));
  if (computed !== hash.toLowerCase()) {
    return { ok: false, error: "INVALID_TG_SIGNATURE" };
  }

  let userObj: any = null;
  try {
    userObj = JSON.parse(params.get("user") || "null");
  } catch {}
  if (!userObj || !userObj.id) return { ok: false, error: "MISSING_TG_USER" };

  return {
    ok: true,
    user: {
      id: String(userObj.id),
      username: String(userObj.username || ""),
      first_name: String(userObj.first_name || "User"),
    },
  };
}

async function requireTgAuth(c: any, next: any) {
  const initData = c.req.header("X-Telegram-Init-Data") || "";
  if (!initData) return c.json({ ok: false, error: "MISSING_TG_INIT_DATA" }, 401);
  if (!c.env.TELEGRAM_BOT_TOKEN) return c.json({ ok: false, error: "BOT_TOKEN_NOT_CONFIGURED" }, 503);
  const verified = await verifyTelegramInitData(initData, c.env.TELEGRAM_BOT_TOKEN);
  if (!verified.ok || !verified.user) return c.json({ ok: false, error: verified.error || "UNAUTHORIZED" }, 401);
  c.set("tgUser", verified.user);
  await next();
}

export const machubTgRoutes = new Hono<{ Bindings: GuardBindings; Variables: TgVars }>();

// 1. 管理员在 Mini App 中绑定 uli_live_... 密钥
machubTgRoutes.post("/bind-admin", requireTgAuth, async (c) => {
  const tg = c.get("tgUser");
  const b = await c.req.json<any>().catch(() => ({}));
  const apiKey = String(b.api_key || "").trim();
  if (!apiKey) return c.json({ ok: false, error: "MISSING_API_KEY" }, 400);

  const keyHash = await sha256Hex(apiKey);
  const tenant = await c.env.DB.prepare(
    `SELECT id, name, email, plan FROM tenants WHERE api_key_hash = ?`
  ).bind(keyHash).first<any>();
  if (!tenant) return c.json({ ok: false, error: "INVALID_API_KEY" }, 401);

  const now = Math.floor(Date.now() / 1000);
  await c.env.DB.prepare(
    `INSERT INTO machub_tg_links (tg_user_id, role, tenant_id, tg_username, created_at, updated_at)
     VALUES (?, 'admin', ?, ?, ?, ?)
     ON CONFLICT(tg_user_id, role) DO UPDATE SET tenant_id=excluded.tenant_id, tg_username=excluded.tg_username, updated_at=excluded.updated_at`
  ).bind(tg.id, tenant.id, tg.username, now, now).run();

  return c.json({ ok: true, tenant: { id: tenant.id, name: tenant.name, email: tenant.email, plan: tenant.plan } });
});

// 2. 租客绑定专属交付码（支持 Mac 门户 Token 或 iPhone 交付 Token）
machubTgRoutes.post("/bind-renter", requireTgAuth, async (c) => {
  const tg = c.get("tgUser");
  const b = await c.req.json<any>().catch(() => ({}));
  const token = String(b.portal_token || "").trim();
  if (!token) return c.json({ ok: false, error: "MISSING_PORTAL_TOKEN" }, 400);

  const macPortal = await c.env.DB.prepare(`SELECT lease_id FROM machub_lease_portals WHERE portal_token = ?`).bind(token).first<any>();
  const iphonePortal = !macPortal
    ? await c.env.DB.prepare(`SELECT udid FROM machub_iphones WHERE portal_token = ?`).bind(token).first<any>()
    : null;
  if (!macPortal && !iphonePortal) return c.json({ ok: false, error: "INVALID_PORTAL_TOKEN" }, 404);

  const now = Math.floor(Date.now() / 1000);
  await c.env.DB.prepare(
    `INSERT INTO machub_tg_links (tg_user_id, role, portal_token, tg_username, created_at, updated_at)
     VALUES (?, 'renter', ?, ?, ?, ?)
     ON CONFLICT(tg_user_id, role) DO UPDATE SET portal_token=excluded.portal_token, tg_username=excluded.tg_username, updated_at=excluded.updated_at`
  ).bind(tg.id, token, tg.username, now, now).run();

  return c.json({ ok: true, bound: true, kind: macPortal ? "mac" : "iphone" });
});

// 3. 拉取当前 Telegram 用户的双角色聚合状态（管理员集群 + 租客设备）
machubTgRoutes.get("/state", requireTgAuth, async (c) => {
  const tg = c.get("tgUser");
  const links = await c.env.DB.prepare(
    `SELECT role, tenant_id, portal_token FROM machub_tg_links WHERE tg_user_id = ?`
  ).bind(tg.id).all<any>();

  const adminLink = (links.results || []).find((r: any) => r.role === "admin");
  const renterLink = (links.results || []).find((r: any) => r.role === "renter");

  let adminData: any = null;
  if (adminLink?.tenant_id) {
    const tenant = await c.env.DB.prepare(`SELECT id, name, email, plan FROM tenants WHERE id = ?`).bind(adminLink.tenant_id).first<any>();
    if (tenant) {
      const overview = await getFleetGuardOverview(c.env.DB, tenant.id);
      adminData = { tenant, ...overview };
    }
  }

  let renterData: any = null;
  if (renterLink?.portal_token) {
    const mac = await c.env.DB.prepare(
      `SELECT p.*, l.status as lease_status, l.expires_at, l.plan_tier, n.hostname, n.chip_model, n.ram_gb, n.storage_gb
       FROM machub_lease_portals p
       INNER JOIN machub_leases l ON l.id = p.lease_id
       INNER JOIN machub_nodes n ON n.id = p.node_id
       WHERE p.portal_token = ?`
    ).bind(renterLink.portal_token).first<any>();
    if (mac) {
      renterData = { kind: "mac", ...mac };
    } else {
      const iphone = await c.env.DB.prepare(
        `SELECT udid, model_name, ios_version, status, customer_email, expires_at, battery_pct, supervised
         FROM machub_iphones WHERE portal_token = ?`
      ).bind(renterLink.portal_token).first<any>();
      if (iphone) renterData = { kind: "iphone", ...iphone };
    }
  }

  return c.json({ ok: true, user: tg, min_lease_days: MIN_LEASE_DAYS, admin: adminData, renter: renterData });
});

// 4. 管理员高危/日常操作统一入口（分配90天租约、冻结、解冻、一键回收 Mac / iPhone、重启）
machubTgRoutes.post("/admin/action", requireTgAuth, async (c) => {
  const tg = c.get("tgUser");
  const link = await c.env.DB.prepare(
    `SELECT tenant_id FROM machub_tg_links WHERE tg_user_id = ? AND role = 'admin'`
  ).bind(tg.id).first<any>();
  if (!link?.tenant_id) return c.json({ ok: false, error: "ADMIN_NOT_BOUND" }, 403);

  const b = await c.req.json<any>().catch(() => ({}));
  const action = String(b.action || "");

  if (action === "create_lease") {
    const ztNode = await c.env.DB.prepare(
      `SELECT id, cluster_id, status, cf_policy_id, vnc_url, tailscale_ip
       FROM machub_nodes WHERE id = ? AND tenant_id = ? AND role = 'worker'`
    ).bind(String(b.node_id || ""), link.tenant_id).first<any>();

    if (ztNode && ztNode.cf_policy_id) {
      const durationDays = Number(b.duration_days ?? MIN_LEASE_DAYS);
      if (!Number.isFinite(durationDays) || durationDays < MIN_LEASE_DAYS) {
        return c.json({ ok: false, error: "MIN_LEASE_90_DAYS_REQUIRED" }, 400);
      }
      const email = String(b.customer_email || "").trim().toLowerCase();
      if (!email || !email.includes("@")) {
        return c.json({ ok: false, error: "INVALID_CUSTOMER_EMAIL" }, 400);
      }
      if (ztNode.status === "resetting") {
        return c.json({ ok: false, error: "NODE_RESETTING", message: "Worker is resetting, retry in a moment." }, 409);
      }
      const clusterId = String(b.cluster_id || ztNode.cluster_id);
      const now = Math.floor(Date.now() / 1000);
      const ctrl = await c.env.DB.prepare(
        `SELECT id, last_heartbeat_at FROM machub_nodes
         WHERE cluster_id = ? AND tenant_id = ? AND role = 'control'
         ORDER BY last_heartbeat_at DESC LIMIT 1`
      ).bind(clusterId, link.tenant_id).first<any>();
      if (!ctrl || !ctrl.last_heartbeat_at || now - Number(ctrl.last_heartbeat_at) > 180) {
        return c.json({ ok: false, error: "CONTROL_HOST_OFFLINE", message: "Your Control Mac mini must be online." }, 409);
      }
      const activeLease = await c.env.DB.prepare(
        `SELECT id FROM machub_leases WHERE node_id = ? AND status IN ('provisioning','active','frozen','reclaiming') LIMIT 1`
      ).bind(ztNode.id).first<any>();
      if (activeLease || ztNode.status === "rented") {
        return c.json({ ok: false, error: "NODE_ALREADY_LEASED", lease_id: activeLease?.id || null }, 409);
      }
      const sec = await c.env.DB.prepare(`SELECT alert_level, security_note FROM machub_node_security WHERE node_id = ?`)
        .bind(ztNode.id).first<any>();
      if (sec && sec.alert_level === "critical" && !b.force) {
        return c.json({ ok: false, error: "NODE_SECURITY_LOCK_ALERT", message: sec.security_note || "Security lock alert." }, 409);
      }
      try {
        const zt = await startRental(c.env as unknown as CfZtEnv, c.env.DB, ztNode.id, email, Math.round(durationDays * 24));
        const leaseId = `lse_${randHex(8)}`;
        const expiresAtSec = Math.floor(zt.expiresAt / 1000);
        const planTier = String(b.plan_tier || (durationDays >= 360 ? "annual" : durationDays >= 180 ? "semiannual" : "quarterly"));
        const endpoint = ztNode.vnc_url || ztNode.tailscale_ip || null;

        await c.env.DB.batch([
          c.env.DB.prepare(
            `INSERT INTO machub_leases (id, cluster_id, node_id, customer_email, plan_tier, remote_endpoint, status, expires_at, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?, ?)`
          ).bind(leaseId, clusterId, ztNode.id, email, planTier, endpoint, expiresAtSec, now, now),
          c.env.DB.prepare(
            `INSERT INTO machub_lease_portals (lease_id, portal_token, tenant_id, cluster_id, node_id, customer_email, mac_username, mac_password, remote_endpoint, provision_note, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, '', '', ?, 'Zero Trust Access active (Cloudflare One-time PIN).', ?, ?)`
          ).bind(leaseId, zt.portalToken, link.tenant_id, clusterId, ztNode.id, email, endpoint, now, now),
        ]);

        return c.json({
          ok: true,
          mode: "zero_trust",
          lease_id: leaseId,
          portal_token: zt.portalToken,
          portal_url: zt.portalUrl,
          expires_at: expiresAtSec,
          duration_days: durationDays,
        });
      } catch (err: any) {
        return c.json({ ok: false, error: "ZT_RENT_FAILED", message: err?.message || String(err) }, 502);
      }
    }

    const res = await createGuardedMacLease(c.env.DB, link.tenant_id, b);
    return c.json(res, (res.status || 200) as any);
  }
  if (action === "freeze_lease") {
    const leaseId = String(b.lease_id || "");
    const ztLease = await c.env.DB.prepare(
      `SELECT l.id, l.node_id, l.customer_email, n.cf_policy_id
       FROM machub_leases l
       INNER JOIN machub_clusters cl ON cl.id = l.cluster_id
       INNER JOIN machub_nodes n ON n.id = l.node_id
       WHERE l.id = ? AND cl.tenant_id = ?`
    ).bind(leaseId, link.tenant_id).first<any>();
    if (ztLease && ztLease.cf_policy_id) {
      try {
        const zt = await syncPolicyWhitelist(c.env as unknown as CfZtEnv, ztLease.cf_policy_id, null);
        if (!zt.ok) throw new Error(zt.error || "CF Access revoke failed");
        if (ztLease.customer_email) await revokeTenantSession(c.env as unknown as CfZtEnv, ztLease.customer_email);
        const now = Math.floor(Date.now() / 1000);
        await c.env.DB.batch([
          c.env.DB.prepare(`UPDATE machub_leases SET status = 'frozen', updated_at = ? WHERE id = ?`).bind(now, ztLease.id),
          c.env.DB.prepare(`UPDATE machub_lease_portals SET provision_note = 'Zero Trust paused (48h grace). VM data preserved.', updated_at = ? WHERE lease_id = ?`).bind(now, ztLease.id),
          c.env.DB.prepare(`UPDATE machub_nodes SET status = 'frozen' WHERE id = ?`).bind(ztLease.node_id),
        ]);
        return c.json({ ok: true, mode: "zero_trust", lease_id: ztLease.id, status: "frozen" });
      } catch (err: any) {
        return c.json({ ok: false, error: "ZT_FREEZE_FAILED", message: err?.message || String(err) }, 502);
      }
    }
    const res = await dispatchLeaseLifecycle(c.env.DB, link.tenant_id, leaseId, "freeze");
    return c.json(res, (res.status || 200) as any);
  }
  if (action === "unfreeze_lease") {
    const leaseId = String(b.lease_id || "");
    const extendDays = b.extend_days ? Number(b.extend_days) : 0;
    const ztLease = await c.env.DB.prepare(
      `SELECT l.id, l.node_id, l.customer_email, l.expires_at, n.cf_policy_id
       FROM machub_leases l
       INNER JOIN machub_clusters cl ON cl.id = l.cluster_id
       INNER JOIN machub_nodes n ON n.id = l.node_id
       WHERE l.id = ? AND cl.tenant_id = ?`
    ).bind(leaseId, link.tenant_id).first<any>();
    if (ztLease && ztLease.cf_policy_id) {
      if (extendDays > 0 && extendDays < MIN_LEASE_DAYS) {
        return c.json({ ok: false, error: "MIN_RENEWAL_90_DAYS_REQUIRED" }, 400);
      }
      try {
        const now = Math.floor(Date.now() / 1000);
        const newExpiresAt = extendDays > 0
          ? Math.max(now, Number(ztLease.expires_at || now)) + Math.floor(extendDays * 86400)
          : Number(ztLease.expires_at || now);
        const zt = await syncPolicyWhitelist(c.env as unknown as CfZtEnv, ztLease.cf_policy_id, ztLease.customer_email);
        if (!zt.ok) throw new Error(zt.error || "CF Access restore failed");
        await c.env.DB.batch([
          c.env.DB.prepare(`UPDATE machub_leases SET status = 'active', expires_at = ?, updated_at = ? WHERE id = ?`).bind(newExpiresAt, now, ztLease.id),
          c.env.DB.prepare(`UPDATE machub_lease_portals SET provision_note = 'Zero Trust Access restored.', updated_at = ? WHERE lease_id = ?`).bind(now, ztLease.id),
          c.env.DB.prepare(`UPDATE machub_nodes SET status = 'rented', lease_expires_at = ? WHERE id = ?`).bind(newExpiresAt * 1000, ztLease.node_id),
        ]);
        return c.json({ ok: true, mode: "zero_trust", lease_id: ztLease.id, status: "active", expires_at: newExpiresAt });
      } catch (err: any) {
        return c.json({ ok: false, error: "ZT_UNFREEZE_FAILED", message: err?.message || String(err) }, 502);
      }
    }
    const res = await dispatchLeaseLifecycle(c.env.DB, link.tenant_id, leaseId, "unfreeze", {
      extend_days: extendDays,
    });
    return c.json(res, (res.status || 200) as any);
  }
  if (action === "reclaim_lease") {
    const leaseId = String(b.lease_id || "");
    const ztLease = await c.env.DB.prepare(
      `SELECT l.id, l.node_id, n.cf_policy_id
       FROM machub_leases l
       INNER JOIN machub_clusters cl ON cl.id = l.cluster_id
       INNER JOIN machub_nodes n ON n.id = l.node_id
       WHERE l.id = ? AND cl.tenant_id = ?`
    ).bind(leaseId, link.tenant_id).first<any>();
    if (ztLease && ztLease.cf_policy_id) {
      try {
        const res = await reclaimNode(c.env as unknown as CfZtEnv, c.env.DB, ztLease.node_id);
        const now = Math.floor(Date.now() / 1000);
        await c.env.DB.prepare(
          `UPDATE machub_lease_portals SET provision_note = 'Zero Trust revoked & Worker reset task queued.', updated_at = ? WHERE lease_id = ?`
        ).bind(now, ztLease.id).run();
        return c.json({ ok: true, mode: "zero_trust", lease_id: ztLease.id, ...res });
      } catch (err: any) {
        return c.json({ ok: false, error: "ZT_RECLAIM_FAILED", message: err?.message || String(err) }, 502);
      }
    }
    const res = await dispatchLeaseLifecycle(c.env.DB, link.tenant_id, leaseId, "reclaim", {
      reboot: b.reboot === true,
    });
    return c.json(res, (res.status || 200) as any);
  }
  if (action === "assign_iphone") {
    const res = await assignGuardedIphone(c.env.DB, link.tenant_id, String(b.udid || ""), b);
    return c.json(res, (res.status || 200) as any);
  }
  if (action === "reclaim_iphone") {
    const res = await reclaimGuardedIphone(c.env.DB, link.tenant_id, String(b.udid || ""), String(b.blueprint || ""));
    return c.json(res, (res.status || 200) as any);
  }
  if (action === "reboot_worker") {
    const node = await c.env.DB.prepare(
      `SELECT * FROM machub_nodes WHERE id = ? AND tenant_id = ? AND role = 'worker'`
    ).bind(String(b.node_id || ""), link.tenant_id).first<any>();
    if (!node) return c.json({ ok: false, error: "WORKER_NOT_FOUND" }, 404);
    const ctrl = await c.env.DB.prepare(
      `SELECT id FROM machub_nodes WHERE cluster_id = ? AND role = 'control' ORDER BY last_heartbeat_at DESC LIMIT 1`
    ).bind(node.cluster_id).first<any>();
    if (!ctrl) return c.json({ ok: false, error: "CONTROL_HOST_MISSING" }, 409);
    const sshInfo = await c.env.DB.prepare(`SELECT ssh_user FROM machub_node_ssh WHERE node_id = ?`).bind(node.id).first<any>();
    const cmdId = `cmd_${randHex(8)}`;
    const now = Math.floor(Date.now() / 1000);
    await c.env.DB.prepare(
      `INSERT INTO machub_commands (id, cluster_id, control_node_id, target_node_id, action, payload, status, created_at)
       VALUES (?, ?, ?, ?, 'reboot_worker', ?, 'queued', ?)`
    ).bind(cmdId, node.cluster_id, ctrl.id, node.id, JSON.stringify({ worker_ip: node.tailscale_ip || "", worker_ssh_user: sshInfo?.ssh_user || "" }), now).run();
    return c.json({ ok: true, command_id: cmdId, action: "reboot_worker" });
  }

  return c.json({ ok: false, error: "UNSUPPORTED_ACTION" }, 400);
});

// 5. 租客傻瓜式自助软重启（5 分钟防刷冷却）
machubTgRoutes.post("/renter/reboot", requireTgAuth, async (c) => {
  const tg = c.get("tgUser");
  const link = await c.env.DB.prepare(
    `SELECT portal_token FROM machub_tg_links WHERE tg_user_id = ? AND role = 'renter'`
  ).bind(tg.id).first<any>();
  if (!link?.portal_token) return c.json({ ok: false, error: "RENTER_NOT_BOUND" }, 403);

  const p = await c.env.DB.prepare(
    `SELECT p.*, l.status as lease_status, n.tailscale_ip
     FROM machub_lease_portals p
     INNER JOIN machub_leases l ON l.id = p.lease_id
     INNER JOIN machub_nodes n ON n.id = p.node_id
     WHERE p.portal_token = ?`
  ).bind(link.portal_token).first<any>();
  if (!p || p.lease_status !== "active") return c.json({ ok: false, error: "LEASE_NOT_ACTIVE" }, 409);

  const now = Math.floor(Date.now() / 1000);
  if (p.last_reboot_at && now - Number(p.last_reboot_at) < 300) {
    return c.json({ ok: false, error: "REBOOT_COOLDOWN_5M" }, 429);
  }
  const ctrl = await c.env.DB.prepare(
    `SELECT id FROM machub_nodes WHERE cluster_id = ? AND role = 'control' ORDER BY last_heartbeat_at DESC LIMIT 1`
  ).bind(p.cluster_id).first<any>();
  if (!ctrl) return c.json({ ok: false, error: "CONTROL_HOST_MISSING" }, 409);
  const sshInfo = await c.env.DB.prepare(`SELECT ssh_user FROM machub_node_ssh WHERE node_id = ?`).bind(p.node_id).first<any>();
  const cmdId = `cmd_${randHex(8)}`;

  await c.env.DB.batch([
    c.env.DB.prepare(`UPDATE machub_lease_portals SET last_reboot_at = ?, updated_at = ? WHERE lease_id = ?`).bind(now, now, p.lease_id),
    c.env.DB.prepare(
      `INSERT INTO machub_commands (id, cluster_id, control_node_id, target_node_id, action, payload, status, created_at)
       VALUES (?, ?, ?, ?, 'reboot_worker', ?, 'queued', ?)`
    ).bind(cmdId, p.cluster_id, ctrl.id, p.node_id, JSON.stringify({ lease_id: p.lease_id, worker_ip: p.tailscale_ip || "", worker_ssh_user: sshInfo?.ssh_user || "" }), now),
  ]);

  return c.json({ ok: true, command_id: cmdId, message: "Soft reboot dispatched to your Mac mini." });
});

// 6. Telegram Mini App 前端单页应用（双角色 + 防误触二次确认 + 傻瓜式操作）
const MINIAPP_HTML = "<!DOCTYPE html>\n<html lang=\"zh-CN\">\n<head>\n  <meta charset=\"utf-8\" />\n  <meta name=\"referrer\" content=\"no-referrer\" />\n  <meta name=\"viewport\" content=\"width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no\" />\n  <title>MacHub Fleet · 移动操作台</title>\n  <script src=\"https://telegram.org/js/telegram-web-app.js\"></script>\n  <style>\n    :root { --bg:#09101d; --card:#111b2e; --card2:#0c1526; --line:#23314d; --text:#e2e8f0; --muted:#94a3b8; --blue:#3b82f6; --ok:#10b981; --warn:#f59e0b; --err:#ef4444; }\n    * { box-sizing:border-box; }\n    body { margin:0; padding:14px 14px 48px; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif; background:var(--bg); color:var(--text); font-size:14px; }\n    .top { display:flex; align-items:center; justify-content:space-between; margin-bottom:12px; }\n    .brand { font-size:17px; font-weight:800; letter-spacing:-0.02em; display:flex; align-items:center; gap:6px; }\n    .pill { font-size:11px; padding:3px 9px; border-radius:999px; font-weight:700; display:inline-block; white-space:nowrap; }\n    .pill.ok { background:rgba(16,185,129,.18); color:#6ee7b7; border:1px solid rgba(16,185,129,.4); }\n    .pill.warn { background:rgba(245,158,11,.18); color:#fcd34d; border:1px solid rgba(245,158,11,.4); }\n    .pill.err { background:rgba(239,68,68,.18); color:#fca5a5; border:1px solid rgba(239,68,68,.4); }\n    .pill.info { background:rgba(59,130,246,.18); color:#93c5fd; border:1px solid rgba(59,130,246,.4); }\n    .tabs { display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:12px; }\n    .tab { padding:10px; border-radius:12px; border:1px solid var(--line); background:var(--card); color:var(--muted); font-weight:700; cursor:pointer; font-size:13.5px; }\n    .tab.active { background:var(--blue); border-color:var(--blue); color:#fff; }\n    .card { background:var(--card); border:1px solid var(--line); border-radius:15px; padding:14px; margin-bottom:12px; }\n    .h3 { margin:0 0 8px; font-size:15px; font-weight:800; display:flex; justify-content:space-between; align-items:center; gap:8px; }\n    .sub { color:var(--muted); font-size:12.5px; line-height:1.55; margin:4px 0 8px; }\n    .row { display:flex; gap:8px; flex-wrap:wrap; margin-top:10px; }\n    input, select, textarea { width:100%; padding:10px 12px; border-radius:10px; border:1px solid var(--line); background:#070d18; color:var(--text); font-size:13.5px; margin-bottom:8px; font-family:inherit; }\n    .btn { padding:9px 12px; border-radius:10px; border:1px solid var(--line); background:#1c2942; color:#fff; font-weight:700; font-size:12.5px; cursor:pointer; text-decoration:none; display:inline-flex; align-items:center; justify-content:center; gap:5px; }\n    .btn:disabled { opacity:.45; cursor:not-allowed; }\n    .btn.primary { background:var(--blue); border-color:var(--blue); }\n    .btn.danger { background:rgba(239,68,68,.16); border-color:rgba(239,68,68,.55); color:#fca5a5; }\n    .btn.warn { background:rgba(245,158,11,.16); border-color:rgba(245,158,11,.5); color:#fcd34d; }\n    .btn.ok { background:rgba(16,185,129,.16); border-color:rgba(16,185,129,.5); color:#6ee7b7; }\n    .btn.ghost { background:transparent; border-color:var(--line); color:var(--muted); }\n    .btn.full { width:100%; }\n    .mono { font-family:ui-monospace,SFMono-Regular,Menlo,monospace; font-size:12px; background:#070d18; padding:9px 10px; border-radius:9px; border:1px solid #1e293b; word-break:break-all; color:#93c5fd; margin:6px 0; line-height:1.5; }\n    .grid2 { display:grid; grid-template-columns:1fr 1fr; gap:8px; }\n    .grid3 { display:grid; grid-template-columns:repeat(3,1fr); gap:6px; margin-bottom:10px; }\n    .stat { background:#070d18; border:1px solid #1e293b; border-radius:11px; padding:10px; text-align:center; }\n    .stat b { display:block; font-size:20px; }\n    .stat span { font-size:11.5px; color:var(--muted); }\n    .stepbar { display:grid; grid-template-columns:repeat(3,1fr); gap:6px; margin:8px 0 10px; }\n    .step { background:var(--card2); border:1px solid var(--line); border-radius:10px; padding:8px 6px; text-align:center; font-size:11.5px; color:var(--muted); }\n    .step.done { border-color:rgba(16,185,129,.55); color:#6ee7b7; background:rgba(16,185,129,.1); }\n    .step.now { border-color:var(--blue); color:#93c5fd; background:rgba(59,130,246,.12); font-weight:700; }\n    .chip { padding:8px 6px; border-radius:9px; border:1px solid var(--line); background:#070d18; color:var(--muted); font-weight:700; font-size:12px; cursor:pointer; text-align:center; }\n    .chip.active { background:rgba(59,130,246,.22); border-color:var(--blue); color:#fff; }\n    .guide-box { background:#070d18; border:1px solid #1e293b; border-radius:11px; padding:11px; margin-top:8px; font-size:12.5px; line-height:1.65; color:#cbd5e1; }\n    .guide-box b { color:#fff; }\n    .hide { display:none !important; }\n    .toast { position:fixed; left:14px; right:14px; bottom:16px; background:#0f172a; border:1px solid var(--blue); padding:11px 14px; border-radius:12px; font-size:13px; z-index:200; display:none; box-shadow:0 10px 30px rgba(0,0,0,.6); }\n    .modal-bg { position:fixed; inset:0; background:rgba(2,6,14,.76); z-index:150; display:flex; align-items:flex-end; justify-content:center; padding:10px; }\n    .modal { width:100%; max-width:520px; background:var(--card); border:1px solid var(--line); border-radius:18px; padding:16px; max-height:86vh; overflow-y:auto; box-shadow:0 -8px 34px rgba(0,0,0,.6); }\n    .modal-head { display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; }\n    .modal-title { font-size:15.5px; font-weight:800; }\n    .kv { display:flex; justify-content:space-between; align-items:center; padding:7px 0; border-bottom:1px solid rgba(35,49,77,.6); font-size:13px; }\n    .kv:last-child { border-bottom:none; }\n    .kv span { color:var(--muted); }\n  </style>\n</head>\n<body>\n  <div class=\"top\">\n    <div class=\"brand\">🖥 MacHub Fleet</div>\n    <span id=\"tg-badge\" class=\"pill info\">连接中...</span>\n  </div>\n\n  <div class=\"tabs\">\n    <button id=\"tab-admin\" class=\"tab active\" data-op=\"tab\" data-tab=\"admin\">🎛 机主管理端</button>\n    <button id=\"tab-renter\" class=\"tab\" data-op=\"tab\" data-tab=\"renter\">💻 租客傻瓜端</button>\n  </div>\n\n  <div id=\"view-admin\"></div>\n  <div id=\"view-renter\" class=\"hide\"></div>\n\n  <div id=\"modal-bg\" class=\"modal-bg hide\">\n    <div class=\"modal\" id=\"modal-box\"></div>\n  </div>\n  <div id=\"toast\" class=\"toast\"></div>\n\n  <script>\n    var tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;\n    if (tg) { tg.ready(); tg.expand(); }\n    var INIT_DATA = tg ? tg.initData : \"\";\n    var STATE = null;\n    var NL = String.fromCharCode(10);\n    var RENTER_OS = \"mac\";\n    var MODAL_CTX = {};\n\n    function esc(s) {\n      var a = String.fromCharCode(38);\n      return String(s || \"\")\n        .replace(/&/g, a + \"amp;\")\n        .replace(/</g, a + \"lt;\")\n        .replace(/>/g, a + \"gt;\")\n        .replace(/\"/g, a + \"quot;\")\n        .replace(/'/g, a + \"#39;\");\n    }\n\n    function toast(msg) {\n      var el = document.getElementById(\"toast\");\n      el.textContent = msg;\n      el.style.display = \"block\";\n      clearTimeout(window.__tTimer);\n      window.__tTimer = setTimeout(function(){ el.style.display = \"none\"; }, 3600);\n    }\n\n    function openModal(title, bodyHtml) {\n      var bg = document.getElementById(\"modal-bg\");\n      var box = document.getElementById(\"modal-box\");\n      box.innerHTML =\n        '<div class=\"modal-head\"><div class=\"modal-title\">' + title + '</div>' +\n        '<button class=\"btn ghost\" data-op=\"close_modal\">✕</button></div>' + bodyHtml;\n      bg.classList.remove(\"hide\");\n    }\n\n    function closeModal() {\n      document.getElementById(\"modal-bg\").classList.add(\"hide\");\n    }\n\n    async function api(path, method, body) {\n      var r = await fetch(\"/v1/machub/tg\" + path, {\n        method: method || \"GET\",\n        headers: {\n          \"Content-Type\": \"application/json\",\n          \"X-Telegram-Init-Data\": INIT_DATA\n        },\n        body: body ? JSON.stringify(body) : undefined\n      });\n      var d = await r.json().catch(function(){ return { ok: false, error: \"HTTP_\" + r.status }; });\n      if (!r.ok || !d.ok) throw new Error(d.message || d.error || (\"HTTP_\" + r.status));\n      return d;\n    }\n\n    function switchTab(t) {\n      document.getElementById(\"tab-admin\").classList.toggle(\"active\", t === \"admin\");\n      document.getElementById(\"tab-renter\").classList.toggle(\"active\", t === \"renter\");\n      document.getElementById(\"view-admin\").classList.toggle(\"hide\", t !== \"admin\");\n      document.getElementById(\"view-renter\").classList.toggle(\"hide\", t !== \"renter\");\n    }\n\n    function fmtDaysLeft(exp) {\n      if (!exp) return \"—\";\n      var d = Math.ceil((exp - Math.floor(Date.now()/1000)) / 86400);\n      return d >= 0 ? (\"剩余 \" + d + \" 天\") : (\"已逾期 \" + Math.abs(d) + \" 天\");\n    }\n\n    function secBadge(sec) {\n      var lvl = (sec && sec.alert_level) || \"warn\";\n      if (lvl === \"ok\") return '<span class=\"pill ok\">🛡 防锁正常</span>';\n      if (lvl === \"critical\") return '<span class=\"pill err\">🚨 锁机/越权告警</span>';\n      var note = String((sec && sec.security_note) || \"\"); return note.indexOf(\"MDM\") !== -1 ? '<span class=\"pill warn\">⚠ 建议补装 MDM</span>' : '<span class=\"pill warn\">⚠ 配置提示</span>';\n    }\n\n    function buildDeliveryMessage(info) {\n      var lines = [\n        \"🎉 您的专属 MacHub 设备已开通！\",\n        \"设备：\" + (info.hostname || info.model_name || \"Mac mini\"),\n        \"交付码：\" + (info.portal_token || \"\"),\n        \"\",\n        \"【方式一：电脑浏览器一键查看（最简单）】\",\n        \"https://machub.aiptv.io/portal/\" + (info.portal_token || \"\"),\n        \"\",\n        \"【方式二：Telegram 手机管理（查密码/软重启/续租）】\",\n        \"1. 打开 @UniLicInfbot 点左下角「🖥 MacHub 控制台」\",\n        \"2. 切到「💻 租客傻瓜端」粘贴交付码：\" + (info.portal_token || \"\")\n      ];\n      if (info.mac_username) {\n        lines.push(\"\", \"【直连凭据】\");\n        lines.push(\"账号：\" + info.mac_username + (info.mac_password ? (\"  密码：\" + info.mac_password) : \"\"));\n        if (info.vnc_url) lines.push(\"Mac 桌面直连：\" + info.vnc_url);\n        if (info.ssh_cmd) lines.push(\"终端 SSH：\" + info.ssh_cmd);\n      }\n      return lines.join(NL);\n    }\n\n    function downloadVncFile(host, user) {\n      var ip = String(host || \"\").replace(/^vnc:\\/\\//, \"\").split(\":\")[0].trim();\n      if (!ip) return toast(\"等待管理机回传连接地址\");\n      var content = \"[Connection]\" + NL + \"Host=\" + ip + NL + \"Port=5900\" + NL + \"UserName=\" + (user || \"\") + NL;\n      var blob = new Blob([content], { type: \"application/x-vnc\" });\n      var a = document.createElement(\"a\");\n      a.href = URL.createObjectURL(blob);\n      a.download = \"MacHub-\" + (user || \"desktop\") + \".vnc\";\n      document.body.appendChild(a);\n      a.click();\n      setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 1000);\n      toast(\"已生成 .vnc 快捷文件，双击即可连接桌面\");\n    }\n\n    function renderAdmin() {\n      var box = document.getElementById(\"view-admin\");\n      if (!STATE || !STATE.admin) {\n        box.innerHTML =\n          '<div class=\"card\">' +\n          '<div class=\"h3\">🔑 第 1 步：绑定机主账号</div>' +\n          '<div class=\"sub\">粘贴您的 <b>uli_live_...</b> 密钥，即可在手机实时查看防锁状态、一键发租（最低 3 个月）、冻结和到期一键回收。</div>' +\n          '<input id=\"inp-admin-key\" type=\"password\" placeholder=\"粘贴 uli_live_... 密钥\" />' +\n          '<button class=\"btn primary full\" data-op=\"bind_admin\">立即绑定管理员身份</button>' +\n          '<div class=\"guide-box\"><b>还没有密钥？</b><br/>关掉弹窗，在 @UniLicInfbot 聊天框发送 <code>/trial 名字 邮箱</code>，3 秒免费领一把再回来粘贴即可。</div>' +\n          '</div>';\n        return;\n      }\n\n      var ad = STATE.admin;\n      var nodes = ad.nodes || [];\n      var iphones = ad.iphones || [];\n      var leases = ad.leases || [];\n      var ctrlOnline = nodes.filter(function(n){ return n.role === \"control\" && n.online; }).length;\n      var workers = nodes.filter(function(n){ return n.role === \"worker\"; });\n      var critCount = nodes.filter(function(n){ return n.security && n.security.alert_level === \"critical\"; }).length;\n      var activeLeases = leases.filter(function(l){ return [\"provisioning\",\"active\",\"frozen\"].indexOf(l.status) !== -1; });\n\n      var s1 = ctrlOnline > 0 ? \"done\" : \"now\";\n      var s2 = (workers.length > 0 || iphones.length > 0) ? \"done\" : (ctrlOnline > 0 ? \"now\" : \"\");\n      var s3 = activeLeases.length > 0 ? \"done\" : (s2 === \"done\" ? \"now\" : \"\");\n\n      var html = \"\";\n      html += '<div class=\"card\">' +\n        '<div class=\"h3\"><span>📊 集群概览 (' + esc(ad.tenant.plan.toUpperCase()) + ')</span><button class=\"btn\" data-op=\"refresh\">🔄 刷新</button></div>' +\n        '<div class=\"stepbar\">' +\n        '<div class=\"step ' + s1 + '\">' + (s1 === \"done\" ? \"✅\" : \"1️⃣\") + ' 管理机在线</div>' +\n        '<div class=\"step ' + s2 + '\">' + (s2 === \"done\" ? \"✅\" : \"2️⃣\") + ' 接入设备池</div>' +\n        '<div class=\"step ' + s3 + '\">' + (s3 === \"done\" ? \"✅\" : \"3️⃣\") + ' 发租交付</div>' +\n        '</div>' +\n        '<div class=\"grid2\">' +\n        '<div class=\"stat\"><b>' + ctrlOnline + '</b><span>在线管理机</span></div>' +\n        '<div class=\"stat\"><b style=\"color:' + (critCount ? \"#fca5a5\" : \"#6ee7b7\") + '\">' + critCount + '</b><span>防锁告警</span></div>' +\n        '<div class=\"stat\"><b>' + workers.length + '</b><span>可租 Mac mini</span></div>' +\n        '<div class=\"stat\"><b>' + iphones.length + '</b><span>USB iPhone</span></div>' +\n        '</div>';\n\n      if (ctrlOnline === 0) {\n        html += '<div class=\"guide-box\">' +\n          '<b>👉 当前下一步：上线您的管理机 Mac mini（只需 2 分钟）</b><br/>' +\n          '1. 在电脑浏览器打开 <b>machub.aiptv.io/console</b> 登录<br/>' +\n          '2. 点击蓝色的 <b>「⚡ Install Control Host」</b> 复制命令<br/>' +\n          '3. 在管理机 Mac mini 终端粘贴回车，完成后点上方「刷新」' +\n          '<div class=\"row\"><button class=\"btn primary full\" data-op=\"copy\" data-text=\"https://machub.aiptv.io/console\">📋 复制电脑端装机控制台网址</button></div>' +\n          '</div>';\n      }\n\n      html += '<div class=\"row\">' +\n        '<a class=\"btn ok full\" href=\"/v1/machub/guard/antilock.mobileconfig\" target=\"_blank\">🛡 下载防锁机 .mobileconfig 描述文件</a>' +\n        '</div></div>';\n\n      // Mac mini 节点卡片\n      html += '<div class=\"card\"><div class=\"h3\"><span>🖥 Mac mini 节点（最低 90 天起租）</span></div>';\n      if (!nodes.length) {\n        html += '<div class=\"sub\">还没有接入 Mac mini，按上方指引在管理机终端跑完一键命令即可自动出现。</div>';\n      }\n      nodes.forEach(function(n) {\n        var lease = leases.find(function(l){ return l.node_id === n.id && [\"provisioning\",\"active\",\"frozen\",\"reclaiming\"].indexOf(l.status) !== -1; });\n        html += '<div style=\"border-top:1px solid #1e293b;padding-top:10px;margin-top:10px;\">' +\n          '<div class=\"h3\"><span>' + (n.role === \"control\" ? \"🎛 [管理机] \" : \"💻 \") + esc(n.hostname) + '</span>' +\n          (n.online ? '<span class=\"pill ok\">在线</span>' : '<span class=\"pill err\">离线</span>') + '</div>' +\n          '<div class=\"sub\">' + esc(n.chip_model) + ' · ' + n.ram_gb + 'GB · IP: ' + esc(n.tailscale_ip || \"等待心跳\") + '<br/>' +\n          secBadge(n.security) + ' <span style=\"margin-left:4px;\">' + esc(n.security && n.security.security_note) + '</span></div>';\n\n        if (n.role === \"worker\") {\n          if (lease) {\n            html += '<div class=\"mono\">租客: ' + esc(lease.customer_email) + ' | ' + esc(lease.status) + ' | ' + fmtDaysLeft(lease.expires_at) + '</div>' +\n              '<div class=\"row\">' +\n              '<button class=\"btn primary\" data-op=\"share_lease\" data-lease=\"' + esc(lease.id) + '\">📤 复制交付卡片给客户</button>' +\n              (lease.status === \"frozen\"\n                ? '<button class=\"btn ok\" data-op=\"unfreeze_lease\" data-lease=\"' + esc(lease.id) + '\">▶ 解冻恢复</button>'\n                : '<button class=\"btn warn\" data-op=\"freeze_lease\" data-lease=\"' + esc(lease.id) + '\">⏸ 冻结(48h宽限)</button>') +\n              '<button class=\"btn danger\" data-op=\"open_reclaim_mac\" data-lease=\"' + esc(lease.id) + '\" data-host=\"' + esc(n.hostname) + '\">♻ 一键回收复原</button>' +\n              '<button class=\"btn\" data-op=\"reboot_worker\" data-node=\"' + esc(n.id) + '\">🔄 软重启</button>' +\n              '</div>';\n          } else {\n            html += '<div class=\"row\">' +\n              '<button class=\"btn primary\" data-op=\"open_rent_mac\" data-cluster=\"' + esc(n.cluster_id) + '\" data-node=\"' + esc(n.id) + '\" data-host=\"' + esc(n.hostname) + '\">⚡ 一键发租 (最低3个月)</button>' +\n              '<button class=\"btn\" data-op=\"reboot_worker\" data-node=\"' + esc(n.id) + '\">🔄 软重启</button>' +\n              '</div>';\n          }\n        }\n        html += '</div>';\n      });\n      html += '</div>';\n\n      // USB iPhone 列表\n      html += '<div class=\"card\"><div class=\"h3\"><span>📱 USB iPhone 集群（管理机自动发现）</span></div>';\n      if (!iphones.length) {\n        html += '<div class=\"sub\">在管理机安装 Apple Configurator → 菜单栏点 <b>Install Automation Tools</b>，把 iPhone 插上 USB Hub 后 60 秒内自动出现。</div>';\n      }\n      iphones.forEach(function(p) {\n        html += '<div style=\"border-top:1px solid #1e293b;padding-top:10px;margin-top:10px;\">' +\n          '<div class=\"h3\"><span>📱 ' + esc(p.model_name) + ' (' + esc(p.udid.slice(-6)) + ')</span>' +\n          '<span class=\"pill ' + (p.status === \"ready\" ? \"ok\" : p.status === \"leased\" ? \"info\" : \"warn\") + '\">' + esc(p.status) + '</span></div>' +\n          '<div class=\"sub\">iOS ' + esc(p.ios_version || \"?\") + ' · ' + (p.supervised ? \"🛡 已监管\" : \"⚠ 未监管\") + ' · 激活锁: ' + esc(p.activation_lock) +\n          (p.customer_email ? ('<br/>租客: ' + esc(p.customer_email) + ' (' + fmtDaysLeft(p.expires_at) + ')') : \"\") + '</div>' +\n          '<div class=\"row\">' +\n          (p.status === \"ready\"\n            ? '<button class=\"btn primary\" data-op=\"open_rent_iphone\" data-udid=\"' + esc(p.udid) + '\" data-model=\"' + esc(p.model_name) + '\">⚡ 一键发租 (最低3个月)</button>'\n            : '<button class=\"btn primary\" data-op=\"share_iphone\" data-udid=\"' + esc(p.udid) + '\">📤 复制交付卡片</button><button class=\"btn danger\" data-op=\"open_reclaim_iphone\" data-udid=\"' + esc(p.udid) + '\">♻ 一键擦除复原</button>') +\n          '</div></div>';\n      });\n      html += '</div>';\n\n      html += '<div style=\"text-align:center;margin-top:8px;\"><button class=\"btn ghost\" data-op=\"open_rebind_admin\">🔁 更换绑定的机主密钥</button></div>';\n      box.innerHTML = html;\n    }\n\n    function renderRenter() {\n      var box = document.getElementById(\"view-renter\");\n      var urlToken = getInitialPortalToken();\n      if (!STATE || !STATE.renter) {\n        box.innerHTML =\n          '<div class=\"card\">' +\n          '<div class=\"h3\">🎫 绑定我的租用设备</div>' +\n          '<div class=\"sub\">输入机主发给您的专属交付码（<b>mpt_...</b> 或 <b>ipt_...</b>），立即获取傻瓜式连机指引、临时密码与一键重启按钮。</div>' +\n          '<input id=\"inp-portal-token\" value=\"' + esc(urlToken) + '\" placeholder=\"粘贴 mpt_... 或 ipt_...\" />' +\n          '<button class=\"btn primary full\" data-op=\"bind_renter\">立即绑定我的设备</button>' +\n          '</div>';\n        return;\n      }\n\n      var r = STATE.renter;\n      if (r.kind === \"mac\") {\n        var ipOnly = String(r.remote_endpoint || r.vnc_url || \"\").replace(/^vnc:\\/\\//, \"\").split(\":\")[0];\n        var vncDirect = r.vnc_url || (ipOnly ? (\"vnc://\" + ipOnly) : \"\");\n        var guideHtml = \"\";\n        if (RENTER_OS === \"mac\") {\n          guideHtml =\n            '<b>苹果电脑（Mac）10 秒连桌面：</b><br/>' +\n            '1. 点下方 <b>「📥 下载 .vnc 快捷文件」</b> 双击即可直接弹出登录框；<br/>' +\n            '2. 或在 Mac 桌面按 <b>Command + K</b>，粘贴下方地址点「连接」：<br/>' +\n            '<div class=\"mono\">' + esc(vncDirect || \"等待管理机分配中...\") + '</div>' +\n            '3. 输入上方账号和密码即可进入完整 macOS 桌面。' +\n            '<div class=\"row\">' +\n            '<button class=\"btn primary\" data-op=\"dl_vnc\" data-host=\"' + esc(ipOnly) + '\" data-user=\"' + esc(r.mac_username || \"\") + '\">📥 下载 .vnc 快捷文件</button>' +\n            '<button class=\"btn\" data-op=\"copy\" data-text=\"' + esc(vncDirect) + '\">📋 复制桌面地址</button>' +\n            '</div>';\n        } else if (RENTER_OS === \"win\") {\n          guideHtml =\n            '<b>Windows 电脑 10 秒连桌面：</b><br/>' +\n            '1. 打开免费的 <b>RealVNC Viewer</b> 或 <b>TigerVNC</b> 客户端；<br/>' +\n            '2. 在顶部地址栏粘贴服务器 IP：<b>' + esc(ipOnly || \"等待分配\") + '</b> 并按回车；<br/>' +\n            '3. 填入上方账号和密码即可看到远程 Mac 桌面。' +\n            '<div class=\"row\">' +\n            '<button class=\"btn primary\" data-op=\"copy\" data-text=\"' + esc(ipOnly) + '\">📋 复制服务器 IP</button>' +\n            '<button class=\"btn\" data-op=\"copy\" data-text=\"' + esc(r.mac_password || \"\") + '\">🔑 复制登录密码</button>' +\n            '</div>';\n        } else {\n          guideHtml =\n            '<b>开发者终端直连（SSH）：</b><br/>' +\n            '复制下方命令到终端运行，输入密码即可登录：<br/>' +\n            '<div class=\"mono\">' + esc(r.ssh_cmd || \"等待管理机回传...\") + '</div>' +\n            '<div class=\"row\"><button class=\"btn primary\" data-op=\"copy\" data-text=\"' + esc(r.ssh_cmd || \"\") + '\">📋 复制 SSH 命令</button></div>';\n        }\n\n        box.innerHTML =\n          '<div class=\"card\">' +\n          '<div class=\"h3\"><span>💻 ' + esc(r.hostname) + '</span><span class=\"pill ' + (r.lease_status === \"active\" ? \"ok\" : \"warn\") + '\">' + esc(r.lease_status === \"active\" ? \"运行中\" : r.lease_status) + '</span></div>' +\n          '<div class=\"grid2\" style=\"margin-bottom:10px;\">' +\n          '<div class=\"stat\"><b>' + esc(fmtDaysLeft(r.expires_at)) + '</b><span>租期状态</span></div>' +\n          '<div class=\"stat\"><b>' + r.ram_gb + 'GB</b><span>' + esc(r.chip_model) + '</span></div>' +\n          '</div>' +\n          '<div class=\"kv\"><span>登录账号</span><b>' + esc(r.mac_username || \"开通中...\") + '</b></div>' +\n          '<div class=\"kv\"><span>登录密码</span><b>' + esc(r.mac_password || \"已锁定/回收\") + '</b></div>' +\n          '<div class=\"row\">' +\n          '<button class=\"btn ok\" data-op=\"copy\" data-text=\"' + esc(r.mac_username || \"\") + '\">📋 复制账号</button>' +\n          '<button class=\"btn primary\" data-op=\"copy\" data-text=\"' + esc(r.mac_password || \"\") + '\">🔑 复制密码</button>' +\n          '<button class=\"btn warn\" data-op=\"renter_reboot\">🔄 一键软重启</button>' +\n          '</div></div>' +\n          '<div class=\"card\">' +\n          '<div class=\"h3\">🚀 选择您的电脑，10 秒连上桌面</div>' +\n          '<div class=\"grid3\">' +\n          '<button class=\"chip ' + (RENTER_OS === \"mac\" ? \"active\" : \"\") + '\" data-op=\"renter_os\" data-os=\"mac\">🍎 Mac 电脑</button>' +\n          '<button class=\"chip ' + (RENTER_OS === \"win\" ? \"active\" : \"\") + '\" data-op=\"renter_os\" data-os=\"win\">🪟 Windows</button>' +\n          '<button class=\"chip ' + (RENTER_OS === \"ssh\" ? \"active\" : \"\") + '\" data-op=\"renter_os\" data-os=\"ssh\">⌨️ SSH 终端</button>' +\n          '</div>' +\n          '<div class=\"guide-box\">' + guideHtml + '</div>' +\n          '<div class=\"sub\" style=\"margin-top:8px;\">状态说明：' + esc(r.provision_note || \"一切正常\") + '</div>' +\n          '<div class=\"row\"><a class=\"btn ok full\" href=\"https://machub.aiptv.io/#pricing\" target=\"_blank\">⚡ 一键续租（最低 3 个月起）</a></div>' +\n          '</div>' +\n          '<div style=\"text-align:center;\"><button class=\"btn ghost\" data-op=\"open_rebind_renter\">🔁 绑定另一台设备</button></div>';\n      } else {\n        box.innerHTML =\n          '<div class=\"card\">' +\n          '<div class=\"h3\"><span>📱 ' + esc(r.model_name) + '</span><span class=\"pill info\">' + esc(r.status) + '</span></div>' +\n          '<div class=\"sub\">iOS ' + esc(r.ios_version || \"?\") + ' · ' + fmtDaysLeft(r.expires_at) + '</div>' +\n          '<div class=\"mono\">UDID: ' + esc(r.udid) + '</div>' +\n          '<div class=\"row\"><a class=\"btn ok full\" href=\"https://machub.aiptv.io/#pricing\" target=\"_blank\">⚡ 一键续租（最低 3 个月起）</a></div>' +\n          '</div>';\n      }\n    }\n\n    function getInitialPortalToken() {\n      var q = new URLSearchParams(location.search).get(\"portal\") || \"\";\n      if (q) return q;\n      if (tg && tg.initDataUnsafe && tg.initDataUnsafe.start_param) {\n        var sp = String(tg.initDataUnsafe.start_param);\n        if (sp.indexOf(\"mpt_\") === 0 || sp.indexOf(\"ipt_\") === 0) return sp;\n      }\n      return \"\";\n    }\n\n    async function copyText(t, tip) {\n      if (!t) return toast(\"暂无可复制内容\");\n      try {\n        await navigator.clipboard.writeText(t);\n        toast(tip || \"已复制到剪贴板\");\n      } catch (e) {\n        var ta = document.createElement(\"textarea\");\n        ta.value = t;\n        document.body.appendChild(ta);\n        ta.select();\n        document.execCommand(\"copy\");\n        ta.remove();\n        toast(tip || \"已复制到剪贴板\");\n      }\n    }\n\n    function openRentModal(kind, ctx) {\n      MODAL_CTX = Object.assign({ kind: kind, days: 90 }, ctx);\n      var title = kind === \"mac\" ? (\"⚡ 发租 Mac mini · \" + esc(ctx.host)) : (\"⚡ 发租 iPhone · \" + esc(ctx.model));\n      openModal(title,\n        '<div class=\"sub\">最低 3 个月（90 天）起租，系统会自动开通隔离账号并生成租客专属傻瓜交付卡片。</div>' +\n        '<label class=\"sub\">1. 租客邮箱</label>' +\n        '<input id=\"m-email\" type=\"email\" placeholder=\"renter@example.com\" />' +\n        '<label class=\"sub\">2. 选择租期</label>' +\n        '<div class=\"grid3\">' +\n        '<button class=\"chip active\" data-op=\"pick_days\" data-days=\"90\">3 个月 (90天)</button>' +\n        '<button class=\"chip\" data-op=\"pick_days\" data-days=\"180\">6 个月 (180天)</button>' +\n        '<button class=\"chip\" data-op=\"pick_days\" data-days=\"365\">1 年 (365天)</button>' +\n        '</div>' +\n        '<button class=\"btn primary full\" data-op=\"submit_rent\">确认开通并生成交付卡片</button>'\n      );\n    }\n\n    function openReclaimModal(kind, ctx) {\n      MODAL_CTX = Object.assign({ kind: kind }, ctx);\n      var targetWord = kind === \"mac\" ? ctx.host : String(ctx.udid || \"\").slice(-4);\n      MODAL_CTX.checkWord = targetWord;\n      var hint = kind === \"mac\"\n        ? (\"将彻底清除租客账号、临时文件并重启机器，请输入主机名 <b>\" + esc(targetWord) + \"</b> 确认：\")\n        : (\"将通过管理机擦除该 iPhone 并恢复出厂，请输入 UDID 后 4 位 <b>\" + esc(targetWord) + \"</b> 确认：\");\n      openModal(\"♻ 高危确认：一键回收复原\",\n        '<div class=\"guide-box\" style=\"border-color:rgba(239,68,68,.5);color:#fca5a5;\">' + hint + '</div>' +\n        '<input id=\"m-confirm\" style=\"margin-top:10px;\" placeholder=\"输入 ' + esc(targetWord) + '\" />' +\n        '<button class=\"btn danger full\" data-op=\"submit_reclaim\">确认彻底回收并恢复原样</button>'\n      );\n    }\n\n    function showDeliveryModal(info) {\n      var msg = buildDeliveryMessage(info);\n      MODAL_CTX = { deliveryMsg: msg };\n      openModal(\"📤 转发给客户的傻瓜交付卡片\",\n        '<div class=\"sub\">点下方按钮一键复制，直接粘贴发到微信或 Telegram 给租客即可：</div>' +\n        '<textarea rows=\"9\" readonly>' + esc(msg) + '</textarea>' +\n        '<button class=\"btn primary full\" data-op=\"copy_delivery\">📋 一键复制完整交付话术</button>'\n      );\n    }\n\n    async function bindAdmin(customKey) {\n      var el = document.getElementById(\"inp-admin-key\");\n      var k = String(customKey || (el && el.value) || \"\").trim();\n      if (!k) return toast(\"请输入 uli_live_... 密钥\");\n      try {\n        await api(\"/bind-admin\", \"POST\", { api_key: k });\n        closeModal();\n        toast(\"机主账号绑定成功！\");\n        await refreshState();\n      } catch (e) { toast(\"绑定失败: \" + e.message); }\n    }\n\n    async function bindRenter(customToken, silent) {\n      var el = document.getElementById(\"inp-portal-token\");\n      var t = String(customToken || (el && el.value) || \"\").trim();\n      if (!t) return toast(\"请输入交付码\");\n      try {\n        await api(\"/bind-renter\", \"POST\", { portal_token: t });\n        closeModal();\n        if (!silent) toast(\"设备绑定成功！\");\n        await refreshState();\n        switchTab(\"renter\");\n      } catch (e) { if (!silent) toast(\"绑定失败: \" + e.message); }\n    }\n\n    async function submitRent() {\n      var email = (document.getElementById(\"m-email\").value || \"\").trim();\n      if (!email || email.indexOf(\"@\") === -1) return toast(\"请输入正确的租客邮箱\");\n      try {\n        var r;\n        if (MODAL_CTX.kind === \"mac\") {\n          r = await api(\"/admin/action\", \"POST\", {\n            action: \"create_lease\",\n            cluster_id: MODAL_CTX.cluster,\n            node_id: MODAL_CTX.node,\n            customer_email: email,\n            duration_days: MODAL_CTX.days || 90\n          });\n          showDeliveryModal({ hostname: MODAL_CTX.host, portal_token: r.portal_token });\n        } else {\n          r = await api(\"/admin/action\", \"POST\", {\n            action: \"assign_iphone\",\n            udid: MODAL_CTX.udid,\n            customer_email: email,\n            duration_days: MODAL_CTX.days || 90\n          });\n          showDeliveryModal({ model_name: MODAL_CTX.model, portal_token: r.portal_token });\n        }\n        await refreshState();\n      } catch (e) { toast(\"发租失败: \" + e.message); }\n    }\n\n    async function submitReclaim() {\n      var val = (document.getElementById(\"m-confirm\").value || \"\").trim();\n      if (val !== MODAL_CTX.checkWord) return toast(\"输入不匹配，已拦截防误触\");\n      try {\n        if (MODAL_CTX.kind === \"mac\") {\n          await api(\"/admin/action\", \"POST\", { action: \"reclaim_lease\", lease_id: MODAL_CTX.lease, reboot: true });\n          toast(\"已下发深度回收 + 重启指令！\");\n        } else {\n          await api(\"/admin/action\", \"POST\", { action: \"reclaim_iphone\", udid: MODAL_CTX.udid });\n          toast(\"已下发 iPhone 一键擦除复原指令！\");\n        }\n        closeModal();\n        await refreshState();\n      } catch (e) { toast(\"回收失败: \" + e.message); }\n    }\n\n    async function leaseOp(leaseId, action) {\n      try {\n        await api(\"/admin/action\", \"POST\", { action: action, lease_id: leaseId });\n        toast(action === \"freeze_lease\" ? \"已切入 48h 冻结宽限态（数据保留）\" : \"已恢复租客远程访问\");\n        await refreshState();\n      } catch (e) { toast(\"操作失败: \" + e.message); }\n    }\n\n    async function rebootWorker(nodeId) {\n      if (!window.confirm(\"确认对该 Mac mini 发送软重启指令？\")) return;\n      try {\n        await api(\"/admin/action\", \"POST\", { action: \"reboot_worker\", node_id: nodeId });\n        toast(\"软重启指令已排队，约 40 秒恢复\");\n      } catch (e) { toast(\"失败: \" + e.message); }\n    }\n\n    async function renterReboot() {\n      if (!window.confirm(\"确认重启您的 Mac mini？（5 分钟内限 1 次）\")) return;\n      try {\n        await api(\"/renter/reboot\", \"POST\", {});\n        toast(\"已发送软重启，约 40 秒后重新连接即可\");\n      } catch (e) { toast(\"重启失败: \" + e.message); }\n    }\n\n    document.addEventListener(\"click\", function(ev) {\n      if (ev.target && ev.target.id === \"modal-bg\") { closeModal(); return; }\n      var btn = ev.target && ev.target.closest ? ev.target.closest(\"[data-op]\") : null;\n      if (!btn) return;\n      var op = btn.getAttribute(\"data-op\");\n      if (op === \"tab\") switchTab(btn.getAttribute(\"data-tab\"));\n      else if (op === \"close_modal\") closeModal();\n      else if (op === \"refresh\") refreshState();\n      else if (op === \"bind_admin\") bindAdmin();\n      else if (op === \"bind_renter\") bindRenter();\n      else if (op === \"open_rebind_admin\") {\n        openModal(\"🔁 更换机主密钥\", '<input id=\"m-new-key\" type=\"password\" placeholder=\"粘贴新的 uli_live_... 密钥\" /><button class=\"btn primary full\" data-op=\"submit_rebind_admin\">确认更换</button>');\n      } else if (op === \"submit_rebind_admin\") {\n        bindAdmin(document.getElementById(\"m-new-key\").value);\n      } else if (op === \"open_rebind_renter\") {\n        openModal(\"🔁 切换租用设备\", '<input id=\"m-new-token\" placeholder=\"粘贴新的交付码 mpt_... 或 ipt_...\" /><button class=\"btn primary full\" data-op=\"submit_rebind_renter\">确认切换</button>');\n      } else if (op === \"submit_rebind_renter\") {\n        bindRenter(document.getElementById(\"m-new-token\").value);\n      } else if (op === \"open_rent_mac\") {\n        openRentModal(\"mac\", { cluster: btn.getAttribute(\"data-cluster\"), node: btn.getAttribute(\"data-node\"), host: btn.getAttribute(\"data-host\") });\n      } else if (op === \"open_rent_iphone\") {\n        openRentModal(\"iphone\", { udid: btn.getAttribute(\"data-udid\"), model: btn.getAttribute(\"data-model\") });\n      } else if (op === \"pick_days\") {\n        MODAL_CTX.days = Number(btn.getAttribute(\"data-days\")) || 90;\n        var chips = document.querySelectorAll('[data-op=\"pick_days\"]');\n        chips.forEach(function(c){ c.classList.toggle(\"active\", c === btn); });\n      } else if (op === \"submit_rent\") submitRent();\n      else if (op === \"open_reclaim_mac\") {\n        openReclaimModal(\"mac\", { lease: btn.getAttribute(\"data-lease\"), host: btn.getAttribute(\"data-host\") });\n      } else if (op === \"open_reclaim_iphone\") {\n        openReclaimModal(\"iphone\", { udid: btn.getAttribute(\"data-udid\") });\n      } else if (op === \"submit_reclaim\") submitReclaim();\n      else if (op === \"share_lease\") {\n        var lid = btn.getAttribute(\"data-lease\");\n        var l = (STATE && STATE.admin && STATE.admin.leases || []).find(function(x){ return x.id === lid; });\n        var n = l && (STATE.admin.nodes || []).find(function(x){ return x.id === l.node_id; });\n        if (l) showDeliveryModal(Object.assign({}, l, { hostname: n ? n.hostname : \"Mac mini\" }));\n      } else if (op === \"share_iphone\") {\n        var ud = btn.getAttribute(\"data-udid\");\n        var iph = (STATE && STATE.admin && STATE.admin.iphones || []).find(function(x){ return x.udid === ud; });\n        if (iph) showDeliveryModal(iph);\n      } else if (op === \"copy_delivery\") {\n        copyText(MODAL_CTX.deliveryMsg, \"已复制交付卡片，直接粘贴发给客户即可！\");\n      } else if (op === \"freeze_lease\") leaseOp(btn.getAttribute(\"data-lease\"), \"freeze_lease\");\n      else if (op === \"unfreeze_lease\") leaseOp(btn.getAttribute(\"data-lease\"), \"unfreeze_lease\");\n      else if (op === \"reboot_worker\") rebootWorker(btn.getAttribute(\"data-node\"));\n      else if (op === \"renter_os\") {\n        RENTER_OS = btn.getAttribute(\"data-os\") || \"mac\";\n        renderRenter();\n      } else if (op === \"dl_vnc\") {\n        downloadVncFile(btn.getAttribute(\"data-host\"), btn.getAttribute(\"data-user\"));\n      } else if (op === \"copy\") copyText(btn.getAttribute(\"data-text\"));\n      else if (op === \"renter_reboot\") renterReboot();\n    });\n\n    async function refreshState() {\n      var badge = document.getElementById(\"tg-badge\");\n      if (!INIT_DATA) {\n        badge.className = \"pill warn\";\n        badge.textContent = \"请在 Telegram 内打开\";\n        document.getElementById(\"view-admin\").innerHTML =\n          '<div class=\"card\"><div class=\"h3\">📱 请在 Telegram 内打开</div><div class=\"sub\">请打开 @UniLicInfbot，点击左下角「🖥 MacHub 控制台」菜单启动免密移动操作台。</div></div>';\n        return;\n      }\n      try {\n        STATE = await api(\"/state\", \"GET\");\n        badge.className = \"pill ok\";\n        badge.textContent = \"@\" + (STATE.user.username || STATE.user.first_name);\n        var autoToken = getInitialPortalToken();\n        if (autoToken && (!STATE.renter || STATE.renter.portal_token !== autoToken)) {\n          await bindRenter(autoToken, true);\n          return;\n        }\n        renderAdmin();\n        renderRenter();\n        if (autoToken) switchTab(\"renter\");\n      } catch (e) {\n        badge.className = \"pill err\";\n        badge.textContent = \"鉴权失败\";\n        toast(e.message);\n      }\n    }\n\n    refreshState();\n  </script>\n<style id=machub-pure-mac-css>.machub-hide-ios{display:none!important;}</style><script>(function(){function h(){var n=document.querySelectorAll(/h1,h2,h3,h4,div,section,article,button/.source);for(var i=0;i<n.length;i++){var e=n[i],t=(e.textContent||[].join()).trim();if(e.children.length<=2&&t.length<45&&/USB iPhone|iPhone 设备/.test(t)){var c=e.parentElement;if(c&&!/Mac mini/.test(c.textContent||[].join())){c.classList.add(/machub-hide-ios/.source);if(c.parentElement&&c.parentElement.children.length===4){c.parentElement.style.gridTemplateColumns=/repeat(3,minmax(0,1fr))/.source;}}else{e.classList.add(/machub-hide-ios/.source);}}}}if(/loading/.test(document.readyState)){document.addEventListener(/DOMContentLoaded/.source,h);}else{h();}new MutationObserver(h).observe(document.documentElement,{childList:true,subtree:true});})();</script></body>\n</html>\n";

export function renderMacHubTgMiniApp(): string {
  return MINIAPP_HTML;
}
