import { STRIPE_FOUNDING_URL } from "./plans";
import { AGENTS_COPY } from "./copy/agents";
import { type Lang, renderLangToggleButton, renderSsrLangRuntime, safeJson } from "./i18n_ssr";

const API_BASE = "https://agents.aiptv.io";
const HUB_URL = "https://aiptv.io";
const KEYS_URL = "https://keys.aiptv.io";
const GITHUB_URL = "https://github.com/bubu629/Universal-License-Infrastructure";

const AGENT_SNIPPETS = {
  issue: `curl -X POST ${API_BASE}/v1/agents/credentials \\
  -H 'Authorization: Bearer YOUR_TENANT_API_KEY' \\
  -H 'Content-Type: application/json' \\
  -d '{
    "agent_name": "procurement-bot-01",
    "allowed_scopes": ["pdf:parse", "search:*"],
    "call_limit": 500,
    "spending_limit_cents": 2500,
    "payment_protocol": "x402"
  }'`,
  auth: `// Gate paid API or MCP tool calls in <50ms
const res = await fetch('${API_BASE}/v1/agents/authorize', {
  method: 'POST',
  headers: {
    'Authorization': 'Bearer agt_live_...',
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    scope: 'pdf:parse',
    cost_cents: 5,
    request_id: 'req_20261220_001'
  })
});
// 200 OK -> { allowed: true, remaining_cents: 2495 }
// 402 Payment Required -> X-Payment-Required: true`,
  kill: `# Top up an agent after Stripe / x402 settlement
curl -X POST ${API_BASE}/v1/agents/credentials/agt_6451796b/topup \\
  -H 'Authorization: Bearer YOUR_TENANT_API_KEY' \\
  -H 'Content-Type: application/json' \\
  -d '{"add_cents": 5000, "add_calls": 1000}'

# Emergency Kill Switch: revoke a runaway agent instantly
curl -X POST ${API_BASE}/v1/agents/credentials/agt_6451796b/revoke \\
  -H 'Authorization: Bearer YOUR_TENANT_API_KEY'`,
  mcp: `// Reusable guard middleware for MCP Tool / Paid API handlers
async function guardToolCall(agentToken, scope, costCents, reqId) {
  const res = await fetch('${API_BASE}/v1/agents/authorize', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + agentToken, 'Content-Type': 'application/json' },
    body: JSON.stringify({ scope, cost_cents: costCents, request_id: reqId })
  });
  const data = await res.json();
  if (res.status === 402) throw new Error('TOPUP_REQUIRED:' + data.payment_protocol);
  if (!res.ok) throw new Error('AGENT_DENIED:' + data.error);
  return data;
}`,
};

export function renderAgentLandingPage(lang: Lang = "en"): string {
  const t = AGENTS_COPY[lang] || AGENTS_COPY.en;
  const htmlLang = lang === "zh" ? "zh-CN" : "en";

  const chipsHtml = t.hero.chips
    .map((chip) => `<span class="eco-chip">${chip}</span>`)
    .join("\n        ");

  const stepsHtml = t.arch.steps
    .map(
      (s) => `<div class="arch-card">
            <div class="arch-step">${s.step}</div>
            <h3>${s.title}</h3>
            <p>${s.descHtml}</p>
          </div>`
    )
    .join("\n          ");

  const compareRowsHtml = t.compare.rows
    .map(
      ([cap, llm, raw, edge]) => `<tr>
                <td><strong>${cap}</strong></td>
                <td>${llm}</td>
                <td>${raw}</td>
                <td class="col-highlight">${edge}</td>
              </tr>`
    )
    .join("\n              ");

  const pricingHtml = t.pricing.tiers
    .map((tier) => {
      const feats = tier.feats
        .map((f) => `<li><span class="check">&#10003;</span> ${f}</li>`)
        .join("\n              ");
      const href = tier.external ? STRIPE_FOUNDING_URL : "#early";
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

  const faqHtml = t.faq.items
    .map(
      (item, idx) => `<details${idx === 0 ? " open" : ""}>
            <summary>${item.q}</summary>
            <p>${item.aHtml}</p>
          </details>`
    )
    .join("\n          ");

  const optionsHtml = t.early.options
    .map(([val, label]) => `<option value="${val}">${label}</option>`)
    .join("\n              ");

  return `<!doctype html>
<html lang="${htmlLang}" data-ssr-i18n="1">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${t.meta.title}</title>
  <meta name="description" content="${t.meta.description}" />
  <style>
    :root {
      --bg: #060812;
      --surface: #0f1424;
      --surface-2: #161d33;
      --border: rgba(148, 163, 184, 0.16);
      --border-strong: rgba(168, 85, 247, 0.42);
      --text: #f8fafc;
      --muted: #94a3b8;
      --accent: #8b5cf6;
      --accent-hover: #7c3aed;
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
        radial-gradient(960px 520px at 50% -140px, rgba(139, 92, 246, 0.24), transparent 68%),
        radial-gradient(640px 380px at 88% 12%, rgba(59, 130, 246, 0.12), transparent 60%),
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
      background: rgba(6, 8, 18, 0.82);
      border-bottom: 1px solid var(--border);
    }
    .nav-inner { display: flex; align-items: center; justify-content: space-between; height: 64px; gap: 12px; }
    .brand { display: flex; align-items: center; gap: 10px; font-weight: 700; font-size: 15.5px; letter-spacing: -0.02em; white-space: nowrap; flex-shrink: 0; }
    .brand-dot {
      width: 27px; height: 27px; border-radius: 7px;
      background: linear-gradient(135deg, #8b5cf6, #3b82f6);
      display: inline-flex; align-items: center; justify-content: center;
      font-size: 12px; font-weight: 800; color: #fff; flex-shrink: 0;
    }
    .nav-links { display: flex; gap: 16px; font-size: 14px; color: var(--muted); white-space: nowrap; }
    .nav-links a { white-space: nowrap; flex-shrink: 0; }
    .nav-links a:hover { color: var(--text); }
    .nav-actions { display: flex; gap: 8px; align-items: center; flex-shrink: 0; }
    .lang-btn {
      padding: 6px 11px; border-radius: 8px; border: 1px solid rgba(148, 163, 184, 0.34);
      background: rgba(15, 23, 42, 0.88); color: #f8fafc; font-size: 12.5px; font-weight: 700;
      cursor: pointer; line-height: 1.2; white-space: nowrap; flex-shrink: 0;
    }
    .lang-btn:hover { border-color: rgba(148, 163, 184, 0.6); }

    /* Buttons */
    .btn {
      display: inline-flex; align-items: center; justify-content: center; gap: 8px;
      padding: 10px 18px; border-radius: 9px; font-size: 14px; font-weight: 600;
      border: 1px solid transparent; cursor: pointer; transition: all 0.15s ease; white-space: nowrap;
    }
    .btn:disabled { opacity: 0.42; cursor: not-allowed; transform: none !important; }
    .btn-primary { background: var(--accent); color: #fff; box-shadow: 0 6px 22px rgba(139, 92, 246, 0.34); }
    .btn-primary:hover:not(:disabled) { background: var(--accent-hover); transform: translateY(-1px); }
    .btn-secondary { background: var(--surface-2); color: var(--text); border-color: rgba(148, 163, 184, 0.3); }
    .btn-secondary:hover:not(:disabled) { background: #1f2a47; border-color: rgba(148, 163, 184, 0.45); }
    .btn-success { background: rgba(16, 185, 129, 0.14); color: #6ee7b7; border-color: rgba(16, 185, 129, 0.38); }
    .btn-success:hover:not(:disabled) { background: rgba(16, 185, 129, 0.24); }
    .btn-danger { background: rgba(239, 68, 68, 0.14); color: #fca5a5; border-color: rgba(239, 68, 68, 0.35); }
    .btn-danger:hover:not(:disabled) { background: rgba(239, 68, 68, 0.24); }
    .btn-sm { padding: 8px 13px; font-size: 13px; }
    .btn-lg { padding: 13px 24px; font-size: 15px; }

    /* Hero */
    .hero { padding: 80px 0 56px; text-align: center; }
    .pill {
      display: inline-flex; align-items: center; gap: 8px;
      padding: 6px 14px; border-radius: 999px;
      background: rgba(139, 92, 246, 0.14);
      border: 1px solid rgba(168, 85, 247, 0.38);
      color: #ddd6fe; font-size: 13px; font-weight: 500; margin-bottom: 22px;
    }
    .dot-live {
      width: 7px; height: 7px; border-radius: 50%; background: var(--green);
      box-shadow: 0 0 0 4px rgba(16, 185, 129, 0.22); flex-shrink: 0;
    }
    h1 {
      font-size: clamp(32px, 5vw, 56px); line-height: 1.08; letter-spacing: -0.03em;
      margin: 0 auto 20px; max-width: 840px;
      background: linear-gradient(180deg, #ffffff 32%, #c4b5fd 100%);
      -webkit-background-clip: text; -webkit-text-fill-color: transparent;
    }
    .hero-sub { font-size: clamp(16px, 2vw, 18.5px); color: var(--muted); max-width: 690px; margin: 0 auto 30px; }
    .hero-cta { display: flex; flex-wrap: wrap; justify-content: center; gap: 14px; margin-bottom: 26px; }
    .eco-bar {
      display: flex; flex-wrap: wrap; justify-content: center; gap: 10px;
      margin: 0 auto 44px; max-width: 760px;
    }
    .eco-chip {
      font-size: 12px; color: #cbd5e1; background: rgba(255, 255, 255, 0.04);
      border: 1px solid var(--border); padding: 4px 11px; border-radius: 99px;
    }

    /* Interactive Playground */
    .playground {
      max-width: 920px;
      margin: 0 auto;
      background: #0a0e1b;
      border: 1px solid var(--border-strong);
      border-radius: 16px;
      overflow: hidden;
      text-align: left;
      box-shadow: 0 26px 65px rgba(0, 0, 0, 0.55);
    }
    .pg-top {
      display: flex; align-items: center; justify-content: space-between;
      flex-wrap: wrap; gap: 12px;
      padding: 14px 20px;
      background: #12182c;
      border-bottom: 1px solid var(--border);
    }
    .pg-title { font-size: 13.5px; font-weight: 700; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .pg-meta { display: flex; align-items: center; gap: 10px; font-size: 12.5px; }
    .status-badge {
      padding: 3px 10px; border-radius: 99px; font-weight: 600; font-size: 12px;
      background: rgba(148, 163, 184, 0.14); color: #cbd5e1;
    }
    .status-ok { background: rgba(16, 185, 129, 0.18); color: #34d399; }
    .status-warn { background: rgba(245, 158, 11, 0.18); color: #fcd34d; }
    .status-err { background: rgba(239, 68, 68, 0.18); color: #fca5a5; }
    .pg-body { padding: 20px; }
    .pg-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 18px; }
    .budget-panel {
      background: #0f1526; border: 1px solid var(--border); border-radius: 10px;
      padding: 13px 16px; margin-bottom: 16px;
    }
    .budget-row { display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 8px; gap: 10px; flex-wrap: wrap; }
    .bar-track { height: 8px; background: rgba(148, 163, 184, 0.16); border-radius: 99px; overflow: hidden; }
    .bar-fill {
      height: 100%; width: 100%;
      background: linear-gradient(90deg, #8b5cf6, #10b981);
      transition: width 0.25s ease, background 0.25s ease;
    }
    .pg-out {
      margin: 0; padding: 16px; border-radius: 10px;
      background: #060912; border: 1px solid var(--border);
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 12.5px; line-height: 1.6; color: #cbd5e1;
      white-space: pre-wrap; word-break: break-word;
      overflow-x: auto; min-height: 150px;
    }
    .audit-strip {
      margin-top: 14px;
      background: #0d1222;
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 10px 14px;
    }
    .audit-head {
      font-size: 11.5px; text-transform: uppercase; letter-spacing: 0.06em;
      color: var(--muted); font-weight: 700; margin-bottom: 6px;
    }
    .audit-list {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 12px; color: #94a3b8;
      display: flex; flex-direction: column; gap: 4px;
    }
    .audit-item { display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; }

    /* Sections */
    section { padding: 72px 0; border-top: 1px solid var(--border); }
    .section-head { text-align: center; max-width: 680px; margin: 0 auto 42px; }
    .eyebrow {
      text-transform: uppercase; letter-spacing: 0.08em; font-size: 12px;
      font-weight: 700; color: #a78bfa; margin-bottom: 10px;
    }
    h2 { font-size: clamp(26px, 3.6vw, 38px); line-height: 1.18; letter-spacing: -0.025em; margin: 0 0 12px; }
    .section-sub { color: var(--muted); margin: 0; font-size: 16px; }

    /* Architecture & Code */
    .arch-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; margin-bottom: 30px; }
    .arch-card { background: var(--surface); border: 1px solid var(--border); border-radius: 14px; padding: 22px; }
    .arch-step { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: #c4b5fd; margin-bottom: 8px; }
    .arch-card h3 { margin: 0 0 8px; font-size: 17px; }
    .arch-card p { margin: 0; color: var(--muted); font-size: 14px; }

    .code-shell {
      background: #090d18; border: 1px solid var(--border); border-radius: 14px; overflow: hidden; text-align: left;
    }
    .code-header {
      display: flex; align-items: center; justify-content: space-between;
      padding: 10px 14px; background: #12182b; border-bottom: 1px solid var(--border); gap: 10px; flex-wrap: wrap;
    }
    .code-tabs { display: flex; gap: 6px; flex-wrap: wrap; }
    .tab-btn {
      background: transparent; color: var(--muted); border: 1px solid transparent;
      padding: 6px 12px; border-radius: 7px; font-size: 13px; font-weight: 500; cursor: pointer;
    }
    .tab-btn.active { background: rgba(139, 92, 246, 0.18); border-color: rgba(168, 85, 247, 0.45); color: #ddd6fe; }
    .code-body {
      margin: 0; padding: 20px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 13px; line-height: 1.62; color: #cbd5e1; white-space: pre-wrap; word-break: break-word; overflow-x: auto;
    }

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
    .col-highlight { background: rgba(139, 92, 246, 0.1); color: #fff; font-weight: 600; }

    /* Pricing */
    .grid-3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 20px; }
    .price-card {
      background: var(--surface); border: 1px solid var(--border); border-radius: 16px;
      padding: 28px; display: flex; flex-direction: column; position: relative;
    }
    .price-card.featured {
      background: linear-gradient(180deg, rgba(139, 92, 246, 0.16), rgba(15, 20, 36, 0.98) 48%);
      border-color: rgba(168, 85, 247, 0.6);
      box-shadow: 0 20px 50px rgba(124, 58, 237, 0.2);
    }
    .ribbon {
      position: absolute; top: -12px; right: 18px; background: var(--accent); color: #fff;
      font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em;
      padding: 4px 10px; border-radius: 99px;
    }
    .price-tier { font-size: 15px; font-weight: 600; color: #c4b5fd; margin-bottom: 10px; }
    .price-num { font-size: 40px; font-weight: 800; letter-spacing: -0.03em; line-height: 1; }
    .price-unit { font-size: 14px; color: var(--muted); font-weight: 500; }
    .price-desc { font-size: 14px; color: var(--muted); margin: 12px 0 20px; min-height: 44px; }
    .feat-list { list-style: none; padding: 0; margin: 0 0 26px; flex: 1; }
    .feat-list li { font-size: 14px; color: #cbd5e1; padding: 6px 0; display: flex; gap: 9px; }
    .check { color: var(--green); font-weight: 700; }

    /* FAQ & Waitlist */
    .faq-list { max-width: 760px; margin: 0 auto; display: flex; flex-direction: column; gap: 12px; }
    details { background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 18px 20px; }
    summary { cursor: pointer; font-weight: 600; font-size: 15.5px; list-style: none; display: flex; justify-content: space-between; align-items: center; gap: 12px; }
    summary::-webkit-details-marker { display: none; }
    summary::after { content: "+"; color: var(--muted); font-size: 20px; font-weight: 400; flex-shrink: 0; }
    details[open] summary::after { content: "-"; }
    details p { margin: 12px 0 0; color: var(--muted); font-size: 14.5px; }

    .cta-box {
      max-width: 740px; margin: 0 auto; background: var(--surface);
      border: 1px solid var(--border-strong); border-radius: 16px; padding: 34px; text-align: center;
    }
    .wl-form { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 20px; }
    .wl-form input, .wl-form select {
      flex: 1; min-width: 210px; padding: 13px 14px; border-radius: 9px;
      border: 1px solid rgba(148, 163, 184, 0.3); background: var(--bg); color: var(--text); font-size: 14.5px;
    }
    #msg { margin-top: 12px; font-size: 14px; min-height: 20px; }

    footer { border-top: 1px solid var(--border); padding: 34px 0 46px; color: var(--muted); font-size: 13.5px; }
    .foot-inner { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 14px; }
    .foot-links { display: flex; gap: 20px; flex-wrap: wrap; }
    .foot-links a:hover { color: var(--text); }

    @media (max-width: 960px) {
      .nav-links { display: none; }
      .arch-grid, .grid-3 { grid-template-columns: 1fr; }
      .hero { padding: 54px 0 42px; }
    }
  </style>
</head>
<body>
  <header class="nav">
    <div class="container nav-inner">
      <a href="${HUB_URL}" class="brand">
        <span class="brand-dot">AC</span>
        <span>${t.nav.brand}</span>
      </a>
      <nav class="nav-links">
        <a href="#playground">${t.nav.sandbox}</a>
        <a href="#architecture">${t.nav.docs}</a>
        <a href="#compare">${t.nav.compare}</a>
        <a href="#pricing">${t.nav.pricing}</a>
        <a href="${KEYS_URL}">${t.nav.keys}</a>
      </nav>
      <div class="nav-actions">
        <a href="#early" class="btn btn-secondary btn-sm">${t.nav.freeKey}</a>
        <a href="${STRIPE_FOUNDING_URL}" target="_blank" rel="noopener" class="btn btn-primary btn-sm">${t.nav.founding}</a>
        ${renderLangToggleButton(lang)}
      </div>
    </div>
  </header>

  <main>
    <div class="container hero">
      <div class="pill">
        <span class="dot-live"></span>
        <span>${t.hero.pill}</span>
      </div>
      <h1>${t.hero.h1}</h1>
      <p class="hero-sub">${t.hero.sub}</p>
      <div class="hero-cta">
        <a href="#playground" class="btn btn-primary btn-lg">${t.hero.ctaPrimary}</a>
        <a href="${STRIPE_FOUNDING_URL}" target="_blank" rel="noopener" class="btn btn-secondary btn-lg">${t.hero.ctaSecondary}</a>
      </div>
      <div class="eco-bar">
        ${chipsHtml}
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
            <button type="button" id="btn-pg-init" class="btn btn-primary btn-sm" onclick="pgInit()">${t.pg.btnInit}</button>
            <button type="button" id="btn-pg-spend" class="btn btn-secondary btn-sm" onclick="pgSpend()" disabled>${t.pg.btnSpend}</button>
            <button type="button" id="btn-pg-replay" class="btn btn-secondary btn-sm" onclick="pgReplay()" disabled>${t.pg.btnReplay}</button>
            <button type="button" id="btn-pg-scope" class="btn btn-secondary btn-sm" onclick="pgScope()" disabled>${t.pg.btnScope}</button>
            <button type="button" id="btn-pg-cap" class="btn btn-danger btn-sm" onclick="pgOverBudget()" disabled>${t.pg.btnCap}</button>
            <button type="button" id="btn-pg-topup" class="btn btn-success btn-sm" onclick="pgTopup()" disabled>${t.pg.btnTopup}</button>
            <button type="button" id="btn-pg-kill" class="btn btn-danger btn-sm" onclick="pgRevoke()" disabled>${t.pg.btnKill}</button>
          </div>

          <div class="budget-panel">
            <div class="budget-row">
              <span id="pg-agent-label" style="color:#cbd5e1;font-weight:600;">${t.pg.agentIdle}</span>
              <span id="pg-budget-text" style="color:#94a3b8;">${t.pg.budgetIdle}</span>
            </div>
            <div class="bar-track">
              <div id="pg-bar-fill" class="bar-fill" style="width:100%;"></div>
            </div>
          </div>

          <pre id="pg-output" class="pg-out">${t.pg.outInit}</pre>

          <div class="audit-strip">
            <div class="audit-head">${t.pg.auditHead}</div>
            <div id="pg-audit" class="audit-list">
              <div class="audit-item"><span>${t.pg.auditIdle}</span><span>--</span></div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <section id="architecture">
      <div class="container">
        <div class="section-head">
          <div class="eyebrow">${t.arch.eyebrow}</div>
          <h2>${t.arch.h2}</h2>
          <p class="section-sub">${t.arch.sub}</p>
        </div>

        <div class="arch-grid">
          ${stepsHtml}
        </div>

        <div class="code-shell">
          <div class="code-header">
            <div class="code-tabs">
              <button type="button" class="tab-btn active" onclick="showTab('issue', this)">${t.arch.tabs.issue}</button>
              <button type="button" class="tab-btn" onclick="showTab('auth', this)">${t.arch.tabs.auth}</button>
              <button type="button" class="tab-btn" onclick="showTab('kill', this)">${t.arch.tabs.kill}</button>
              <button type="button" class="tab-btn" onclick="showTab('mcp', this)">${t.arch.tabs.mcp}</button>
            </div>
            <a href="${GITHUB_URL}" target="_blank" rel="noopener" style="font-size:12px;color:#c4b5fd;">${t.arch.githubLink}</a>
          </div>
          <pre id="code-display" class="code-body"></pre>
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
          <p class="section-sub">${t.pricing.subHtml}</p>
        </div>
        <div class="grid-3">
          ${pricingHtml}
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

    <section id="early">
      <div class="container">
        <div class="cta-box">
          <div class="eyebrow">${t.early.eyebrow}</div>
          <h2 style="margin-bottom:10px;">${t.early.h2}</h2>
          <p class="section-sub">${t.early.sub}</p>
          <form id="ag-wl" class="wl-form">
            <input type="email" id="ag-email" required placeholder="${t.early.emailPlaceholder}" />
            <select id="ag-proto">
              ${optionsHtml}
            </select>
            <button type="submit" id="ag-btn" class="btn btn-primary">${t.early.btn}</button>
          </form>
          <div id="msg"></div>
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
    var SNIPPETS = ${safeJson(AGENT_SNIPPETS)};
    var pgState = {
      token: null,
      agentId: null,
      capCents: 10,
      remCents: 10,
      remCalls: 8,
      lastReqId: null,
      revoked: false,
      logs: []
    };

    function escHtml(v) {
      return String(v == null ? "" : v)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    }

    function pushAudit(action, httpCode, ms, detail) {
      var ts = new Date().toLocaleTimeString();
      pgState.logs.unshift({ ts: ts, action: action, code: httpCode, ms: ms, detail: detail });
      if (pgState.logs.length > 5) pgState.logs.pop();
      var el = document.getElementById("pg-audit");
      el.innerHTML = pgState.logs.map(function (item) {
        var color = item.code === 200 ? "#34d399" : (item.code === 402 ? "#fca5a5" : "#fcd34d");
        return '<div class="audit-item">'
          + '<span>[' + escHtml(item.ts) + '] <strong style="color:' + color + '">HTTP ' + escHtml(item.code) + '</strong> ' + escHtml(item.action) + '</span>'
          + '<span>' + escHtml(item.detail) + ' &middot; ' + escHtml(item.ms) + ' ms</span>'
          + '</div>';
      }).join("");
    }

    function setPgUi(statusText, statusClass, latencyMs, payloadObj, httpCode) {
      var st = document.getElementById("pg-status");
      st.textContent = statusText;
      st.className = "status-badge " + statusClass;
      if (latencyMs !== null) {
        document.getElementById("pg-latency").textContent = latencyMs + T.edgeUnit;
      }
      var pct = pgState.revoked ? 0 : Math.max(0, Math.min(100, (pgState.remCents / pgState.capCents) * 100));
      var bar = document.getElementById("pg-bar-fill");
      bar.style.width = pct + "%";
      bar.style.background = pgState.revoked || pct <= 20 ? "#ef4444" : (pct <= 50 ? "#f59e0b" : "linear-gradient(90deg, #8b5cf6, #10b981)");

      if (pgState.agentId) {
        document.getElementById("pg-agent-label").textContent =
          T.agentPrefix + pgState.agentId + (pgState.revoked ? T.revokedTag : T.protoTag);
        document.getElementById("pg-budget-text").textContent =
          T.remainingPrefix + pgState.remCents + "c / " + pgState.capCents + "c" + T.callsLeftSep + pgState.remCalls;
      }
      var prefix = httpCode ? ("// HTTP " + httpCode + "\\n") : "";
      document.getElementById("pg-output").textContent = prefix + JSON.stringify(payloadObj, null, 2);
    }

    function setPlaygroundButtons(enabled) {
      document.getElementById("btn-pg-spend").disabled = !enabled;
      document.getElementById("btn-pg-scope").disabled = !enabled;
      document.getElementById("btn-pg-cap").disabled = !enabled;
      document.getElementById("btn-pg-topup").disabled = !enabled;
      document.getElementById("btn-pg-kill").disabled = !enabled;
      document.getElementById("btn-pg-replay").disabled = !(enabled && pgState.lastReqId);
    }

    async function pgInit() {
      var btn = document.getElementById("btn-pg-init");
      btn.disabled = true;
      btn.textContent = T.minting;
      var t0 = performance.now();
      try {
        var res = await fetch("/v1/agents/playground/init", { method: "POST" });
        var data = await res.json();
        var ms = Math.round(performance.now() - t0);
        if (data.ok) {
          pgState.token = data.agent_token;
          pgState.agentId = data.agent_id;
          pgState.capCents = data.spending_limit_cents;
          pgState.remCents = data.spending_limit_cents;
          pgState.remCalls = data.call_limit;
          pgState.lastReqId = null;
          pgState.revoked = false;
          pgState.logs = [];
          setPlaygroundButtons(true);
          pushAudit(T.auditMint, res.status, ms, T.auditCap);
          setPgUi(T.readyStatus, "status-ok", ms, data, res.status);
        } else {
          setPgUi("HTTP " + res.status, "status-err", ms, data, res.status);
        }
      } catch (e) {
        setPgUi(T.netErr, "status-err", null, { error: String(e) }, 0);
      } finally {
        btn.disabled = false;
        btn.textContent = T.resetBtn;
      }
    }

    async function callAuthorize(scope, costCents, reqId, labelOk, auditName) {
      if (!pgState.token) return;
      var t0 = performance.now();
      try {
        var res = await fetch("/v1/agents/authorize", {
          method: "POST",
          headers: {
            "Authorization": "Bearer " + pgState.token,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            scope: scope,
            cost_cents: costCents,
            request_id: reqId
          })
        });
        var data = await res.json();
        var ms = Math.round(performance.now() - t0);
        if (typeof data.remaining_cents === "number") pgState.remCents = data.remaining_cents;
        if (typeof data.remaining_calls === "number") pgState.remCalls = data.remaining_calls;
        var cls = res.status === 200 ? "status-ok" : (res.status === 402 ? "status-err" : "status-warn");
        var txt = res.status === 200 ? labelOk : (res.status === 402 ? T.status402 : ("403 " + (data.error || T.forbiddenFallback)));
        setPlaygroundButtons(true);
        pushAudit(auditName, res.status, ms, data.idempotent_replay ? T.replayDetail : (res.status === 200 ? ("-" + costCents + "c") : (data.error || T.blockedDetail)));
        setPgUi(txt, cls, ms, data, res.status);
      } catch (e) {
        setPgUi(T.netErr, "status-err", null, { error: String(e) }, 0);
      }
    }

    function pgSpend() {
      pgState.lastReqId = "req_" + Date.now();
      callAuthorize("pdf:parse", 6, pgState.lastReqId, T.okSpend, T.auditSpend);
    }

    function pgReplay() {
      if (!pgState.lastReqId) return;
      callAuthorize("pdf:parse", 6, pgState.lastReqId, T.okReplay, T.auditReplay);
    }

    function pgScope() {
      callAuthorize("admin:delete", 1, "req_scope_" + Date.now(), T.okAllowed, T.auditScope);
    }

    function pgOverBudget() {
      callAuthorize("pdf:parse", 6, "req_cap_" + Date.now(), T.okAllowed, T.auditOverCap);
    }

    async function pgTopup() {
      if (!pgState.token) return;
      var t0 = performance.now();
      try {
        var res = await fetch("/v1/agents/playground/topup", {
          method: "POST",
          headers: { "Authorization": "Bearer " + pgState.token }
        });
        var data = await res.json();
        var ms = Math.round(performance.now() - t0);
        if (data.ok) {
          pgState.capCents = data.spending_limit_cents;
          pgState.remCents = data.remaining_cents;
          pgState.remCalls = data.remaining_calls;
          pushAudit(T.auditTopup, res.status, ms, T.balPrefix + pgState.remCents + "c");
          setPgUi(T.okTopup, "status-ok", ms, data, res.status);
        } else {
          pushAudit(T.auditTopupFail, res.status, ms, data.error || T.blockedDetail);
          setPgUi("HTTP " + res.status + " " + (data.error || ""), "status-err", ms, data, res.status);
        }
      } catch (e) {
        setPgUi(T.netErr, "status-err", null, { error: String(e) }, 0);
      }
    }

    async function pgRevoke() {
      if (!pgState.token) return;
      var t0 = performance.now();
      try {
        var res = await fetch("/v1/agents/playground/revoke", {
          method: "POST",
          headers: { "Authorization": "Bearer " + pgState.token }
        });
        var data = await res.json();
        var ms = Math.round(performance.now() - t0);
        if (data.ok) {
          pgState.revoked = true;
          pushAudit(T.auditKill, res.status, ms, "status=revoked");
          setPgUi(T.okKill, "status-err", ms, data, res.status);
        }
      } catch (e) {
        setPgUi(T.netErr, "status-err", null, { error: String(e) }, 0);
      }
    }

    function showTab(key, btn) {
      document.getElementById("code-display").textContent = SNIPPETS[key];
      var btns = document.querySelectorAll(".tab-btn");
      for (var i = 0; i < btns.length; i++) btns[i].classList.remove("active");
      if (btn) btn.classList.add("active");
    }
    showTab("issue", document.querySelector(".tab-btn"));

    document.getElementById("ag-wl").addEventListener("submit", async function (e) {
      e.preventDefault();
      var btn = document.getElementById("ag-btn");
      var msg = document.getElementById("msg");
      btn.disabled = true;
      btn.textContent = T.submitting;
      try {
        var res = await fetch("/v1/waitlist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: document.getElementById("ag-email").value,
            current_provider: document.getElementById("ag-proto").value
          })
        });
        var data = await res.json();
        msg.style.color = data.ok ? "#34d399" : "#f87171";
        msg.textContent = data.ok ? T.wlOk : (data.error || T.wlErr);
        if (data.ok) document.getElementById("ag-email").value = "";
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
