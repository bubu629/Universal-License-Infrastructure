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
    const res = await createGuardedMacLease(c.env.DB, link.tenant_id, b);
    return c.json(res, (res.status || 200) as any);
  }
  if (action === "freeze_lease") {
    const res = await dispatchLeaseLifecycle(c.env.DB, link.tenant_id, String(b.lease_id || ""), "freeze");
    return c.json(res, (res.status || 200) as any);
  }
  if (action === "unfreeze_lease") {
    const res = await dispatchLeaseLifecycle(c.env.DB, link.tenant_id, String(b.lease_id || ""), "unfreeze", {
      extend_days: b.extend_days ? Number(b.extend_days) : 0,
    });
    return c.json(res, (res.status || 200) as any);
  }
  if (action === "reclaim_lease") {
    const res = await dispatchLeaseLifecycle(c.env.DB, link.tenant_id, String(b.lease_id || ""), "reclaim", {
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
const MINIAPP_HTML = "<!DOCTYPE html>\n<html lang=\"zh-CN\">\n<head>\n  <meta charset=\"utf-8\" />\n  <meta name=\"viewport\" content=\"width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no\" />\n  <title>MacHub Fleet · Telegram Mini App</title>\n  <script src=\"https://telegram.org/js/telegram-web-app.js\"></script>\n  <style>\n    :root { --bg:#0b1220; --card:#111b2e; --line:#23314d; --text:#e2e8f0; --muted:#94a3b8; --blue:#3b82f6; --ok:#10b981; --warn:#f59e0b; --err:#ef4444; }\n    * { box-sizing:border-box; }\n    body { margin:0; padding:14px 14px 40px; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif; background:var(--bg); color:var(--text); font-size:14px; }\n    .top { display:flex; align-items:center; justify-content:space-between; margin-bottom:14px; }\n    .brand { font-size:17px; font-weight:800; letter-spacing:-0.02em; }\n    .pill { font-size:11px; padding:3px 9px; border-radius:999px; font-weight:700; display:inline-block; }\n    .pill.ok { background:rgba(16,185,129,.18); color:#6ee7b7; border:1px solid rgba(16,185,129,.4); }\n    .pill.warn { background:rgba(245,158,11,.18); color:#fcd34d; border:1px solid rgba(245,158,11,.4); }\n    .pill.err { background:rgba(239,68,68,.18); color:#fca5a5; border:1px solid rgba(239,68,68,.4); }\n    .pill.info { background:rgba(59,130,246,.18); color:#93c5fd; border:1px solid rgba(59,130,246,.4); }\n    .tabs { display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:14px; }\n    .tab { padding:10px; border-radius:11px; border:1px solid var(--line); background:var(--card); color:var(--muted); font-weight:700; cursor:pointer; }\n    .tab.active { background:var(--blue); border-color:var(--blue); color:#fff; }\n    .card { background:var(--card); border:1px solid var(--line); border-radius:14px; padding:14px; margin-bottom:12px; }\n    .h3 { margin:0 0 8px; font-size:15px; font-weight:800; display:flex; justify-content:space-between; align-items:center; gap:8px; }\n    .sub { color:var(--muted); font-size:12.5px; line-height:1.5; margin:4px 0 10px; }\n    .row { display:flex; gap:8px; flex-wrap:wrap; margin-top:10px; }\n    input, select { width:100%; padding:10px 12px; border-radius:10px; border:1px solid var(--line); background:#070d18; color:var(--text); font-size:13.5px; margin-bottom:8px; }\n    .btn { padding:9px 13px; border-radius:10px; border:1px solid var(--line); background:#1c2942; color:#fff; font-weight:700; font-size:13px; cursor:pointer; text-decoration:none; display:inline-flex; align-items:center; justify-content:center; gap:5px; }\n    .btn.primary { background:var(--blue); border-color:var(--blue); }\n    .btn.danger { background:rgba(239,68,68,.16); border-color:rgba(239,68,68,.55); color:#fca5a5; }\n    .btn.warn { background:rgba(245,158,11,.16); border-color:rgba(245,158,11,.5); color:#fcd34d; }\n    .btn.ok { background:rgba(16,185,129,.16); border-color:rgba(16,185,129,.5); color:#6ee7b7; }\n    .btn.full { width:100%; }\n    .mono { font-family:ui-monospace,SFMono-Regular,Menlo,monospace; font-size:12px; background:#070d18; padding:8px 10px; border-radius:8px; border:1px solid #1e293b; word-break:break-all; color:#93c5fd; margin:6px 0; }\n    .grid2 { display:grid; grid-template-columns:1fr 1fr; gap:8px; }\n    .stat { background:#070d18; border:1px solid #1e293b; border-radius:10px; padding:10px; text-align:center; }\n    .stat b { display:block; font-size:20px; }\n    .stat span { font-size:11.5px; color:var(--muted); }\n    .hide { display:none; }\n    .toast { position:fixed; left:14px; right:14px; bottom:16px; background:#0f172a; border:1px solid var(--blue); padding:11px 14px; border-radius:12px; font-size:13px; z-index:99; display:none; box-shadow:0 8px 28px rgba(0,0,0,.5); }\n  </style>\n</head>\n<body>\n  <div class=\"top\">\n    <div class=\"brand\">🖥 MacHub Fleet</div>\n    <span id=\"tg-badge\" class=\"pill info\">连接 Telegram...</span>\n  </div>\n\n  <div class=\"tabs\">\n    <button id=\"tab-admin\" class=\"tab active\" data-op=\"tab\" data-tab=\"admin\">机主管理端</button>\n    <button id=\"tab-renter\" class=\"tab\" data-op=\"tab\" data-tab=\"renter\">租客设备端</button>\n  </div>\n\n  <div id=\"view-admin\"></div>\n  <div id=\"view-renter\" class=\"hide\"></div>\n  <div id=\"toast\" class=\"toast\"></div>\n\n  <script>\n    var tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;\n    if (tg) { tg.ready(); tg.expand(); }\n    var INIT_DATA = tg ? tg.initData : \"\";\n    var STATE = null;\n    var NL = String.fromCharCode(10);\n\n    function esc(s) {\n      var a = String.fromCharCode(38);\n      return String(s || \"\")\n        .replace(/&/g, a + \"amp;\")\n        .replace(/</g, a + \"lt;\")\n        .replace(/>/g, a + \"gt;\")\n        .replace(/\"/g, a + \"quot;\")\n        .replace(/'/g, a + \"#39;\");\n    }\n\n    function toast(msg) {\n      var el = document.getElementById(\"toast\");\n      el.textContent = msg;\n      el.style.display = \"block\";\n      clearTimeout(window.__tTimer);\n      window.__tTimer = setTimeout(function(){ el.style.display = \"none\"; }, 3600);\n    }\n\n    async function api(path, method, body) {\n      var r = await fetch(\"/v1/machub/tg\" + path, {\n        method: method || \"GET\",\n        headers: {\n          \"Content-Type\": \"application/json\",\n          \"X-Telegram-Init-Data\": INIT_DATA\n        },\n        body: body ? JSON.stringify(body) : undefined\n      });\n      var d = await r.json().catch(function(){ return { ok: false, error: \"HTTP_\" + r.status }; });\n      if (!r.ok || !d.ok) throw new Error(d.message || d.error || (\"HTTP_\" + r.status));\n      return d;\n    }\n\n    function switchTab(t) {\n      document.getElementById(\"tab-admin\").classList.toggle(\"active\", t === \"admin\");\n      document.getElementById(\"tab-renter\").classList.toggle(\"active\", t === \"renter\");\n      document.getElementById(\"view-admin\").classList.toggle(\"hide\", t !== \"admin\");\n      document.getElementById(\"view-renter\").classList.toggle(\"hide\", t !== \"renter\");\n    }\n\n    function fmtDaysLeft(exp) {\n      if (!exp) return \"—\";\n      var d = Math.ceil((exp - Math.floor(Date.now()/1000)) / 86400);\n      return d >= 0 ? (\"剩 \" + d + \" 天\") : (\"已逾期 \" + Math.abs(d) + \" 天\");\n    }\n\n    function secBadge(sec) {\n      var lvl = (sec && sec.alert_level) || \"warn\";\n      if (lvl === \"ok\") return '<span class=\"pill ok\">🛡 防锁正常</span>';\n      if (lvl === \"critical\") return '<span class=\"pill err\">🚨 锁机/越权告警</span>';\n      return '<span class=\"pill warn\">⚠ 待补 MDM 监管</span>';\n    }\n\n    function renderAdmin() {\n      var box = document.getElementById(\"view-admin\");\n      if (!STATE || !STATE.admin) {\n        box.innerHTML =\n          '<div class=\"card\">' +\n          '<div class=\"h3\">🔑 绑定机主控制台</div>' +\n          '<div class=\"sub\">粘贴您的 AIPTV.io / MacHub 通行证密钥（uli_live_...），即可在手机管理本地 Mac mini 管理机、Worker 集群与 USB iPhone。</div>' +\n          '<input id=\"inp-admin-key\" type=\"password\" placeholder=\"uli_live_...\" />' +\n          '<button class=\"btn primary full\" data-op=\"bind_admin\">绑定管理员身份</button>' +\n          '</div>';\n        return;\n      }\n\n      var ad = STATE.admin;\n      var nodes = ad.nodes || [];\n      var iphones = ad.iphones || [];\n      var leases = ad.leases || [];\n      var ctrlOnline = nodes.filter(function(n){ return n.role === \"control\" && n.online; }).length;\n      var critCount = nodes.filter(function(n){ return n.security && n.security.alert_level === \"critical\"; }).length;\n\n      var html = \"\";\n      html += '<div class=\"card\"><div class=\"h3\"><span>📊 集群概览 (' + esc(ad.tenant.plan.toUpperCase()) + ')</span><button class=\"btn\" data-op=\"refresh\">刷新</button></div>' +\n        '<div class=\"grid2\">' +\n        '<div class=\"stat\"><b>' + ctrlOnline + '</b><span>在线管理机 Mac mini</span></div>' +\n        '<div class=\"stat\"><b style=\"color:' + (critCount ? \"#fca5a5\" : \"#6ee7b7\") + '\">' + critCount + '</b><span>防锁红色告警</span></div>' +\n        '<div class=\"stat\"><b>' + nodes.filter(function(n){return n.role===\"worker\";}).length + '</b><span>可租 Mac mini</span></div>' +\n        '<div class=\"stat\"><b>' + iphones.length + '</b><span>USB iPhone 设备</span></div>' +\n        '</div>' +\n        '<div class=\"row\">' +\n        '<a class=\"btn ok full\" href=\"/v1/machub/guard/antilock.mobileconfig\" target=\"_blank\">🛡 下载防锁机 .mobileconfig 描述文件</a>' +\n        '</div></div>';\n\n      html += '<div class=\"card\"><div class=\"h3\"><span>🖥 Mac mini 节点（最低 90 天起租）</span></div>';\n      if (!nodes.length) {\n        html += '<div class=\"sub\">尚未注册节点，请在 machub.aiptv.io/console 复制一键装机命令安装到您的管理机 Mac mini。</div>';\n      }\n      nodes.forEach(function(n) {\n        var lease = leases.find(function(l){ return l.node_id === n.id && [\"provisioning\",\"active\",\"frozen\",\"reclaiming\"].indexOf(l.status) !== -1; });\n        html += '<div style=\"border-top:1px solid #1e293b;padding-top:10px;margin-top:10px;\">' +\n          '<div class=\"h3\"><span>' + (n.role === \"control\" ? \"🎛 [管理机] \" : \"💻 \") + esc(n.hostname) + '</span>' +\n          (n.online ? '<span class=\"pill ok\">在线</span>' : '<span class=\"pill err\">离线</span>') + '</div>' +\n          '<div class=\"sub\">' + esc(n.chip_model) + ' · ' + n.ram_gb + 'GB · IP: ' + esc(n.tailscale_ip || \"N/A\") + '<br/>' +\n          secBadge(n.security) + ' <span style=\"margin-left:4px;\">' + esc(n.security && n.security.security_note) + '</span></div>';\n\n        if (n.role === \"worker\") {\n          if (lease) {\n            html += '<div class=\"mono\">租客: ' + esc(lease.customer_email) + ' | 状态: ' + esc(lease.status) + ' | ' + fmtDaysLeft(lease.expires_at) + '</div>' +\n              '<div class=\"row\">' +\n              (lease.status === \"frozen\"\n                ? '<button class=\"btn ok\" data-op=\"unfreeze_lease\" data-lease=\"' + esc(lease.id) + '\">▶ 解冻恢复</button>'\n                : '<button class=\"btn warn\" data-op=\"freeze_lease\" data-lease=\"' + esc(lease.id) + '\">⏸ 冻结(48h宽限)</button>') +\n              '<button class=\"btn danger\" data-op=\"reclaim_mac\" data-lease=\"' + esc(lease.id) + '\" data-host=\"' + esc(n.hostname) + '\">♻ 一键回收复原</button>' +\n              '<button class=\"btn\" data-op=\"reboot_worker\" data-node=\"' + esc(n.id) + '\">🔄 软重启</button>' +\n              '</div>';\n          } else {\n            html += '<div class=\"row\">' +\n              '<button class=\"btn primary\" data-op=\"rent_mac\" data-cluster=\"' + esc(n.cluster_id) + '\" data-node=\"' + esc(n.id) + '\" data-host=\"' + esc(n.hostname) + '\">⚡ 发租 (最低3个月)</button>' +\n              '<button class=\"btn\" data-op=\"reboot_worker\" data-node=\"' + esc(n.id) + '\">🔄 软重启</button>' +\n              '</div>';\n          }\n        }\n        html += '</div>';\n      });\n      html += '</div>';\n\n      html += '<div class=\"card\"><div class=\"h3\"><span>📱 USB iPhone 集群（由管理机自动发现）</span></div>';\n      if (!iphones.length) {\n        html += '<div class=\"sub\">将已开启 ABM/MDM 监管的 iPhone 插入管理机 Mac mini 的 USB Hub，管理机将在 60 秒内自动上报至此列表。</div>';\n      }\n      iphones.forEach(function(p) {\n        html += '<div style=\"border-top:1px solid #1e293b;padding-top:10px;margin-top:10px;\">' +\n          '<div class=\"h3\"><span>📱 ' + esc(p.model_name) + ' (' + esc(p.udid.slice(-6)) + ')</span>' +\n          '<span class=\"pill ' + (p.status === \"ready\" ? \"ok\" : p.status === \"leased\" ? \"info\" : \"warn\") + '\">' + esc(p.status) + '</span></div>' +\n          '<div class=\"sub\">iOS ' + esc(p.ios_version || \"?\") + ' · ' + (p.supervised ? \"🛡 已监管\" : \"⚠ 未监管\") + ' · 激活锁: ' + esc(p.activation_lock) +\n          (p.customer_email ? ('<br/>租客: ' + esc(p.customer_email) + ' (' + fmtDaysLeft(p.expires_at) + ')') : \"\") + '</div>' +\n          '<div class=\"row\">' +\n          (p.status === \"ready\"\n            ? '<button class=\"btn primary\" data-op=\"rent_iphone\" data-udid=\"' + esc(p.udid) + '\">⚡ 发租 (最低3个月)</button>'\n            : '<button class=\"btn danger\" data-op=\"reclaim_iphone\" data-udid=\"' + esc(p.udid) + '\">♻ 一键擦除复原</button>') +\n          '</div></div>';\n      });\n      html += '</div>';\n\n      box.innerHTML = html;\n    }\n\n    function renderRenter() {\n      var box = document.getElementById(\"view-renter\");\n      var urlToken = new URLSearchParams(location.search).get(\"portal\") || \"\";\n      if (!STATE || !STATE.renter) {\n        box.innerHTML =\n          '<div class=\"card\">' +\n          '<div class=\"h3\">🎫 绑定我的租用设备</div>' +\n          '<div class=\"sub\">粘贴机主发给您的专属交付码（mpt_... 或 ipt_...），即可在手机查看连接方式、租期倒计时并一键重启设备。</div>' +\n          '<input id=\"inp-portal-token\" value=\"' + esc(urlToken) + '\" placeholder=\"mpt_... 或 ipt_...\" />' +\n          '<button class=\"btn primary full\" data-op=\"bind_renter\">立即绑定设备</button>' +\n          '</div>';\n        return;\n      }\n\n      var r = STATE.renter;\n      if (r.kind === \"mac\") {\n        box.innerHTML =\n          '<div class=\"card\">' +\n          '<div class=\"h3\"><span>💻 ' + esc(r.hostname) + '</span><span class=\"pill ' + (r.lease_status === \"active\" ? \"ok\" : \"warn\") + '\">' + esc(r.lease_status) + '</span></div>' +\n          '<div class=\"sub\">' + esc(r.chip_model) + ' · ' + r.ram_gb + 'GB RAM · ' + fmtDaysLeft(r.expires_at) + '</div>' +\n          '<div class=\"sub\"><b>1. 账号与临时密码</b></div>' +\n          '<div class=\"mono\">用户: ' + esc(r.mac_username || \"开通中...\") + ' | 密码: ' + esc(r.mac_password || \"已锁定/回收\") + '</div>' +\n          '<div class=\"sub\"><b>2. SSH / VNC 连接命令</b></div>' +\n          '<div class=\"mono\">' + esc(r.ssh_cmd || \"等待管理机回传...\") + '<br/>' + esc(r.vnc_url || \"\") + '</div>' +\n          '<div class=\"sub\">' + esc(r.provision_note || \"\") + '</div>' +\n          '<div class=\"row\">' +\n          '<button class=\"btn primary\" data-op=\"copy\" data-text=\"' + esc(r.ssh_cmd || \"\") + '\">📋 复制 SSH</button>' +\n          '<button class=\"btn\" data-op=\"copy\" data-text=\"' + esc(r.mac_password || \"\") + '\">🔑 复制密码</button>' +\n          '<button class=\"btn warn\" data-op=\"renter_reboot\">🔄 一键软重启</button>' +\n          '</div>' +\n          '<div class=\"row\"><a class=\"btn ok full\" href=\"https://machub.aiptv.io/#pricing\" target=\"_blank\">⚡ 续租（最低 3 个月起）</a></div>' +\n          '</div>';\n      } else {\n        box.innerHTML =\n          '<div class=\"card\">' +\n          '<div class=\"h3\"><span>📱 ' + esc(r.model_name) + '</span><span class=\"pill info\">' + esc(r.status) + '</span></div>' +\n          '<div class=\"sub\">iOS ' + esc(r.ios_version || \"?\") + ' · ' + fmtDaysLeft(r.expires_at) + '</div>' +\n          '<div class=\"mono\">UDID: ' + esc(r.udid) + '</div>' +\n          '<div class=\"row\"><a class=\"btn ok full\" href=\"https://machub.aiptv.io/#pricing\" target=\"_blank\">⚡ 续租（最低 3 个月起）</a></div>' +\n          '</div>';\n      }\n    }\n\n    async function copyText(t) {\n      if (!t) return toast(\"暂无可复制内容\");\n      try { await navigator.clipboard.writeText(t); toast(\"已复制到剪贴板\"); } catch (e) { toast(t); }\n    }\n\n    async function bindAdmin() {\n      var el = document.getElementById(\"inp-admin-key\");\n      var k = (el && el.value || \"\").trim();\n      if (!k) return toast(\"请输入 uli_live_... 密钥\");\n      try {\n        await api(\"/bind-admin\", \"POST\", { api_key: k });\n        toast(\"管理员绑定成功！\");\n        await refreshState();\n      } catch (e) { toast(\"绑定失败: \" + e.message); }\n    }\n\n    async function bindRenter() {\n      var el = document.getElementById(\"inp-portal-token\");\n      var t = (el && el.value || \"\").trim();\n      if (!t) return toast(\"请输入交付码\");\n      try {\n        await api(\"/bind-renter\", \"POST\", { portal_token: t });\n        toast(\"设备绑定成功！\");\n        await refreshState();\n      } catch (e) { toast(\"绑定失败: \" + e.message); }\n    }\n\n    async function promptRentMac(clusterId, nodeId, hostname) {\n      var email = window.prompt(\"输入租客邮箱（将为 \" + hostname + \" 开通隔离账号）：\");\n      if (!email) return;\n      var days = Number(window.prompt(\"输入租期天数（最低 90 天 = 3 个月；180=半年；365=1年）：\", \"90\") || \"90\");\n      try {\n        var r = await api(\"/admin/action\", \"POST\", {\n          action: \"create_lease\",\n          cluster_id: clusterId,\n          node_id: nodeId,\n          customer_email: email.trim(),\n          duration_days: days\n        });\n        window.alert(\"已下发开通指令！\" + NL + \"租客交付码: \" + r.portal_token + NL + \"交付链接: \" + r.portal_url);\n        await refreshState();\n      } catch (e) { toast(\"发租失败: \" + e.message); }\n    }\n\n    async function promptRentIphone(udid) {\n      var email = window.prompt(\"输入租客邮箱（最低 90 天起租）：\");\n      if (!email) return;\n      var days = Number(window.prompt(\"输入租期天数（最低 90 天）：\", \"90\") || \"90\");\n      try {\n        var r = await api(\"/admin/action\", \"POST\", {\n          action: \"assign_iphone\",\n          udid: udid,\n          customer_email: email.trim(),\n          duration_days: days\n        });\n        window.alert(\"iPhone 分配成功！租客交付码: \" + r.portal_token);\n        await refreshState();\n      } catch (e) { toast(\"分配失败: \" + e.message); }\n    }\n\n    async function leaseOp(leaseId, action) {\n      try {\n        await api(\"/admin/action\", \"POST\", { action: action, lease_id: leaseId });\n        toast(\"指令已下发到管理机 Mac mini\");\n        await refreshState();\n      } catch (e) { toast(\"操作失败: \" + e.message); }\n    }\n\n    async function confirmReclaimMac(leaseId, hostname) {\n      var check = window.prompt(\"⚠️ 高危操作：将彻底删除租客账号与数据并恢复原样。\" + NL + \"请输入主机名「\" + hostname + \"」确认回收：\");\n      if (check !== hostname) return toast(\"名称不匹配，已取消回收\");\n      try {\n        await api(\"/admin/action\", \"POST\", { action: \"reclaim_lease\", lease_id: leaseId, reboot: true });\n        toast(\"已下发一键深度回收 + 重启指令！\");\n        await refreshState();\n      } catch (e) { toast(\"回收失败: \" + e.message); }\n    }\n\n    async function confirmReclaimIphone(udid) {\n      var tail = udid.slice(-4);\n      var check = window.prompt(\"⚠️ 高危操作：将通过管理机擦除该 iPhone 并复原。\" + NL + \"请输入 UDID 后 4 位「\" + tail + \"」确认：\");\n      if (check !== tail) return toast(\"后 4 位不匹配，已取消\");\n      try {\n        await api(\"/admin/action\", \"POST\", { action: \"reclaim_iphone\", udid: udid });\n        toast(\"已下发 iPhone 一键擦除复原指令！\");\n        await refreshState();\n      } catch (e) { toast(\"操作失败: \" + e.message); }\n    }\n\n    async function rebootWorker(nodeId) {\n      if (!window.confirm(\"确认对该 Mac mini 发送软重启指令？\")) return;\n      try {\n        await api(\"/admin/action\", \"POST\", { action: \"reboot_worker\", node_id: nodeId });\n        toast(\"软重启指令已排队\");\n      } catch (e) { toast(\"失败: \" + e.message); }\n    }\n\n    async function renterReboot() {\n      if (!window.confirm(\"确认重启您的 Mac mini？（5 分钟内限 1 次）\")) return;\n      try {\n        await api(\"/renter/reboot\", \"POST\", {});\n        toast(\"已下发软重启，约 40 秒后恢复连接\");\n      } catch (e) { toast(\"重启失败: \" + e.message); }\n    }\n\n    document.addEventListener(\"click\", function(ev) {\n      var btn = ev.target && ev.target.closest ? ev.target.closest(\"[data-op]\") : null;\n      if (!btn) return;\n      var op = btn.getAttribute(\"data-op\");\n      if (op === \"tab\") switchTab(btn.getAttribute(\"data-tab\"));\n      else if (op === \"refresh\") refreshState();\n      else if (op === \"bind_admin\") bindAdmin();\n      else if (op === \"bind_renter\") bindRenter();\n      else if (op === \"freeze_lease\") leaseOp(btn.getAttribute(\"data-lease\"), \"freeze_lease\");\n      else if (op === \"unfreeze_lease\") leaseOp(btn.getAttribute(\"data-lease\"), \"unfreeze_lease\");\n      else if (op === \"reclaim_mac\") confirmReclaimMac(btn.getAttribute(\"data-lease\"), btn.getAttribute(\"data-host\"));\n      else if (op === \"rent_mac\") promptRentMac(btn.getAttribute(\"data-cluster\"), btn.getAttribute(\"data-node\"), btn.getAttribute(\"data-host\"));\n      else if (op === \"reboot_worker\") rebootWorker(btn.getAttribute(\"data-node\"));\n      else if (op === \"rent_iphone\") promptRentIphone(btn.getAttribute(\"data-udid\"));\n      else if (op === \"reclaim_iphone\") confirmReclaimIphone(btn.getAttribute(\"data-udid\"));\n      else if (op === \"copy\") copyText(btn.getAttribute(\"data-text\"));\n      else if (op === \"renter_reboot\") renterReboot();\n    });\n\n    async function refreshState() {\n      var badge = document.getElementById(\"tg-badge\");\n      if (!INIT_DATA) {\n        badge.className = \"pill warn\";\n        badge.textContent = \"请在 Telegram 内打开\";\n        document.getElementById(\"view-admin\").innerHTML =\n          '<div class=\"card\"><div class=\"h3\">📱 请通过 @UniLicInfbot 打开</div><div class=\"sub\">本操作端使用 Telegram 原生 HMAC 签名鉴权，请在 Telegram 对话框点击底部「MacHub 控制台」菜单启动。</div></div>';\n        return;\n      }\n      try {\n        STATE = await api(\"/state\", \"GET\");\n        badge.className = \"pill ok\";\n        badge.textContent = \"@\" + (STATE.user.username || STATE.user.first_name);\n        renderAdmin();\n        renderRenter();\n        if (new URLSearchParams(location.search).get(\"portal\")) switchTab(\"renter\");\n      } catch (e) {\n        badge.className = \"pill err\";\n        badge.textContent = \"鉴权失败\";\n        toast(e.message);\n      }\n    }\n\n    refreshState();\n  </script>\n</body>\n</html>\n";

export function renderMacHubTgMiniApp(): string {
  return MINIAPP_HTML;
}
