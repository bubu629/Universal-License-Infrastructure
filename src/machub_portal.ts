import { Hono } from "hono";

type PortalBindings = {
  DB: D1Database;
};

const CONTROL_TIMEOUT_SEC = 180;
const REBOOT_COOLDOWN_SEC = 180;

export const machubPortalApiRoutes = new Hono<{ Bindings: PortalBindings }>();

// 1. 客户门户实时状态查询 API（按 128-bit portal_token 鉴权）
machubPortalApiRoutes.get("/:token", async (c) => {
  const token = (c.req.param("token") || "").trim();
  if (!/^mlp_[a-f0-9]{32}$/.test(token)) {
    return c.json({ ok: false, error: "INVALID_PORTAL_TOKEN" }, 404);
  }

  const row = await c.env.DB.prepare(
    `SELECT p.lease_id, p.portal_token, p.tenant_id, p.cluster_id, p.node_id, p.customer_email,
            p.mac_username, p.mac_password, p.remote_endpoint, p.ssh_cmd, p.vnc_url, p.provision_note,
            p.last_reboot_at, p.updated_at,
            l.status AS lease_status, l.plan_tier, l.expires_at, l.created_at AS lease_created_at,
            n.hostname, n.chip_model, n.ram_gb, n.storage_gb, n.tailscale_ip, n.last_heartbeat_at AS worker_hb,
            cl.name AS cluster_name, cl.region, cl.control_host_id,
            t.name AS operator_name, t.email AS operator_email
     FROM machub_lease_portals p
     JOIN machub_leases l ON l.id = p.lease_id
     LEFT JOIN machub_nodes n ON n.id = p.node_id
     LEFT JOIN machub_clusters cl ON cl.id = p.cluster_id
     LEFT JOIN tenants t ON t.id = p.tenant_id
     WHERE p.portal_token = ?
     LIMIT 1`
  ).bind(token).first<any>();

  if (!row) {
    return c.json({ ok: false, error: "PORTAL_NOT_FOUND" }, 404);
  }

  const now = Math.floor(Date.now() / 1000);
  let ctrlOnline = false;
  if (row.control_host_id) {
    const ctrl = await c.env.DB.prepare(
      `SELECT last_heartbeat_at FROM machub_nodes WHERE id = ? LIMIT 1`
    ).bind(row.control_host_id).first<any>();
    ctrlOnline = Boolean(ctrl?.last_heartbeat_at && now - ctrl.last_heartbeat_at <= CONTROL_TIMEOUT_SEC);
  }

  const workerOnline = Boolean(row.worker_hb && now - row.worker_hb <= CONTROL_TIMEOUT_SEC);
  const isExpired = Boolean(row.expires_at && row.expires_at < now);
  const rawStatus = String(row.lease_status || "provisioning");
  const effectiveStatus = (rawStatus === "active" || rawStatus === "provisioning") && isExpired ? "expired" : rawStatus;
  const allowAccess = effectiveStatus === "active" || effectiveStatus === "provisioning";

  const recentCmds = await c.env.DB.prepare(
    `SELECT id, action, status, created_at FROM machub_commands
     WHERE cluster_id = ? AND target_node_id = ?
     ORDER BY created_at DESC LIMIT 5`
  ).bind(row.cluster_id, row.node_id).all<any>();

  const rebootWait = Math.max(0, REBOOT_COOLDOWN_SEC - (now - Number(row.last_reboot_at || 0)));

  return c.json({
    ok: true,
    lease: {
      id: row.lease_id,
      status: effectiveStatus,
      plan_tier: row.plan_tier || "monthly",
      customer_email: row.customer_email,
      expires_at: row.expires_at,
      remaining_seconds: row.expires_at ? Math.max(0, row.expires_at - now) : null,
      created_at: row.lease_created_at,
    },
    machine: {
      node_id: row.node_id,
      hostname: row.hostname || "Mac mini",
      chip_model: row.chip_model || "Apple Silicon",
      ram_gb: row.ram_gb || 16,
      storage_gb: row.storage_gb || 512,
      cluster_name: row.cluster_name || "rack-01",
      region: row.region || "global",
      worker_online: workerOnline,
      control_host_online: ctrlOnline,
      worker_last_seen_sec: row.worker_hb ? Math.max(0, now - row.worker_hb) : null,
    },
    credentials: allowAccess ? {
      ready: Boolean(row.mac_username && row.mac_password),
      username: row.mac_username || null,
      password: row.mac_password || null,
      remote_endpoint: row.remote_endpoint || row.tailscale_ip || null,
      ssh_cmd: row.ssh_cmd || (row.mac_username && (row.remote_endpoint || row.tailscale_ip) ? `ssh ${row.mac_username}@${row.remote_endpoint || row.tailscale_ip}` : null),
      vnc_url: row.vnc_url || ((row.remote_endpoint || row.tailscale_ip) ? `vnc://${row.remote_endpoint || row.tailscale_ip}` : null),
      note: row.provision_note || null,
    } : null,
    actions: {
      can_reboot: effectiveStatus === "active" && ctrlOnline && rebootWait === 0,
      reboot_cooldown_sec: rebootWait,
    },
    operator: {
      name: row.operator_name || "MacHub Operator",
      email: row.operator_email || "licenses@aiptv.io",
    },
    recent_events: recentCmds.results || [],
  }, 200, {
    "Cache-Control": "no-store",
    "Referrer-Policy": "no-referrer",
  });
});

// 2. 客户自助软重启接口（3 分钟防刷冷却 + 管理员主机在线校验）
machubPortalApiRoutes.post("/:token/reboot", async (c) => {
  const token = (c.req.param("token") || "").trim();
  if (!/^mlp_[a-f0-9]{32}$/.test(token)) {
    return c.json({ ok: false, error: "INVALID_PORTAL_TOKEN" }, 404);
  }

  const row = await c.env.DB.prepare(
    `SELECT p.lease_id, p.cluster_id, p.node_id, p.last_reboot_at,
            l.status AS lease_status, l.expires_at,
            cl.control_host_id,
            n.hostname, n.tailscale_ip
     FROM machub_lease_portals p
     JOIN machub_leases l ON l.id = p.lease_id
     LEFT JOIN machub_clusters cl ON cl.id = p.cluster_id
     LEFT JOIN machub_nodes n ON n.id = p.node_id
     WHERE p.portal_token = ?
     LIMIT 1`
  ).bind(token).first<any>();

  if (!row) return c.json({ ok: false, error: "PORTAL_NOT_FOUND" }, 404);

  const now = Math.floor(Date.now() / 1000);
  if (row.lease_status !== "active" || (row.expires_at && row.expires_at < now)) {
    return c.json({ ok: false, error: "LEASE_NOT_ACTIVE", message: "Self-service reboot is only available for active leases." }, 403);
  }

  const ctrl = row.control_host_id
    ? await c.env.DB.prepare(`SELECT id, last_heartbeat_at FROM machub_nodes WHERE id = ? LIMIT 1`).bind(row.control_host_id).first<any>()
    : null;
  if (!ctrl || !ctrl.last_heartbeat_at || now - ctrl.last_heartbeat_at > CONTROL_TIMEOUT_SEC) {
    return c.json({ ok: false, error: "CONTROL_HOST_OFFLINE", message: "Rack Control Host is temporarily offline. Please contact your operator." }, 423);
  }

  const cutoff = now - REBOOT_COOLDOWN_SEC;
  const lock = await c.env.DB.prepare(
    `UPDATE machub_lease_portals
     SET last_reboot_at = ?, updated_at = ?
     WHERE lease_id = ? AND (last_reboot_at IS NULL OR last_reboot_at <= ?)`
  ).bind(now, now, row.lease_id, cutoff).run();

  if (!lock.meta.changes) {
    const wait = Math.max(1, REBOOT_COOLDOWN_SEC - (now - Number(row.last_reboot_at || 0)));
    return c.json({ ok: false, error: "REBOOT_COOLDOWN", retry_after_sec: wait, message: `Please wait ${wait}s before requesting another reboot.` }, 429);
  }

  const sshRow = await c.env.DB.prepare(
    `SELECT ssh_user FROM machub_node_ssh WHERE node_id = ? LIMIT 1`
  ).bind(row.node_id).first<any>();

  const cmdId = `cmd_${crypto.randomUUID().slice(0, 8)}`;
  await c.env.DB.prepare(
    `INSERT INTO machub_commands (id, cluster_id, control_node_id, target_node_id, action, payload)
     VALUES (?, ?, ?, ?, 'reboot_worker', ?)`
  ).bind(
    cmdId,
    row.cluster_id,
    ctrl.id,
    row.node_id,
    JSON.stringify({
      lease_id: row.lease_id,
      requested_by: "customer_portal",
      worker_ip: row.tailscale_ip || null,
      worker_hostname: row.hostname || null,
      worker_ssh_user: sshRow?.ssh_user || null,
    })
  ).run();

  return c.json({
    ok: true,
    command_id: cmdId,
    status: "queued",
    message: "Reboot command dispatched to rack Control Host. Your Mac mini will restart within ~30 seconds.",
  });
});

// 3. 客户专属交付门户网页 (/my/:token)
export function renderCustomerPortalPage(portalToken: string): string {
  const safeToken = portalToken.replace(/[^a-zA-Z0-9_-]/g, "");
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="robots" content="noindex, nofollow" />
  <meta name="referrer" content="no-referrer" />
  <title>My Dedicated Mac mini — MacHub Delivery Portal</title>
  <style>
    :root {
      --bg: #050814; --card: #0b1120; --border: #1e293b;
      --text: #f8fafc; --muted: #94a3b8; --blue: #3b82f6;
      --green: #10b981; --amber: #f59e0b; --red: #ef4444;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: radial-gradient(circle at top, #0f172a 0%, var(--bg) 60%);
      color: var(--text); min-height: 100vh; padding: 24px 16px 48px;
    }
    .wrap { max-width: 820px; margin: 0 auto; }
    .topbar { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; gap: 12px; flex-wrap: wrap; }
    .brand { display: flex; align-items: center; gap: 10px; font-weight: 700; font-size: 16px; }
    .badge { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: 600; border: 1px solid var(--border); background: #0f172a; }
    .dot { width: 8px; height: 8px; border-radius: 50%; background: var(--muted); }
    .dot.green { background: var(--green); box-shadow: 0 0 8px var(--green); }
    .dot.amber { background: var(--amber); }
    .dot.red { background: var(--red); }
    .card { background: var(--card); border: 1px solid var(--border); border-radius: 14px; padding: 20px; margin-bottom: 16px; }
    .card h2 { margin: 0 0 14px; font-size: 16px; display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 12px; }
    .stat { background: #060b17; border: 1px solid var(--border); border-radius: 10px; padding: 12px; }
    .stat .k { font-size: 11.5px; color: var(--muted); margin-bottom: 4px; }
    .stat .v { font-size: 15px; font-weight: 700; }
    .cred-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 12px; background: #060b17; border: 1px solid var(--border); border-radius: 10px; margin-bottom: 10px; flex-wrap: wrap; }
    .cred-label { font-size: 12px; color: var(--muted); min-width: 110px; }
    .cred-val { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 13.5px; color: #93c5fd; word-break: break-all; flex: 1; }
    .btn { border: 1px solid var(--border); background: #1e293b; color: var(--text); padding: 7px 13px; border-radius: 8px; font-size: 12.5px; font-weight: 600; cursor: pointer; text-decoration: none; display: inline-flex; align-items: center; gap: 6px; }
    .btn:hover:not(:disabled) { border-color: var(--blue); }
    .btn:disabled { opacity: 0.45; cursor: not-allowed; }
    .btn-primary { background: var(--blue); border-color: var(--blue); }
    .btn-green { background: #059669; border-color: #059669; }
    .btn-danger { background: rgba(239,68,68,0.16); border-color: rgba(239,68,68,0.45); color: #fca5a5; }
    .banner { padding: 12px 14px; border-radius: 10px; font-size: 13px; margin-bottom: 14px; border: 1px solid var(--border); background: rgba(59,130,246,0.1); }
    .banner.warn { background: rgba(245,158,11,0.12); border-color: rgba(245,158,11,0.4); color: #fde68a; }
    .banner.err { background: rgba(239,68,68,0.12); border-color: rgba(239,68,68,0.4); color: #fecaca; }
    .ev { display: flex; justify-content: space-between; font-size: 12.5px; padding: 8px 0; border-bottom: 1px solid rgba(30,41,59,0.7); color: var(--muted); }
    .ev:last-child { border-bottom: none; }
    #toast { position: fixed; bottom: 20px; right: 20px; background: #0f172a; border: 1px solid var(--green); color: #ecfdf5; padding: 10px 16px; border-radius: 10px; font-size: 13px; display: none; z-index: 99; }
    .muted { color: var(--muted); font-size: 13px; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="topbar">
      <div class="brand">
        <span>🖥️ MacHub Dedicated Mac Portal</span>
        <span id="status-badge" class="badge"><span class="dot"></span> Loading...</span>
      </div>
      <div style="display:flex;gap:8px;align-items:center;">
        <button type="button" class="btn" onclick="toggleLang()" id="btn-lang">中文 / EN</button>
        <button type="button" class="btn" onclick="loadPortal(false)" id="btn-refresh">Refresh</button>
      </div>
    </div>

    <div id="portal-root">
      <div class="card"><div class="muted">Loading your dedicated Mac mini status...</div></div>
    </div>
  </div>
  <div id="toast"></div>

  <script>
    var PORTAL_TOKEN = ${JSON.stringify(safeToken)};
    var lang = (document.cookie.indexOf("aiptv_lang=zh") !== -1 || (navigator.language || "").toLowerCase().indexOf("zh") === 0) ? "zh" : "en";
    var showPwd = false;
    var lastData = null;

    var T = {
      en: {
        refresh: "Refresh",
        machineTitle: "Dedicated Mac mini Hardware",
        credTitle: "Remote Connection Credentials",
        actionsTitle: "Self-Service Controls",
        eventsTitle: "Recent Provisioning & Maintenance Events",
        chip: "Apple Silicon / CPU",
        ram: "Memory / Storage",
        region: "Cluster / Region",
        expires: "Lease Remaining",
        online: "Online",
        offline: "Offline",
        provisioning: "Provisioning your isolated macOS account on the Mac mini... This page auto-refreshes every 6s.",
        ended: "This lease has ended or been reclaimed. Credentials are revoked for security. Contact your operator to renew.",
        copy: "Copy",
        show: "Show",
        hide: "Hide",
        openVnc: "Open Screen Sharing",
        rebootBtn: "Soft Reboot Mac mini",
        rebootConfirm: "Send a soft reboot command to your Mac mini? Unsaved work will be lost.",
        contactBtn: "Contact Operator",
        guide: "macOS: Click 'Open Screen Sharing' or press Cmd+K in Finder and paste the VNC address. Windows/Linux: Use SSH or any VNC/RustDesk client over Tailscale.",
        noEvents: "No maintenance events yet."
      },
      zh: {
        refresh: "刷新状态",
        machineTitle: "专属 Mac mini 硬件信息",
        credTitle: "远程连接凭证",
        actionsTitle: "自助运维控制",
        eventsTitle: "最近开通与运维记录",
        chip: "芯片型号",
        ram: "内存 / 硬盘",
        region: "机群 / 区域",
        expires: "剩余租期",
        online: "在线",
        offline: "离线",
        provisioning: "正在物理 Mac mini 上自动创建您的独立 macOS 账号，页面每 6 秒自动刷新...",
        ended: "当前租约已到期或已回收，为保障安全连接凭证已自动销毁。如需续费请联系运营商。",
        copy: "复制",
        show: "显示",
        hide: "隐藏",
        openVnc: "启动屏幕共享",
        rebootBtn: "自助软重启 Mac mini",
        rebootConfirm: "确定要重启您的 Mac mini 吗？未保存的数据可能会丢失。",
        contactBtn: "联系运营商 / 续费",
        guide: "macOS 用户：可直接点击“启动屏幕共享”，或在访达按 Cmd+K 粘贴 VNC 地址；Windows/Linux 用户：可通过 Tailscale 使用 SSH 或 VNC 客户端连接。",
        noEvents: "暂无运维记录。"
      }
    };

    function esc(v) {
      return String(v == null ? "" : v)
        .replace(/&/g, "&amp;").replace(/</g, "&lt;")
        .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }

    function toast(msg) {
      var el = document.getElementById("toast");
      el.textContent = msg;
      el.style.display = "block";
      clearTimeout(el._t);
      el._t = setTimeout(function () { el.style.display = "none"; }, 3000);
    }

    function copyVal(val, label) {
      navigator.clipboard.writeText(val).then(function () {
        toast((label || "Copied") + " ✓");
      }).catch(function () {
        toast("Copy failed");
      });
    }

    function toggleLang() {
      lang = lang === "zh" ? "en" : "zh";
      if (lastData) render(lastData);
    }

    function togglePwd() {
      showPwd = !showPwd;
      if (lastData) render(lastData);
    }

    function fmtRem(sec) {
      if (sec == null) return "—";
      if (sec <= 0) return lang === "zh" ? "已到期" : "Expired";
      var d = Math.floor(sec / 86400);
      var h = Math.floor((sec % 86400) / 3600);
      if (d > 0) return d + (lang === "zh" ? " 天 " : "d ") + h + (lang === "zh" ? " 小时" : "h");
      var m = Math.floor((sec % 3600) / 60);
      return h + (lang === "zh" ? " 小时 " : "h ") + m + (lang === "zh" ? " 分钟" : "m");
    }

    async function doReboot() {
      var t = T[lang];
      if (!confirm(t.rebootConfirm)) return;
      var btn = document.getElementById("btn-reboot");
      if (btn) btn.disabled = true;
      var res = await fetch("/v1/machub/portal/" + encodeURIComponent(PORTAL_TOKEN) + "/reboot", { method: "POST" });
      var data = await res.json().catch(function () { return {}; });
      if (!res.ok || !data.ok) {
        toast(data.message || data.error || ("HTTP " + res.status));
        if (btn) btn.disabled = false;
        return;
      }
      toast(data.message || "Reboot queued");
      loadPortal(true);
    }

    function render(d) {
      lastData = d;
      var t = T[lang];
      document.getElementById("btn-refresh").textContent = t.refresh;

      var badge = document.getElementById("status-badge");
      var st = d.lease.status;
      var dotCls = st === "active" ? "green" : (st === "provisioning" ? "amber" : "red");
      badge.innerHTML = '<span class="dot ' + dotCls + '"></span>' + esc(st.toUpperCase());

      var m = d.machine;
      var c = d.credentials;
      var html = "";

      if (st === "provisioning") {
        html += '<div class="banner warn">' + esc(t.provisioning) + '</div>';
      } else if (st !== "active") {
        html += '<div class="banner err">' + esc(t.ended) + '</div>';
      }

      html += '<div class="card">'
        + '<h2><span>' + esc(t.machineTitle) + '</span><span class="badge"><span class="dot ' + (m.worker_online ? 'green' : 'amber') + '"></span>' + esc(m.worker_online ? t.online : t.offline) + '</span></h2>'
        + '<div class="grid">'
        + '<div class="stat"><div class="k">' + esc(t.chip) + '</div><div class="v">' + esc(m.chip_model) + '</div></div>'
        + '<div class="stat"><div class="k">' + esc(t.ram) + '</div><div class="v">' + esc(m.ram_gb) + ' GB / ' + esc(m.storage_gb) + ' GB</div></div>'
        + '<div class="stat"><div class="k">' + esc(t.region) + '</div><div class="v">' + esc(m.cluster_name) + ' · ' + esc(m.region) + '</div></div>'
        + '<div class="stat"><div class="k">' + esc(t.expires) + '</div><div class="v">' + esc(fmtRem(d.lease.remaining_seconds)) + '</div></div>'
        + '</div></div>';

      if (c) {
        html += '<div class="card"><h2><span>' + esc(t.credTitle) + '</span><span class="muted">' + esc(d.lease.customer_email) + '</span></h2>';
        if (c.ready) {
          var masked = showPwd ? c.password : "••••••••••••••••";
          html += '<div class="cred-row"><span class="cred-label">Endpoint / IP</span><span class="cred-val">' + esc(c.remote_endpoint || "Pending") + '</span>'
            + (c.remote_endpoint ? '<button type="button" class="btn" onclick="copyVal(' + JSON.stringify(c.remote_endpoint) + ', \\'IP\\')">' + esc(t.copy) + '</button>' : '') + '</div>';
          html += '<div class="cred-row"><span class="cred-label">Username</span><span class="cred-val">' + esc(c.username) + '</span>'
            + '<button type="button" class="btn" onclick="copyVal(' + JSON.stringify(c.username) + ', \\'Username\\')">' + esc(t.copy) + '</button></div>';
          html += '<div class="cred-row"><span class="cred-label">Password</span><span class="cred-val">' + esc(masked) + '</span>'
            + '<button type="button" class="btn" onclick="togglePwd()">' + esc(showPwd ? t.hide : t.show) + '</button>'
            + '<button type="button" class="btn btn-green" onclick="copyVal(' + JSON.stringify(c.password) + ', \\'Password\\')">' + esc(t.copy) + '</button></div>';
          if (c.ssh_cmd) {
            html += '<div class="cred-row"><span class="cred-label">SSH Command</span><span class="cred-val">' + esc(c.ssh_cmd) + '</span>'
              + '<button type="button" class="btn btn-primary" onclick="copyVal(' + JSON.stringify(c.ssh_cmd) + ', \\'SSH\\')">' + esc(t.copy) + '</button></div>';
          }
          if (c.vnc_url) {
            html += '<div class="cred-row"><span class="cred-label">Screen Sharing</span><span class="cred-val">' + esc(c.vnc_url) + '</span>'
              + '<a class="btn btn-primary" href="' + esc(c.vnc_url) + '">' + esc(t.openVnc) + '</a></div>';
          }
          html += '<div class="muted" style="margin-top:8px;line-height:1.5;">' + esc(t.guide) + '</div>';
        } else {
          html += '<div class="muted">' + esc(c.note || t.provisioning) + '</div>';
        }
        html += '</div>';
      }

      var rbDisabled = !d.actions.can_reboot;
      var rbLabel = d.actions.reboot_cooldown_sec > 0
        ? (t.rebootBtn + " (" + d.actions.reboot_cooldown_sec + "s)")
        : t.rebootBtn;

      html += '<div class="card"><h2><span>' + esc(t.actionsTitle) + '</span></h2>'
        + '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">'
        + '<button type="button" id="btn-reboot" class="btn btn-danger" onclick="doReboot()"' + (rbDisabled ? ' disabled' : '') + '>↻ ' + esc(rbLabel) + '</button>'
        + '<a class="btn" href="mailto:' + esc(d.operator.email) + '?subject=' + encodeURIComponent("MacHub Lease " + d.lease.id) + '">✉ ' + esc(t.contactBtn) + ' (' + esc(d.operator.name) + ')</a>'
        + '</div></div>';

      html += '<div class="card"><h2><span>' + esc(t.eventsTitle) + '</span></h2>';
      if (d.recent_events && d.recent_events.length) {
        html += d.recent_events.map(function (ev) {
          var dt = ev.created_at ? new Date(ev.created_at * 1000).toLocaleString() : "";
          return '<div class="ev"><span><strong>' + esc(ev.action) + '</strong> (' + esc(ev.id) + ')</span><span>' + esc(ev.status) + ' · ' + esc(dt) + '</span></div>';
        }).join("");
      } else {
        html += '<div class="muted">' + esc(t.noEvents) + '</div>';
      }
      html += '</div>';

      document.getElementById("portal-root").innerHTML = html;
    }

    async function loadPortal(silent) {
      var res = await fetch("/v1/machub/portal/" + encodeURIComponent(PORTAL_TOKEN));
      var d = await res.json().catch(function () { return {}; });
      if (!res.ok || !d.ok) {
        document.getElementById("portal-root").innerHTML = '<div class="card"><div class="banner err">Portal link invalid or expired (' + esc(d.error || res.status) + ').</div></div>';
        return;
      }
      render(d);
      if (!silent) toast("Synced");
    }

    loadPortal(true);
    setInterval(function () { loadPortal(true); }, 6000);
  </script>
<style id=machub-pure-mac-css>.machub-hide-ios{display:none!important;}</style><script>(function(){function h(){var n=document.querySelectorAll(/h1,h2,h3,h4,div,section,article,button/.source);for(var i=0;i<n.length;i++){var e=n[i],t=(e.textContent||[].join()).trim();if(e.children.length<=2&&t.length<45&&/USB iPhone|iPhone 设备/.test(t)){var c=e.parentElement;if(c&&!/Mac mini/.test(c.textContent||[].join())){c.classList.add(/machub-hide-ios/.source);if(c.parentElement&&c.parentElement.children.length===4){c.parentElement.style.gridTemplateColumns=/repeat(3,minmax(0,1fr))/.source;}}else{e.classList.add(/machub-hide-ios/.source);}}}}if(/loading/.test(document.readyState)){document.addEventListener(/DOMContentLoaded/.source,h);}else{h();}new MutationObserver(h).observe(document.documentElement,{childList:true,subtree:true});})();</script></body>
</html>`;
}
