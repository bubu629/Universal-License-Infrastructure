import { STRIPE_ENTERPRISE_URL, STRIPE_PRO_URL } from "./plans";
import { MACHUB_CONSOLE_COPY } from "./copy/machub_console";
import { type Lang, renderLangToggleButton, renderSsrLangRuntime } from "./i18n_ssr";

export function renderMacHubConsolePage(lang: Lang = "en", isPlatform: boolean = false): string {
  const t = MACHUB_CONSOLE_COPY[lang] || MACHUB_CONSOLE_COPY.en;
  const htmlLang = lang === "zh" ? "zh-CN" : "en";
  const pageTitle = isPlatform ? t.meta.titlePlatform : t.meta.titleAiptv;
  const trialSub = isPlatform ? t.auth.trialSubPlatform : t.auth.trialSubAiptv;
  const navSwitcher = isPlatform
    ? `<nav class="switcher">
        <a href="https://machub.co/" class="sw-link">${t.nav.mainSite}</a>
        <a href="https://platform.machub.co/console" class="sw-link active">${t.nav.machub}</a>
      </nav>`
    : `<nav class="switcher">
        <a href="https://keys.aiptv.io/console" class="sw-link">${t.nav.keys}</a>
        <a href="https://agents.aiptv.io/console" class="sw-link">${t.nav.agents}</a>
        <a href="https://machub.aiptv.io/console" class="sw-link active">${t.nav.machub}</a>
      </nav>`;

  return `<!doctype html>
<html lang="${htmlLang}" data-ssr-i18n="1">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${pageTitle}</title>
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
    .sw-link.active { color:#fff; background:rgba(59,130,246,0.2); border-color:rgba(59,130,246,0.5); }
    .top-actions { display:flex; align-items:center; gap:8px; flex-shrink:0; }
    .lang-btn { padding:6px 11px; border-radius:8px; border:1px solid rgba(148,163,184,0.34); background:rgba(15,23,42,0.88); color:#f8fafc; font-size:12.5px; font-weight:700; cursor:pointer; line-height:1.2; white-space:nowrap; }
    .lang-btn:hover { border-color:rgba(148,163,184,0.6); }

    .wrap { max-width:1260px; margin:0 auto; padding:22px 20px 108px; }
    .btn { display:inline-flex; align-items:center; justify-content:center; gap:6px; padding:8px 13px; border-radius:8px; font-weight:600; font-size:12.5px; border:1px solid transparent; cursor:pointer; white-space:nowrap; transition:opacity .15s,background .15s; }
    .btn:disabled { opacity:0.38; cursor:not-allowed; }
    .btn-sm { padding:5px 10px; font-size:12px; border-radius:7px; }
    .btn-primary { background:var(--accent); color:#fff; }
    .btn-secondary { background:var(--surface-2); color:var(--text); border-color:rgba(148,163,184,0.28); }
    .btn-secondary:hover:not(:disabled) { background:#1e2b4a; }
    .btn-green { background:rgba(16,185,129,0.15); color:#6ee7b7; border-color:rgba(16,185,129,0.4); }
    .btn-green:hover:not(:disabled) { background:rgba(16,185,129,0.24); }
    .btn-amber { background:rgba(245,158,11,0.15); color:#fcd34d; border-color:rgba(245,158,11,0.4); }
    .btn-danger { background:rgba(239,68,68,0.14); color:#fca5a5; border-color:rgba(239,68,68,0.4); }

    input, select { background:#090e1b; border:1px solid rgba(148,163,184,0.28); color:var(--text); border-radius:8px; padding:8px 11px; font-size:13px; font-family:inherit; width:100%; }
    input[type="checkbox"] { width:auto; padding:0; accent-color:var(--accent); }
    input:focus, select:focus { outline:none; border-color:var(--accent); }
    .field { display:flex; flex-direction:column; gap:4px; }
    .field label { font-size:11.5px; color:var(--muted); font-weight:600; }

    .card { background:var(--surface); border:1px solid var(--border); border-radius:14px; padding:18px; }
    .auth-box { max-width:580px; margin:48px auto; padding:28px; }
    .auth-box h1 { margin:0 0 8px; font-size:23px; }
    .auth-box p { margin:0 0 18px; color:var(--muted); font-size:14px; }
    .kpi-grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:14px; margin-bottom:18px; }
    .kpi { background:var(--surface); border:1px solid var(--border); border-radius:12px; padding:15px 16px; }
    .kpi-label { font-size:12px; color:var(--muted); font-weight:600; }
    .kpi-val { font-size:26px; font-weight:800; margin-top:4px; line-height:1.15; }

    .layout { display:grid; grid-template-columns:288px minmax(0,1fr); gap:18px; align-items:start; }
    .cluster-item { padding:11px 12px; border-radius:10px; border:1px solid var(--border); background:#0a0f1d; margin-bottom:8px; cursor:pointer; transition:border-color .15s,background .15s; }
    .cluster-item:hover { border-color:rgba(148,163,184,0.36); }
    .cluster-item.active { border-color:var(--accent); background:rgba(59,130,246,0.12); }

    .badge { display:inline-flex; align-items:center; padding:2px 8px; border-radius:99px; font-size:11px; font-weight:700; text-transform:uppercase; background:rgba(148,163,184,0.16); color:var(--muted); }
    .badge-ok { background:rgba(16,185,129,0.16); color:#34d399; }
    .badge-warn { background:rgba(245,158,11,0.16); color:#fbbf24; }
    .badge-err { background:rgba(239,68,68,0.16); color:#f87171; }
    .sec-head { display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; margin-bottom:12px; }
    .sec-head h2, .sec-head h3 { margin:0; font-size:15.5px; }
    .form-row { display:flex; flex-wrap:wrap; gap:8px; align-items:center; }
    .grid-fields-2 { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10px; }
    .grid-wrk-form { display:grid; grid-template-columns:1.3fr 1.1fr 0.7fr 0.7fr 1.2fr auto; gap:8px; align-items:end; }
    .grid-ctrl-form { display:grid; grid-template-columns:1.2fr 1.1fr 0.7fr 1.2fr auto; gap:8px; align-items:end; }

    .boot-box { margin-top:14px; padding:14px; border-radius:12px; border:1px solid rgba(59,130,246,0.35); background:rgba(15,23,42,0.85); }
    .boot-controls { display:flex; gap:8px; flex-wrap:wrap; align-items:center; margin-top:10px; }
    .boot-controls input { flex:1; min-width:180px; max-width:260px; padding:6px 10px; background:#020617; font-size:12.5px; }
    .boot-hint { margin-top:8px; font-size:12px; color:#93c5fd; }

    .row-card { background:#0a0f1d; border:1px solid var(--border); border-radius:10px; padding:12px 14px; margin-bottom:10px; }
    .row-card:last-child { margin-bottom:0; }
    .row-top { display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; }
    .row-meta { font-size:12.5px; color:var(--muted); margin-top:5px; word-break:break-word; }
    .row-actions { display:flex; flex-wrap:wrap; gap:6px; margin-top:10px; }
    .banner { border-radius:12px; padding:14px 16px; margin-bottom:16px; border:1px solid rgba(245,158,11,0.4); background:rgba(245,158,11,0.1); font-size:13px; }
    .banner-ok { border-color:rgba(16,185,129,0.4); background:rgba(16,185,129,0.09); }
    .banner-err { border-color:rgba(239,68,68,0.45); background:rgba(239,68,68,0.1); }
    pre { margin:8px 0 0; background:#060a14; border:1px solid var(--border); border-radius:8px; padding:10px 12px; font-family:ui-monospace,SFMono-Regular,Menlo,monospace; font-size:12px; color:#cbd5e1; white-space:pre-wrap; word-break:break-all; }
    .toast { position:fixed; bottom:24px; left:24px; z-index:40; padding:10px 16px; border-radius:10px; background:#0f172a; border:1px solid rgba(59,130,246,0.55); color:#f8fafc; font-size:13px; box-shadow:0 12px 30px rgba(0,0,0,0.45); display:none; }
    .hidden { display:none !important; }
    @media (max-width:980px) {
      .kpi-grid { grid-template-columns:repeat(2,1fr); }
      .layout, .grid-wrk-form, .grid-ctrl-form { grid-template-columns:1fr; }
      .switcher { display:none; }
    }
  </style>
</head>
<body>
  <header class="topbar">
    <div class="topbar-inner">
      <a href="/" class="brand"><span class="mark">M</span><span>${t.nav.brand}</span></a>
      ${navSwitcher}
      <div class="top-actions">
        <span id="nav-tenant" style="font-size:12px;color:var(--muted);"></span>
        <label id="nav-auto-wrap" class="hidden" style="font-size:12px;color:var(--muted);display:inline-flex;align-items:center;gap:5px;cursor:pointer;white-space:nowrap;">
          <input type="checkbox" id="auto-refresh" checked /> ${t.nav.autoRefresh}
        </label>
        <button type="button" id="btn-refresh" class="btn btn-secondary btn-sm hidden">${t.nav.refresh}</button>
        <button type="button" id="btn-logout" class="btn btn-danger btn-sm hidden">${t.nav.signOut}</button>
        <a href="/guide" class="btn btn-secondary btn-sm">${lang === "zh" ? "上手指引" : "Guide"}</a>
           <a href="/" class="btn btn-secondary btn-sm">${t.nav.landing}</a>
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
        <button type="button" id="btn-sandbox" class="btn btn-secondary btn-sm">${t.auth.sandboxBtn}</button>
      </div>
      <div id="auth-err" style="color:#f87171;font-size:13px;margin-top:12px;min-height:18px;"></div>
         <div style="margin-top:10px;padding:10px 12px;border-radius:9px;background:rgba(59,130,246,0.08);border:1px solid rgba(59,130,246,0.28);font-size:12.5px;color:#cbd5e1;">
           ${lang === "zh" ? ('💡 <b>免账号密码登录：</b>粘贴开通邮件里的 <code>uli_live_...</code> 密钥即可进入。<a href="/guide?lang=zh#machub" style="color:#60a5fa;text-decoration:underline;margin-left:6px;">3 分钟装机指引</a>' + (isPlatform ? "" : ' · <a href="https://t.me/UniLicInfbot" target="_blank" rel="noopener" style="color:#34d399;text-decoration:underline;">TG 自助机器人</a>')) : ('💡 <b>Passwordless Login:</b> Paste your <code>uli_live_...</code> API key — no username/password needed. <a href="/guide?lang=en#machub" style="color:#60a5fa;text-decoration:underline;margin-left:4px;">3-Min Setup Guide</a>' + (isPlatform ? "" : ' · <a href="https://t.me/UniLicInfbot" target="_blank" rel="noopener" style="color:#34d399;text-decoration:underline;">TG Bot</a>'))}
         </div>

      <div style="border-top:1px solid var(--border);margin-top:18px;padding-top:16px;" id="trial">
        <div id="founding-title" style="font-size:12.5px;font-weight:700;color:#34d399;margin-bottom:6px;">${t.auth.trialTitle}</div>
        <p id="founding-sub" style="margin:0 0 10px;font-size:12.5px;color:var(--muted);">${trialSub}</p>
        <div class="grid-fields-2" style="margin-bottom:10px;">
          <input type="text" id="tr-name" placeholder="${t.auth.namePh}" />
          <input type="email" id="tr-email" placeholder="${t.auth.emailPh}" />
        </div>
        <button type="button" id="btn-trial" class="btn btn-green" style="width:100%;">${t.auth.trialBtn}</button>
        <div id="tr-msg" style="font-size:12.5px;margin-top:8px;min-height:18px;"></div>
      </div>
    </div>

    <div id="app-view" class="hidden">
      <div id="mh-quota-bar" class="banner banner-ok hidden" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
        <span id="mh-quota-text"></span>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <a id="mh-up-pro" href="${STRIPE_PRO_URL}" target="_blank" rel="noopener" class="btn btn-primary btn-sm hidden">${t.quota.upgradePro}</a>
          <a id="mh-up-ent" href="${STRIPE_ENTERPRISE_URL}" target="_blank" rel="noopener" class="btn btn-amber btn-sm hidden">${t.quota.upgradeEnt}</a>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi"><div class="kpi-label">${t.kpi.clusters}</div><div class="kpi-val" id="kpi-clusters">0</div></div>
        <div class="kpi"><div class="kpi-label">${t.kpi.ctrlOnline}</div><div class="kpi-val" id="kpi-ctrl" style="color:#34d399;">0</div></div>
        <div class="kpi"><div class="kpi-label">${t.kpi.workers}</div><div class="kpi-val" id="kpi-workers">0</div></div>
        <div class="kpi"><div class="kpi-label">${t.kpi.leases}</div><div class="kpi-val" id="kpi-leases" style="color:#60a5fa;">0</div></div>
      </div>

      <div id="qs-card" class="card" style="margin-bottom:16px;border-color:rgba(59,130,246,0.34);background:linear-gradient(180deg,rgba(14,21,38,0.96),rgba(10,15,29,0.96));">
           <div class="sec-head" style="margin-bottom:8px;">
             <h3>${lang === "zh" ? "🚀 新手 3 步快速上线 Mac mini 机群" : "🚀 3-Step Quickstart (Mac mini Fleet)"}</h3>
             <div style="display:flex;gap:8px;align-items:center;">
               <a href="/guide#machub" class="btn btn-secondary btn-sm">${lang === "zh" ? "完整指引" : "Full Guide"}</a>
               <button type="button" id="btn-qs-toggle" class="btn btn-secondary btn-sm">${lang === "zh" ? "收起" : "Hide"}</button>
             </div>
           </div>
           <div id="qs-body" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;font-size:12.5px;color:#cbd5e1;">
             <div class="row-card" style="margin:0;"><span id="qs-s1">⬜</span> ${lang === "zh" ? "<b>1. 选择或新建机柜</b>（左侧边栏）" : "<b>1. Select or Create Rack</b> (left sidebar)"}</div>
             <div class="row-card" style="margin:0;"><span id="qs-s2">⬜</span> ${lang === "zh" ? "<b>2. 一键安装控制主机</b>（粘贴到 Mac 终端）" : "<b>2. 1-Click Install Control Host</b> (Terminal)"}</div>
             <div class="row-card" style="margin:0;"><span id="qs-s3">⬜</span> ${lang === "zh" ? "<b>3. 装工作机并分配租约</b>（生成交付门户）" : "<b>3. Add Workers & Lease</b> (delivery portal)"}</div>
           </div>
         </div>

      <div id="token-reveal" class="banner banner-ok hidden">
        <div class="sec-head" style="margin-bottom:6px;">
          <strong>${t.reveal.title}</strong>
          <button type="button" id="btn-hide-reveal" class="btn btn-secondary btn-sm">${t.reveal.dismiss}</button>
        </div>
        <pre id="token-cmd"></pre>
        <div style="margin-top:8px;">
          <button type="button" id="btn-copy-reveal" class="btn btn-green btn-sm">${t.reveal.copyCmd}</button>
        </div>
      </div>

      <div class="layout">
        <aside class="card">
          <div class="sec-head"><h3>${t.sidebar.title}</h3></div>
          <div id="cluster-list" style="margin-bottom:14px;"></div>
          <div style="border-top:1px solid var(--border);padding-top:12px;">
            <div style="font-size:12px;font-weight:700;color:#93c5fd;margin-bottom:10px;">${t.sidebar.newClusterTitle}</div>
            <div style="display:flex;flex-direction:column;gap:8px;">
              <div class="field">
                <label for="new-cls-name">${t.sidebar.nameLabel}</label>
                <input type="text" id="new-cls-name" placeholder="${t.sidebar.namePh}" />
              </div>
              <div class="field">
                <label for="new-cls-region">${t.sidebar.regionLabel}</label>
                <input type="text" id="new-cls-region" value="ca-east-sudbury" placeholder="${t.sidebar.regionPh}" />
              </div>
              <button type="button" id="btn-create-cls" class="btn btn-primary btn-sm" style="margin-top:2px;">${t.sidebar.createBtn}</button>
            </div>
          </div>
        </aside>

        <section style="display:flex;flex-direction:column;gap:16px;">
          <div class="card" id="ctrl-panel">
            <div class="sec-head">
              <h2 id="selected-cls-title">${t.js.clsTitleEmpty}</h2>
              <span id="selected-cls-badge" class="badge">--</span>
            </div>
            <div id="ctrl-body" style="color:var(--muted);font-size:13.5px;">${t.js.clsDescEmpty}</div>

            <div id="mh-boot-panel" class="boot-box">
              <div style="font-size:13.5px;font-weight:700;color:#e2e8f0;">${t.boot.title}</div>
              <div style="font-size:12px;color:var(--muted);margin-top:2px;">${t.boot.desc}</div>
              <div class="boot-controls">
                <input id="mh-boot-label" type="text" placeholder="${t.boot.labelPh}" />
                <button type="button" id="btn-boot-ctrl" class="btn btn-primary btn-sm" disabled>${t.boot.installCtrl}</button>
                <button type="button" id="btn-boot-wrk" class="btn btn-green btn-sm" disabled>${t.boot.installWrk}</button>
              </div>
              <div id="mh-boot-hint" class="boot-hint">${t.js.bootHintNoCluster}</div>
              <div id="mh-boot-out" class="hidden" style="margin-top:12px;padding-top:12px;border-top:1px solid var(--border);">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
                  <span id="mh-boot-status" style="font-size:12px;color:#34d399;font-weight:600;"></span>
                  <div style="display:flex;gap:6px;flex-wrap:wrap;">
                    <button type="button" id="btn-copy-boot" class="btn btn-green btn-sm">${t.boot.copyInstall}</button>
                    <button type="button" id="btn-copy-uninst" class="btn btn-secondary btn-sm">${t.boot.copyUninstall}</button>
                    <button type="button" id="btn-hide-boot" class="btn btn-secondary btn-sm">${t.boot.hide}</button>
                  </div>
                </div>
                <pre id="mh-boot-cmd" style="color:#93c5fd;"></pre>
                <div id="mh-boot-uninst" class="hidden"></div>
                <div style="margin-top:8px;font-size:11.5px;color:var(--muted);line-height:1.5;">${t.boot.stepsHtml}</div>
              </div>
            </div>
          </div>

          <div class="card" id="workers-panel">
            <div class="sec-head">
              <h3>${t.workers.title}</h3>
              <button type="button" id="btn-toggle-wrk" class="btn btn-primary btn-sm" disabled>${t.workers.addBtn}</button>
            </div>
            <div id="worker-form" class="row-card hidden" style="margin-bottom:12px;border-color:rgba(59,130,246,0.4);">
              <div style="font-size:12px;font-weight:700;color:#93c5fd;margin-bottom:10px;">${t.workers.formTitle}</div>
              <div class="grid-wrk-form">
                <div class="field">
                  <label for="wrk-host">${t.workers.hostLabel}</label>
                  <input type="text" id="wrk-host" placeholder="${t.workers.hostPh}" />
                </div>
                <div class="field">
                  <label for="wrk-chip">${t.workers.chipLabel}</label>
                  <input type="text" id="wrk-chip" value="Apple M4" placeholder="${t.workers.chipPh}" />
                </div>
                <div class="field">
                  <label for="wrk-ram">${t.workers.ramLabel}</label>
                  <input type="number" id="wrk-ram" value="16" min="8" />
                </div>
                <div class="field">
                  <label for="wrk-disk">${t.workers.diskLabel}</label>
                  <input type="number" id="wrk-disk" value="512" min="128" />
                </div>
                <div class="field">
                  <label for="wrk-ip">${t.workers.ipLabel}</label>
                  <input type="text" id="wrk-ip" placeholder="${t.workers.ipPh}" />
                </div>
                <button type="button" id="btn-add-wrk" class="btn btn-green btn-sm">${t.workers.submitBtn}</button>
              </div>
            </div>
            <div id="worker-list" style="color:var(--muted);font-size:13.5px;">${t.workers.empty}</div>
          </div>

          <div class="card">
            <div class="sec-head"><h3>${t.leases.title}</h3></div>
            <div id="lease-list" style="color:var(--muted);font-size:13.5px;">${t.leases.empty}</div>
          </div>

          <div class="card">
            <div class="sec-head"><h3>${t.cmds.title}</h3></div>
            <div id="cmd-list" style="color:var(--muted);font-size:13.5px;">${t.cmds.empty}</div>
          </div>
        </section>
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

    var KEY_STORE = "machub_console_api_key";
    var state = { apiKey: "", tenant: null, clusters: [], selectedClusterId: "", fleet: null, timer: null };
    var mhBootWatch = { timer: null, baseCount: 0, baseCtrlOnline: false, role: "" };

    function esc(v) {
      return String(v == null ? "" : v)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    }
    function showToast(msg) {
      var el = document.getElementById("toast");
      el.textContent = msg; el.style.display = "block";
      clearTimeout(el._t); el._t = setTimeout(function () { el.style.display = "none"; }, 3200);
    }
    function copyText(text, label) {
      navigator.clipboard.writeText(text).then(function () {
        showToast(label || T.copied);
      }).catch(function () {
        showToast(T.copyFail);
      });
    }
    function fmtAgo(ts) {
      if (!ts) return T.never;
      var diff = Math.max(0, Math.floor(Date.now() / 1000) - Number(ts));
      if (diff < 60) return T.sAgo.replace("{n}", String(diff));
      if (diff < 3600) return T.mAgo.replace("{n}", String(Math.floor(diff / 60)));
      return T.hAgo.replace("{n}", String(Math.floor(diff / 3600)));
    }
    function fmtDate(ts) {
      return ts ? new Date(Number(ts) * 1000).toISOString().slice(0, 10) : "--";
    }

    function updateBootButtons(hasCluster, hasControl) {
      var bCtrl = document.getElementById("btn-boot-ctrl");
      var bWrk = document.getElementById("btn-boot-wrk");
      var hint = document.getElementById("mh-boot-hint");
      bCtrl.disabled = !hasCluster;
      bWrk.disabled = !(hasCluster && hasControl);
      if (!hasCluster) {
        hint.textContent = T.bootHintNoCluster;
        hint.style.color = "#93c5fd";
      } else if (!hasControl) {
        hint.textContent = T.bootHintNeedCtrl;
        hint.style.color = "#fbbf24";
      } else {
        hint.textContent = T.bootHintReady;
        hint.style.color = "#34d399";
      }
    }

    function mhCloseBootstrap() {
      var box = document.getElementById("mh-boot-out");
      if (box) box.classList.add("hidden");
      if (mhBootWatch.timer) { clearInterval(mhBootWatch.timer); mhBootWatch.timer = null; }
    }

    async function api(path, method, body) {
      var res = await fetch(path, {
        method: method || "GET",
        headers: { "Content-Type": "application/json", "Authorization": "Bearer " + state.apiKey },
        body: body ? JSON.stringify(body) : undefined
      });
      var data = await res.json().catch(function () { return {}; });
      return { ok: res.ok, status: res.status, data: data };
    }

    async function mhGenBootstrap(role) {
      if (!state.selectedClusterId) return showToast(T.selectClusterFirst);
      var label = (document.getElementById("mh-boot-label").value || "").trim();
      var stEl = document.getElementById("mh-boot-status");
      var box = document.getElementById("mh-boot-out");
      var cmdEl = document.getElementById("mh-boot-cmd");
      var unEl = document.getElementById("mh-boot-uninst");

      var curCls = null;
      for (var i = 0; i < state.clusters.length; i++) {
        if (state.clusters[i].id === state.selectedClusterId) { curCls = state.clusters[i]; break; }
      }
      mhBootWatch.baseCount = curCls ? Number(curCls.worker_count || 0) : 0;
      mhBootWatch.baseCtrlOnline = curCls ? Boolean(curCls.control_host_online) : false;
      mhBootWatch.role = role;

      var r = await api("/v1/machub/bootstrap/token", "POST", {
        cluster_id: state.selectedClusterId,
        role: role,
        label: label
      });
      if (!r.ok || !r.data.ok) {
        showToast((r.data && (r.data.message || r.data.error)) || (T.errPrefix + "HTTP " + r.status));
        return;
      }
      cmdEl.textContent = r.data.install_cmd;
      unEl.textContent = r.data.uninstall_cmd;
      stEl.style.color = "#fbbf24";
      stEl.textContent = T.bootReady.replace("{role}", role.toUpperCase());
      box.classList.remove("hidden");
      copyText(r.data.install_cmd, T.cmdCopied);

      if (mhBootWatch.timer) clearInterval(mhBootWatch.timer);
      var tries = 0;
      mhBootWatch.timer = setInterval(async function () {
        tries++;
        if (tries > 60) { clearInterval(mhBootWatch.timer); mhBootWatch.timer = null; return; }
        await loadAll(true);
        var nextCls = null;
        for (var j = 0; j < state.clusters.length; j++) {
          if (state.clusters[j].id === state.selectedClusterId) { nextCls = state.clusters[j]; break; }
        }
        if (!nextCls) return;
        var okCtrl = mhBootWatch.role === "control" && nextCls.control_host_online && !mhBootWatch.baseCtrlOnline;
        var okWrk = mhBootWatch.role === "worker" && Number(nextCls.worker_count || 0) > mhBootWatch.baseCount;
        if (okCtrl || okWrk) {
          clearInterval(mhBootWatch.timer);
          mhBootWatch.timer = null;
          stEl.style.color = "#34d399";
          stEl.textContent = T.bootOnline.replace("{role}", mhBootWatch.role.toUpperCase());
          showToast(T.bootOnlineToast);
        }
      }, 5000);
    }

    async function connect(key) {
      state.apiKey = (key || "").trim();
      document.getElementById("auth-err").textContent = "";
      if (!state.apiKey) { document.getElementById("auth-err").textContent = T.keyReq; return; }
      var me = await api("/v1/machub/me", "GET");
      if (!me.ok) {
        document.getElementById("auth-err").textContent = T.authFail + " (" + me.status + "): " + (me.data.error || T.invalidKey);
        return;
      }
      localStorage.setItem(KEY_STORE, state.apiKey); setSsoKey(state.apiKey);
      state.tenant = me.data.tenant;
      document.getElementById("auth-view").classList.add("hidden");
      document.getElementById("app-view").classList.remove("hidden");
      document.getElementById("btn-refresh").classList.remove("hidden");
      document.getElementById("btn-logout").classList.remove("hidden");
      document.getElementById("nav-auto-wrap").classList.remove("hidden");
      document.getElementById("nav-tenant").textContent = state.tenant.name + " (" + String(state.tenant.plan || "free").toUpperCase() + ")";
      await loadAll();
      startAutoRefresh();
    }

    function startAutoRefresh() {
      clearInterval(state.timer);
      state.timer = setInterval(function () {
        if (document.getElementById("auto-refresh").checked && state.apiKey) loadAll(true);
      }, 15000);
    }

    async function refreshQuotaBar() {
      var u = await api("/v1/prod/usage", "GET");
      if (!u.ok) return;
      var bar = document.getElementById("mh-quota-bar");
      var txt = document.getElementById("mh-quota-text");
      var btnPro = document.getElementById("mh-up-pro");
      var btnEnt = document.getElementById("mh-up-ent");
      var d = u.data;
      if (d.is_unlimited) {
        txt.textContent = T.quotaUnlimited.replace("{label}", d.plan_label);
        btnPro.classList.add("hidden");
        btnEnt.classList.add("hidden");
      } else {
        txt.textContent = T.quotaLimited
          .replace("{label}", d.plan_label)
          .replace("{nu}", d.usage.machub_nodes).replace("{nl}", d.limits.machub_nodes)
          .replace("{cu}", d.usage.machub_clusters).replace("{cl}", d.limits.machub_clusters);
        btnPro.classList.toggle("hidden", d.plan !== "free");
        btnEnt.classList.remove("hidden");
      }
      bar.classList.remove("hidden");
    }

    async function loadAll(silent) {
      var r = await api("/v1/machub/clusters", "GET");
      if (!r.ok) {
        if (!silent) showToast(T.loadClustersFail + (r.data.error || r.status));
        return;
      }
      state.clusters = r.data.clusters || [];
      var onlineCtrl = 0, totalWrk = 0, totalLeases = 0;
      for (var i = 0; i < state.clusters.length; i++) {
        if (state.clusters[i].control_host_online) onlineCtrl++;
        totalWrk += Number(state.clusters[i].worker_count || 0);
        totalLeases += Number(state.clusters[i].active_leases || 0);
      }
      document.getElementById("kpi-clusters").textContent = String(state.clusters.length);
      document.getElementById("kpi-ctrl").textContent = onlineCtrl + " / " + state.clusters.length;
      document.getElementById("kpi-workers").textContent = String(totalWrk);
      document.getElementById("kpi-leases").textContent = String(totalLeases);

      var stillExists = false;
      for (var k = 0; k < state.clusters.length; k++) {
        if (state.clusters[k].id === state.selectedClusterId) { stillExists = true; break; }
      }
      if (!stillExists) {
        state.selectedClusterId = state.clusters.length ? state.clusters[0].id : "";
      }

      renderClusterList();
      if (state.selectedClusterId) {
        await loadFleet(state.selectedClusterId);
      } else {
        state.fleet = null;
        document.getElementById("selected-cls-title").textContent = T.clsTitleEmpty;
        document.getElementById("selected-cls-badge").textContent = "--";
        document.getElementById("selected-cls-badge").className = "badge";
        document.getElementById("ctrl-body").textContent = T.clsDescEmpty;
        document.getElementById("btn-toggle-wrk").disabled = true;
        updateBootButtons(false, false);
      }
      await refreshQuotaBar();
    }

    function renderClusterList() {
      var el = document.getElementById("cluster-list");
      if (!state.clusters.length) {
        el.innerHTML = '<div style="font-size:13px;color:var(--muted);">' + esc(T.noClusters) + '</div>';
        return;
      }
      el.innerHTML = state.clusters.map(function (c) {
        var act = c.id === state.selectedClusterId ? " active" : "";
        var bCls = c.control_host_online ? "badge-ok" : (c.control_host_id ? "badge-err" : "badge-warn");
        var bTxt = c.control_host_online ? T.statusOnline : (c.control_host_id ? T.statusOffline : T.statusNeedsCtrl);
        return '<div class="cluster-item' + act + '" data-cls-id="' + esc(c.id) + '">'
          + '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">'
          + '<strong style="font-size:13.5px;">' + esc(c.name) + '</strong>'
          + '<span class="badge ' + bCls + '">' + esc(bTxt) + '</span></div>'
          + '<div style="font-size:12px;color:var(--muted);margin-top:4px;">'
          + esc(c.region) + ' · ' + esc(c.worker_count || 0) + ' ' + esc(T.workersUnit) + ' · ' + esc(c.active_leases || 0) + ' ' + esc(T.leasesUnit) + '</div>'
          + '</div>';
      }).join("");
    }

    async function loadFleet(clusterId) {
      var r = await api("/v1/machub/clusters/" + encodeURIComponent(clusterId) + "/fleet", "GET");
      if (!r.ok) return;
      state.fleet = r.data;
      renderFleetPanels();
    }

    function renderFleetPanels() {
      var f = state.fleet;
      if (!f || !f.cluster) return;
      var nodes = f.nodes || [], leases = f.leases || [], cmds = f.commands || [];
      var ctrl = null, workers = [];
      for (var i = 0; i < nodes.length; i++) {
        if (nodes[i].role === "control") ctrl = nodes[i];
        else workers.push(nodes[i]);
      }

      document.getElementById("selected-cls-title").textContent = f.cluster.name + " (" + f.cluster.id + ")";
      var clsBadge = document.getElementById("selected-cls-badge");
      clsBadge.textContent = f.control_host_online ? T.badgeCtrlOnline : (ctrl ? T.badgeCtrlOffline : T.badgePendingCtrl);
      clsBadge.className = "badge " + (f.control_host_online ? "badge-ok" : (ctrl ? "badge-err" : "badge-warn"));
      document.getElementById("btn-toggle-wrk").disabled = !ctrl;
      updateBootButtons(true, Boolean(ctrl));

      var ctrlEl = document.getElementById("ctrl-body");
      if (!ctrl) {
        ctrlEl.innerHTML = '<div class="banner" style="margin-bottom:12px;">' + esc(T.ctrlLockBanner) + '</div>'
          + '<div class="grid-ctrl-form">'
          + '<input type="text" id="ctrl-host" value="mac-ctrl-01" placeholder="' + esc(T.hostnamePh) + '" />'
          + '<input type="text" id="ctrl-chip" value="Apple M4" placeholder="' + esc(T.chipPh) + '" />'
          + '<input type="number" id="ctrl-ram" value="16" min="8" placeholder="' + esc(T.ramPh) + '" />'
          + '<input type="text" id="ctrl-ip" placeholder="' + esc(T.ipPh) + '" />'
          + '<button type="button" class="btn btn-green btn-sm" data-act="bind-ctrl">' + esc(T.bindCtrlBtn) + '</button>'
          + '</div>';
      } else {
        var bCls = f.control_host_online ? "banner-ok" : "banner-err";
        ctrlEl.innerHTML = '<div class="banner ' + bCls + '" style="margin-bottom:0;">'
          + '<div class="row-top">'
          + '<div><span class="badge badge-ok" style="margin-right:6px;">CONTROL</span><strong>' + esc(ctrl.hostname) + '</strong> <code>' + esc(ctrl.id) + '</code></div>'
          + '<span class="badge ' + (f.control_host_online ? "badge-ok" : "badge-err") + '">' + esc(f.control_host_online ? T.statusOnline : T.statusOffline) + '</span></div>'
          + '<div class="row-meta">' + esc(T.hardwareLabel) + ': ' + esc(ctrl.chip_model) + ' · ' + esc(ctrl.ram_gb) + 'GB RAM · ' + esc(ctrl.storage_gb) + 'GB SSD · IP: <code>' + esc(ctrl.tailscale_ip || T.notSet) + '</code></div>'
          + '<div class="row-meta">' + esc(T.loadLabel) + ': <strong>' + esc(ctrl.load_1m) + '</strong> · ' + esc(T.heartbeatLabel) + ': <strong>' + esc(fmtAgo(ctrl.last_heartbeat_at)) + '</strong></div>'
          + '</div>';
      }

      var activeLeaseByNode = {};
      for (var j = 0; j < leases.length; j++) {
        if (leases[j].status === "active" || leases[j].status === "provisioning" || leases[j].status === "reclaiming") {
          activeLeaseByNode[leases[j].node_id] = leases[j];
        }
      }

      var wEl = document.getElementById("worker-list");
      if (!workers.length) {
        wEl.innerHTML = '<div style="font-size:13px;color:var(--muted);">' + esc(T.noWorkers) + '</div>';
      } else {
        wEl.innerHTML = workers.map(function (w) {
          var l = activeLeaseByNode[w.id];
          var lBadge = l ? '<span class="badge badge-warn">' + esc(T.badgeLeased + l.status) + '</span>' : '<span class="badge badge-ok">' + esc(T.badgeAvailable) + '</span>';
          var opsDisabled = !f.control_host_online ? " disabled" : "";
          return '<div class="row-card">'
            + '<div class="row-top"><div><strong>' + esc(w.hostname) + '</strong> <code>' + esc(w.id) + '</code> ' + lBadge + '</div>'
            + '<span style="font-size:12px;color:var(--muted);">' + esc(w.chip_model) + ' / ' + esc(w.ram_gb) + 'GB / ' + esc(w.storage_gb) + 'GB</span></div>'
            + '<div class="row-meta">' + esc(T.lanIpLabel) + ': <code>' + esc(w.tailscale_ip || T.unset) + '</code>'
            + (l ? (' · ' + esc(T.renterLabel) + ': <strong>' + esc(l.customer_email) + '</strong>') : '') + '</div>'
            + '<div class="row-actions">'
            + (!l ? ('<button type="button" class="btn btn-primary btn-sm"' + opsDisabled + ' data-act="lease-node" data-id="' + esc(w.id) + '" data-host="' + esc(w.hostname) + '">' + esc(T.btnLease) + '</button>') : '')
            + '<button type="button" class="btn btn-secondary btn-sm"' + opsDisabled + ' data-act="node-cmd" data-id="' + esc(w.id) + '" data-cmd="rotate_vnc">' + esc(T.btnRotateVnc) + '</button>'
            + '<button type="button" class="btn btn-secondary btn-sm"' + opsDisabled + ' data-act="node-cmd" data-id="' + esc(w.id) + '" data-cmd="collect_telemetry">' + esc(T.btnTelemetry) + '</button>'
            + '<button type="button" class="btn btn-amber btn-sm"' + opsDisabled + ' data-act="node-cmd" data-id="' + esc(w.id) + '" data-cmd="reset_user_session">' + esc(T.btnResetSession) + '</button>'
            + '<button type="button" class="btn btn-danger btn-sm"' + opsDisabled + ' data-act="node-cmd" data-id="' + esc(w.id) + '" data-cmd="reboot_worker" data-confirm="1">' + esc(T.btnReboot) + '</button>'
            + (!l ? ('<button type="button" class="btn btn-danger btn-sm" data-act="remove-node" data-id="' + esc(w.id) + '" data-host="' + esc(w.hostname) + '">' + esc(T.btnRemove) + '</button>') : '')
            + '</div></div>';
        }).join("");
      }

      var lEl = document.getElementById("lease-list");
      if (!leases.length) {
        lEl.innerHTML = '<div style="font-size:13px;color:var(--muted);">' + esc(T.noLeases) + '</div>';
      } else {
        lEl.innerHTML = leases.map(function (le) {
          var lsCls = le.status === "active" ? "badge-ok" : (le.status === "reclaimed" ? "" : "badge-warn");
          var canReclaim = (le.status === "active" || le.status === "provisioning") && f.control_host_online;
          return '<div class="row-card">'
            + '<div class="row-top"><div><strong>' + esc(le.customer_email) + '</strong> <code>' + esc(le.id) + '</code> → <code>' + esc(le.node_id) + '</code></div>'
            + '<span class="badge ' + lsCls + '">' + esc(le.status) + '</span></div>'
            + '<div class="row-meta">' + esc(T.planLabel) + ': ' + esc(le.plan_tier) + ' · ' + esc(T.expiresLabel) + ': ' + esc(fmtDate(le.expires_at))
            + ' · ' + esc(T.userLabel) + ': <code>' + esc(le.mac_username || "auto") + '</code> · ' + esc(T.endpointLabel) + ': <code>' + esc(le.remote_endpoint || T.awaitingAck) + '</code>'
            + (le.credentials_ready ? (' · <span style="color:#34d399;font-weight:600;">' + esc(T.credsReady) + '</span>') : '') + '</div>'
            + '<div class="row-actions">'
            + (le.portal_url ? ('<a class="btn btn-primary btn-sm" href="' + esc(le.portal_url) + '" target="_blank" rel="noopener">' + esc(T.btnOpenPortal) + '</a>'
              + '<button type="button" class="btn btn-secondary btn-sm" data-act="copy-portal" data-url="' + esc(le.portal_url) + '">' + esc(T.btnCopyPortal) + '</button>') : '')
            + '<button type="button" class="btn btn-green btn-sm" data-act="copy-handoff" data-id="' + esc(le.id) + '">' + esc(T.btnCopyHandoff) + '</button>'
            + (canReclaim ? ('<button type="button" class="btn btn-danger btn-sm" data-act="reclaim-lease" data-id="' + esc(le.id) + '">' + esc(T.btnReclaim) + '</button>') : '')
            + '</div></div>';
        }).join("");
      }

      var cEl = document.getElementById("cmd-list");
      if (!cmds.length) {
        cEl.innerHTML = '<div style="font-size:13px;color:var(--muted);">' + esc(T.noCmds) + '</div>';
      } else {
        cEl.innerHTML = cmds.map(function (cm) {
          var cCls = cm.status === "completed" ? "badge-ok" : (cm.status === "failed" ? "badge-err" : "badge-warn");
          var resBlock = (cm.result && cm.result !== "{}") ? ('<pre>' + esc(cm.result) + '</pre>') : "";
          return '<div class="row-card">'
            + '<div class="row-top"><div><code>' + esc(cm.action) + '</code> <strong>' + esc(cm.id) + '</strong> <span style="color:var(--muted);font-size:12px;">' + esc(T.targetLabel) + ': ' + esc(cm.target_node_id || "-") + '</span></div>'
            + '<span class="badge ' + cCls + '">' + esc(cm.status) + '</span></div>'
            + '<div class="row-meta">' + esc(T.createdLabel) + ': ' + esc(fmtAgo(cm.created_at)) + (cm.completed_at ? (' · ' + esc(T.completedLabel) + ': ' + esc(fmtAgo(cm.completed_at))) : '') + '</div>'
            + resBlock + '</div>';
        }).join("");
      }
    }

    function copyHandoff(leaseId) {
      var f = state.fleet || {}, leases = f.leases || [], nodes = f.nodes || [];
      var le = null, nd = null;
      for (var i = 0; i < leases.length; i++) if (leases[i].id === leaseId) { le = leases[i]; break; }
      if (!le) return showToast(T.leaseNotFound);
      for (var j = 0; j < nodes.length; j++) if (nodes[j].id === le.node_id) { nd = nodes[j]; break; }
      var lines = [
        "Your Dedicated Mac mini is Ready (MacHub)",
        "----------------------------------------",
        "Customer: " + le.customer_email,
        "Hardware: " + (nd ? (nd.chip_model + " · " + nd.ram_gb + "GB RAM · " + nd.storage_gb + "GB SSD") : le.node_id),
        "Status: " + le.status.toUpperCase() + " · Expires: " + fmtDate(le.expires_at),
        le.portal_url ? ("Delivery Portal (Credentials + Self-Service Reboot): " + le.portal_url) : ("Endpoint: " + (le.remote_endpoint || "Pending")),
        "Tip: Open the Delivery Portal link above to copy your SSH/VNC credentials or reboot your Mac mini anytime."
      ];
      copyText(lines.join("\\n"), T.handoffCopied);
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

    document.getElementById("btn-login").onclick = function () { connect(document.getElementById("key-input").value); };
    document.getElementById("key-input").addEventListener("keydown", function (e) { if (e.key === "Enter") connect(this.value); });
    document.getElementById("btn-refresh").onclick = function () { loadAll(); };
    document.getElementById("btn-logout").onclick = function () {
      localStorage.removeItem(KEY_STORE); clearSsoKey();
      clearInterval(state.timer); mhCloseBootstrap();
      state = { apiKey: "", tenant: null, clusters: [], selectedClusterId: "", fleet: null, timer: null };
      document.getElementById("key-input").value = "";
      document.getElementById("auth-view").classList.remove("hidden");
      document.getElementById("app-view").classList.add("hidden");
      document.getElementById("btn-refresh").classList.add("hidden");
      document.getElementById("btn-logout").classList.add("hidden");
      document.getElementById("nav-auto-wrap").classList.add("hidden");
      document.getElementById("nav-tenant").textContent = "";
    };
    document.getElementById("btn-sandbox").onclick = async function () {
      var res = await fetch("/v1/machub/playground/init", { method: "POST" });
      var data = await res.json();
      if (data.demo_api_key) {
        state.selectedClusterId = data.cluster_id || "";
        await connect(data.demo_api_key);
        showToast(T.sandboxConnected);
      }
    };
    document.getElementById("btn-hide-reveal").onclick = function () { document.getElementById("token-reveal").classList.add("hidden"); };
    document.getElementById("btn-copy-reveal").onclick = function () { copyText(document.getElementById("token-cmd").textContent, T.copied); };
    document.getElementById("btn-boot-ctrl").onclick = function () { mhGenBootstrap("control"); };
    document.getElementById("btn-boot-wrk").onclick = function () { mhGenBootstrap("worker"); };
    document.getElementById("btn-copy-boot").onclick = function () { copyText(document.getElementById("mh-boot-cmd").textContent, T.cmdCopied); };
    document.getElementById("btn-copy-uninst").onclick = function () { copyText(document.getElementById("mh-boot-uninst").textContent, T.uninstCopied); };
    document.getElementById("btn-hide-boot").onclick = mhCloseBootstrap;
    document.getElementById("btn-toggle-wrk").onclick = function () { document.getElementById("worker-form").classList.toggle("hidden"); };

    document.getElementById("btn-create-cls").onclick = async function () {
      var name = document.getElementById("new-cls-name").value.trim();
      var region = document.getElementById("new-cls-region").value.trim() || "ca-east-sudbury";
      if (!name) return showToast(T.enterClusterName);
      var r = await api("/v1/machub/clusters", "POST", { name: name, region: region });
      if (!r.ok) return showToast(T.errPrefix + (r.data.error || r.status));
      document.getElementById("new-cls-name").value = "";
      state.selectedClusterId = r.data.cluster_id;
      showToast(T.clusterCreated + r.data.cluster_id);
      await loadAll();
    };

    document.getElementById("btn-add-wrk").onclick = async function () {
      var hostname = document.getElementById("wrk-host").value.trim();
      var chip = document.getElementById("wrk-chip").value.trim() || "Apple M4";
      var ram = Number(document.getElementById("wrk-ram").value) || 16;
      var disk = Number(document.getElementById("wrk-disk").value) || 512;
      var ip = document.getElementById("wrk-ip").value.trim();
      if (!hostname) return showToast(T.wrkHostnameReq);
      var r = await api("/v1/machub/nodes/register", "POST", {
        cluster_id: state.selectedClusterId,
        role: "worker",
        hostname: hostname,
        chip_model: chip,
        ram_gb: ram,
        storage_gb: disk,
        tailscale_ip: ip || undefined
      });
      if (!r.ok) return showToast(T.errPrefix + "(" + r.status + ") " + (r.data.message || r.data.error));
      document.getElementById("wrk-host").value = "";
      document.getElementById("wrk-ip").value = "";
      document.getElementById("worker-form").classList.add("hidden");
      showToast(T.wrkOnboarded + r.data.node_id);
      await loadAll();
    };

    document.getElementById("btn-trial").onclick = async function () {
      var name = document.getElementById("tr-name").value.trim();
      var email = document.getElementById("tr-email").value.trim();
      var msg = document.getElementById("tr-msg");
      if (!name || !email) { msg.style.color = "#f87171"; msg.textContent = T.nameEmailReq; return; }
      msg.style.color = "#93c5fd"; msg.textContent = T.creatingAcc;
      var res = await fetch("/v1/prod/trial/signup", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name, email: email })
      });
      var d = await res.json().catch(function () { return {}; });
      if (!res.ok) { msg.style.color = "#f87171"; msg.textContent = d.message || d.error || T.signupFail; return; }
      document.getElementById("key-input").value = d.api_key;
      state.selectedClusterId = d.cluster_id || "";
      await connect(d.api_key);
      document.getElementById("token-cmd").textContent = (d.founding_seat ? ("FOUNDING #" + d.founding_seat + "/100 API KEY: ") : "FREE TRIAL API KEY: ") + d.api_key;
      document.getElementById("token-reveal").classList.remove("hidden");
      showToast(d.founding_seat ? T.claimedSeat.replace("{seat}", String(d.founding_seat)) : T.trialReady);
    };

    document.addEventListener("click", async function (e) {
      var clsItem = e.target && e.target.closest ? e.target.closest(".cluster-item[data-cls-id]") : null;
      if (clsItem) {
        state.selectedClusterId = clsItem.getAttribute("data-cls-id") || "";
        renderClusterList();
        await loadFleet(state.selectedClusterId);
        return;
      }

      var btn = e.target && e.target.closest ? e.target.closest("button[data-act]") : null;
      if (!btn || btn.disabled) return;
      var act = btn.getAttribute("data-act");

      if (act === "bind-ctrl") {
        var hostname = (document.getElementById("ctrl-host").value || "").trim();
        var chip = (document.getElementById("ctrl-chip").value || "").trim() || "Apple M4";
        var ram = Number(document.getElementById("ctrl-ram").value) || 16;
        var ip = (document.getElementById("ctrl-ip").value || "").trim();
        if (!hostname) return showToast(T.hostnameReq);
        var r = await api("/v1/machub/nodes/register", "POST", {
          cluster_id: state.selectedClusterId,
          role: "control",
          hostname: hostname,
          chip_model: chip,
          ram_gb: ram,
          tailscale_ip: ip || undefined
        });
        if (!r.ok) return showToast(T.errPrefix + (r.data.error || r.status));
        document.getElementById("token-cmd").textContent = 'MACHUB_AGENT_TOKEN="' + r.data.agent_token + '" MACHUB_TAILSCALE_IP="' + ip + '" MACHUB_EXEC_MODE="dry-run" bash tools/install-control-host.sh';
        document.getElementById("token-reveal").classList.remove("hidden");
        showToast(T.ctrlBound);
        await loadAll();
      } else if (act === "lease-node") {
        var nid = btn.getAttribute("data-id"), host = btn.getAttribute("data-host") || "";
        var email = prompt(T.promptEmail.replace("{host}", host), "renter@machub.co");
        if (!email) return;
        var days = prompt(T.promptDays, "30");
        var rL = await api("/v1/machub/leases", "POST", {
          cluster_id: state.selectedClusterId,
          node_id: nid,
          customer_email: email.trim(),
          plan_tier: "monthly",
          duration_days: Number(days) || 30
        });
        if (!rL.ok) return showToast(T.blockedPrefix + rL.status + "): " + (rL.data.message || rL.data.error));
        if (rL.data.portal_url) {
          copyText(rL.data.portal_url, T.leaseQueuedPortal.replace("{id}", rL.data.lease_id));
        } else {
          showToast(T.leaseQueued.replace("{id}", rL.data.lease_id));
        }
        await loadAll();
      } else if (act === "node-cmd") {
        var nidC = btn.getAttribute("data-id"), cmd = btn.getAttribute("data-cmd");
        if (btn.getAttribute("data-confirm") === "1" && !confirm(T.confirmCmd.replace("{action}", cmd).replace("{id}", nidC))) return;
        var rC = await api("/v1/machub/nodes/" + encodeURIComponent(nidC) + "/command", "POST", {
          action: cmd,
          payload: { source: "operator_console" }
        });
        if (!rC.ok) return showToast(T.blockedPrefix + rC.status + "): " + (rC.data.message || rC.data.error));
        showToast(T.cmdQueued.replace("{action}", cmd).replace("{id}", rC.data.command_id));
        await loadAll();
      } else if (act === "remove-node") {
        var nidR = btn.getAttribute("data-id"), hostR = btn.getAttribute("data-host") || "";
        if (!confirm(T.confirmRemove.replace("{host}", hostR).replace("{id}", nidR))) return;
        var rR = await api("/v1/machub/nodes/" + encodeURIComponent(nidR), "DELETE");
        if (!rR.ok) return showToast(T.errPrefix + (rR.data.error || rR.status));
        showToast(T.removed + hostR);
        await loadAll();
      } else if (act === "copy-portal") {
        copyText(btn.getAttribute("data-url") || "", T.portalCopied);
      } else if (act === "copy-handoff") {
        copyHandoff(btn.getAttribute("data-id"));
      } else if (act === "reclaim-lease") {
        var lid = btn.getAttribute("data-id");
        if (!confirm(T.confirmReclaim.replace("{id}", lid))) return;
        var rRec = await api("/v1/machub/leases/" + encodeURIComponent(lid) + "/reclaim", "POST");
        if (!rRec.ok) return showToast(T.errPrefix + "(" + rRec.status + ") " + (rRec.data.message || rRec.data.error));
        showToast(T.reclaimQueued + lid);
        await loadAll();
      }
    });

           (function initQs() {
         var body = document.getElementById("qs-body");
         var btn = document.getElementById("btn-qs-toggle");
         if (localStorage.getItem("qs_machub_hide") === "1" && body) body.classList.add("hidden");
         if (btn && body) btn.onclick = function () {
           var hidden = body.classList.toggle("hidden");
           localStorage.setItem("qs_machub_hide", hidden ? "1" : "0");
         };
         var _origLoadAll = loadAll;
         loadAll = async function (silent) {
           await _origLoadAll(silent);
           var s1 = document.getElementById("qs-s1"), s2 = document.getElementById("qs-s2"), s3 = document.getElementById("qs-s3");
           var hasCls = state.clusters && state.clusters.length > 0;
           var hasCtrl = state.clusters && state.clusters.some(function (c) { return c.control_host_online; });
           var hasWrkLease = state.clusters && state.clusters.some(function (c) { return Number(c.worker_count || 0) > 0 && Number(c.active_leases || 0) > 0; });
           if (s1) s1.textContent = hasCls ? "✅" : "⬜";
           if (s2) s2.textContent = hasCtrl ? "✅" : "⬜";
           if (s3) s3.textContent = hasWrkLease ? "✅" : "⬜";
         };
       })();
loadFoundingBadge();
    var saved = getSsoKey() || localStorage.getItem(KEY_STORE);
    if (saved) { document.getElementById("key-input").value = saved; connect(saved); }
  </script>
<script id="machub-ux-wizard">
(function(){
  function enhanceConsole(){
    // 1. 给旧版 dry-run 弹窗加上醒目防踩坑提示
    var allPres = document.querySelectorAll("pre, code, div");
    for (var i = 0; i < allPres.length; i++) {
      var el = allPres[i];
      if (el.getAttribute("data-ux-dry") === "1") continue;
      if (el.children.length === 0 && el.textContent && el.textContent.indexOf('MACHUB_EXEC_MODE="dry-run"') !== -1) {
        el.setAttribute("data-ux-dry", "1");
        var tip = document.createElement("div");
        tip.style.cssText = "margin-top:10px;padding:10px 12px;border-radius:10px;background:rgba(245,158,11,0.14);border:1px solid rgba(245,158,11,0.45);color:#fcd34d;font-size:13px;line-height:1.5;";
        tip.textContent = "💡 傻瓜装机提示：这是旧版手动调试命令，请直接点右上角 Dismiss 关掉它；只需使用下方蓝色「⚡ Install Control Host」一键装机即可！";
        el.parentNode && el.parentNode.appendChild(tip);
      }
    }

    // 2. 默认把容易误点的「Bind Control Mac mini」手动表单折叠进高级选项
    var btns = document.querySelectorAll("button");
    for (var j = 0; j < btns.length; j++) {
      var b = btns[j];
      if (b.getAttribute("data-ux-wrap") === "1") continue;
      if (b.textContent && b.textContent.indexOf("Bind Control Mac mini") !== -1) {
        b.setAttribute("data-ux-wrap", "1");
        var row = b.parentElement;
        if (row && row.textContent.indexOf("1-Click") === -1) {
          var box = row.parentElement && row.parentElement.textContent.indexOf("1-Click") === -1 ? row.parentElement : row;
          if (!box.closest("details")) {
            var det = document.createElement("details");
            det.style.cssText = "margin:10px 0;padding:8px 12px;border-radius:10px;border:1px dashed #334155;background:rgba(15,23,42,0.5);";
            var sum = document.createElement("summary");
            sum.style.cssText = "cursor:pointer;color:#94a3b8;font-size:12.5px;font-weight:700;";
            sum.textContent = "⚙️ 高级选项：手动登记管理机（普通用户请忽略，直接用下方「一键装机」）";
            box.parentNode.insertBefore(det, box);
            det.appendChild(sum);
            det.appendChild(box);
          }
        }
      }

      // 3. 在「1-Click Mac mini Installer」卡片顶部插入傻瓜 3 步引导条与手机端快捷入口
      if (b.textContent && b.textContent.indexOf("Install Control Host") !== -1) {
        var card = b.closest("div");
        while (card && card.parentElement && card.textContent.indexOf("1-Click Mac mini Installer") === -1) {
          card = card.parentElement;
        }
        if (card && !card.querySelector("#machub-foolproof-banner")) {
          var banner = document.createElement("div");
          banner.id = "machub-foolproof-banner";
          banner.style.cssText = "margin:0 0 12px;padding:12px 14px;border-radius:12px;background:linear-gradient(135deg,rgba(37,99,235,0.18),rgba(16,185,129,0.12));border:1px solid rgba(59,130,246,0.45);font-size:13px;line-height:1.65;color:#e2e8f0;";
          banner.innerHTML =
            '<div style="font-weight:800;font-size:14px;margin-bottom:4px;">🚀 新手 3 步傻瓜上线指南（只用下面这两个按钮即可）</div>' +
            '<div><b>第 1 步</b>：点蓝色 <b>「⚡ Install Control Host」</b> → 复制命令 → 粘贴到管理机 Mac mini 终端回车（约 15 秒自动变绿）。</div>' +
            '<div><b>第 2 步</b>：点绿色 <b>「⚡ Install Worker Mac」</b> → 复制命令 → 粘贴到待出租 Mac mini 终端回车。</div>' +
            '<div><b>第 3 步</b>：打开手机 Telegram <b>@UniLicInfbot</b> 点左下角「🖥 MacHub 控制台」，一键发租（最低 3 个月）并转发交付卡给客户。</div>' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:9px;">' +
            '<a href="https://t.me/UniLicInfbot" target="_blank" rel="noopener" style="padding:6px 11px;border-radius:8px;background:#2563eb;color:#fff;font-weight:700;font-size:12px;text-decoration:none;">📱 打开 Telegram 手机操作端</a>' +
            '<a href="/v1/machub/guard/antilock.mobileconfig" target="_blank" style="padding:6px 11px;border-radius:8px;background:rgba(16,185,129,0.18);border:1px solid rgba(16,185,129,0.5);color:#6ee7b7;font-weight:700;font-size:12px;text-decoration:none;">🛡 下载防锁机 .mobileconfig</a>' +
            '</div>';
          card.insertBefore(banner, card.firstChild);
        }
      }
    }
  }

  enhanceConsole();
  var timer = null;
  new MutationObserver(function(){
    clearTimeout(timer);
    timer = setTimeout(enhanceConsole, 120);
  }).observe(document.documentElement, { childList: true, subtree: true });
})();

</script>
<style id=machub-pure-mac-css>.machub-hide-ios{display:none!important;}</style><script>(function(){function h(){var n=document.querySelectorAll(/h1,h2,h3,h4,div,section,article,button/.source);for(var i=0;i<n.length;i++){var e=n[i],t=(e.textContent||[].join()).trim();if(e.children.length<=2&&t.length<45&&/USB iPhone|iPhone 设备/.test(t)){var c=e.parentElement;if(c&&!/Mac mini/.test(c.textContent||[].join())){c.classList.add(/machub-hide-ios/.source);if(c.parentElement&&c.parentElement.children.length===4){c.parentElement.style.gridTemplateColumns=/repeat(3,minmax(0,1fr))/.source;}}else{e.classList.add(/machub-hide-ios/.source);}}}}if(/loading/.test(document.readyState)){document.addEventListener(/DOMContentLoaded/.source,h);}else{h();}new MutationObserver(h).observe(document.documentElement,{childList:true,subtree:true});})();</script></body>
</html>`;
}
