import { STRIPE_ENTERPRISE_URL, STRIPE_PRO_URL } from "./plans";
import { AGENTS_CONSOLE_COPY } from "./copy/consoles";
import { type Lang, renderLangToggleButton, renderSsrLangRuntime } from "./i18n_ssr";

export function renderAgentsConsolePage(lang: Lang = "en"): string {
  const t = AGENTS_CONSOLE_COPY[lang] || AGENTS_CONSOLE_COPY.en;
  const htmlLang = lang === "zh" ? "zh-CN" : "en";

  return `<!doctype html>
<html lang="${htmlLang}" data-ssr-i18n="1">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${t.meta.title}</title>
  <style>
    :root { --bg:#060912; --surface:#0e1526; --surface-2:#162038; --border:rgba(148,163,184,0.16); --text:#f8fafc; --muted:#94a3b8; --accent:#8b5cf6; --blue:#3b82f6; --green:#10b981; --amber:#f59e0b; --red:#ef4444; }
    * { box-sizing:border-box; }
    body { margin:0; font-family:-apple-system,BlinkMacSystemFont,"Inter","Segoe UI",Roboto,sans-serif; background:radial-gradient(900px 420px at 50% -120px,rgba(139,92,246,0.2),transparent 68%),var(--bg); color:var(--text); line-height:1.5; min-height:100vh; }
    a { color:inherit; text-decoration:none; }
    code { font-family:ui-monospace,SFMono-Regular,Menlo,monospace; background:rgba(148,163,184,0.14); padding:2px 6px; border-radius:5px; font-size:12px; }
    .topbar { position:sticky; top:0; z-index:20; backdrop-filter:blur(12px); background:rgba(6,9,18,0.88); border-bottom:1px solid var(--border); }
    .topbar-inner { max-width:1260px; margin:0 auto; padding:0 20px; height:60px; display:flex; align-items:center; justify-content:space-between; gap:12px; }
    .brand { font-weight:700; display:flex; align-items:center; gap:9px; font-size:15px; white-space:nowrap; flex-shrink:0; }
    .mark { width:26px; height:26px; border-radius:7px; background:linear-gradient(135deg,#8b5cf6,#3b82f6); display:inline-flex; align-items:center; justify-content:center; font-weight:800; font-size:12px; color:#fff; flex-shrink:0; }
    .switcher { display:flex; gap:6px; align-items:center; white-space:nowrap; }
    .sw-link { padding:5px 10px; border-radius:7px; font-size:12.5px; font-weight:600; color:var(--muted); border:1px solid transparent; white-space:nowrap; }
    .sw-link:hover { color:var(--text); background:rgba(255,255,255,0.05); }
    .sw-link.active { color:#fff; background:rgba(139,92,246,0.22); border-color:rgba(168,85,247,0.55); }
    .top-actions { display:flex; align-items:center; gap:8px; flex-shrink:0; }
    .lang-btn { padding:6px 11px; border-radius:8px; border:1px solid rgba(148,163,184,0.34); background:rgba(15,23,42,0.88); color:#f8fafc; font-size:12.5px; font-weight:700; cursor:pointer; line-height:1.2; white-space:nowrap; }
    .lang-btn:hover { border-color:rgba(148,163,184,0.6); }

    .wrap { max-width:1260px; margin:0 auto; padding:22px 20px 108px; }
    .btn { display:inline-flex; align-items:center; justify-content:center; gap:6px; padding:8px 14px; border-radius:8px; font-weight:600; font-size:12.5px; border:1px solid transparent; cursor:pointer; white-space:nowrap; }
    .btn:disabled { opacity:0.42; cursor:not-allowed; }
    .btn-sm { padding:5px 10px; font-size:12px; border-radius:7px; }
    .btn-primary { background:var(--blue); color:#fff; }
    .btn-secondary { background:var(--surface-2); color:var(--text); border-color:rgba(148,163,184,0.28); }
    .btn-secondary:hover:not(:disabled) { background:#1e2b4a; }
    .btn-green { background:rgba(16,185,129,0.15); color:#6ee7b7; border-color:rgba(16,185,129,0.4); }
    .btn-green:hover:not(:disabled) { background:rgba(16,185,129,0.24); }
    .btn-amber { background:rgba(245,158,11,0.15); color:#fcd34d; border-color:rgba(245,158,11,0.4); }
    .btn-danger { background:rgba(239,68,68,0.14); color:#fca5a5; border-color:rgba(239,68,68,0.4); }

    input, select { background:#090e1b; border:1px solid rgba(148,163,184,0.28); color:var(--text); border-radius:8px; padding:9px 12px; font-size:13px; font-family:inherit; width:100%; }
    input:focus, select:focus { outline:none; border-color:var(--accent); }
    .field { display:flex; flex-direction:column; gap:5px; }
    .field label { font-size:12px; color:var(--muted); font-weight:600; display:flex; justify-content:space-between; }

    .card { background:var(--surface); border:1px solid var(--border); border-radius:14px; padding:18px; margin-bottom:16px; }
    .auth-box { max-width:580px; margin:48px auto; padding:28px; }
    .auth-box h1 { margin:0 0 8px; font-size:23px; }
    .auth-box p { margin:0 0 18px; color:var(--muted); font-size:14px; }
    .kpi-grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:14px; margin-bottom:16px; }
    .kpi { background:var(--surface); border:1px solid var(--border); border-radius:12px; padding:15px 16px; }
    .kpi-label { font-size:12px; color:var(--muted); font-weight:600; }
    .kpi-val { font-size:26px; font-weight:800; margin-top:4px; line-height:1.15; }
    .sec-head { display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; margin-bottom:12px; }
    .sec-head h3 { margin:0; font-size:15px; }
    .form-row { display:flex; flex-wrap:wrap; gap:8px; align-items:center; }

    .grid-create-top { display:grid; grid-template-columns:1fr 1.4fr; gap:10px; margin-bottom:10px; }
    .grid-create-bot { display:grid; grid-template-columns:1fr 1.2fr 1fr auto; gap:10px; align-items:end; }

    .tabs-bar { display:flex; gap:8px; flex-wrap:wrap; margin-bottom:14px; border-bottom:1px solid var(--border); padding-bottom:12px; }
    .tab-btn { background:#090e1b; border:1px solid var(--border); color:var(--muted); border-radius:9px; padding:8px 14px; font-size:13px; font-weight:600; cursor:pointer; display:inline-flex; align-items:center; gap:7px; }
    .tab-btn.active { background:rgba(139,92,246,0.2); border-color:rgba(168,85,247,0.55); color:#fff; }
    .tab-cnt { background:rgba(148,163,184,0.18); padding:1px 7px; border-radius:99px; font-size:11px; }
    .tab-btn.active .tab-cnt { background:rgba(139,92,246,0.35); color:#ede9fe; }

    .toolbar { display:flex; flex-wrap:wrap; gap:10px; align-items:center; margin-bottom:14px; }
    .toolbar .search-box { flex:1; min-width:220px; }
    .toolbar .filter-sel { width:165px; }

    .row-card { background:#0a0f1d; border:1px solid var(--border); border-radius:10px; padding:12px 14px; margin-bottom:10px; }
    .row-card:last-child { margin-bottom:0; }
    .row-top { display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; }
    .row-meta { font-size:12.5px; color:var(--muted); margin-top:5px; word-break:break-word; }
    .row-actions { display:flex; flex-wrap:wrap; gap:6px; margin-top:10px; }
    .bar-bg { height:7px; border-radius:99px; background:rgba(148,163,184,0.16); overflow:hidden; margin-top:8px; }
    .bar-fill { height:100%; background:linear-gradient(90deg,#8b5cf6,#10b981); transition:width .25s ease; }
    .badge { display:inline-flex; align-items:center; padding:2px 8px; border-radius:99px; font-size:11px; font-weight:700; text-transform:uppercase; background:rgba(148,163,184,0.16); color:var(--muted); }
    .badge-ok { background:rgba(16,185,129,0.16); color:#34d399; }
    .badge-warn { background:rgba(245,158,11,0.16); color:#fbbf24; }
    .badge-err { background:rgba(239,68,68,0.16); color:#f87171; }
    .banner-ok { border-radius:12px; padding:14px 16px; margin-bottom:16px; border:1px solid rgba(16,185,129,0.45); background:rgba(16,185,129,0.1); font-size:13px; }
    pre { margin:8px 0 0; background:#060a14; border:1px solid var(--border); border-radius:8px; padding:10px 12px; font-family:ui-monospace,SFMono-Regular,Menlo,monospace; font-size:12px; color:#cbd5e1; white-space:pre-wrap; word-break:break-all; }
    .toast { position:fixed; bottom:24px; left:24px; z-index:40; padding:10px 16px; border-radius:10px; background:#0f172a; border:1px solid rgba(139,92,246,0.55); color:#f8fafc; font-size:13px; box-shadow:0 12px 30px rgba(0,0,0,0.45); display:none; }
    .hidden { display:none !important; }
    @media (max-width:960px) { .kpi-grid { grid-template-columns:repeat(2,1fr); } .grid-create-top, .grid-create-bot { grid-template-columns:1fr; } .switcher { display:none; } }
  </style>
</head>
<body>
  <header class="topbar">
    <div class="topbar-inner">
      <a href="/" class="brand"><span class="mark">A</span><span>${t.nav.brand}</span></a>
      <nav class="switcher">
        <a href="https://keys.aiptv.io/console" class="sw-link">${t.nav.keys}</a>
        <a href="https://agents.aiptv.io/console" class="sw-link active">${t.nav.agents}</a>
        <a href="https://machub.aiptv.io/console" class="sw-link">${t.nav.machub}</a>
        <a href="https://aiptv.io/" class="sw-link">${t.nav.hub}</a>
        <a href="/guide" class="sw-link">${lang === "zh" ? "上手指引" : "Guide"}</a>
      </nav>
      <div class="top-actions">
        <span id="nav-tenant" style="font-size:12px;color:var(--muted);"></span>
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
      <div class="form-row" style="margin-bottom:12px;">
        <input type="password" id="key-input" placeholder="${t.auth.keyPh}" style="flex:1;min-width:240px;" />
        <button type="button" id="btn-login" class="btn btn-primary">${t.auth.loginBtn}</button>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;font-size:12.5px;color:var(--muted);">
        <span>${t.auth.localHint}</span>
        <a href="https://agents.aiptv.io/" class="btn btn-secondary btn-sm">${t.auth.backLanding}</a>
      </div>
      <div id="auth-err" style="color:#f87171;font-size:13px;margin-top:12px;min-height:18px;"></div>
      <div style="margin-top:10px;padding:10px 12px;border-radius:9px;background:rgba(139,92,246,0.1);border:1px solid rgba(139,92,246,0.32);font-size:12.5px;color:#cbd5e1;">
        ${lang === "zh" ? '💡 <b>免账号密码登录：</b>粘贴三端通用的 <code>uli_live_...</code> 密钥即可登录。<a href="/guide?lang=zh#agents" style="color:#c4b5fd;text-decoration:underline;margin-left:6px;">3 分钟指引</a> · <a href="https://t.me/UniLicInfbot" target="_blank" rel="noopener" style="color:#34d399;text-decoration:underline;">TG 自助机器人</a>' : '💡 <b>Passwordless Login:</b> Paste your unified <code>uli_live_...</code> key — no password needed. <a href="/guide?lang=en#agents" style="color:#c4b5fd;text-decoration:underline;margin-left:4px;">3-Min Guide</a> · <a href="https://t.me/UniLicInfbot" target="_blank" rel="noopener" style="color:#34d399;text-decoration:underline;">TG Bot</a>'}
      </div>

      <div style="border-top:1px solid var(--border);margin-top:18px;padding-top:16px;" id="trial">
        <div id="founding-title" style="font-size:12.5px;font-weight:700;color:#34d399;margin-bottom:6px;">${t.auth.trialTitle}</div>
        <p id="founding-sub" style="margin:0 0 10px;font-size:12.5px;color:var(--muted);">${t.auth.trialSub}</p>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px;">
          <input type="text" id="tr-name" placeholder="${t.auth.namePh}" />
          <input type="email" id="tr-email" placeholder="${t.auth.emailPh}" />
        </div>
        <button type="button" id="btn-trial" class="btn btn-green" style="width:100%;">${t.auth.trialBtn}</button>
        <div id="tr-msg" style="font-size:12.5px;margin-top:8px;min-height:18px;"></div>
      </div>
    </div>

    <div id="app-view" class="hidden">
      <div id="quota-bar" class="banner-ok hidden" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
        <span id="quota-text"></span>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <a id="quota-up-pro" href="${STRIPE_PRO_URL}" target="_blank" rel="noopener" class="btn btn-primary btn-sm hidden">${t.quota.upgradePro}</a>
          <a id="quota-up-ent" href="${STRIPE_ENTERPRISE_URL}" target="_blank" rel="noopener" class="btn btn-amber btn-sm hidden">${t.quota.upgradeEnt}</a>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi"><div class="kpi-label">${t.kpi.total}</div><div class="kpi-val" id="a-total">0</div></div>
        <div class="kpi"><div class="kpi-label">${t.kpi.active}</div><div class="kpi-val" id="a-active" style="color:#34d399;">0</div></div>
        <div class="kpi"><div class="kpi-label">${t.kpi.calls}</div><div class="kpi-val" id="a-calls" style="color:#60a5fa;">0</div></div>
        <div class="kpi"><div class="kpi-label">${t.kpi.spend}</div><div class="kpi-val" id="a-spend">$0.00</div></div>
      </div>

      <div id="qs-card" class="card" style="border-color:rgba(139,92,246,0.36);background:linear-gradient(180deg,rgba(14,21,38,0.96),rgba(10,15,29,0.96));">
        <div class="sec-head" style="margin-bottom:8px;">
          <h3>${lang === "zh" ? "🚀 新手 3 步快速上手（智能体台）" : "🚀 3-Step Quickstart (Agents)"}</h3>
          <div style="display:flex;gap:8px;align-items:center;">
            <a href="/guide#agents" class="btn btn-secondary btn-sm">${lang === "zh" ? "完整指引" : "Full Guide"}</a>
            <button type="button" id="btn-qs-copy" class="btn btn-green btn-sm">${lang === "zh" ? "复制鉴权 cURL" : "Copy Auth cURL"}</button>
            <button type="button" id="btn-qs-toggle" class="btn btn-secondary btn-sm">${lang === "zh" ? "收起" : "Hide"}</button>
          </div>
        </div>
        <div id="qs-body" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;font-size:12.5px;color:#cbd5e1;">
          <div class="row-card" style="margin:0;"><span id="qs-s1">⬜</span> ${lang === "zh" ? "<b>1. 签发智能体令牌</b>（设好预算美分）" : "<b>1. Issue Agent Token</b> (set budget cap)"}</div>
          <div class="row-card" style="margin:0;"><span id="qs-s2">⬜</span> ${lang === "zh" ? "<b>2. 跑通首次计量调用</b>（复制右上 cURL）" : "<b>2. Run First Metered Call</b> (copy cURL)"}</div>
          <div class="row-card" style="margin:0;"><span id="qs-s3">⬜</span> ${lang === "zh" ? "<b>3. 充值或熔断测试</b>（下方列表一键操作）" : "<b>3. Top Up or Kill Switch</b> (in list below)"}</div>
        </div>
      </div>

      <div id="tok-reveal" class="banner-ok hidden">
        <div class="sec-head" style="margin-bottom:6px;">
          <strong>${t.reveal.title}</strong>
          <button type="button" id="btn-hide-tok" class="btn btn-secondary btn-sm">${t.reveal.dismiss}</button>
        </div>
        <pre id="tok-reveal-text"></pre>
        <div style="margin-top:8px;">
          <button type="button" id="btn-copy-tok" class="btn btn-green btn-sm">${t.reveal.copyToken}</button>
        </div>
      </div>

      <div class="card">
        <div class="sec-head"><h3>${t.create.title}</h3></div>
        <div class="grid-create-top">
          <div class="field">
            <label for="ag-name">${t.create.nameLabel}</label>
            <input type="text" id="ag-name" placeholder="${t.create.namePh}" />
          </div>
          <div class="field">
            <label for="ag-scopes">${t.create.scopesLabel}</label>
            <input type="text" id="ag-scopes" value="pdf:parse, search:*" placeholder="${t.create.scopesPh}" />
          </div>
        </div>
        <div class="grid-create-bot">
          <div class="field">
            <label for="ag-calls">${t.create.callsLabel}</label>
            <input type="number" id="ag-calls" value="500" min="1" />
          </div>
          <div class="field">
            <label for="ag-cents"><span>${t.create.budgetLabel}</span><span id="ag-cents-usd" style="color:#34d399;">$25.00</span></label>
            <input type="number" id="ag-cents" value="2500" min="1" />
          </div>
          <div class="field">
            <label for="ag-proto">${t.create.protocolLabel}</label>
            <select id="ag-proto">
              <option value="stripe">Stripe</option>
              <option value="x402">x402</option>
              <option value="coinbase">Coinbase</option>
            </select>
          </div>
          <button type="button" id="btn-create-ag" class="btn btn-green">${t.create.issueBtn}</button>
        </div>
      </div>

      <div class="card">
        <div class="tabs-bar">
          <button type="button" class="tab-btn active" data-tab="agents">${t.tabs.agents} <span class="tab-cnt" id="cnt-agents">0</span></button>
          <button type="button" class="tab-btn" data-tab="logs">${t.tabs.logs} <span class="tab-cnt" id="cnt-logs">0</span></button>
        </div>

        <div id="pane-agents">
          <div class="toolbar">
            <input type="search" id="ag-search" class="search-box" placeholder="${t.agentSearchPh}" />
            <select id="ag-status-filter" class="filter-sel">
              <option value="">${t.allStatus}</option>
              <option value="active">${t.statusActive}</option>
              <option value="revoked">${t.statusRevoked}</option>
            </select>
          </div>
          <div id="ag-list"></div>
        </div>

        <div id="pane-logs" class="hidden">
          <div class="toolbar">
            <input type="search" id="log-search" class="search-box" placeholder="${t.logSearchPh}" />
            <select id="log-dec-filter" class="filter-sel">
              <option value="">${t.allDecisions}</option>
              <option value="allowed">${t.decAllowed}</option>
              <option value="denied">${t.decDenied}</option>
            </select>
          </div>
          <div id="log-list"></div>
        </div>
      </div>
    </div>
  </main>
  <div id="toast" class="toast"></div>

  ${renderSsrLangRuntime(lang, t.js)}
  <script>
    var T = window.__T__;
    function getSsoKey() {
      var m = document.cookie.match(/(?:^|; )aiptv_sso_key=([^;]*)/);
      return m ? decodeURIComponent(m[1]) : "";
    }
    function setSsoKey(k) {
      var dom = (location.hostname || "").endsWith("aiptv.io") ? "; domain=.aiptv.io" : "";
      document.cookie = "aiptv_sso_key=" + encodeURIComponent(k) + "; path=/" + dom + "; max-age=2592000; SameSite=Lax; Secure";
    }
    function clearSsoKey() {
      var dom = (location.hostname || "").endsWith("aiptv.io") ? "; domain=.aiptv.io" : "";
      document.cookie = "aiptv_sso_key=; path=/" + dom + "; max-age=0; SameSite=Lax; Secure";
    }

    var STORE = "aiptv_agents_api_key";
    var st = { apiKey: "", creds: [], logs: [], lastTok: "", tab: "agents", agSearch: "", agStatus: "", logSearch: "", logDec: "" };

    function esc(v) {
      return String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    }
    function toast(msg) {
      var el = document.getElementById("toast");
      el.textContent = msg; el.style.display = "block";
      clearTimeout(el._t); el._t = setTimeout(function () { el.style.display = "none"; }, 3200);
    }
    function copyText(txt, label) { navigator.clipboard.writeText(txt).then(function () { toast(label || T.copied); }); }
    function usd(cents) { return "$" + (Number(cents || 0) / 100).toFixed(2); }
    function fmtTime(val) {
      if (!val) return "-";
      var n = Number(val);
      var d = isNaN(n) ? new Date(val) : new Date(n < 1e12 ? n * 1000 : n);
      return isNaN(d.getTime()) ? String(val) : d.toISOString().slice(0, 16).replace("T", " ");
    }

    function updateUsdHint() {
      var v = Math.max(0, Number(document.getElementById("ag-cents").value) || 0);
      document.getElementById("ag-cents-usd").textContent = usd(v);
    }

    async function loadFoundingBadge() {
      try {
        var r = await fetch("/v1/prod/founding/status");
        var d = await r.json();
        if (!d.ok) return;
        if (d.open) {
          document.getElementById("founding-title").textContent = T.foundingSpots.replace("{rem}", d.remaining).replace("{cap}", d.cap);
        } else {
          document.getElementById("founding-title").textContent = T.trialFullTitle;
          document.getElementById("founding-sub").textContent = T.trialFullSub;
        }
      } catch (e) {}
    }

    async function api(path, method, body) {
      var res = await fetch(path, {
        method: method || "GET",
        headers: { "Content-Type": "application/json", "Authorization": "Bearer " + st.apiKey },
        body: body ? JSON.stringify(body) : undefined
      });
      var data = await res.json().catch(function () { return {}; });
      return { ok: res.ok, status: res.status, data: data };
    }

    function setTab(tab) {
      st.tab = tab;
      var btns = document.querySelectorAll(".tab-btn");
      for (var i = 0; i < btns.length; i++) btns[i].classList.toggle("active", btns[i].getAttribute("data-tab") === tab);
      document.getElementById("pane-agents").classList.toggle("hidden", tab !== "agents");
      document.getElementById("pane-logs").classList.toggle("hidden", tab !== "logs");
    }

    async function loadQuotaBar() {
      var u = await api("/v1/prod/usage", "GET");
      if (!u.ok) return;
      var bar = document.getElementById("quota-bar");
      var txt = document.getElementById("quota-text");
      var btnPro = document.getElementById("quota-up-pro");
      var btnEnt = document.getElementById("quota-up-ent");
      var d = u.data;
      if (d.is_unlimited) {
        txt.textContent = T.quotaUnlimited.replace("{label}", d.plan_label);
        btnPro.classList.add("hidden");
        btnEnt.classList.add("hidden");
      } else {
        txt.textContent = T.quotaLimited
          .replace("{label}", d.plan_label)
          .replace("{au}", d.usage.agents_credentials).replace("{al}", d.limits.agents_credentials)
          .replace("{lu}", d.usage.keys_entitlements).replace("{ll}", d.limits.keys_entitlements)
          .replace("{nu}", d.usage.machub_nodes).replace("{nl}", d.limits.machub_nodes);
        btnPro.classList.toggle("hidden", d.plan !== "free");
        btnEnt.classList.remove("hidden");
      }
      bar.classList.remove("hidden");
    }

    async function connect(key) {
      st.apiKey = (key || "").trim();
      document.getElementById("auth-err").textContent = "";
      if (!st.apiKey) { document.getElementById("auth-err").textContent = T.keyReq; return; }
      var me = await api("/v1/machub/me", "GET");
      if (!me.ok) {
        document.getElementById("auth-err").textContent = T.authFail + " (" + me.status + "): " + (me.data.error || T.invalidKey);
        return;
      }
      localStorage.setItem(STORE, st.apiKey); setSsoKey(st.apiKey);
      document.getElementById("nav-tenant").textContent = me.data.tenant.name + " (" + String(me.data.tenant.plan || "free").toUpperCase() + ")";
      document.getElementById("auth-view").classList.add("hidden");
      document.getElementById("app-view").classList.remove("hidden");
      document.getElementById("btn-refresh").classList.remove("hidden");
      document.getElementById("btn-logout").classList.remove("hidden");
      await refresh();
    }

    async function refresh() {
      var res = await Promise.all([
        api("/v1/agents/credentials", "GET"),
        api("/v1/agents/usage", "GET")
      ]);
      // 修复原 Bug：后端返回 data.agents 而非 data.credentials
      st.creds = (res[0].data && (res[0].data.agents || res[0].data.credentials)) || [];
      st.logs = (res[1].data && res[1].data.logs) || [];
      render();
      await loadQuotaBar();
    }

    function renderAgents() {
      var q = st.agSearch.trim().toLowerCase();
      var list = st.creds.filter(function (a) {
        if (st.agStatus && a.status !== st.agStatus) return false;
        if (q) {
          var sc = Array.isArray(a.allowed_scopes) ? a.allowed_scopes.join(",") : String(a.allowed_scopes || "");
          var hay = (String(a.agent_name || "") + " " + String(a.id || "") + " " + sc).toLowerCase();
          if (hay.indexOf(q) === -1) return false;
        }
        return true;
      });
      var el = document.getElementById("ag-list");
      if (!list.length) {
        el.innerHTML = '<div style="color:var(--muted);font-size:13px;">' + esc(T.noAgents) + '</div>';
        return;
      }
      el.innerHTML = list.map(function (a) {
        var cls = a.status === "active" ? "badge-ok" : "badge-err";
        var pct = a.spending_limit_cents > 0 ? Math.min(100, Math.round((a.spending_used_cents / a.spending_limit_cents) * 100)) : 0;
        var barBg = pct >= 90 ? "#ef4444" : (pct >= 70 ? "#f59e0b" : "linear-gradient(90deg,#8b5cf6,#10b981)");
        var scopesTxt = Array.isArray(a.allowed_scopes) ? a.allowed_scopes.join(", ") : String(a.allowed_scopes || "*");
        var callCap = a.call_limit == null ? T.unlimited : String(a.call_limit);
        return '<div class="row-card"><div class="row-top"><div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;"><strong>' + esc(a.agent_name) + '</strong><code>' + esc(a.id) + '</code><span class="badge">' + esc(a.payment_protocol || "stripe") + '</span></div>'
          + '<span class="badge ' + cls + '">' + esc(a.status) + '</span></div>'
          + '<div class="row-meta">' + esc(T.scopesLabel) + ': <code>' + esc(scopesTxt) + '</code> · ' + esc(T.callsLabel) + ': <strong>' + esc(a.calls_used) + ' / ' + esc(callCap) + '</strong> · ' + esc(T.budgetLabel) + ': <strong>' + esc(usd(a.spending_used_cents)) + ' / ' + esc(usd(a.spending_limit_cents)) + '</strong></div>'
          + '<div class="bar-bg"><div class="bar-fill" style="width:' + pct + '%;background:' + barBg + ';"></div></div>'
          + '<div class="row-actions">'
          + '<button type="button" class="btn btn-primary btn-sm" data-act="topup" data-id="' + esc(a.id) + '">' + esc(T.topupBtn) + '</button>'
          + (a.status === "active"
              ? '<button type="button" class="btn btn-danger btn-sm" data-act="revoke" data-id="' + esc(a.id) + '" data-name="' + esc(a.agent_name) + '">' + esc(T.revokeBtn) + '</button>'
              : '<button type="button" class="btn btn-green btn-sm" data-act="reactivate" data-id="' + esc(a.id) + '">' + esc(T.reactivateBtn) + '</button>')
          + '<button type="button" class="btn btn-secondary btn-sm" data-act="copy-curl" data-scope="' + esc((Array.isArray(a.allowed_scopes) && a.allowed_scopes[0]) || "pdf:parse") + '">' + esc(T.copyCurlBtn) + '</button>'
          + '</div></div>';
      }).join("");
    }

    function renderLogs() {
      var q = st.logSearch.trim().toLowerCase();
      var list = st.logs.filter(function (l) {
        var isAllow = l.decision === "allowed" || l.decision === "allow";
        if (st.logDec === "allowed" && !isAllow) return false;
        if (st.logDec === "denied" && isAllow) return false;
        if (q) {
          var hay = (String(l.agent_name || "") + " " + String(l.agent_id || "") + " " + String(l.scope || "") + " " + String(l.request_id || "")).toLowerCase();
          if (hay.indexOf(q) === -1) return false;
        }
        return true;
      });
      var lEl = document.getElementById("log-list");
      if (!list.length) {
        lEl.innerHTML = '<div style="color:var(--muted);font-size:13px;">' + esc(T.noLogs) + '</div>';
        return;
      }
      lEl.innerHTML = list.map(function (l) {
        // 修复原 Bug：后端落库为 "allowed" / "denied_limit" / "denied_scope"
        var isAllow = l.decision === "allowed" || l.decision === "allow";
        var lCls = isAllow ? "badge-ok" : (l.decision === "denied_scope" ? "badge-warn" : "badge-err");
        var label = isAllow ? T.decAllowed : (l.decision === "denied_scope" ? T.decDeniedScope : T.decDeniedLimit);
        return '<div class="row-card"><div class="row-top"><div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;"><code>' + esc(l.scope) + '</code><span style="color:var(--muted);font-size:12px;">' + esc(T.agentLabel) + ': ' + esc(l.agent_name || l.agent_id) + '</span></div>'
          + '<span class="badge ' + lCls + '">' + esc(label) + '</span></div>'
          + '<div class="row-meta">' + esc(T.costLabel) + ': ' + esc(usd(l.cost_cents)) + ' · ' + esc(T.unitsLabel) + ': ' + esc(l.units) + ' · ' + esc(T.reqLabel) + ': <code>' + esc(l.request_id || "-") + '</code> · ' + esc(fmtTime(l.created_at)) + '</div></div>';
      }).join("");
    }

    function render() {
      var active = 0, calls = 0, spend = 0;
      for (var i = 0; i < st.creds.length; i++) {
        if (st.creds[i].status === "active") active++;
        calls += Number(st.creds[i].calls_used || 0);
        spend += Number(st.creds[i].spending_used_cents || 0);
      }
      document.getElementById("a-total").textContent = String(st.creds.length);
      document.getElementById("a-active").textContent = String(active);
      document.getElementById("a-calls").textContent = String(calls);
      document.getElementById("a-spend").textContent = usd(spend);
      document.getElementById("cnt-agents").textContent = String(st.creds.length);
      document.getElementById("cnt-logs").textContent = String(st.logs.length);

      renderAgents();
      renderLogs();
    }

    document.getElementById("ag-cents").addEventListener("input", updateUsdHint);
    document.getElementById("ag-search").addEventListener("input", function () { st.agSearch = this.value; renderAgents(); });
    document.getElementById("ag-status-filter").addEventListener("change", function () { st.agStatus = this.value; renderAgents(); });
    document.getElementById("log-search").addEventListener("input", function () { st.logSearch = this.value; renderLogs(); });
    document.getElementById("log-dec-filter").addEventListener("change", function () { st.logDec = this.value; renderLogs(); });

    document.getElementById("btn-login").onclick = function () { connect(document.getElementById("key-input").value); };
    document.getElementById("key-input").addEventListener("keydown", function (e) { if (e.key === "Enter") connect(this.value); });
    document.getElementById("btn-refresh").onclick = refresh;
    document.getElementById("btn-logout").onclick = function () {
      localStorage.removeItem(STORE); clearSsoKey();
      st.apiKey = ""; st.creds = []; st.logs = []; st.lastTok = "";
      document.getElementById("auth-view").classList.remove("hidden");
      document.getElementById("app-view").classList.add("hidden");
      document.getElementById("btn-refresh").classList.add("hidden");
      document.getElementById("btn-logout").classList.add("hidden");
      document.getElementById("nav-tenant").textContent = "";
    };
    document.getElementById("btn-hide-tok").onclick = function () { document.getElementById("tok-reveal").classList.add("hidden"); };
    document.getElementById("btn-copy-tok").onclick = function () { copyText(st.lastTok, T.copiedToken); };

    document.getElementById("btn-trial").onclick = async function () {
      var name = document.getElementById("tr-name").value.trim();
      var email = document.getElementById("tr-email").value.trim();
      var msg = document.getElementById("tr-msg");
      if (!name || !email) { msg.style.color = "#f87171"; msg.textContent = T.nameEmailReq; return; }
      msg.style.color = "#93c5fd"; msg.textContent = T.provisioning;
      var res = await fetch("/v1/prod/trial/signup", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name, email: email })
      });
      var d = await res.json().catch(function () { return {}; });
      if (!res.ok) { msg.style.color = "#f87171"; msg.textContent = d.message || d.error || T.signupFail; return; }
      st.lastTok = d.api_key;
      document.getElementById("key-input").value = d.api_key;
      await connect(d.api_key);
      document.getElementById("tok-reveal-text").textContent = (d.founding_seat ? ("FOUNDING #" + d.founding_seat + "/100 API KEY: ") : "FREE TRIAL API KEY: ") + d.api_key;
      document.getElementById("tok-reveal").classList.remove("hidden");
    };

    document.getElementById("btn-create-ag").onclick = async function () {
      var name = document.getElementById("ag-name").value.trim();
      if (!name) return toast(T.agentNameReq);
      var scopes = document.getElementById("ag-scopes").value.split(",").map(function (x) { return x.trim(); }).filter(Boolean);
      var r = await api("/v1/agents/credentials", "POST", {
        agent_name: name,
        allowed_scopes: scopes.length ? scopes : ["*"],
        call_limit: Number(document.getElementById("ag-calls").value) || 500,
        spending_limit_cents: Number(document.getElementById("ag-cents").value) || 2500,
        payment_protocol: document.getElementById("ag-proto").value
      });
      if (!r.ok) return toast(r.data.message || (T.errPrefix + (r.data.error || r.status)));
      st.lastTok = r.data.agent_token || r.data.token || "";
      document.getElementById("tok-reveal-text").textContent = "Agent ID: " + (r.data.agent_id || r.data.id) + " | Token: " + st.lastTok;
      document.getElementById("tok-reveal").classList.remove("hidden");
      document.getElementById("ag-name").value = "";
      toast(T.issued);
      refresh();
    };

    document.addEventListener("click", async function (e) {
      var tabBtn = e.target && e.target.closest ? e.target.closest("button[data-tab]") : null;
      if (tabBtn) { setTab(tabBtn.getAttribute("data-tab")); return; }
      var btn = e.target && e.target.closest ? e.target.closest("button[data-act]") : null;
      if (!btn) return;
      var act = btn.getAttribute("data-act");
      var id = btn.getAttribute("data-id");
      if (act === "topup") {
        // 修复原 Bug：后端接口字段为 add_cents（非 add_spending_cents）
        var r = await api("/v1/agents/credentials/" + encodeURIComponent(id) + "/topup", "POST", { add_calls: 500, add_cents: 1000 });
        if (r.ok) { toast(T.toppedUp); refresh(); }
        else toast(T.errPrefix + (r.data.error || r.status));
      } else if (act === "revoke") {
        var msg = T.confirmKill.replace("{name}", btn.getAttribute("data-name") || "").replace("{id}", id || "");
        if (!confirm(msg)) return;
        var r2 = await api("/v1/agents/credentials/" + encodeURIComponent(id) + "/revoke", "POST");
        if (r2.ok) { toast(T.revoked); refresh(); }
      } else if (act === "reactivate") {
        var r3 = await api("/v1/prod/agents/credentials/" + encodeURIComponent(id) + "/reactivate", "POST");
        if (r3.ok) { toast(T.reactivated); refresh(); }
      } else if (act === "copy-curl") {
        var sc = btn.getAttribute("data-scope") || "pdf:parse";
        var cmd = "curl -X POST https://agents.aiptv.io/v1/agents/authorize -H 'Authorization: Bearer YOUR_AGENT_TOKEN' -H 'Content-Type: application/json' -d '{\\"scope\\":\\"" + sc + "\\",\\"cost_cents\\":5,\\"request_id\\":\\"req_001\\"}'";
        copyText(cmd, T.copied);
      }
    });

        (function initQs() {
      var body = document.getElementById("qs-body");
      var btn = document.getElementById("btn-qs-toggle");
      if (localStorage.getItem("qs_agents_hide") === "1" && body) body.classList.add("hidden");
      if (btn && body) btn.onclick = function () {
        var hidden = body.classList.toggle("hidden");
        localStorage.setItem("qs_agents_hide", hidden ? "1" : "0");
      };
      var cBtn = document.getElementById("btn-qs-copy");
      if (cBtn) cBtn.onclick = function () {
        var payload = JSON.stringify({ scope: "pdf:parse", cost_cents: 5, request_id: "req_001" });
        copyText("curl -X POST https://agents.aiptv.io/v1/agents/authorize -H 'Authorization: Bearer YOUR_AGENT_TOKEN' -H 'Content-Type: application/json' -d '" + payload + "'", T.copied);
      };
      var _origRender = render;
      render = function () {
        _origRender();
        var s1 = document.getElementById("qs-s1"), s2 = document.getElementById("qs-s2"), s3 = document.getElementById("qs-s3");
        if (s1) s1.textContent = st.creds.length ? "✅" : "⬜";
        if (s2) s2.textContent = st.logs.length ? "✅" : "⬜";
        if (s3) s3.textContent = st.creds.some(function (a) { return Number(a.spending_used_cents || 0) > 0 || a.status !== "active"; }) ? "✅" : "⬜";
      };
    })();
updateUsdHint();
    loadFoundingBadge();
    var saved = getSsoKey() || localStorage.getItem(STORE);
    if (saved) { document.getElementById("key-input").value = saved; connect(saved); }
  </script>
</body>
</html>`;
}
