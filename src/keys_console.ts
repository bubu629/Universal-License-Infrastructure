import { STRIPE_ENTERPRISE_URL, STRIPE_PRO_URL } from "./plans";
import { KEYS_CONSOLE_COPY } from "./copy/consoles";
import { type Lang, renderLangToggleButton, renderSsrLangRuntime } from "./i18n_ssr";

export function renderKeysConsolePage(lang: Lang = "en"): string {
  const t = KEYS_CONSOLE_COPY[lang] || KEYS_CONSOLE_COPY.en;
  const htmlLang = lang === "zh" ? "zh-CN" : "en";

  return `<!doctype html>
<html lang="${htmlLang}" data-ssr-i18n="1">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${t.meta.title}</title>
  <style>
    :root { --bg:#060912; --surface:#0e1526; --surface-2:#162038; --border:rgba(148,163,184,0.16); --text:#f8fafc; --muted:#94a3b8; --accent:#3b82f6; --green:#10b981; --amber:#f59e0b; --red:#ef4444; }
    * { box-sizing:border-box; }
    body { margin:0; font-family:-apple-system,BlinkMacSystemFont,"Inter","Segoe UI",Roboto,sans-serif; background:radial-gradient(900px 420px at 50% -120px,rgba(59,130,246,0.18),transparent 68%),var(--bg); color:var(--text); line-height:1.5; min-height:100vh; }
    a { color:inherit; text-decoration:none; }
    code { font-family:ui-monospace,SFMono-Regular,Menlo,monospace; background:rgba(148,163,184,0.14); padding:2px 6px; border-radius:5px; font-size:12px; }
    .topbar { position:sticky; top:0; z-index:20; backdrop-filter:blur(12px); background:rgba(6,9,18,0.88); border-bottom:1px solid var(--border); }
    .topbar-inner { max-width:1260px; margin:0 auto; padding:0 20px; height:60px; display:flex; align-items:center; justify-content:space-between; gap:12px; }
    .brand { font-weight:700; display:flex; align-items:center; gap:9px; font-size:15px; white-space:nowrap; flex-shrink:0; }
    .mark { width:26px; height:26px; border-radius:7px; background:linear-gradient(135deg,#3b82f6,#10b981); display:inline-flex; align-items:center; justify-content:center; font-weight:800; font-size:12px; color:#fff; flex-shrink:0; }
    .switcher { display:flex; gap:6px; align-items:center; white-space:nowrap; }
    .sw-link { padding:5px 10px; border-radius:7px; font-size:12.5px; font-weight:600; color:var(--muted); border:1px solid transparent; white-space:nowrap; }
    .sw-link:hover { color:var(--text); background:rgba(255,255,255,0.05); }
    .sw-link.active { color:#fff; background:rgba(59,130,246,0.2); border-color:rgba(59,130,246,0.5); }
    .top-actions { display:flex; align-items:center; gap:8px; flex-shrink:0; }
    .lang-btn { padding:6px 11px; border-radius:8px; border:1px solid rgba(148,163,184,0.34); background:rgba(15,23,42,0.88); color:#f8fafc; font-size:12.5px; font-weight:700; cursor:pointer; line-height:1.2; white-space:nowrap; }
    .lang-btn:hover { border-color:rgba(148,163,184,0.6); }

    .wrap { max-width:1260px; margin:0 auto; padding:22px 20px 108px; }
    .btn { display:inline-flex; align-items:center; justify-content:center; gap:6px; padding:8px 14px; border-radius:8px; font-weight:600; font-size:12.5px; border:1px solid transparent; cursor:pointer; white-space:nowrap; }
    .btn:disabled { opacity:0.42; cursor:not-allowed; }
    .btn-sm { padding:5px 10px; font-size:12px; border-radius:7px; }
    .btn-primary { background:var(--accent); color:#fff; }
    .btn-secondary { background:var(--surface-2); color:var(--text); border-color:rgba(148,163,184,0.28); }
    .btn-secondary:hover:not(:disabled) { background:#1e2b4a; }
    .btn-green { background:rgba(16,185,129,0.15); color:#6ee7b7; border-color:rgba(16,185,129,0.4); }
    .btn-green:hover:not(:disabled) { background:rgba(16,185,129,0.24); }
    .btn-amber { background:rgba(245,158,11,0.15); color:#fcd34d; border-color:rgba(245,158,11,0.4); }
    .btn-danger { background:rgba(239,68,68,0.14); color:#fca5a5; border-color:rgba(239,68,68,0.4); }

    input, select { background:#090e1b; border:1px solid rgba(148,163,184,0.28); color:var(--text); border-radius:8px; padding:9px 12px; font-size:13px; font-family:inherit; width:100%; }
    input[type="checkbox"] { width:auto; padding:0; accent-color:var(--accent); }
    input:focus, select:focus { outline:none; border-color:var(--accent); }
    .field { display:flex; flex-direction:column; gap:5px; }
    .field label { font-size:12px; color:var(--muted); font-weight:600; }

    .card { background:var(--surface); border:1px solid var(--border); border-radius:14px; padding:18px; margin-bottom:16px; }
    .auth-box { max-width:580px; margin:48px auto; padding:28px; }
    .auth-box h1 { margin:0 0 8px; font-size:23px; }
    .auth-box p { margin:0 0 18px; color:var(--muted); font-size:14px; }
    .kpi-grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:14px; margin-bottom:16px; }
    .kpi { background:var(--surface); border:1px solid var(--border); border-radius:12px; padding:15px 16px; }
    .kpi-label { font-size:12px; color:var(--muted); font-weight:600; }
    .kpi-val { font-size:26px; font-weight:800; margin-top:4px; line-height:1.15; }
    .grid-2 { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:16px; }
    .grid-fields-2 { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10px; }
    .grid-prod-add { display:grid; grid-template-columns:1.8fr 0.8fr 0.8fr auto; gap:10px; align-items:end; }
    .sec-head { display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; margin-bottom:12px; }
    .sec-head h3 { margin:0; font-size:15px; }
    .form-row { display:flex; flex-wrap:wrap; gap:8px; align-items:center; }

    .copy-box { display:flex; align-items:center; gap:8px; background:#060a14; border:1px solid var(--border); border-radius:8px; padding:8px 10px; margin-top:5px; }
    .copy-box code { background:none; padding:0; flex:1; overflow-x:auto; white-space:nowrap; color:#e2e8f0; }

    .tabs-bar { display:flex; gap:8px; flex-wrap:wrap; margin-bottom:14px; border-bottom:1px solid var(--border); padding-bottom:12px; }
    .tab-btn { background:#090e1b; border:1px solid var(--border); color:var(--muted); border-radius:9px; padding:8px 14px; font-size:13px; font-weight:600; cursor:pointer; display:inline-flex; align-items:center; gap:7px; }
    .tab-btn.active { background:rgba(59,130,246,0.18); border-color:rgba(59,130,246,0.55); color:#fff; }
    .tab-cnt { background:rgba(148,163,184,0.18); padding:1px 7px; border-radius:99px; font-size:11px; }
    .tab-btn.active .tab-cnt { background:rgba(59,130,246,0.35); color:#dbeafe; }

    .toolbar { display:flex; flex-wrap:wrap; gap:10px; align-items:center; margin-bottom:14px; }
    .toolbar .search-box { flex:1; min-width:220px; }
    .toolbar .filter-sel { width:150px; }

    .row-card { background:#0a0f1d; border:1px solid var(--border); border-radius:10px; padding:12px 14px; margin-bottom:10px; }
    .row-card:last-child { margin-bottom:0; }
    .row-top { display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; }
    .row-meta { font-size:12.5px; color:var(--muted); margin-top:5px; word-break:break-word; }
    .row-actions { display:flex; flex-wrap:wrap; gap:6px; margin-top:10px; }
    .badge { display:inline-flex; align-items:center; padding:2px 8px; border-radius:99px; font-size:11px; font-weight:700; text-transform:uppercase; background:rgba(148,163,184,0.16); color:var(--muted); }
    .badge-ok { background:rgba(16,185,129,0.16); color:#34d399; }
    .badge-warn { background:rgba(245,158,11,0.16); color:#fbbf24; }
    .badge-err { background:rgba(239,68,68,0.16); color:#f87171; }
    .banner-ok { border-radius:12px; padding:14px 16px; margin-bottom:16px; border:1px solid rgba(16,185,129,0.45); background:rgba(16,185,129,0.1); font-size:13px; }
    pre { margin:8px 0 0; background:#060a14; border:1px solid var(--border); border-radius:8px; padding:10px 12px; font-family:ui-monospace,SFMono-Regular,Menlo,monospace; font-size:12px; color:#cbd5e1; white-space:pre-wrap; word-break:break-all; }
    .toast { position:fixed; bottom:24px; left:24px; z-index:40; padding:10px 16px; border-radius:10px; background:#0f172a; border:1px solid rgba(59,130,246,0.5); color:#f8fafc; font-size:13px; box-shadow:0 12px 30px rgba(0,0,0,0.45); display:none; }
    .hidden { display:none !important; }
    @media (max-width:960px) { .kpi-grid { grid-template-columns:repeat(2,1fr); } .grid-2, .grid-prod-add { grid-template-columns:1fr; } .switcher { display:none; } }
  </style>
</head>
<body>
  <header class="topbar">
    <div class="topbar-inner">
      <a href="/" class="brand"><span class="mark">K</span><span>${t.nav.brand}</span></a>
      <nav class="switcher">
        <a href="https://keys.aiptv.io/console" class="sw-link active">${t.nav.keys}</a>
        <a href="https://agents.aiptv.io/console" class="sw-link">${t.nav.agents}</a>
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
        <a href="https://keys.aiptv.io/" class="btn btn-secondary btn-sm">${t.auth.backLanding}</a>
      </div>
      <div id="auth-err" style="color:#f87171;font-size:13px;margin-top:12px;min-height:18px;"></div>
      <div style="margin-top:10px;padding:10px 12px;border-radius:9px;background:rgba(59,130,246,0.08);border:1px solid rgba(59,130,246,0.28);font-size:12.5px;color:#cbd5e1;">
        ${lang === "zh" ? '💡 <b>免账号密码登录：</b>只需粘贴开通邮件里的 <code>uli_live_...</code> 密钥即可，无需账密。<a href="/guide?lang=zh" style="color:#60a5fa;text-decoration:underline;margin-left:6px;">3 分钟指引</a> · <a href="https://t.me/UniLicInfbot" target="_blank" rel="noopener" style="color:#34d399;text-decoration:underline;">TG 自助机器人</a>' : '💡 <b>Passwordless Login:</b> Paste your <code>uli_live_...</code> key from your welcome email — no username/password needed. <a href="/guide?lang=en" style="color:#60a5fa;text-decoration:underline;margin-left:4px;">3-Min Guide</a> · <a href="https://t.me/UniLicInfbot" target="_blank" rel="noopener" style="color:#34d399;text-decoration:underline;">TG Bot</a>'}
      </div>

      <div style="border-top:1px solid var(--border);margin-top:18px;padding-top:16px;" id="trial">
        <div id="founding-title" style="font-size:12.5px;font-weight:700;color:#34d399;margin-bottom:6px;">${t.auth.trialTitle}</div>
        <p id="founding-sub" style="margin:0 0 10px;font-size:12.5px;color:var(--muted);">${t.auth.trialSub}</p>
        <div class="grid-fields-2" style="margin-bottom:10px;">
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
        <div class="kpi"><div class="kpi-label">${t.kpi.products}</div><div class="kpi-val" id="k-prods">0</div></div>
        <div class="kpi"><div class="kpi-label">${t.kpi.licenses}</div><div class="kpi-val" id="k-ents" style="color:#34d399;">0</div></div>
        <div class="kpi"><div class="kpi-label">${t.kpi.devices}</div><div class="kpi-val" id="k-acts" style="color:#60a5fa;">0</div></div>
        <div class="kpi"><div class="kpi-label">${t.kpi.providers}</div><div class="kpi-val" id="k-provs">0</div></div>
      </div>

      <div id="qs-card" class="card" style="border-color:rgba(59,130,246,0.34);background:linear-gradient(180deg,rgba(14,21,38,0.96),rgba(10,15,29,0.96));">
        <div class="sec-head" style="margin-bottom:8px;">
          <h3>${lang === "zh" ? "🚀 新手 3 步快速上手（授权台）" : "🚀 3-Step Quickstart (Keys)"}</h3>
          <div style="display:flex;gap:8px;align-items:center;">
            <a href="/guide#keys" class="btn btn-secondary btn-sm">${lang === "zh" ? "完整指引" : "Full Guide"}</a>
            <button type="button" id="btn-qs-copy" class="btn btn-green btn-sm">${lang === "zh" ? "复制验签 cURL" : "Copy Verify cURL"}</button>
            <button type="button" id="btn-qs-toggle" class="btn btn-secondary btn-sm">${lang === "zh" ? "收起" : "Hide"}</button>
          </div>
        </div>
        <div id="qs-body" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;font-size:12.5px;color:#cbd5e1;">
          <div class="row-card" style="margin:0;"><span id="qs-s1">⬜</span> ${lang === "zh" ? "<b>1. 创建软件产品</b>（已自动建好 Starter）" : "<b>1. Create a Product</b> (Starter ready)"}</div>
          <div class="row-card" style="margin:0;"><span id="qs-s2">⬜</span> ${lang === "zh" ? "<b>2. 签发首张许可证</b>（右侧填邮箱点签发）" : "<b>2. Mint First License</b> (enter email right)"}</div>
          <div class="row-card" style="margin:0;"><span id="qs-s3">⬜</span> ${lang === "zh" ? "<b>3. 客户端激活校验</b>（点右上角复制 cURL）" : "<b>3. Activate in App</b> (copy cURL above)"}</div>
        </div>
      </div>

      <div id="mint-reveal" class="banner-ok hidden">
        <div class="sec-head" style="margin-bottom:6px;">
          <strong>${t.reveal.title}</strong>
          <button type="button" id="btn-hide-reveal" class="btn btn-secondary btn-sm">${t.reveal.dismiss}</button>
        </div>
        <pre id="mint-reveal-text"></pre>
        <div style="margin-top:8px;">
          <button type="button" id="btn-copy-mint" class="btn btn-green btn-sm">${t.reveal.copyKey}</button>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="sec-head"><h3>${t.infra.title}</h3></div>
          <div class="row-top" style="margin-bottom:10px;">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:13px;color:var(--muted);">
              <span>${t.infra.tenantLabel}:</span>
              <code id="t-id">--</code>
              <button type="button" id="btn-copy-tid" class="btn btn-secondary btn-sm">${t.infra.copyTenant}</button>
            </div>
            <div style="font-size:12.5px;color:var(--muted);">${t.infra.planLabel}: <span id="t-plan" class="badge badge-ok">--</span></div>
          </div>

          <div class="field" style="margin-bottom:12px;">
            <label>${t.infra.pubKeyLabel}</label>
            <div class="copy-box">
              <code id="t-pubkey">--</code>
              <button type="button" id="btn-copy-pub" class="btn btn-secondary btn-sm">${t.infra.copyPubKey}</button>
            </div>
          </div>

          <div class="field" style="margin-bottom:12px;">
            <label>${t.infra.webhookLabel}</label>
            <div class="copy-box">
              <code id="t-whurl">--</code>
              <button type="button" id="btn-copy-wh" class="btn btn-secondary btn-sm">${t.infra.copyWebhook}</button>
            </div>
          </div>

          <div class="form-row">
            <input type="password" id="wh-secret" placeholder="${t.infra.whPlaceholder}" style="flex:1;min-width:180px;" />
            <button type="button" id="btn-save-wh" class="btn btn-primary">${t.infra.bindBtn}</button>
          </div>
          <div id="prov-badges" class="row-meta" style="margin-top:10px;"></div>
        </div>

        <div class="card">
          <div class="sec-head"><h3>${t.mint.title}</h3></div>
          <div style="display:flex;flex-direction:column;gap:10px;">
            <div class="grid-fields-2">
              <div class="field">
                <label for="mint-prod">${t.mint.productLabel}</label>
                <select id="mint-prod"></select>
              </div>
              <div class="field">
                <label for="mint-email">${t.mint.emailLabel}</label>
                <input type="email" id="mint-email" placeholder="${t.mint.emailPh}" />
              </div>
            </div>
            <div class="grid-fields-2">
              <div class="field">
                <label for="mint-seats">${t.mint.seatsLabel}</label>
                <input type="number" id="mint-seats" value="2" min="1" />
              </div>
              <div class="field">
                <label for="mint-days">${t.mint.daysLabel}</label>
                <input type="number" id="mint-days" value="365" min="0" />
              </div>
            </div>
            <div class="row-top">
              <label style="font-size:12.5px;color:#cbd5e1;display:inline-flex;align-items:center;gap:6px;cursor:pointer;">
                <input type="checkbox" id="mint-send-email" /> ${t.mint.emailBuyer}
              </label>
              <button type="button" id="btn-mint" class="btn btn-green">${t.mint.issueBtn}</button>
            </div>
          </div>

          <div style="border-top:1px solid var(--border);margin-top:16px;padding-top:14px;">
            <div style="font-size:12.5px;font-weight:700;color:#93c5fd;margin-bottom:10px;">${t.mint.createProdTitle}</div>
            <div class="grid-prod-add">
              <div class="field">
                <label for="prod-name">${t.mint.prodNameLabel}</label>
                <input type="text" id="prod-name" placeholder="${t.mint.prodNamePh}" />
              </div>
              <div class="field">
                <label for="prod-seats">${t.mint.prodSeatsLabel}</label>
                <input type="number" id="prod-seats" value="2" min="1" />
              </div>
              <div class="field">
                <label for="prod-days">${t.mint.prodDaysLabel}</label>
                <input type="number" id="prod-days" value="365" min="0" />
              </div>
              <button type="button" id="btn-add-prod" class="btn btn-secondary">${t.mint.addProdBtn}</button>
            </div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="tabs-bar">
          <button type="button" class="tab-btn active" data-tab="licenses">${t.tabs.licenses} <span class="tab-cnt" id="cnt-ents">0</span></button>
          <button type="button" class="tab-btn" data-tab="activations">${t.tabs.activations} <span class="tab-cnt" id="cnt-acts">0</span></button>
          <button type="button" class="tab-btn" data-tab="products">${t.tabs.products} <span class="tab-cnt" id="cnt-prods">0</span></button>
          <button type="button" class="tab-btn" data-tab="deliveries">${t.tabs.deliveries} <span class="tab-cnt" id="cnt-dlvs">0</span></button>
        </div>

        <div id="pane-licenses">
          <div class="toolbar">
            <input type="search" id="lic-search" class="search-box" placeholder="${t.searchPh}" />
            <select id="lic-status" class="filter-sel">
              <option value="">${t.allStatus}</option>
              <option value="active">${t.statusActive}</option>
              <option value="revoked">${t.statusRevoked}</option>
            </select>
          </div>
          <div id="ent-list"></div>
        </div>

        <div id="pane-activations" class="hidden">
          <div id="act-list"></div>
        </div>

        <div id="pane-products" class="hidden">
          <div id="prod-list"></div>
        </div>

        <div id="pane-deliveries" class="hidden">
          <div id="dlv-list"></div>
        </div>
      </div>
    </div>
  </main>
  <div id="toast" class="toast"></div>

  ${renderSsrLangRuntime(lang, {
    ...t.js,
    providersBound: t.infra.providersBound,
    noProvider: t.infra.noProvider,
  })}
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

    var STORE = "aiptv_keys_api_key";
    var st = { apiKey: "", data: null, lastKey: "", tab: "licenses", search: "", status: "" };

    function esc(v) {
      return String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    }
    function toast(msg) {
      var el = document.getElementById("toast");
      el.textContent = msg; el.style.display = "block";
      clearTimeout(el._t); el._t = setTimeout(function () { el.style.display = "none"; }, 3200);
    }
    function copyText(txt, label) { navigator.clipboard.writeText(txt).then(function () { toast(label || T.copied); }); }
    function fmtDate(ts) { return ts ? new Date(Number(ts) * 1000).toISOString().slice(0, 10) : T.lifetime; }
    function fmtTime(val) {
      if (!val) return "-";
      var n = Number(val);
      var d = isNaN(n) ? new Date(val) : new Date(n < 1e12 ? n * 1000 : n);
      return isNaN(d.getTime()) ? String(val) : d.toISOString().slice(0, 16).replace("T", " ");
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
      ["licenses", "activations", "products", "deliveries"].forEach(function (name) {
        document.getElementById("pane-" + name).classList.toggle("hidden", name !== tab);
      });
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
          .replace("{lu}", d.usage.keys_entitlements).replace("{ll}", d.limits.keys_entitlements)
          .replace("{pu}", d.usage.keys_products).replace("{pl}", d.limits.keys_products)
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
      var r = await api("/v1/prod/keys/overview", "GET");
      if (!r.ok) {
        document.getElementById("auth-err").textContent = T.authFail + " (" + r.status + "): " + (r.data.error || T.invalidKey);
        return;
      }
      localStorage.setItem(STORE, st.apiKey); setSsoKey(st.apiKey);
      st.data = r.data;
      document.getElementById("auth-view").classList.add("hidden");
      document.getElementById("app-view").classList.remove("hidden");
      document.getElementById("btn-refresh").classList.remove("hidden");
      document.getElementById("btn-logout").classList.remove("hidden");
      render();
      await loadQuotaBar();
    }

    async function refresh() {
      var r = await api("/v1/prod/keys/overview", "GET");
      if (r.ok) { st.data = r.data; render(); await loadQuotaBar(); }
    }

    function renderLicenses() {
      var ents = (st.data && st.data.entitlements) || [];
      var q = st.search.trim().toLowerCase();
      var list = ents.filter(function (e) {
        if (st.status && e.status !== st.status) return false;
        if (q) {
          var hay = (String(e.license_key || "") + " " + String(e.customer_email || "") + " " + String(e.id || "")).toLowerCase();
          if (hay.indexOf(q) === -1) return false;
        }
        return true;
      });
      var eEl = document.getElementById("ent-list");
      if (!list.length) {
        eEl.innerHTML = '<div style="color:var(--muted);font-size:13px;">' + esc(T.noLicenses) + '</div>';
        return;
      }
      var html = "";
      for (var k = 0; k < list.length; k++) {
        var e = list[k];
        var cls = e.status === "active" ? "badge-ok" : "badge-err";
        var nextSt = e.status === "active" ? "revoked" : "active";
        html += '<div class="row-card"><div class="row-top"><div><code>' + esc(e.license_key) + '</code> <strong>' + esc(e.customer_email || "-") + '</strong></div>'
          + '<span class="badge ' + cls + '">' + esc(e.status) + '</span></div>'
          + '<div class="row-meta">' + esc(T.seatsLabel) + ': ' + esc(e.active_activations_count) + ' / ' + esc(e.max_activations)
          + ' · ' + esc(T.sourceLabel) + ': ' + esc(e.source_provider || "manual")
          + ' · ' + esc(T.expiresLabel) + ': ' + esc(fmtDate(e.expires_at)) + '</div>'
          + '<div class="row-actions">'
          + '<button type="button" class="btn btn-secondary btn-sm" data-act="copy-key" data-val="' + esc(e.license_key) + '">' + esc(T.copyKeyBtn) + '</button>'
          + '<button type="button" class="btn ' + (nextSt === "revoked" ? "btn-danger" : "btn-green") + ' btn-sm" data-act="toggle-ent" data-id="' + esc(e.id) + '" data-key="' + esc(e.license_key) + '" data-next="' + nextSt + '">' + esc(nextSt === "revoked" ? T.revokeBtn : T.restoreBtn) + '</button>'
          + '</div></div>';
      }
      eEl.innerHTML = html;
    }

    function render() {
      var d = st.data;
      if (!d) return;
      var t = d.tenant;
      var prods = d.products || [], ents = d.entitlements || [], acts = d.activations || [], provs = d.providers || [], dlvs = d.deliveries || [];
      var activeEnts = 0, activeActs = 0;
      for (var i = 0; i < ents.length; i++) if (ents[i].status === "active") activeEnts++;
      for (var j = 0; j < acts.length; j++) if (acts[j].status === "active") activeActs++;

      document.getElementById("nav-tenant").textContent = t.name + " (" + String(t.plan || "free").toUpperCase() + ")";
      document.getElementById("k-prods").textContent = String(prods.length);
      document.getElementById("k-ents").textContent = String(activeEnts);
      document.getElementById("k-acts").textContent = String(activeActs);
      document.getElementById("k-provs").textContent = String(provs.length);
      document.getElementById("cnt-ents").textContent = String(ents.length);
      document.getElementById("cnt-acts").textContent = String(acts.length);
      document.getElementById("cnt-prods").textContent = String(prods.length);
      document.getElementById("cnt-dlvs").textContent = String(dlvs.length);

      document.getElementById("t-id").textContent = t.id;
      document.getElementById("t-plan").textContent = String(t.plan || "free").toUpperCase();
      document.getElementById("t-pubkey").textContent = t.signing_public_key || "--";
      document.getElementById("t-whurl").textContent = d.webhook_url || "--";

      var pb = document.getElementById("prov-badges");
      if (!provs.length) {
        pb.textContent = T.noProvider;
      } else {
        pb.innerHTML = esc(T.providersBound) + " " + provs.map(function (p) {
          return '<span class="badge badge-ok" style="margin-left:4px;">' + esc(p.provider) + '</span>';
        }).join("");
      }

      var sel = document.getElementById("mint-prod");
      var opts = '<option value="">' + esc(T.autoProd) + '</option>';
      for (var p = 0; p < prods.length; p++) {
        opts += '<option value="' + esc(prods[p].id) + '">' + esc(prods[p].name) + ' (' + esc(prods[p].max_activations) + ' ' + esc(T.seatsSuffix) + ')</option>';
      }
      sel.innerHTML = opts;

      renderLicenses();

      var aEl = document.getElementById("act-list");
      if (!acts.length) {
        aEl.innerHTML = '<div style="color:var(--muted);font-size:13px;">' + esc(T.noActivations) + '</div>';
      } else {
        aEl.innerHTML = acts.map(function (a) {
          var aCls = a.status === "active" ? "badge-ok" : "badge";
          return '<div class="row-card"><div class="row-top"><div><strong>' + esc(a.device_name || a.device_uuid) + '</strong> <code>' + esc(a.license_key || a.entitlement_id) + '</code></div>'
            + '<span class="badge ' + aCls + '">' + esc(a.status) + '</span></div>'
            + '<div class="row-meta">' + esc(T.uuidLabel) + ': <code>' + esc(a.device_uuid) + '</code> · ' + esc(T.ipLabel) + ': ' + esc(a.ip_address || "-") + ' · ' + esc(T.appLabel) + ': ' + esc(a.app_version || "-") + '</div>'
            + (a.status === "active" ? '<div class="row-actions"><button type="button" class="btn btn-danger btn-sm" data-act="revoke-act" data-id="' + esc(a.id) + '">' + esc(T.deactivateBtn) + '</button></div>' : '')
            + '</div>';
        }).join("");
      }

      var pEl = document.getElementById("prod-list");
      if (!prods.length) {
        pEl.innerHTML = '<div style="color:var(--muted);font-size:13px;">' + esc(T.noProducts) + '</div>';
      } else {
        pEl.innerHTML = prods.map(function (pr) {
          var vStr = Number(pr.default_validity_days) > 0 ? (pr.default_validity_days + " " + T.daysUnit) : T.lifetime;
          return '<div class="row-card"><div class="row-top"><div><strong>' + esc(pr.name) + '</strong> <code>' + esc(pr.id) + '</code></div>'
            + '<span class="badge badge-ok">' + esc(pr.max_activations) + ' ' + esc(T.seatsSuffix) + '</span></div>'
            + '<div class="row-meta">' + esc(T.daysLabel) + ': ' + esc(vStr) + ' · ' + esc(fmtTime(pr.created_at)) + '</div></div>';
        }).join("");
      }

      var dEl = document.getElementById("dlv-list");
      if (!dlvs.length) {
        dEl.innerHTML = '<div style="color:var(--muted);font-size:13px;">' + esc(T.noDeliveries) + '</div>';
      } else {
        dEl.innerHTML = dlvs.map(function (dl) {
          var dCls = dl.status === "sent" ? "badge-ok" : (dl.status === "failed" ? "badge-err" : "badge-warn");
          return '<div class="row-card"><div class="row-top"><div><code>' + esc(dl.channel) + '</code> <strong>' + esc(dl.recipient || "-") + '</strong></div>'
            + '<span class="badge ' + dCls + '">' + esc(dl.status) + '</span></div>'
            + '<div class="row-meta">' + esc(fmtTime(dl.sent_at)) + (dl.error_message ? ' · <span style="color:#fca5a5;">' + esc(dl.error_message) + '</span>' : '') + '</div></div>';
        }).join("");
      }
    }

    document.getElementById("btn-login").onclick = function () { connect(document.getElementById("key-input").value); };
    document.getElementById("key-input").addEventListener("keydown", function (e) { if (e.key === "Enter") connect(this.value); });
    document.getElementById("btn-refresh").onclick = refresh;
    document.getElementById("btn-logout").onclick = function () {
      localStorage.removeItem(STORE); clearSsoKey();
      st.apiKey = ""; st.data = null; st.lastKey = "";
      document.getElementById("auth-view").classList.remove("hidden");
      document.getElementById("app-view").classList.add("hidden");
      document.getElementById("btn-refresh").classList.add("hidden");
      document.getElementById("btn-logout").classList.add("hidden");
      document.getElementById("nav-tenant").textContent = "";
    };
    document.getElementById("btn-hide-reveal").onclick = function () { document.getElementById("mint-reveal").classList.add("hidden"); };
    document.getElementById("btn-copy-mint").onclick = function () { copyText(st.lastKey, T.copiedKey); };
    document.getElementById("btn-copy-tid").onclick = function () { copyText(document.getElementById("t-id").textContent, T.copiedTenant); };
    document.getElementById("btn-copy-pub").onclick = function () { copyText(document.getElementById("t-pubkey").textContent, T.copiedPub); };
    document.getElementById("btn-copy-wh").onclick = function () { copyText(document.getElementById("t-whurl").textContent, T.copiedWh); };
    document.getElementById("lic-search").addEventListener("input", function () { st.search = this.value; renderLicenses(); });
    document.getElementById("lic-status").addEventListener("change", function () { st.status = this.value; renderLicenses(); });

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
      st.lastKey = d.api_key;
      document.getElementById("key-input").value = d.api_key;
      await connect(d.api_key);
      document.getElementById("mint-reveal-text").textContent = (d.founding_seat ? ("FOUNDING #" + d.founding_seat + "/100 API KEY: ") : "FREE TRIAL API KEY: ") + d.api_key;
      document.getElementById("mint-reveal").classList.remove("hidden");
    };

    document.getElementById("btn-save-wh").onclick = async function () {
      var sec = document.getElementById("wh-secret").value.trim();
      if (!sec) return toast(T.enterWh);
      var r = await api("/v1/manage/providers", "POST", { provider: "stripe", webhook_secret: sec });
      if (!r.ok) return toast(T.errPrefix + (r.data.error || r.status));
      document.getElementById("wh-secret").value = "";
      toast(T.whBound);
      refresh();
    };

    document.getElementById("btn-add-prod").onclick = async function () {
      var name = document.getElementById("prod-name").value.trim();
      if (!name) return toast(T.prodNameReq);
      var r = await api("/v1/prod/keys/products", "POST", {
        name: name,
        max_activations: Number(document.getElementById("prod-seats").value) || 2,
        default_validity_days: Number(document.getElementById("prod-days").value) || 365
      });
      if (!r.ok) return toast(r.data.message || (T.errPrefix + (r.data.error || r.status)));
      document.getElementById("prod-name").value = "";
      toast(T.prodCreated + r.data.product_id);
      refresh();
    };

    document.getElementById("btn-mint").onclick = async function () {
      var email = document.getElementById("mint-email").value.trim();
      if (!email) return toast(T.buyerEmailReq);
      var r = await api("/v1/prod/keys/entitlements", "POST", {
        product_id: document.getElementById("mint-prod").value || undefined,
        customer_email: email,
        max_activations: Number(document.getElementById("mint-seats").value) || 2,
        validity_days: Number(document.getElementById("mint-days").value),
        send_email: document.getElementById("mint-send-email").checked
      });
      if (!r.ok) return toast(r.data.message || (T.errPrefix + (r.data.error || r.status)));
      st.lastKey = r.data.license_key;
      document.getElementById("mint-reveal-text").textContent = "License Key: " + r.data.license_key + " | Buyer: " + r.data.customer_email + " | Email Sent: " + Boolean(r.data.email_sent);
      document.getElementById("mint-reveal").classList.remove("hidden");
      document.getElementById("mint-email").value = "";
      toast(T.minted);
      refresh();
    };

    document.addEventListener("click", async function (e) {
      var tabBtn = e.target && e.target.closest ? e.target.closest("button[data-tab]") : null;
      if (tabBtn) { setTab(tabBtn.getAttribute("data-tab")); return; }
      var btn = e.target && e.target.closest ? e.target.closest("button[data-act]") : null;
      if (!btn) return;
      var act = btn.getAttribute("data-act");
      if (act === "copy-key") {
        copyText(btn.getAttribute("data-val") || "", T.copiedKey);
      } else if (act === "toggle-ent") {
        var next = btn.getAttribute("data-next");
        if (next === "revoked" && !confirm(T.confirmRevoke.replace("{key}", btn.getAttribute("data-key") || ""))) return;
        var r = await api("/v1/prod/keys/entitlements/" + encodeURIComponent(btn.getAttribute("data-id")) + "/status", "POST", { status: next });
        if (r.ok) { toast(T.statusUpdated); refresh(); }
      } else if (act === "revoke-act") {
        var r2 = await api("/v1/prod/keys/activations/" + encodeURIComponent(btn.getAttribute("data-id")) + "/revoke", "POST");
        if (r2.ok) { toast(T.deviceDeact); refresh(); }
      }
    });

        (function initQs() {
      var body = document.getElementById("qs-body");
      var btn = document.getElementById("btn-qs-toggle");
      if (localStorage.getItem("qs_keys_hide") === "1" && body) body.classList.add("hidden");
      if (btn && body) btn.onclick = function () {
        var hidden = body.classList.toggle("hidden");
        localStorage.setItem("qs_keys_hide", hidden ? "1" : "0");
      };
      var cBtn = document.getElementById("btn-qs-copy");
      if (cBtn) cBtn.onclick = function () {
        var k = (st.data && st.data.entitlements && st.data.entitlements[0] && st.data.entitlements[0].license_key) || "ULI-XXXX-XXXX-XXXX-XXXX";
        var payload = JSON.stringify({ license_key: k, device_uuid: "dev-001", device_name: "MyMac" });
        copyText("curl -X POST https://keys.aiptv.io/v1/licenses/activate -H 'Content-Type: application/json' -d '" + payload + "'", T.copied);
      };
      var _origRender = render;
      render = function () {
        _origRender();
        var d = st.data || {};
        var s1 = document.getElementById("qs-s1"), s2 = document.getElementById("qs-s2"), s3 = document.getElementById("qs-s3");
        if (s1) s1.textContent = (d.products && d.products.length) ? "✅" : "⬜";
        if (s2) s2.textContent = (d.entitlements && d.entitlements.length) ? "✅" : "⬜";
        if (s3) s3.textContent = (d.activations && d.activations.length) ? "✅" : "⬜";
      };
    })();
loadFoundingBadge();
    var saved = getSsoKey() || localStorage.getItem(STORE);
    if (saved) { document.getElementById("key-input").value = saved; connect(saved); }
  </script>
</body>
</html>`;
}
