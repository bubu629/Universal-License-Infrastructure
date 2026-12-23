import { ADMIN_COPY } from "./copy/admin";
import { type Lang, renderLangToggleButton, renderSsrLangRuntime } from "./i18n_ssr";

export function renderAdminConsolePage(lang: Lang = "en"): string {
  const t = ADMIN_COPY[lang] || ADMIN_COPY.en;
  const htmlLang = lang === "zh" ? "zh-CN" : "en";
  const planOptionsHtml = t.provision.plans
    .map(([v, label]) => `<option value="${v}">${label}</option>`)
    .join("");

  return `<!doctype html>
<html lang="${htmlLang}" data-ssr-i18n="1" data-no-widget="1">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${t.meta.title}</title>
  <style>
    :root {
      --bg:#060912; --surface:#0e1526; --surface-2:#162038;
      --border:rgba(148,163,184,0.16); --text:#f8fafc; --muted:#94a3b8;
      --accent:#3b82f6; --green:#10b981; --amber:#f59e0b; --red:#ef4444;
    }
    * { box-sizing:border-box; }
    body {
      margin:0;
      font-family:-apple-system,BlinkMacSystemFont,"Inter","Segoe UI",Roboto,sans-serif;
      background:radial-gradient(900px 420px at 50% -120px,rgba(59,130,246,0.18),transparent 68%),var(--bg);
      color:var(--text); line-height:1.5; min-height:100vh;
    }
    a { color:inherit; text-decoration:none; }
    code { font-family:ui-monospace,SFMono-Regular,Menlo,monospace; background:rgba(148,163,184,0.14); padding:2px 6px; border-radius:5px; font-size:12px; }
    .topbar { position:sticky; top:0; z-index:20; backdrop-filter:blur(12px); background:rgba(6,9,18,0.88); border-bottom:1px solid var(--border); }
    .topbar-inner { max-width:1260px; margin:0 auto; padding:0 20px; height:60px; display:flex; align-items:center; justify-content:space-between; gap:12px; }
    .brand { font-weight:700; display:flex; align-items:center; gap:9px; font-size:15px; white-space:nowrap; flex-shrink:0; }
    .mark { width:26px; height:26px; border-radius:7px; background:linear-gradient(135deg,#3b82f6,#10b981); display:inline-flex; align-items:center; justify-content:center; font-weight:800; font-size:12px; color:#fff; flex-shrink:0; }
    .switcher { display:flex; gap:6px; align-items:center; white-space:nowrap; }
    .sw-link { padding:5px 10px; border-radius:7px; font-size:12.5px; font-weight:600; color:var(--muted); border:1px solid transparent; white-space:nowrap; }
    .sw-link:hover { color:var(--text); background:rgba(255,255,255,0.05); }
    .top-actions { display:flex; align-items:center; gap:8px; flex-shrink:0; }
    .lang-btn { padding:6px 11px; border-radius:8px; border:1px solid rgba(148,163,184,0.34); background:rgba(15,23,42,0.88); color:#f8fafc; font-size:12.5px; font-weight:700; cursor:pointer; line-height:1.2; white-space:nowrap; }
    .lang-btn:hover { border-color:rgba(148,163,184,0.6); }

    .wrap { max-width:1260px; margin:0 auto; padding:22px 20px 64px; }
    .btn { display:inline-flex; align-items:center; justify-content:center; gap:6px; padding:8px 14px; border-radius:8px; font-weight:600; font-size:12.5px; border:1px solid transparent; cursor:pointer; white-space:nowrap; transition:opacity .15s,background .15s; }
    .btn:disabled { opacity:0.4; cursor:not-allowed; }
    .btn-sm { padding:5px 10px; font-size:12px; border-radius:7px; }
    .btn-primary { background:var(--accent); color:#fff; }
    .btn-secondary { background:var(--surface-2); color:var(--text); border-color:rgba(148,163,184,0.28); }
    .btn-secondary:hover:not(:disabled) { background:#1e2b4a; }
    .btn-green { background:rgba(16,185,129,0.15); color:#6ee7b7; border-color:rgba(16,185,129,0.4); }
    .btn-green:hover:not(:disabled) { background:rgba(16,185,129,0.24); }
    .btn-amber { background:rgba(245,158,11,0.15); color:#fcd34d; border-color:rgba(245,158,11,0.4); }
    .btn-danger { background:rgba(239,68,68,0.14); color:#fca5a5; border-color:rgba(239,68,68,0.4); }

    input, select {
      background:#090e1b; border:1px solid rgba(148,163,184,0.28); color:var(--text);
      border-radius:8px; padding:9px 12px; font-size:13px; font-family:inherit; width:100%;
    }
    input[type="checkbox"] { width:auto; padding:0; accent-color:var(--accent); }
    input:focus, select:focus { outline:none; border-color:var(--accent); }

    .card { background:var(--surface); border:1px solid var(--border); border-radius:14px; padding:18px; margin-bottom:16px; }
    .auth-box { max-width:560px; margin:56px auto; padding:28px; }
    .auth-box h1 { margin:0 0 8px; font-size:23px; }
    .auth-box p { margin:0 0 18px; color:var(--muted); font-size:14px; }
    .auth-row { display:flex; gap:10px; }

    .kpi-grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:14px; margin-bottom:16px; }
    .kpi { background:var(--surface); border:1px solid var(--border); border-radius:12px; padding:15px 16px; }
    .kpi-label { font-size:12px; color:var(--muted); font-weight:600; }
    .kpi-val { font-size:26px; font-weight:800; margin-top:4px; line-height:1.15; }
    .kpi-sub { font-size:11.5px; color:var(--muted); margin-top:5px; }

    .sec-head { display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; margin-bottom:12px; }
    .sec-head h3 { margin:0; font-size:15px; }

    .prov-grid-top { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10px; margin-bottom:10px; }
    .prov-grid-bot { display:grid; grid-template-columns:1.2fr 1.2fr auto; gap:10px; align-items:center; }

    .seg { display:inline-flex; background:#090e1b; border:1px solid var(--border); border-radius:8px; padding:2px; gap:2px; }
    .seg-btn { border:none; background:transparent; color:var(--muted); font-size:12px; font-weight:600; padding:5px 10px; border-radius:6px; cursor:pointer; }
    .seg-btn.active { background:rgba(59,130,246,0.22); color:#fff; }

    .tabs-bar { display:flex; gap:8px; flex-wrap:wrap; margin-bottom:14px; border-bottom:1px solid var(--border); padding-bottom:12px; }
    .tab-btn { background:#090e1b; border:1px solid var(--border); color:var(--muted); border-radius:9px; padding:8px 14px; font-size:13px; font-weight:600; cursor:pointer; display:inline-flex; align-items:center; gap:7px; }
    .tab-btn.active { background:rgba(59,130,246,0.18); border-color:rgba(59,130,246,0.55); color:#fff; }
    .tab-cnt { background:rgba(148,163,184,0.18); padding:1px 7px; border-radius:99px; font-size:11px; }
    .tab-btn.active .tab-cnt { background:rgba(59,130,246,0.35); color:#dbeafe; }

    .toolbar { display:flex; flex-wrap:wrap; gap:10px; align-items:center; margin-bottom:14px; }
    .toolbar .search-box { flex:1; min-width:220px; }
    .toolbar .plan-filter { width:160px; }
    .chk-label { display:inline-flex; align-items:center; gap:7px; font-size:12.5px; color:#cbd5e1; cursor:pointer; user-select:none; white-space:nowrap; }

    .row-card { background:#0a0f1d; border:1px solid var(--border); border-radius:10px; padding:13px 15px; margin-bottom:10px; }
    .row-card:last-child { margin-bottom:0; }
    .row-card.is-sandbox { border-color:rgba(148,163,184,0.22); background:#080c17; }
    .row-top { display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; }
    .row-title { display:flex; align-items:center; gap:8px; flex-wrap:wrap; }
    .row-meta { font-size:12.5px; color:var(--muted); margin-top:5px; word-break:break-word; }
    .row-actions { display:flex; flex-wrap:wrap; gap:8px; align-items:center; margin-top:10px; }
    .row-actions select { width:auto; padding:5px 9px; font-size:12px; }

    .badge { display:inline-flex; align-items:center; padding:2px 8px; border-radius:99px; font-size:11px; font-weight:700; text-transform:uppercase; background:rgba(148,163,184,0.16); color:var(--muted); }
    .badge-ok { background:rgba(16,185,129,0.16); color:#34d399; }
    .badge-warn { background:rgba(245,158,11,0.16); color:#fbbf24; }
    .badge-err { background:rgba(239,68,68,0.16); color:#f87171; }
    .badge-info { background:rgba(59,130,246,0.16); color:#93c5fd; }

    .details-box { margin-top:12px; padding-top:12px; border-top:1px dashed var(--border); font-size:12.5px; }
    .sub-sec { margin-bottom:10px; }
    .sub-sec:last-child { margin-bottom:0; }
    .sub-title { font-size:11.5px; font-weight:700; color:#93c5fd; text-transform:uppercase; letter-spacing:0.05em; margin-bottom:6px; }
    .mini-row { display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; padding:6px 10px; border-radius:7px; background:#060a14; border:1px solid rgba(148,163,184,0.12); margin-bottom:5px; }
    .mini-row:last-child { margin-bottom:0; }

    .empty-strip { display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; padding:10px 14px; border-radius:10px; background:rgba(16,185,129,0.08); border:1px solid rgba(16,185,129,0.24); color:#a7f3d0; font-size:13px; }
    .banner-ok { border-radius:12px; padding:14px 16px; margin-bottom:16px; border:1px solid rgba(16,185,129,0.45); background:rgba(16,185,129,0.1); font-size:13px; }
    .grid-logs { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:16px; }
    pre { margin:8px 0 0; background:#060a14; border:1px solid var(--border); border-radius:8px; padding:10px 12px; font-family:ui-monospace,SFMono-Regular,Menlo,monospace; font-size:12px; color:#cbd5e1; white-space:pre-wrap; word-break:break-all; }
    .toast { position:fixed; bottom:20px; right:20px; z-index:40; padding:10px 16px; border-radius:10px; background:#0f172a; border:1px solid rgba(59,130,246,0.55); color:#f8fafc; font-size:13px; box-shadow:0 12px 30px rgba(0,0,0,0.45); display:none; }
    .hidden { display:none !important; }

    @media (max-width:960px) {
      .kpi-grid { grid-template-columns:repeat(2,1fr); }
      .prov-grid-top, .prov-grid-bot, .grid-logs { grid-template-columns:1fr; }
      .switcher { display:none; }
    }
  </style>
</head>
<body>
  <header class="topbar">
    <div class="topbar-inner">
      <a href="/admin" class="brand"><span class="mark">A</span><span>${t.nav.brand}</span></a>
      <nav class="switcher">
        <a href="https://keys.aiptv.io/console" class="sw-link">${t.nav.keys}</a>
        <a href="https://agents.aiptv.io/console" class="sw-link">${t.nav.agents}</a>
        <a href="https://machub.aiptv.io/console" class="sw-link">${t.nav.machub}</a>
        <a href="https://aiptv.io/" class="sw-link">${t.nav.hub}</a>
      </nav>
      <div class="top-actions">
        <button type="button" id="btn-refresh" class="btn btn-secondary btn-sm hidden">${t.nav.refresh}</button>
        <button type="button" id="btn-logout" class="btn btn-danger btn-sm hidden">${t.nav.signOut}</button>
        ${renderLangToggleButton(lang)}
      </div>
    </div>
  </header>

  <main class="wrap">
    <div id="auth-view" class="card auth-box">
      <h1>${t.auth.h1}</h1>
      <p>${t.auth.descHtml}</p>
      <div class="auth-row">
        <input type="password" id="sec-input" placeholder="${t.auth.placeholder}" />
        <button type="button" id="btn-login" class="btn btn-primary">${t.auth.btn}</button>
      </div>
      <div id="auth-err" style="color:#f87171;font-size:13px;margin-top:12px;min-height:18px;"></div>
    </div>

    <div id="app-view" class="hidden">
      <div class="kpi-grid">
        <div class="kpi">
          <div class="kpi-label">${t.kpi.founding}</div>
          <div class="kpi-val" id="ad-founding" style="color:#34d399;">0 / 100</div>
          <div class="kpi-sub" id="ad-founding-sub">&nbsp;</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">${t.kpi.paid}</div>
          <div class="kpi-val" id="ad-paid" style="color:#60a5fa;">0</div>
          <div class="kpi-sub">${t.kpi.paidSub}</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">${t.kpi.tenants}</div>
          <div class="kpi-val" id="ad-tenants">0</div>
          <div class="kpi-sub" id="ad-tenants-sub">&nbsp;</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">${t.kpi.feedback}</div>
          <div class="kpi-val" id="ad-fb" style="color:#34d399;">0</div>
          <div class="kpi-sub" id="ad-fb-sub">${t.kpi.feedbackClear}</div>
        </div>
      </div>

      <div id="op-reveal" class="banner-ok hidden">
        <div class="sec-head" style="margin-bottom:6px;">
          <strong>${t.reveal.title}</strong>
          <button type="button" id="btn-hide-op" class="btn btn-secondary btn-sm">${t.reveal.dismiss}</button>
        </div>
        <pre id="op-reveal-text"></pre>
        <div style="margin-top:8px;">
          <button type="button" id="btn-copy-op" class="btn btn-green btn-sm">${t.reveal.copyKey}</button>
        </div>
      </div>

      <div class="card">
        <div class="sec-head"><h3>${t.provision.title}</h3></div>
        <div class="prov-grid-top">
          <input type="text" id="op-name" placeholder="${t.provision.namePh}" />
          <input type="email" id="op-email" placeholder="${t.provision.emailPh}" />
        </div>
        <div class="prov-grid-bot">
          <select id="op-plan">${planOptionsHtml}</select>
          <input type="text" id="op-cluster" placeholder="${t.provision.rackPh}" />
          <button type="button" id="btn-prov-op" class="btn btn-green">${t.provision.btn}</button>
        </div>
      </div>

      <div class="card">
        <div class="sec-head">
          <h3>${t.feedback.title}</h3>
          <div class="seg">
            <button type="button" id="fb-filter-open" class="seg-btn active">${t.feedback.onlyOpen}</button>
            <button type="button" id="fb-filter-all" class="seg-btn">${t.feedback.showAll}</button>
          </div>
        </div>
        <div id="fb-list"></div>
      </div>

      <div class="card">
        <div class="tabs-bar">
          <button type="button" class="tab-btn active" data-tab="tenants">${t.tabs.tenants} <span class="tab-cnt" id="cnt-tenants">0</span></button>
          <button type="button" class="tab-btn" data-tab="deliveries">${t.tabs.deliveries} <span class="tab-cnt" id="cnt-deliveries">0</span></button>
          <button type="button" class="tab-btn" data-tab="waitlist">${t.tabs.waitlist} <span class="tab-cnt" id="cnt-waitlist">0</span></button>
        </div>

        <div id="pane-tenants">
          <div class="toolbar">
            <input type="search" id="ten-search" class="search-box" placeholder="${t.tenants.searchPh}" />
            <select id="ten-plan-filter" class="plan-filter">
              <option value="">${t.tenants.allPlans}</option>
              <option value="pro">PRO</option>
              <option value="enterprise">ENTERPRISE</option>
              <option value="founding">FOUNDING</option>
              <option value="free">FREE</option>
            </select>
            <label class="chk-label">
              <input type="checkbox" id="ten-hide-sandbox" checked />
              <span>${t.tenants.hideSandbox}</span>
            </label>
          </div>
          <div id="ten-list"></div>
        </div>

        <div id="pane-deliveries" class="hidden">
          <div class="toolbar">
            <input type="search" id="dlv-search" class="search-box" placeholder="${t.deliveries.searchPh}" />
          </div>
          <div class="grid-logs">
            <div>
              <div class="sub-title" style="margin-bottom:8px;">${t.deliveries.paymentsTitle}</div>
              <div id="pay-list"></div>
            </div>
            <div>
              <div class="sub-title" style="margin-bottom:8px;">${t.deliveries.logsTitle}</div>
              <div id="dlv-list"></div>
            </div>
          </div>
        </div>

        <div id="pane-waitlist" class="hidden">
          <div id="wl-list"></div>
        </div>
      </div>
    </div>
  </main>
  <div id="toast" class="toast"></div>

  ${renderSsrLangRuntime(lang, {
    ...t.js,
    emptyOpen: t.feedback.emptyOpen,
    viewArchived: t.feedback.viewArchived,
    emptyAll: t.feedback.emptyAll,
    emptyTenants: t.tenants.empty,
    emptyPayments: t.deliveries.emptyPayments,
    emptyLogs: t.deliveries.emptyLogs,
    emptyWaitlist: t.waitlist.empty,
  })}
  <script>
    var T = window.__T__;
    var STORE = "aiptv_admin_secret";
    var st = {
      secret: "",
      data: null,
      lastKey: "",
      activeTab: "tenants",
      fbFilter: "open",
      tenSearch: "",
      tenPlan: "",
      hideSandbox: true,
      dlvSearch: "",
      openDetails: {}
    };

    function esc(v) {
      return String(v == null ? "" : v)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    }
    function toast(msg) {
      var el = document.getElementById("toast");
      el.textContent = msg; el.style.display = "block";
      clearTimeout(el._t); el._t = setTimeout(function () { el.style.display = "none"; }, 3200);
    }
    function copyText(txt, label) {
      navigator.clipboard.writeText(txt).then(function () { toast(label || T.copied); });
    }
    function fmtTime(val) {
      if (val == null || val === "") return "-";
      var d;
      if (typeof val === "number" || /^\\d+$/.test(String(val))) {
        var n = Number(val);
        d = new Date(n < 1e12 ? n * 1000 : n);
      } else {
        d = new Date(val);
      }
      if (isNaN(d.getTime())) return String(val);
      var pad = function (x) { return x < 10 ? "0" + x : String(x); };
      return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + " " + pad(d.getHours()) + ":" + pad(d.getMinutes());
    }

    async function api(path, method, body) {
      var res = await fetch(path, {
        method: method || "GET",
        headers: { "Content-Type": "application/json", "X-Admin-Secret": st.secret },
        body: body ? JSON.stringify(body) : undefined
      });
      var data = await res.json().catch(function () { return {}; });
      return { ok: res.ok, status: res.status, data: data };
    }

    async function connect(sec) {
      st.secret = (sec || "").trim();
      document.getElementById("auth-err").textContent = "";
      if (!st.secret) { document.getElementById("auth-err").textContent = T.secretReq; return; }
      var r = await api("/v1/prod/admin/overview", "GET");
      if (!r.ok) {
        document.getElementById("auth-err").textContent = T.unauth + " (" + r.status + ")";
        return;
      }
      sessionStorage.setItem(STORE, st.secret);
      st.data = r.data;
      document.getElementById("auth-view").classList.add("hidden");
      document.getElementById("app-view").classList.remove("hidden");
      document.getElementById("btn-refresh").classList.remove("hidden");
      document.getElementById("btn-logout").classList.remove("hidden");
      render();
    }

    async function refresh() {
      var r = await api("/v1/prod/admin/overview", "GET");
      if (r.ok) { st.data = r.data; render(); }
    }

    function setTab(tab) {
      st.activeTab = tab;
      var btns = document.querySelectorAll(".tab-btn");
      for (var i = 0; i < btns.length; i++) {
        btns[i].classList.toggle("active", btns[i].getAttribute("data-tab") === tab);
      }
      document.getElementById("pane-tenants").classList.toggle("hidden", tab !== "tenants");
      document.getElementById("pane-deliveries").classList.toggle("hidden", tab !== "deliveries");
      document.getElementById("pane-waitlist").classList.toggle("hidden", tab !== "waitlist");
    }

    function renderFeedback() {
      var fbs = (st.data && st.data.feedback) || [];
      var openCount = 0;
      for (var i = 0; i < fbs.length; i++) if (fbs[i].status === "open") openCount++;
      var archivedCount = fbs.length - openCount;

      document.getElementById("fb-filter-open").classList.toggle("active", st.fbFilter === "open");
      document.getElementById("fb-filter-all").classList.toggle("active", st.fbFilter === "all");

      var list = st.fbFilter === "open"
        ? fbs.filter(function (f) { return f.status === "open"; })
        : fbs;

      var el = document.getElementById("fb-list");
      if (!list.length) {
        if (st.fbFilter === "open" && archivedCount > 0) {
          el.innerHTML = '<div class="empty-strip"><span>' + esc(T.emptyOpen) + ' · ' + esc(T.archivedSuffix.replace("{n}", String(archivedCount))) + '</span>'
            + '<button type="button" class="btn btn-secondary btn-sm" data-act="fb-show-all">' + esc(T.viewArchived) + '</button></div>';
        } else {
          el.innerHTML = '<div style="color:var(--muted);font-size:13px;">' + esc(st.fbFilter === "open" ? T.emptyOpen : T.emptyAll) + '</div>';
        }
        return;
      }

      var html = "";
      for (var k = 0; k < list.length; k++) {
        var f = list[k];
        var next = f.status === "open" ? "resolved" : "open";
        var statusText = f.status === "open" ? T.statusOpen : T.statusResolved;
        html += '<div class="row-card"><div class="row-top"><div class="row-title"><code>' + esc(f.id) + '</code><strong>' + esc(f.site_host + f.page_path) + '</strong><span class="badge">' + esc(f.category) + '</span></div>'
          + '<span class="badge ' + (f.status === "open" ? "badge-warn" : "badge-ok") + '">' + esc(statusText) + '</span></div>'
          + '<div class="row-meta">' + esc(T.contactLabel) + ': ' + esc(f.contact || T.anon) + ' · ' + esc(T.langLabel) + ': ' + esc(f.lang || "-") + ' · ' + esc(fmtTime(f.created_at)) + '</div>'
          + '<pre>' + esc(f.message) + '</pre>'
          + '<div class="row-actions">'
          + '<button type="button" class="btn btn-secondary btn-sm" data-act="fb-status" data-id="' + esc(f.id) + '" data-next="' + next + '">' + esc(next === "resolved" ? T.markResolved : T.reopen) + '</button>'
          + '<button type="button" class="btn btn-primary btn-sm" data-act="fb-ai" data-id="' + esc(f.id) + '">' + esc(T.aiTriage) + '</button>'
          + '</div><pre id="fb-ai-' + esc(f.id) + '" class="hidden"></pre></div>';
      }
      el.innerHTML = html;
    }

    function renderTenantDetailsHtml(details) {
      var pays = details.payments || [];
      var dlvs = details.deliveries || [];
      var ents = details.entitlements || [];

      var pHtml = '<div class="sub-sec"><div class="sub-title">' + esc(T.detailsPayments) + ' (' + pays.length + ')</div>';
      if (!pays.length) {
        pHtml += '<div style="color:var(--muted);">' + esc(T.noneFound) + '</div>';
      } else {
        for (var i = 0; i < pays.length; i++) {
          var p = pays[i];
          pHtml += '<div class="mini-row"><span><code>' + esc(p.provider || "stripe") + '</code> <strong>' + esc(p.event_type || "-") + '</strong> · ' + esc(T.orderLabel) + ': <code>' + esc(p.external_order_id || p.provider_event_id || "-") + '</code></span>'
            + '<span class="badge badge-ok">' + esc(p.status || "processed") + '</span></div>';
        }
      }
      pHtml += '</div>';

      var dHtml = '<div class="sub-sec"><div class="sub-title">' + esc(T.detailsDeliveries) + ' (' + dlvs.length + ')</div>';
      if (!dlvs.length) {
        dHtml += '<div style="color:var(--muted);">' + esc(T.noneFound) + '</div>';
      } else {
        for (var j = 0; j < dlvs.length; j++) {
          var dl = dlvs[j];
          var cls = dl.status === "sent" ? "badge-ok" : (dl.status === "failed" ? "badge-err" : "badge-warn");
          dHtml += '<div class="mini-row"><span><code>' + esc(dl.channel) + '</code> ' + esc(dl.recipient || "-")
            + (dl.error_message ? ' · <span style="color:#fca5a5;">' + esc(T.errorLabel) + ': ' + esc(dl.error_message) + '</span>' : '')
            + '</span><span><span class="badge ' + cls + '">' + esc(dl.status) + '</span> <span style="color:var(--muted);margin-left:6px;">' + esc(fmtTime(dl.sent_at)) + '</span></span></div>';
        }
      }
      dHtml += '</div>';

      var eHtml = '<div class="sub-sec"><div class="sub-title">' + esc(T.detailsLicenses) + ' (' + ents.length + ')</div>';
      if (!ents.length) {
        eHtml += '<div style="color:var(--muted);">' + esc(T.noneFound) + '</div>';
      } else {
        for (var k = 0; k < ents.length; k++) {
          var e = ents[k];
          var eCls = e.status === "active" ? "badge-ok" : "badge-err";
          eHtml += '<div class="mini-row"><span><code>' + esc(e.license_key) + '</code> ' + esc(e.customer_email || "-") + ' · ' + esc(T.seatsLabel) + ': ' + esc(e.active_activations_count) + '/' + esc(e.max_activations) + '</span>'
            + '<span class="badge ' + eCls + '">' + esc(e.status) + '</span></div>';
        }
      }
      eHtml += '</div>';

      return pHtml + dHtml + eHtml;
    }

    function renderTenants() {
      var tens = (st.data && st.data.tenants) || [];
      var q = st.tenSearch.trim().toLowerCase();
      var filtered = tens.filter(function (t) {
        if (st.hideSandbox && t.is_test) return false;
        if (st.tenPlan && t.plan !== st.tenPlan) return false;
        if (q) {
          var hay = (String(t.name || "") + " " + String(t.email || "") + " " + String(t.id || "")).toLowerCase();
          if (hay.indexOf(q) === -1) return false;
        }
        return true;
      });

      document.getElementById("cnt-tenants").textContent = String(filtered.length);

      var el = document.getElementById("ten-list");
      if (!filtered.length) {
        el.innerHTML = '<div style="color:var(--muted);font-size:13px;">' + esc(T.emptyTenants) + '</div>';
        return;
      }

      var html = "";
      for (var m = 0; m < filtered.length; m++) {
        var t = filtered[m];
        var pOpts = ["founding", "free", "pro", "enterprise"].map(function (pl) {
          return '<option value="' + pl + '"' + (t.plan === pl ? " selected" : "") + '>' + pl.toUpperCase() + '</option>';
        }).join("");
        var isOpen = Boolean(st.openDetails[t.id]);
        var tagHtml = t.is_sandbox
          ? '<span class="badge badge-info">' + esc(T.tagSandbox) + '</span>'
          : (t.is_test ? '<span class="badge badge-warn">' + esc(T.tagTest) + '</span>' : '');
        var lockedAttr = t.is_sandbox ? " disabled" : "";

        html += '<div class="row-card' + (t.is_sandbox ? " is-sandbox" : "") + '">'
          + '<div class="row-top"><div class="row-title"><strong>' + esc(t.name) + '</strong><code>' + esc(t.id) + '</code>' + tagHtml + '</div>'
          + '<div style="display:flex;align-items:center;gap:8px;"><span style="font-size:12px;color:var(--muted);">' + esc(T.createdLabel) + ': ' + esc(fmtTime(t.created_at)) + '</span>'
          + '<span class="badge ' + (t.plan === "free" ? "" : "badge-ok") + '">' + esc(t.plan) + '</span></div></div>'
          + '<div class="row-meta">' + esc(t.email) + ' · ' + esc(T.keysLabel) + ': ' + esc(t.license_count) + ' · ' + esc(T.agentsLabel) + ': ' + esc(t.agent_count) + ' · ' + esc(T.nodesLabel) + ': ' + esc(t.node_count || 0) + '</div>'
          + '<div class="row-actions">'
          + '<select data-plan-for="' + esc(t.id) + '"' + lockedAttr + '>' + pOpts + '</select>'
          + '<button type="button" class="btn btn-secondary btn-sm" data-act="save-plan" data-id="' + esc(t.id) + '"' + lockedAttr + '>' + esc(T.savePlan) + '</button>'
          + '<button type="button" class="btn btn-secondary btn-sm" data-act="edit-name" data-id="' + esc(t.id) + '" data-name="' + esc(t.name) + '"' + lockedAttr + '>' + esc(T.rename) + '</button>'
          + '<button type="button" class="btn btn-amber btn-sm" data-act="rotate-key" data-id="' + esc(t.id) + '" data-name="' + esc(t.name) + '" data-email="' + esc(t.email) + '"' + lockedAttr + '>' + esc(T.rotateKey) + '</button>'
          + '<button type="button" class="btn btn-primary btn-sm" data-act="toggle-details" data-id="' + esc(t.id) + '">' + esc(isOpen ? T.hideDetails : T.inspectDetails) + '</button>'
          + (t.is_sandbox ? '<span style="font-size:11.5px;color:var(--muted);">' + esc(T.sandboxLocked) + '</span>' : '')
          + '</div>'
          + '<div id="ten-det-' + esc(t.id) + '" class="details-box' + (isOpen ? "" : " hidden") + '">'
          + (isOpen && st.openDetails[t.id] !== true ? renderTenantDetailsHtml(st.openDetails[t.id]) : '<div style="color:var(--muted);">' + esc(T.loadingDetails) + '</div>')
          + '</div></div>';
      }
      el.innerHTML = html;
    }

    function renderDeliveries() {
      var pays = (st.data && st.data.payments) || [];
      var dlvs = (st.data && st.data.deliveries) || [];
      var q = st.dlvSearch.trim().toLowerCase();

      var fPays = pays.filter(function (p) {
        if (!q) return true;
        return (String(p.customer_email || "") + " " + String(p.tenant_id || "") + " " + String(p.provider || "") + " " + String(p.status || "") + " " + String(p.external_order_id || "")).toLowerCase().indexOf(q) !== -1;
      });
      var fDlvs = dlvs.filter(function (d) {
        if (!q) return true;
        return (String(d.recipient || "") + " " + String(d.tenant_id || "") + " " + String(d.channel || "") + " " + String(d.status || "") + " " + String(d.error_message || "")).toLowerCase().indexOf(q) !== -1;
      });

      document.getElementById("cnt-deliveries").textContent = String(pays.length + dlvs.length);

      var pEl = document.getElementById("pay-list");
      if (!fPays.length) {
        pEl.innerHTML = '<div style="color:var(--muted);font-size:13px;">' + esc(T.emptyPayments) + '</div>';
      } else {
        var ph = "";
        for (var i = 0; i < fPays.length; i++) {
          var p = fPays[i];
          ph += '<div class="row-card"><div class="row-top"><div class="row-title"><strong>' + esc(p.customer_email || "-") + '</strong><code>' + esc(p.tenant_id) + '</code></div>'
            + '<span class="badge badge-ok">' + esc(p.status || "processed") + '</span></div>'
            + '<div class="row-meta">' + esc(p.provider) + ' · ' + esc(p.event_type) + ' · ' + esc(T.orderLabel) + ': <code>' + esc(p.external_order_id || p.provider_event_id || "-") + '</code></div></div>';
        }
        pEl.innerHTML = ph;
      }

      var dEl = document.getElementById("dlv-list");
      if (!fDlvs.length) {
        dEl.innerHTML = '<div style="color:var(--muted);font-size:13px;">' + esc(T.emptyLogs) + '</div>';
      } else {
        var dh = "";
        for (var j = 0; j < fDlvs.length; j++) {
          var d = fDlvs[j];
          var cls = d.status === "sent" ? "badge-ok" : (d.status === "failed" ? "badge-err" : "badge-warn");
          dh += '<div class="row-card"><div class="row-top"><div class="row-title"><code>' + esc(d.channel) + '</code><strong>' + esc(d.recipient || "-") + '</strong><code>' + esc(d.tenant_id) + '</code></div>'
            + '<span class="badge ' + cls + '">' + esc(d.status) + '</span></div>'
            + '<div class="row-meta">' + esc(fmtTime(d.sent_at)) + (d.error_message ? ' · <span style="color:#fca5a5;">' + esc(T.errorLabel) + ': ' + esc(d.error_message) + '</span>' : '') + '</div></div>';
        }
        dEl.innerHTML = dh;
      }
    }

    function renderWaitlist() {
      var wls = (st.data && st.data.waitlist) || [];
      document.getElementById("cnt-waitlist").textContent = String(wls.length);
      var el = document.getElementById("wl-list");
      if (!wls.length) {
        el.innerHTML = '<div style="color:var(--muted);font-size:13px;">' + esc(T.emptyWaitlist) + '</div>';
        return;
      }
      var wh = "";
      for (var p = 0; p < wls.length; p++) {
        var w = wls[p];
        wh += '<div class="row-card"><div class="row-top"><div class="row-title"><strong>' + esc(w.email) + '</strong><span class="badge">' + esc(w.current_provider || "general") + '</span></div>'
          + '<span style="font-size:12px;color:var(--muted);">' + esc(fmtTime(w.created_at)) + '</span></div>'
          + '<div class="row-actions"><button type="button" class="btn btn-green btn-sm" data-act="fill-op" data-email="' + esc(w.email) + '">' + esc(T.fillForm) + '</button></div></div>';
      }
      el.innerHTML = wh;
    }

    function render() {
      var d = st.data || {};
      var tens = d.tenants || [];
      var fbs = d.feedback || [];
      var fd = d.founding || { claimed: 0, cap: 100 };

      var realCount = 0, hiddenCount = 0, paidCount = 0, openFb = 0;
      for (var i = 0; i < tens.length; i++) {
        if (tens[i].is_test) {
          hiddenCount++;
        } else {
          realCount++;
          if (tens[i].plan === "pro" || tens[i].plan === "enterprise") paidCount++;
        }
      }
      for (var j = 0; j < fbs.length; j++) if (fbs[j].status === "open") openFb++;

      document.getElementById("ad-founding").textContent = fd.claimed + " / " + fd.cap;
      document.getElementById("ad-paid").textContent = String(paidCount);
      document.getElementById("ad-tenants").textContent = String(realCount);
      document.getElementById("ad-tenants-sub").textContent = hiddenCount > 0 ? T.subHidden.replace("{n}", String(hiddenCount)) : " ";

      var fbVal = document.getElementById("ad-fb");
      fbVal.textContent = String(openFb);
      fbVal.style.color = openFb > 0 ? "#fbbf24" : "#34d399";
      document.getElementById("ad-fb-sub").textContent = openFb > 0 ? T.feedbackOpen : T.feedbackClear;

      renderFeedback();
      renderTenants();
      renderDeliveries();
      renderWaitlist();
      setTab(st.activeTab);
    }

    document.getElementById("btn-login").onclick = function () { connect(document.getElementById("sec-input").value); };
    document.getElementById("sec-input").addEventListener("keydown", function (e) { if (e.key === "Enter") connect(this.value); });
    document.getElementById("btn-refresh").onclick = refresh;
    document.getElementById("btn-logout").onclick = function () {
      sessionStorage.removeItem(STORE);
      st.secret = ""; st.data = null; st.lastKey = ""; st.openDetails = {};
      document.getElementById("auth-view").classList.remove("hidden");
      document.getElementById("app-view").classList.add("hidden");
      document.getElementById("btn-refresh").classList.add("hidden");
      document.getElementById("btn-logout").classList.add("hidden");
    };
    document.getElementById("btn-hide-op").onclick = function () { document.getElementById("op-reveal").classList.add("hidden"); };
    document.getElementById("btn-copy-op").onclick = function () { copyText(st.lastKey, T.copiedKey); };

    document.getElementById("fb-filter-open").onclick = function () { st.fbFilter = "open"; renderFeedback(); };
    document.getElementById("fb-filter-all").onclick = function () { st.fbFilter = "all"; renderFeedback(); };
    document.getElementById("ten-search").addEventListener("input", function () { st.tenSearch = this.value; renderTenants(); });
    document.getElementById("ten-plan-filter").addEventListener("change", function () { st.tenPlan = this.value; renderTenants(); });
    document.getElementById("ten-hide-sandbox").addEventListener("change", function () { st.hideSandbox = this.checked; renderTenants(); });
    document.getElementById("dlv-search").addEventListener("input", function () { st.dlvSearch = this.value; renderDeliveries(); });

    document.getElementById("btn-prov-op").onclick = async function () {
      var name = document.getElementById("op-name").value.trim();
      var email = document.getElementById("op-email").value.trim();
      if (!name || !email) return toast(T.nameEmailReq);
      var r = await api("/v1/machub/admin/operators", "POST", {
        name: name,
        email: email,
        plan: document.getElementById("op-plan").value,
        cluster_name: document.getElementById("op-cluster").value.trim() || undefined,
        send_email: true
      });
      if (!r.ok) return toast(T.errPrefix + (r.data.error || r.status));
      st.lastKey = r.data.api_key;
      document.getElementById("op-reveal-text").textContent = "Tenant: " + r.data.tenant_id + " (" + r.data.plan + ") | API Key: " + r.data.api_key + " | Emailed: " + Boolean(r.data.email_sent);
      document.getElementById("op-reveal").classList.remove("hidden");
      document.getElementById("op-name").value = "";
      document.getElementById("op-email").value = "";
      document.getElementById("op-cluster").value = "";
      toast(T.provisioned);
      refresh();
    };

    document.addEventListener("click", async function (e) {
      var tabBtn = e.target && e.target.closest ? e.target.closest("button[data-tab]") : null;
      if (tabBtn) { setTab(tabBtn.getAttribute("data-tab")); return; }

      var btn = e.target && e.target.closest ? e.target.closest("button[data-act]") : null;
      if (!btn || btn.disabled) return;
      var act = btn.getAttribute("data-act");

      if (act === "fb-show-all") {
        st.fbFilter = "all"; renderFeedback();
      } else if (act === "fb-status") {
        var r = await api("/v1/prod/admin/feedback/" + encodeURIComponent(btn.getAttribute("data-id")) + "/status", "POST", { status: btn.getAttribute("data-next") });
        if (r.ok) { toast(T.ticketUpdated); refresh(); }
      } else if (act === "fb-ai") {
        var fbId = btn.getAttribute("data-id");
        var fbs = (st.data && st.data.feedback) || [];
        var f = null;
        for (var i = 0; i < fbs.length; i++) if (fbs[i].id === fbId) { f = fbs[i]; break; }
        if (!f) return;
        var out = document.getElementById("fb-ai-" + fbId);
        out.classList.remove("hidden");
        out.textContent = T.aiLoading;
        var rAi = await api("/v1/ai/triage", "POST", { site_host: f.site_host, page_path: f.page_path, category: f.category, message: f.message, lang: f.lang });
        out.textContent = rAi.ok ? rAi.data.analysis : (T.aiErr + ": " + (rAi.data.error || rAi.status));
      } else if (act === "save-plan") {
        var tid = btn.getAttribute("data-id");
        var sel = document.querySelector('select[data-plan-for="' + tid + '"]');
        var plan = sel ? sel.value : "pro";
        var r2 = await api("/v1/prod/admin/tenants/" + encodeURIComponent(tid) + "/plan", "POST", { plan: plan });
        if (r2.ok) { toast(T.planUpdated + plan.toUpperCase()); refresh(); }
        else toast(T.errPrefix + (r2.data.message || r2.data.error || r2.status));
      } else if (act === "edit-name") {
        var tidN = btn.getAttribute("data-id");
        var curName = btn.getAttribute("data-name") || "";
        var nextName = prompt(T.renamePrompt, curName);
        if (nextName === null) return;
        nextName = nextName.trim();
        if (!nextName || nextName === curName) return;
        var rN = await api("/v1/prod/admin/tenants/" + encodeURIComponent(tidN) + "/name", "POST", { name: nextName });
        if (rN.ok) { toast(T.renamed); refresh(); }
        else toast(T.errPrefix + (rN.data.error || rN.status));
      } else if (act === "rotate-key") {
        var tidR = btn.getAttribute("data-id");
        var msg = T.rotateConfirm
          .replace("{name}", btn.getAttribute("data-name") || "")
          .replace("{id}", tidR || "")
          .replace("{email}", btn.getAttribute("data-email") || "");
        if (!confirm(msg)) return;
        var r3 = await api("/v1/prod/admin/tenants/" + encodeURIComponent(tidR) + "/rotate-key", "POST", { send_email: true });
        if (r3.ok) {
          st.lastKey = r3.data.api_key;
          document.getElementById("op-reveal-text").textContent = "Rotated Key for " + r3.data.tenant_id + ": " + r3.data.api_key + " | Emailed: " + Boolean(r3.data.email_sent);
          document.getElementById("op-reveal").classList.remove("hidden");
          toast(T.keyRotated);
          window.scrollTo({ top: 0, behavior: "smooth" });
        } else {
          toast(T.errPrefix + (r3.data.message || r3.data.error || r3.status));
        }
      } else if (act === "toggle-details") {
        var tidD = btn.getAttribute("data-id");
        if (st.openDetails[tidD]) {
          delete st.openDetails[tidD];
          renderTenants();
          return;
        }
        st.openDetails[tidD] = true;
        renderTenants();
        var rD = await api("/v1/prod/admin/tenants/" + encodeURIComponent(tidD) + "/details", "GET");
        if (rD.ok) {
          st.openDetails[tidD] = rD.data;
        } else {
          delete st.openDetails[tidD];
          toast(T.errPrefix + (rD.data.error || rD.status));
        }
        renderTenants();
      } else if (act === "fill-op") {
        var em = btn.getAttribute("data-email") || "";
        document.getElementById("op-email").value = em;
        document.getElementById("op-name").value = em.split("@")[0] || "Operator";
        document.getElementById("op-name").focus();
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    });

    var saved = sessionStorage.getItem(STORE);
    if (saved) { document.getElementById("sec-input").value = saved; connect(saved); }
  </script>
</body>
</html>`;
}
