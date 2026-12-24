import { GUIDE_COPY, type GuideStep } from "./copy/guide";
import { type Lang, renderLangToggleButton, renderSsrLangRuntime } from "./i18n_ssr";

function renderSteps(steps: GuideStep[], copyLabel: string): string {
  return steps
    .map(
      (s, i) => `<div class="step-card">
        <div class="step-num">${i + 1}</div>
        <div style="flex:1;min-width:0;">
          <div class="step-title">${s.title}</div>
          <div class="step-desc">${s.desc}</div>
          ${
            s.code
              ? `<div class="code-wrap"><pre>${s.code.replace(/</g, "&lt;")}</pre><button type="button" class="btn-copy" data-copy="${s.code.replace(/&/g, "&amp;").replace(/"/g, "&quot;")}">${copyLabel}</button></div>`
              : ""
          }
        </div>
      </div>`
    )
    .join("");
}

export function renderGuidePage(lang: Lang = "en", isPlatform: boolean = false, host: string = ""): string {
  const t = GUIDE_COPY[lang] || GUIDE_COPY.en;
  const htmlLang = lang === "zh" ? "zh-CN" : "en";
  const copyLabel = lang === "zh" ? "复制命令" : "Copy";
  const copiedMsg = lang === "zh" ? "已复制到剪贴板" : "Copied to clipboard";

  const title = isPlatform ? t.meta.titlePlatform : t.meta.titleAiptv;
  const brand = isPlatform ? t.nav.brandPlatform : t.nav.brandAiptv;
  const h1 = isPlatform ? t.hero.h1Platform : t.hero.h1Aiptv;
  const sub = isPlatform ? t.hero.subPlatform : t.hero.subAiptv;
  const machubConsoleUrl = isPlatform ? "https://platform.machub.co/console" : "https://machub.aiptv.io/console";
  const faqItems = isPlatform ? t.faq.itemsPlatform : t.faq.itemsAiptv;

  const navLinks = isPlatform
    ? `<nav class="switcher">
        <a href="https://machub.co/" class="sw-link">${t.nav.mainSite}</a>
        <a href="https://platform.machub.co/console" class="sw-link">${t.nav.machub}</a>
      </nav>`
    : `<nav class="switcher">
        <a href="https://keys.aiptv.io/console" class="sw-link">${t.nav.keys}</a>
        <a href="https://agents.aiptv.io/console" class="sw-link">${t.nav.agents}</a>
        <a href="https://machub.aiptv.io/console" class="sw-link">${t.nav.machub}</a>
      </nav>`;

  const consoleHref = isPlatform
    ? "https://platform.machub.co/console"
    : host.startsWith("agents.")
      ? "https://agents.aiptv.io/console"
      : host.startsWith("machub.")
        ? "https://machub.aiptv.io/console"
        : "https://keys.aiptv.io/console";

  const keysBlock = isPlatform
    ? ""
    : `<section class="card" id="keys">
        <div class="sec-head">
          <div><h2>${t.keysSection.title}</h2><p class="sec-sub">${t.keysSection.subtitle}</p></div>
          <a href="https://keys.aiptv.io/console" class="btn btn-primary">${t.keysSection.cta}</a>
        </div>
        ${renderSteps(t.keysSection.steps, copyLabel)}
      </section>`;

  const agentsBlock = isPlatform
    ? ""
    : `<section class="card" id="agents">
        <div class="sec-head">
          <div><h2>${t.agentsSection.title}</h2><p class="sec-sub">${t.agentsSection.subtitle}</p></div>
          <a href="https://agents.aiptv.io/console" class="btn btn-primary">${t.agentsSection.cta}</a>
        </div>
        ${renderSteps(t.agentsSection.steps, copyLabel)}
      </section>`;

  const botBlock = isPlatform
    ? ""
    : `<section class="card" id="bot">
        <div class="sec-head">
          <div><h2>${t.botSection.title}</h2><p class="sec-sub">${t.botSection.subtitle}</p></div>
          <a href="https://t.me/UniLicInfbot" target="_blank" rel="noopener" class="btn btn-green">${t.botSection.openBtn}</a>
        </div>
        <div class="cmd-grid">
          ${t.botSection.rows
            .map(([cmd, desc]) => `<div class="cmd-row"><code>${cmd}</code><span>${desc}</span></div>`)
            .join("")}
        </div>
      </section>`;

  const machubTitle = isPlatform
    ? t.machubSection.title.replace(/^3\.\s*/, "")
    : t.machubSection.title;

  return `<!doctype html>
<html lang="${htmlLang}" data-ssr-i18n="1"${isPlatform ? ' data-no-widget="1"' : ""}>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${title}</title>
  <style>
    :root { --bg:#060912; --surface:#0e1526; --surface-2:#162038; --border:rgba(148,163,184,0.16); --text:#f8fafc; --muted:#94a3b8; --accent:#3b82f6; --green:#10b981; }
    * { box-sizing:border-box; }
    body { margin:0; font-family:-apple-system,BlinkMacSystemFont,"Inter","Segoe UI",Roboto,sans-serif; background:radial-gradient(920px 440px at 50% -120px,rgba(59,130,246,0.2),transparent 70%),var(--bg); color:var(--text); line-height:1.6; min-height:100vh; }
    a { color:inherit; text-decoration:none; }
    code { font-family:ui-monospace,SFMono-Regular,Menlo,monospace; background:rgba(148,163,184,0.15); padding:2px 6px; border-radius:5px; font-size:12.5px; color:#93c5fd; }
    .topbar { position:sticky; top:0; z-index:20; backdrop-filter:blur(12px); background:rgba(6,9,18,0.88); border-bottom:1px solid var(--border); }
    .topbar-inner { max-width:1080px; margin:0 auto; padding:0 20px; height:60px; display:flex; align-items:center; justify-content:space-between; gap:12px; }
    .brand { font-weight:700; display:flex; align-items:center; gap:9px; font-size:15px; white-space:nowrap; }
    .mark { width:26px; height:26px; border-radius:7px; background:linear-gradient(135deg,#3b82f6,#10b981); display:inline-flex; align-items:center; justify-content:center; font-weight:800; font-size:12px; color:#fff; }
    .switcher { display:flex; gap:6px; align-items:center; }
    .sw-link { padding:5px 10px; border-radius:7px; font-size:12.5px; font-weight:600; color:var(--muted); }
    .sw-link:hover { color:#fff; background:rgba(255,255,255,0.05); }
    .top-actions { display:flex; align-items:center; gap:8px; }
    .lang-btn { padding:6px 11px; border-radius:8px; border:1px solid rgba(148,163,184,0.34); background:rgba(15,23,42,0.88); color:#f8fafc; font-size:12.5px; font-weight:700; cursor:pointer; }
    .wrap { max-width:1080px; margin:0 auto; padding:32px 20px 108px; }
    .hero { text-align:center; max-width:780px; margin:0 auto 28px; }
    .pill { display:inline-block; padding:4px 12px; border-radius:99px; font-size:11.5px; font-weight:700; letter-spacing:0.06em; background:rgba(16,185,129,0.16); color:#34d399; border:1px solid rgba(16,185,129,0.35); margin-bottom:12px; }
    .hero h1 { margin:0 0 10px; font-size:32px; line-height:1.25; }
    .hero p { margin:0; color:var(--muted); font-size:15px; }
    .btn { display:inline-flex; align-items:center; justify-content:center; padding:8px 14px; border-radius:8px; font-weight:600; font-size:13px; border:1px solid transparent; cursor:pointer; white-space:nowrap; }
    .btn-primary { background:var(--accent); color:#fff; }
    .btn-green { background:rgba(16,185,129,0.16); color:#6ee7b7; border-color:rgba(16,185,129,0.42); }
    .callout { background:linear-gradient(135deg,rgba(16,185,129,0.12),rgba(59,130,246,0.1)); border:1px solid rgba(16,185,129,0.42); border-radius:16px; padding:20px 22px; margin-bottom:20px; }
    .callout h2 { margin:0 0 6px; font-size:18px; color:#6ee7b7; }
    .callout p { margin:0 0 12px; font-size:14px; color:#e2e8f0; }
    .callout ol { margin:0; padding-left:20px; color:#cbd5e1; font-size:13.5px; }
    .callout li { margin-bottom:5px; }
    .card { background:var(--surface); border:1px solid var(--border); border-radius:16px; padding:22px; margin-bottom:18px; }
    .sec-head { display:flex; justify-content:space-between; align-items:flex-start; gap:14px; flex-wrap:wrap; margin-bottom:16px; }
    .sec-head h2 { margin:0; font-size:19px; }
    .sec-sub { margin:4px 0 0; font-size:13.5px; color:var(--muted); }
    .step-card { display:flex; gap:14px; align-items:flex-start; background:#0a0f1d; border:1px solid var(--border); border-radius:12px; padding:14px 16px; margin-bottom:10px; }
    .step-card:last-child { margin-bottom:0; }
    .step-num { width:28px; height:28px; border-radius:50%; background:rgba(59,130,246,0.22); border:1px solid rgba(59,130,246,0.5); color:#93c5fd; font-weight:800; font-size:13px; display:flex; align-items:center; justify-content:center; flex-shrink:0; margin-top:2px; }
    .step-title { font-weight:700; font-size:14.5px; margin-bottom:4px; }
    .step-desc { font-size:13.5px; color:var(--muted); }
    .code-wrap { position:relative; margin-top:10px; }
    pre { margin:0; background:#060a14; border:1px solid var(--border); border-radius:9px; padding:11px 78px 11px 12px; font-family:ui-monospace,SFMono-Regular,Menlo,monospace; font-size:12px; color:#cbd5e1; overflow-x:auto; white-space:pre-wrap; word-break:break-all; }
    .btn-copy { position:absolute; top:8px; right:8px; padding:4px 9px; border-radius:6px; border:1px solid rgba(148,163,184,0.3); background:#162038; color:#f8fafc; font-size:11.5px; font-weight:600; cursor:pointer; }
    .cmd-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10px; }
    .cmd-row { background:#0a0f1d; border:1px solid var(--border); border-radius:10px; padding:11px 13px; display:flex; flex-direction:column; gap:4px; font-size:13px; }
    .cmd-row span { color:var(--muted); font-size:12.5px; }
    .faq-item { background:#0a0f1d; border:1px solid var(--border); border-radius:10px; padding:14px 16px; margin-bottom:10px; }
    .faq-item:last-child { margin-bottom:0; }
    .faq-q { font-weight:700; font-size:14px; margin-bottom:4px; }
    .faq-a { font-size:13.5px; color:var(--muted); }
    .toast { position:fixed; bottom:24px; left:24px; z-index:40; padding:10px 16px; border-radius:10px; background:#0f172a; border:1px solid rgba(59,130,246,0.55); color:#f8fafc; font-size:13px; display:none; }
    @media (max-width:780px) { .switcher { display:none; } .hero h1 { font-size:24px; } .cmd-grid { grid-template-columns:1fr; } }
  </style>
</head>
<body>
  <header class="topbar">
    <div class="topbar-inner">
      <a href="/guide" class="brand"><span class="mark">${isPlatform ? "M" : "A"}</span><span>${brand}</span></a>
      ${navLinks}
      <div class="top-actions">
        <a href="${consoleHref}" class="btn btn-primary" style="padding:6px 12px;font-size:12.5px;">${t.nav.openConsole}</a>
        ${renderLangToggleButton(lang)}
      </div>
    </div>
  </header>

  <main class="wrap">
    <div class="hero">
      <span class="pill">${t.hero.badge}</span>
      <h1>${h1}</h1>
      <p>${sub}</p>
    </div>

    <div class="callout">
      <h2>${t.loginCallout.title}</h2>
      <p>${t.loginCallout.desc}</p>
      <ol>${t.loginCallout.steps.map((s) => `<li>${s}</li>`).join("")}</ol>
    </div>

    ${keysBlock}
    ${agentsBlock}

    <section class="card" id="machub">
      <div class="sec-head">
        <div><h2>${machubTitle}</h2><p class="sec-sub">${t.machubSection.subtitle}</p></div>
        <a href="${machubConsoleUrl}" class="btn btn-primary">${t.machubSection.cta}</a>
      </div>
      ${renderSteps(t.machubSection.steps, copyLabel)}
    </section>

    ${botBlock}

    <section class="card" id="faq">
      <div class="sec-head"><h2>${t.faq.title}</h2></div>
      ${faqItems
        .map(([q, a]) => `<div class="faq-item"><div class="faq-q">${q}</div><div class="faq-a">${a}</div></div>`)
        .join("")}
    </section>
  </main>

  <div id="toast" class="toast"></div>
  ${renderSsrLangRuntime(lang, { copied: copiedMsg })}
  <script>
    document.addEventListener("click", function (e) {
      var btn = e.target && e.target.closest ? e.target.closest("button[data-copy]") : null;
      if (!btn) return;
      navigator.clipboard.writeText(btn.getAttribute("data-copy") || "").then(function () {
        var el = document.getElementById("toast");
        el.textContent = window.__T__.copied;
        el.style.display = "block";
        clearTimeout(el._t);
        el._t = setTimeout(function () { el.style.display = "none"; }, 2600);
      });
    });
  </script>
</body>
</html>`;
}
