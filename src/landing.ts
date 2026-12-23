import { STRIPE_FOUNDING_URL } from "./plans";
import { KEYS_COPY } from "./copy/keys";
import { type Lang, renderLangToggleButton, renderSsrLangRuntime, safeJson } from "./i18n_ssr";

const GITHUB_URL = "https://github.com/bubu629/Universal-License-Infrastructure";
const HUB_URL = "https://aiptv.io";
const AGENTS_URL = "https://agents.aiptv.io";

const KEYS_SNIPPETS = {
  export: `# 100% local, zero dependencies - export all LS keys & active devices
LS_API_KEY=your_read_only_key node tools/ls-exporter.mjs > ls_backup.json

# Import verbatim into your payment-agnostic entitlement ledger
curl -X POST https://keys.aiptv.io/v1/migrations/lemonsqueezy \\
  -H 'Authorization: Bearer uli_live_...' \\
  -H 'Content-Type: application/json' \\
  -d @ls_backup.json`,
  validate: `// Validate in 5 lines of code (<50ms global edge latency)
const res = await fetch('https://keys.aiptv.io/v1/licenses/validate', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    tenant_id: 'ten_your_id',
    license_key: 'LS-EXISTING-KEY-2026',
    device_uuid: machineFingerprint
  })
});
const { valid, status, offline_token } = await res.json();`,
  offline: `// Verify locally with your Ed25519 public key - zero network required
node tools/verify-offline.mjs '<YOUR_SIGNING_PUBLIC_KEY>' '<OFFLINE_TOKEN>'

// Output:
{
  "verified": true,
  "expired": false,
  "payload": { "sub": "ent_9f8a", "dev": "mac-m4-01", "st": "active" }
}`,
  webhook: `# Bind your Stripe webhook signing secret once
curl -X POST https://keys.aiptv.io/v1/manage/providers \\
  -H 'Authorization: Bearer uli_live_...' \\
  -H 'Content-Type: application/json' \\
  -d '{"provider":"stripe","webhook_secret":"whsec_..."}'

# Point Stripe to: https://keys.aiptv.io/v1/webhooks/stripe/YOUR_TENANT_ID
# Paid -> Auto-mint key + Send Resend Email + Send Telegram Bot alert
# Refunded -> Instant revocation + Edge KV cache purge`,
};

export function renderLandingPage(lang: Lang = "en"): string {
  const t = KEYS_COPY[lang] || KEYS_COPY.en;
  const htmlLang = lang === "zh" ? "zh-CN" : "en";

  const trustHtml = t.hero.trust
    .map((item) => `<span><span class="check">&#10003;</span> ${item}</span>`)
    .join("\n        ");

  const featuresHtml = t.features.cards
    .map(
      (c) => `<div class="card">
            <div class="icon-box">${c.icon}</div>
            <h3>${c.title}</h3>
            <p>${c.desc}</p>
          </div>`
    )
    .join("\n          ");

  const compareRowsHtml = t.compare.rows
    .map(
      ([cap, mor, kg, edge]) => `<tr>
                <td><strong>${cap}</strong></td>
                <td>${mor}</td>
                <td>${kg}</td>
                <td class="col-highlight">${edge}</td>
              </tr>`
    )
    .join("\n              ");

  const pricingHtml = t.pricing.tiers
    .map((tier) => {
      const feats = tier.feats
        .map((f) => `<li><span class="check">&#10003;</span> ${f}</li>`)
        .join("\n              ");
      const href = tier.external ? STRIPE_FOUNDING_URL : "#waitlist";
      const target = tier.external ? ' target="_blank" rel="noopener"' : "";
      const btnCls = tier.featured ? "btn btn-primary" : "btn btn-secondary";
      return `<div class="price-card${tier.featured ? " featured" : ""}">
            ${tier.ribbon ? `<div class="ribbon">${tier.ribbon}</div>` : ""}
            <div class="price-tier">${tier.name}</div>
            <div><span class="price-num">${tier.price}</span> <span class="price-unit">${tier.unit}</span></div>
            <p class="price-desc">${tier.desc}</p>
            <ul class="feat-list">
              ${feats}
            </ul>
            <a href="${href}"${target} class="${btnCls}">${tier.cta}</a>
          </div>`;
    })
    .join("\n\n          ");

  const optionsHtml = t.waitlist.options
    .map(([val, label]) => `<option value="${val}">${label}</option>`)
    .join("\n              ");

  const faqHtml = t.faq.items
    .map(
      (item, idx) => `<details${idx === 0 ? " open" : ""}>
            <summary>${item.q}</summary>
            <p>${item.a}</p>
          </details>`
    )
    .join("\n          ");

  return `<!doctype html>
<html lang="${htmlLang}" data-ssr-i18n="1">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${t.meta.title}</title>
  <meta name="description" content="${t.meta.description}" />
  <style>
    :root {
      --bg: #070a12;
      --surface: #0f1523;
      --surface-2: #151d2f;
      --border: rgba(148, 163, 184, 0.16);
      --border-strong: rgba(59, 130, 246, 0.42);
      --text: #f1f5f9;
      --muted: #94a3b8;
      --accent: #3b82f6;
      --accent-hover: #2563eb;
      --green: #10b981;
      --amber: #f59e0b;
      --red: #ef4444;
    }
    * { box-sizing: border-box; }
    html { scroll-behavior: smooth; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif;
      background:
        radial-gradient(940px 520px at 50% -130px, rgba(59, 130, 246, 0.22), transparent 68%),
        radial-gradient(620px 380px at 85% 10%, rgba(6, 182, 212, 0.12), transparent 60%),
        var(--bg);
      color: var(--text);
      line-height: 1.6;
      -webkit-font-smoothing: antialiased;
    }
    a { color: inherit; text-decoration: none; }
    code {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 0.9em;
      background: rgba(148, 163, 184, 0.12);
      padding: 2px 6px;
      border-radius: 5px;
      color: #e2e8f0;
    }
    .container { max-width: 1080px; margin: 0 auto; padding: 0 24px; }

    /* Navbar */
    .nav {
      position: sticky;
      top: 0;
      z-index: 50;
      backdrop-filter: blur(12px);
      background: rgba(7, 10, 18, 0.82);
      border-bottom: 1px solid var(--border);
    }
    .nav-inner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      height: 64px;
      gap: 12px;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
      font-weight: 700;
      font-size: 15.5px;
      letter-spacing: -0.02em;
      white-space: nowrap;
      flex-shrink: 0;
    }
    .brand-dot {
      width: 27px;
      height: 27px;
      border-radius: 7px;
      background: linear-gradient(135deg, #3b82f6, #06b6d4);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 13px;
      color: #fff;
      font-weight: 800;
      flex-shrink: 0;
    }
    .nav-links {
      display: flex;
      align-items: center;
      gap: 16px;
      font-size: 14px;
      color: var(--muted);
      white-space: nowrap;
    }
    .nav-links a { white-space: nowrap; flex-shrink: 0; }
    .nav-links a:hover { color: var(--text); }
    .nav-actions { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
    .lang-btn {
      padding: 6px 11px;
      border-radius: 8px;
      border: 1px solid rgba(148, 163, 184, 0.34);
      background: rgba(15, 23, 42, 0.88);
      color: #f8fafc;
      font-size: 12.5px;
      font-weight: 700;
      cursor: pointer;
      line-height: 1.2;
      white-space: nowrap;
      flex-shrink: 0;
    }
    .lang-btn:hover { border-color: rgba(148, 163, 184, 0.6); }

    /* Buttons */
    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      padding: 10px 18px;
      border-radius: 9px;
      font-size: 14px;
      font-weight: 600;
      border: 1px solid transparent;
      cursor: pointer;
      transition: all 0.15s ease;
      white-space: nowrap;
    }
    .btn:disabled { opacity: 0.42; cursor: not-allowed; transform: none !important; }
    .btn-primary {
      background: var(--accent);
      color: #fff;
      box-shadow: 0 6px 22px rgba(59, 130, 246, 0.34);
    }
    .btn-primary:hover:not(:disabled) { background: var(--accent-hover); transform: translateY(-1px); }
    .btn-secondary {
      background: var(--surface-2);
      color: var(--text);
      border-color: rgba(148, 163, 184, 0.3);
    }
    .btn-secondary:hover:not(:disabled) { background: #1d2740; border-color: rgba(148, 163, 184, 0.45); }
    .btn-success {
      background: rgba(16, 185, 129, 0.14);
      color: #6ee7b7;
      border-color: rgba(16, 185, 129, 0.38);
    }
    .btn-success:hover:not(:disabled) { background: rgba(16, 185, 129, 0.24); }
    .btn-danger {
      background: rgba(239, 68, 68, 0.14);
      color: #fca5a5;
      border-color: rgba(239, 68, 68, 0.35);
    }
    .btn-danger:hover:not(:disabled) { background: rgba(239, 68, 68, 0.24); }
    .btn-sm { padding: 8px 13px; font-size: 13px; }
    .btn-lg { padding: 13px 24px; font-size: 15px; }

    /* Hero */
    .hero { padding: 80px 0 56px; text-align: center; }
    .pill {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 6px 14px;
      border-radius: 999px;
      background: rgba(245, 158, 11, 0.1);
      border: 1px solid rgba(245, 158, 11, 0.32);
      color: #fcd34d;
      font-size: 13px;
      font-weight: 500;
      margin-bottom: 22px;
    }
    .pulse {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: var(--amber);
      box-shadow: 0 0 0 4px rgba(245, 158, 11, 0.22);
      flex-shrink: 0;
    }
    h1 {
      font-size: clamp(33px, 5.2vw, 56px);
      line-height: 1.08;
      letter-spacing: -0.03em;
      margin: 0 auto 20px;
      max-width: 840px;
      background: linear-gradient(180deg, #ffffff 32%, #93c5fd 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }
    .hero-sub {
      font-size: clamp(16px, 2vw, 18.5px);
      color: var(--muted);
      max-width: 700px;
      margin: 0 auto 30px;
    }
    .hero-cta {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 14px;
      margin-bottom: 24px;
    }
    .trust-bar {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 18px;
      font-size: 13px;
      color: var(--muted);
      margin-bottom: 42px;
    }
    .trust-bar span { display: inline-flex; align-items: center; gap: 6px; }
    .check { color: var(--green); font-weight: 700; }

    /* Interactive Playground */
    .playground {
      max-width: 900px;
      margin: 0 auto;
      background: #0a0f1d;
      border: 1px solid var(--border-strong);
      border-radius: 16px;
      overflow: hidden;
      text-align: left;
      box-shadow: 0 26px 65px rgba(0, 0, 0, 0.55);
    }
    .pg-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 12px;
      padding: 14px 20px;
      background: #11192e;
      border-bottom: 1px solid var(--border);
    }
    .pg-title { font-size: 13.5px; font-weight: 700; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .dot-live {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: var(--green);
      box-shadow: 0 0 0 4px rgba(16, 185, 129, 0.22);
    }
    .pg-meta { display: flex; align-items: center; gap: 10px; font-size: 12.5px; }
    .status-badge {
      padding: 3px 10px;
      border-radius: 99px;
      font-weight: 600;
      font-size: 12px;
      background: rgba(148, 163, 184, 0.14);
      color: #cbd5e1;
    }
    .status-ok { background: rgba(16, 185, 129, 0.18); color: #34d399; }
    .status-warn { background: rgba(245, 158, 11, 0.18); color: #fcd34d; }
    .status-err { background: rgba(239, 68, 68, 0.18); color: #fca5a5; }
    .pg-body { padding: 20px; }
    .pg-actions { display: flex; flex-wrap: wrap; gap: 9px; margin-bottom: 18px; }
    .seat-panel {
      background: #0f1629;
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 13px 16px;
      margin-bottom: 16px;
    }
    .seat-row {
      display: flex;
      justify-content: space-between;
      font-size: 13px;
      margin-bottom: 8px;
      gap: 10px;
      flex-wrap: wrap;
    }
    .bar-track {
      height: 8px;
      background: rgba(148, 163, 184, 0.16);
      border-radius: 99px;
      overflow: hidden;
    }
    .bar-fill {
      height: 100%;
      width: 0%;
      background: linear-gradient(90deg, #3b82f6, #06b6d4);
      transition: width 0.25s ease, background 0.25s ease;
    }
    .pg-out {
      margin: 0;
      padding: 16px;
      border-radius: 10px;
      background: #060912;
      border: 1px solid var(--border);
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 12.5px;
      line-height: 1.6;
      color: #cbd5e1;
      white-space: pre-wrap;
      word-break: break-word;
      overflow-x: auto;
      min-height: 155px;
    }

    /* Code Window */
    .code-shell {
      max-width: 900px;
      margin: 0 auto;
      background: #0b101c;
      border: 1px solid rgba(148, 163, 184, 0.25);
      border-radius: 14px;
      overflow: hidden;
      text-align: left;
      box-shadow: 0 22px 52px rgba(0, 0, 0, 0.45);
    }
    .code-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 10px 14px;
      background: #111829;
      border-bottom: 1px solid var(--border);
      gap: 12px;
      flex-wrap: wrap;
    }
    .code-tabs { display: flex; gap: 6px; flex-wrap: wrap; }
    .tab-btn {
      background: transparent;
      color: var(--muted);
      border: 1px solid transparent;
      padding: 6px 12px;
      border-radius: 7px;
      font-size: 13px;
      font-weight: 500;
      cursor: pointer;
    }
    .tab-btn.active {
      background: rgba(59, 130, 246, 0.16);
      border-color: rgba(59, 130, 246, 0.45);
      color: #93c5fd;
    }
    .code-body {
      margin: 0;
      padding: 20px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 13px;
      line-height: 1.65;
      color: #cbd5e1;
      white-space: pre-wrap;
      word-break: break-word;
      overflow-x: auto;
    }

    /* Sections */
    section { padding: 72px 0; border-top: 1px solid var(--border); }
    .section-head { text-align: center; max-width: 680px; margin: 0 auto 42px; }
    .eyebrow {
      text-transform: uppercase;
      letter-spacing: 0.08em;
      font-size: 12px;
      font-weight: 700;
      color: #60a5fa;
      margin-bottom: 10px;
    }
    h2 {
      font-size: clamp(26px, 3.6vw, 38px);
      line-height: 1.18;
      letter-spacing: -0.025em;
      margin: 0 0 12px;
    }
    .section-sub { color: var(--muted); margin: 0; font-size: 16px; }

    /* Grids & Cards */
    .grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; }
    .grid-3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 20px; }
    .card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 26px;
    }
    .card h3 { margin: 0 0 10px; font-size: 18px; letter-spacing: -0.01em; }
    .card p { margin: 0; color: var(--muted); font-size: 14.5px; }
    .icon-box {
      width: 38px;
      height: 38px;
      border-radius: 9px;
      background: rgba(59, 130, 246, 0.12);
      border: 1px solid rgba(59, 130, 246, 0.25);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 18px;
      margin-bottom: 16px;
    }

    /* Concierge Migration Banner */
    .mig-banner {
      background: linear-gradient(135deg, rgba(59, 130, 246, 0.16), rgba(6, 182, 212, 0.08) 55%, rgba(15, 21, 35, 0.96));
      border: 1px solid rgba(59, 130, 246, 0.45);
      border-radius: 16px;
      padding: 30px 32px;
      margin-bottom: 30px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 24px;
      flex-wrap: wrap;
    }
    .mig-banner h3 { margin: 0 0 8px; font-size: 22px; letter-spacing: -0.02em; }
    .mig-banner p { margin: 0; color: #cbd5e1; font-size: 14.5px; max-width: 640px; }

    /* Comparison Table */
    .table-wrap {
      overflow-x: auto;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 14px;
    }
    table { width: 100%; border-collapse: collapse; font-size: 14px; text-align: left; }
    th, td { padding: 15px 18px; border-bottom: 1px solid var(--border); }
    th { color: var(--muted); font-weight: 600; background: rgba(255, 255, 255, 0.02); }
    tr:last-child td { border-bottom: none; }
    .col-highlight { background: rgba(59, 130, 246, 0.08); color: #fff; font-weight: 600; }

    /* Pricing */
    .price-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 28px;
      display: flex;
      flex-direction: column;
      position: relative;
    }
    .price-card.featured {
      background: linear-gradient(180deg, rgba(59, 130, 246, 0.16), rgba(15, 21, 35, 0.98) 48%);
      border-color: rgba(59, 130, 246, 0.62);
      box-shadow: 0 20px 50px rgba(37, 99, 235, 0.2);
    }
    .ribbon {
      position: absolute;
      top: -12px;
      right: 18px;
      background: var(--accent);
      color: #fff;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      padding: 4px 10px;
      border-radius: 99px;
    }
    .price-tier { font-size: 15px; font-weight: 600; color: #93c5fd; margin-bottom: 10px; }
    .price-num { font-size: 40px; font-weight: 800; letter-spacing: -0.03em; line-height: 1; }
    .price-unit { font-size: 14px; color: var(--muted); font-weight: 500; }
    .price-desc { font-size: 14px; color: var(--muted); margin: 12px 0 20px; min-height: 44px; }
    .feat-list { list-style: none; padding: 0; margin: 0 0 26px; flex: 1; }
    .feat-list li {
      font-size: 14px;
      color: #cbd5e1;
      padding: 6px 0;
      display: flex;
      gap: 9px;
      align-items: flex-start;
    }

    /* Waitlist */
    .waitlist-box {
      max-width: 740px;
      margin: 0 auto;
      background: var(--surface);
      border: 1px solid var(--border-strong);
      border-radius: 16px;
      padding: 34px;
      text-align: center;
    }
    .wl-form { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 22px; }
    .wl-form input, .wl-form select {
      flex: 1;
      min-width: 210px;
      padding: 13px 14px;
      border-radius: 9px;
      border: 1px solid rgba(148, 163, 184, 0.3);
      background: var(--bg);
      color: var(--text);
      font-size: 14.5px;
    }
    #msg { margin-top: 14px; font-size: 14px; min-height: 22px; }

    /* FAQ */
    .faq-list { max-width: 760px; margin: 0 auto; display: flex; flex-direction: column; gap: 12px; }
    details {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 18px 20px;
    }
    summary { cursor: pointer; font-weight: 600; font-size: 15.5px; list-style: none; display: flex; justify-content: space-between; align-items: center; gap: 12px; }
    summary::-webkit-details-marker { display: none; }
    summary::after { content: "+"; color: var(--muted); font-size: 20px; font-weight: 400; flex-shrink: 0; }
    details[open] summary::after { content: "-"; }
    details p { margin: 12px 0 0; color: var(--muted); font-size: 14.5px; }

    /* Footer */
    footer {
      border-top: 1px solid var(--border);
      padding: 36px 0 48px;
      color: var(--muted);
      font-size: 13.5px;
    }
    .foot-inner { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 16px; }
    .foot-links { display: flex; gap: 20px; flex-wrap: wrap; }
    .foot-links a:hover { color: var(--text); }

    @media (max-width: 960px) {
      .nav-links { display: none; }
      .grid-2, .grid-3 { grid-template-columns: 1fr; }
      .hero { padding: 54px 0 42px; }
    }
  </style>
</head>
<body>

  <header class="nav">
    <div class="container nav-inner">
      <a href="${HUB_URL}" class="brand">
        <span class="brand-dot">U</span>
        <span>${t.nav.brand}</span>
      </a>
      <nav class="nav-links">
        <a href="#playground">${t.nav.sandbox}</a>
        <a href="#migration">${t.nav.migration}</a>
        <a href="#compare">${t.nav.compare}</a>
        <a href="#pricing">${t.nav.pricing}</a>
        <a href="${AGENTS_URL}">${t.nav.agents}</a>
        <a href="${GITHUB_URL}" target="_blank" rel="noopener">${t.nav.github}</a>
      </nav>
      <div class="nav-actions">
        <a href="#waitlist" class="btn btn-secondary btn-sm">${t.nav.freeSandbox}</a>
        <a href="${STRIPE_FOUNDING_URL}" target="_blank" rel="noopener" class="btn btn-primary btn-sm">${t.nav.founding}</a>
        ${renderLangToggleButton(lang)}
      </div>
    </div>
  </header>

  <main>
    <div class="container hero">
      <div class="pill">
        <span class="pulse"></span>
        <span>${t.hero.pill}</span>
      </div>
      <h1>${t.hero.h1}</h1>
      <p class="hero-sub">${t.hero.sub}</p>
      <div class="hero-cta">
        <a href="${STRIPE_FOUNDING_URL}" target="_blank" rel="noopener" class="btn btn-primary btn-lg">${t.hero.ctaPrimary}</a>
        <a href="#playground" class="btn btn-secondary btn-lg">${t.hero.ctaSecondary}</a>
      </div>
      <div class="trust-bar">
        ${trustHtml}
      </div>

      <div id="playground" class="playground">
        <div class="pg-top">
          <div class="pg-title">
            <span class="dot-live"></span>
            <span>${t.pg.title}</span>
            <span style="font-weight:400;color:var(--muted);">${t.pg.subtitle}</span>
          </div>
          <div class="pg-meta">
            <span id="pg-latency" style="color:#94a3b8;">-- ms</span>
            <span id="pg-status" class="status-badge">${t.pg.statusInit}</span>
          </div>
        </div>
        <div class="pg-body">
          <div class="pg-actions">
            <button type="button" id="btn-lic-init" class="btn btn-primary btn-sm" onclick="licInit()">${t.pg.btnInit}</button>
            <button type="button" id="btn-lic-d1" class="btn btn-secondary btn-sm" onclick="licActivate('mac-m4-01','Mac mini M4')" disabled>${t.pg.btnD1}</button>
            <button type="button" id="btn-lic-d2" class="btn btn-secondary btn-sm" onclick="licActivate('win-pro-02','Windows Desktop')" disabled>${t.pg.btnD2}</button>
            <button type="button" id="btn-lic-d3" class="btn btn-danger btn-sm" onclick="licActivate('linux-ci-03','Linux 3rd Device')" disabled>${t.pg.btnD3}</button>
            <button type="button" id="btn-lic-off" class="btn btn-success btn-sm" onclick="licVerifyOffline()" disabled>${t.pg.btnOff}</button>
            <button type="button" id="btn-lic-deact" class="btn btn-secondary btn-sm" onclick="licDeactivate('mac-m4-01')" disabled>${t.pg.btnDeact}</button>
          </div>

          <div class="seat-panel">
            <div class="seat-row">
              <span id="pg-key-label" style="color:#cbd5e1;font-weight:600;">${t.pg.keyIdle}</span>
              <span id="pg-seat-text" style="color:#94a3b8;">${t.pg.seatsIdle}</span>
            </div>
            <div class="bar-track">
              <div id="pg-bar-fill" class="bar-fill"></div>
            </div>
          </div>

          <pre id="pg-output" class="pg-out">${t.pg.outInit}</pre>
        </div>
      </div>
    </div>

    <section id="migration">
      <div class="container">
        <div class="section-head">
          <div class="eyebrow">${t.migration.eyebrow}</div>
          <h2>${t.migration.h2}</h2>
          <p class="section-sub">${t.migration.sub}</p>
        </div>

        <div class="mig-banner">
          <div>
            <h3>${t.migration.bannerTitle}</h3>
            <p>${t.migration.bannerDescHtml}</p>
          </div>
          <a href="${STRIPE_FOUNDING_URL}" target="_blank" rel="noopener" class="btn btn-primary btn-lg">${t.migration.bannerCta}</a>
        </div>

        <div class="code-shell">
          <div class="code-header">
            <div class="code-tabs">
              <button type="button" class="tab-btn active" onclick="showTab('export', this)">${t.migration.tabs.export}</button>
              <button type="button" class="tab-btn" onclick="showTab('validate', this)">${t.migration.tabs.validate}</button>
              <button type="button" class="tab-btn" onclick="showTab('offline', this)">${t.migration.tabs.offline}</button>
              <button type="button" class="tab-btn" onclick="showTab('webhook', this)">${t.migration.tabs.webhook}</button>
            </div>
            <a href="${GITHUB_URL}" target="_blank" rel="noopener" style="font-size:12px;color:#93c5fd;">${t.migration.githubLink}</a>
          </div>
          <pre id="code-display" class="code-body"></pre>
        </div>
      </div>
    </section>

    <section id="features">
      <div class="container">
        <div class="section-head">
          <div class="eyebrow">${t.features.eyebrow}</div>
          <h2>${t.features.h2}</h2>
          <p class="section-sub">${t.features.sub}</p>
        </div>
        <div class="grid-2">
          ${featuresHtml}
        </div>
      </div>
    </section>

    <section id="compare">
      <div class="container">
        <div class="section-head">
          <div class="eyebrow">${t.compare.eyebrow}</div>
          <h2>${t.compare.h2}</h2>
          <p class="section-sub">${t.compare.sub}</p>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>${t.compare.headers[0]}</th>
                <th>${t.compare.headers[1]}</th>
                <th>${t.compare.headers[2]}</th>
                <th class="col-highlight">${t.compare.headers[3]}</th>
              </tr>
            </thead>
            <tbody>
              ${compareRowsHtml}
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <section id="pricing">
      <div class="container">
        <div class="section-head">
          <div class="eyebrow">${t.pricing.eyebrow}</div>
          <h2>${t.pricing.h2}</h2>
          <p class="section-sub">${t.pricing.sub}</p>
        </div>
        <div class="grid-3">
          ${pricingHtml}
        </div>
      </div>
    </section>

    <section id="waitlist">
      <div class="container">
        <div class="waitlist-box">
          <div class="eyebrow">${t.waitlist.eyebrow}</div>
          <h2 style="margin-bottom:10px;">${t.waitlist.h2}</h2>
          <p class="section-sub">${t.waitlist.sub}</p>
          <form id="wl" class="wl-form">
            <input type="email" id="email" required placeholder="${t.waitlist.emailPlaceholder}" />
            <select id="provider">
              ${optionsHtml}
            </select>
            <button type="submit" id="wl-btn" class="btn btn-primary">${t.waitlist.btn}</button>
          </form>
          <div id="msg"></div>
        </div>
      </div>
    </section>

    <section id="faq">
      <div class="container">
        <div class="section-head">
          <div class="eyebrow">${t.faq.eyebrow}</div>
          <h2>${t.faq.h2}</h2>
        </div>
        <div class="faq-list">
          ${faqHtml}
        </div>
      </div>
    </section>
  </main>

  <footer style="padding-bottom:92px;">
    <div class="container foot-inner" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:14px;">
      <div>${t.footer.copy}</div>
      <div class="foot-links" style="display:flex;gap:16px;flex-wrap:wrap;align-items:center;">
        <a href="https://aiptv.io">aiptv.io</a>
        <a href="https://keys.aiptv.io">keys.aiptv.io</a>
        <a href="https://agents.aiptv.io">agents.aiptv.io</a>
        <a href="https://machub.aiptv.io">machub.aiptv.io</a>
        <a href="https://reseller.aiptv.io">reseller.aiptv.io</a>
        <a href="https://byok.aiptv.io">byok.aiptv.io</a>
        <a href="/terms?lang=${lang}">${lang === "zh" ? "用户协议" : "Terms"}</a>
        <a href="/privacy?lang=${lang}">${lang === "zh" ? "隐私说明" : "Privacy"}</a>
        <a href="https://github.com/bubu629/Universal-License-Infrastructure" target="_blank" rel="noopener">GitHub</a>
        <a href="mailto:licenses@aiptv.io">licenses@aiptv.io</a>
      </div>
    </div>
  </footer>

  ${renderSsrLangRuntime(lang, t.js)}
  <script>
    var T = window.__T__;
    var SNIPPETS = ${safeJson(KEYS_SNIPPETS)};
    var licState = {
      tenantId: null,
      licenseKey: null,
      pubKey: null,
      offlineToken: null,
      usedSeats: 0,
      maxSeats: 2
    };

    function fromBase64Url(str) {
      var pad = "=".repeat((4 - (str.length % 4)) % 4);
      var bin = atob((str + pad).replace(/-/g, "+").replace(/_/g, "/"));
      var arr = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      return arr;
    }

    function setLicButtons(enabled) {
      document.getElementById("btn-lic-d1").disabled = !enabled;
      document.getElementById("btn-lic-d2").disabled = !enabled;
      document.getElementById("btn-lic-d3").disabled = !enabled;
      document.getElementById("btn-lic-deact").disabled = !enabled;
      document.getElementById("btn-lic-off").disabled = !(enabled && licState.offlineToken);
    }

    function setLicUi(statusText, statusClass, latencyText, payloadObj, headerNote) {
      var st = document.getElementById("pg-status");
      st.textContent = statusText;
      st.className = "status-badge " + statusClass;
      if (latencyText !== null) {
        document.getElementById("pg-latency").textContent = latencyText;
      }
      var pct = Math.max(0, Math.min(100, (licState.usedSeats / licState.maxSeats) * 100));
      var bar = document.getElementById("pg-bar-fill");
      bar.style.width = pct + "%";
      bar.style.background = pct >= 100 ? "#f59e0b" : "linear-gradient(90deg, #3b82f6, #10b981)";

      if (licState.licenseKey) {
        document.getElementById("pg-key-label").textContent = T.keyPrefix + licState.licenseKey;
        document.getElementById("pg-seat-text").textContent =
          T.seatsPrefix + licState.usedSeats + " / " + licState.maxSeats + T.tokenSep + (licState.offlineToken ? T.tokenReady : T.tokenWait);
      }
      var prefix = headerNote ? ("// " + headerNote + "\\n") : "";
      document.getElementById("pg-output").textContent = prefix + JSON.stringify(payloadObj, null, 2);
    }

    async function licInit() {
      var btn = document.getElementById("btn-lic-init");
      btn.disabled = true;
      btn.textContent = T.minting;
      var t0 = performance.now();
      try {
        var res = await fetch("/v1/licenses/playground/init", { method: "POST" });
        var data = await res.json();
        var ms = Math.round(performance.now() - t0);
        if (data.ok) {
          licState.tenantId = data.tenant_id;
          licState.licenseKey = data.license_key;
          licState.pubKey = data.signing_public_key;
          licState.offlineToken = null;
          licState.usedSeats = 0;
          licState.maxSeats = data.max_activations || 2;
          setLicButtons(true);
          setLicUi(T.readyStatus, "status-ok", ms + T.edgeUnit, data, "HTTP " + res.status);
        } else {
          setLicUi("HTTP " + res.status, "status-err", ms + " ms", data, "HTTP " + res.status);
        }
      } catch (e) {
        setLicButtons(Boolean(licState.licenseKey));
        setLicUi(T.netErr, "status-err", "-- ms", { error: String(e) }, "Error");
      } finally {
        btn.disabled = false;
        btn.textContent = T.resetBtn;
      }
    }

    async function licActivate(deviceUuid, deviceName) {
      if (!licState.licenseKey) return;
      var t0 = performance.now();
      try {
        var res = await fetch("/v1/licenses/activate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tenant_id: licState.tenantId,
            license_key: licState.licenseKey,
            device_uuid: deviceUuid,
            device_name: deviceName,
            app_version: "2.4.0"
          })
        });
        var data = await res.json();
        var ms = Math.round(performance.now() - t0);
        if (data.seats && typeof data.seats.used === "number") {
          licState.usedSeats = data.seats.used;
        }
        if (data.offline_token) {
          licState.offlineToken = data.offline_token;
        }
        setLicButtons(true);
        if (res.status === 200) {
          setLicUi(T.activatedStatus + " (" + deviceUuid + ")", "status-ok", ms + T.edgeUnit, data, T.activatedNote);
        } else {
          setLicUi(T.seatLimitStatus, "status-err", ms + T.edgeUnit, data, "HTTP " + res.status + " - " + T.seatLimitNote);
        }
      } catch (e) {
        setLicUi(T.netErr, "status-err", "-- ms", { error: String(e) }, "Error");
      }
    }

    async function licVerifyOffline() {
      if (!licState.offlineToken || !licState.pubKey) return;
      var t0 = performance.now();
      try {
        var parts = licState.offlineToken.split(".");
        var headerB64 = parts[0];
        var payloadB64 = parts[1];
        var sigB64 = parts[2];
        var payload = JSON.parse(new TextDecoder().decode(fromBase64Url(payloadB64)));
        var key = await crypto.subtle.importKey(
          "spki",
          fromBase64Url(licState.pubKey),
          { name: "Ed25519" },
          false,
          ["verify"]
        );
        var validSig = await crypto.subtle.verify(
          "Ed25519",
          key,
          fromBase64Url(sigB64),
          new TextEncoder().encode(headerB64 + "." + payloadB64)
        );
        var elapsed = (performance.now() - t0).toFixed(2);
        var expired = Boolean(payload.exp && payload.exp < Math.floor(Date.now() / 1000));
        setLicUi(
          validSig && !expired ? T.offOkStatus : T.offBadStatus,
          validSig && !expired ? "status-ok" : "status-err",
          elapsed + T.localCpuUnit,
          {
            network_requests_made: 0,
            algorithm: "Ed25519 (WebCrypto)",
            signature_valid: validSig,
            expired: expired,
            decoded_payload: payload
          },
          T.offHeader
        );
      } catch (e) {
        setLicUi(T.offUnsupported, "status-warn", "0 ms", {
          note: T.offUnsupportedNote,
          error: String(e)
        }, T.offLocalNote);
      }
    }

    async function licDeactivate(deviceUuid) {
      if (!licState.licenseKey) return;
      setLicButtons(false);
      var t0 = performance.now();
      try {
        var res = await fetch("/v1/licenses/deactivate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tenant_id: licState.tenantId,
            license_key: licState.licenseKey,
            device_uuid: deviceUuid
          })
        });
        var data = await res.json();
        var ms = Math.round(performance.now() - t0);
        if (data.deactivated) {
          licState.usedSeats = Math.max(0, licState.usedSeats - 1);
        }
        setLicButtons(true);
        setLicUi(
          data.deactivated ? (T.seatFreedStatus + " (" + deviceUuid + ")") : T.alreadyDeactStatus,
          data.deactivated ? "status-ok" : "status-warn",
          ms + T.edgeUnit,
          data,
          "HTTP " + res.status + " - " + (data.deactivated ? T.kvPurgedNote : T.seatFreeNote)
        );
      } catch (e) {
        setLicButtons(Boolean(licState.licenseKey));
        setLicUi(T.netErr, "status-err", "-- ms", { error: String(e) }, "Error");
      }
    }

    function showTab(key, btn) {
      document.getElementById("code-display").textContent = SNIPPETS[key];
      var btns = document.querySelectorAll(".tab-btn");
      for (var i = 0; i < btns.length; i++) btns[i].classList.remove("active");
      if (btn) btn.classList.add("active");
    }
    showTab("export", document.querySelector(".tab-btn"));

    document.getElementById("wl").addEventListener("submit", async function (e) {
      e.preventDefault();
      var btn = document.getElementById("wl-btn");
      var msg = document.getElementById("msg");
      btn.disabled = true;
      btn.textContent = T.submitting;
      try {
        var res = await fetch("/v1/waitlist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: document.getElementById("email").value,
            current_provider: document.getElementById("provider").value
          })
        });
        var data = await res.json();
        if (data.ok) {
          msg.style.color = "#34d399";
          msg.textContent = T.wlOk;
          document.getElementById("email").value = "";
        } else {
          msg.style.color = "#f87171";
          msg.textContent = data.error || T.wlErr;
        }
      } catch (err) {
        msg.style.color = "#f87171";
        msg.textContent = T.wlNetErr;
      } finally {
        btn.disabled = false;
        btn.textContent = T.wlBtn;
      }
    });
  </script>
</body>
</html>`;
}
