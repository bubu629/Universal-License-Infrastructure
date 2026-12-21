const STRIPE_FOUNDING_URL = "https://buy.stripe.com/5kQ28r8U10vSdyy2qFdwc0G";
const GITHUB_URL = "https://github.com/bubu629/Universal-License-Infrastructure";
const API_BASE = "https://keys.aiptv.io";
const HUB_URL = "https://aiptv.io";
const AGENTS_URL = "https://agents.aiptv.io";

export function renderLandingPage(): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Universal License Infrastructure — Zero-Downtime Lemon Squeezy Migration &amp; Edge Licensing</title>
  <meta name="description" content="Decouple software license keys and customer entitlements from Lemon Squeezy, Stripe, Paddle, or Crypto. Sub-50ms Cloudflare Edge validation, Ed25519 offline tokens, and automated Email/Telegram delivery." />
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
      gap: 16px;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
      font-weight: 700;
      font-size: 15.5px;
      letter-spacing: -0.02em;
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
    }
    .nav-links {
      display: flex;
      align-items: center;
      gap: 22px;
      font-size: 14px;
      color: var(--muted);
    }
    .nav-links a:hover { color: var(--text); }
    .nav-actions { display: flex; align-items: center; gap: 10px; }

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
    .pg-title { font-size: 13.5px; font-weight: 700; display: flex; align-items: center; gap: 8px; }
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
    summary { cursor: pointer; font-weight: 600; font-size: 15.5px; list-style: none; display: flex; justify-content: space-between; align-items: center; }
    summary::-webkit-details-marker { display: none; }
    summary::after { content: "+"; color: var(--muted); font-size: 20px; font-weight: 400; }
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

    @media (max-width: 860px) {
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
        <span>Universal License &middot; AIPTV.io</span>
      </a>
      <nav class="nav-links">
        <a href="#playground">Live Sandbox</a>
        <a href="#migration">Migration</a>
        <a href="#compare">Compare</a>
        <a href="#pricing">Pricing</a>
        <a href="${AGENTS_URL}">Agent Commerce</a>
        <a href="${GITHUB_URL}" target="_blank" rel="noopener">GitHub</a>
      </nav>
      <div class="nav-actions">
        <a href="#waitlist" class="btn btn-secondary btn-sm">Free Sandbox</a>
        <a href="${STRIPE_FOUNDING_URL}" target="_blank" rel="noopener" class="btn btn-primary btn-sm">Founding $99</a>
      </div>
    </div>
  </header>

  <main>
    <div class="container hero">
      <div class="pill">
        <span class="pulse"></span>
        <span>Lemon Squeezy winds down March 31, 2027 &mdash; Migrate once, own your keys forever</span>
      </div>
      <h1>Decouple Your License Keys From Your Payment Processor.</h1>
      <p class="hero-sub">
        Import existing Lemon Squeezy keys and active device UUIDs verbatim. Switch between Stripe, Paddle, Polar, PayPal, or Crypto in 5 minutes without breaking a single customer's app.
      </p>
      <div class="hero-cta">
        <a href="${STRIPE_FOUNDING_URL}" target="_blank" rel="noopener" class="btn btn-primary btn-lg">
          $99 Done-For-You Migration + 2-Yr Bundle &rarr;
        </a>
        <a href="#playground" class="btn btn-secondary btn-lg">
          Test Live Edge &amp; Ed25519 Sandbox &darr;
        </a>
      </div>
      <div class="trust-bar">
        <span><span class="check">&#10003;</span> Cloudflare Edge (&lt;50ms global)</span>
        <span><span class="check">&#10003;</span> Local Browser Ed25519 Offline Verify</span>
        <span><span class="check">&#10003;</span> Auto Email + R2 + Telegram Delivery</span>
        <span><span class="check">&#10003;</span> 0% Revenue Cut</span>
      </div>

      <div id="playground" class="playground">
        <div class="pg-top">
          <div class="pg-title">
            <span class="dot-live"></span>
            <span>Live Edge License &amp; Ed25519 Offline Playground</span>
            <span style="font-weight:400;color:var(--muted);">(Real API Calls to keys.aiptv.io)</span>
          </div>
          <div class="pg-meta">
            <span id="pg-latency" style="color:#94a3b8;">-- ms</span>
            <span id="pg-status" class="status-badge">Step 1: Mint Sandbox Key</span>
          </div>
        </div>
        <div class="pg-body">
          <div class="pg-actions">
            <button type="button" id="btn-lic-init" class="btn btn-primary btn-sm" onclick="licInit()">1. Mint 2-Seat Sandbox Key</button>
            <button type="button" id="btn-lic-d1" class="btn btn-secondary btn-sm" onclick="licActivate('mac-m4-01','Mac mini M4')" disabled>2. Activate Mac (Seat 1/2)</button>
            <button type="button" id="btn-lic-d2" class="btn btn-secondary btn-sm" onclick="licActivate('win-pro-02','Windows Desktop')" disabled>3. Activate Win (Seat 2/2)</button>
            <button type="button" id="btn-lic-d3" class="btn btn-danger btn-sm" onclick="licActivate('linux-ci-03','Linux 3rd Device')" disabled>4. 3rd Device (403 Blocked)</button>
            <button type="button" id="btn-lic-off" class="btn btn-success btn-sm" onclick="licVerifyOffline()" disabled>5. Verify Offline in Browser (Ed25519)</button>
            <button type="button" id="btn-lic-deact" class="btn btn-secondary btn-sm" onclick="licDeactivate('mac-m4-01')" disabled>6. Deactivate Mac (Free Seat)</button>
          </div>

          <div class="seat-panel">
            <div class="seat-row">
              <span id="pg-key-label" style="color:#cbd5e1;font-weight:600;">No active sandbox license yet</span>
              <span id="pg-seat-text" style="color:#94a3b8;">Seats Used: 0 / 2 &middot; Ed25519 Token: Waiting</span>
            </div>
            <div class="bar-track">
              <div id="pg-bar-fill" class="bar-fill"></div>
            </div>
          </div>

          <pre id="pg-output" class="pg-out">// Click "1. Mint 2-Seat Sandbox Key" above to create a real entitlement on Cloudflare D1.
// Test atomic seat limits (403), deactivation, and real 0ms local Ed25519 signature verification directly in your browser.</pre>
        </div>
      </div>
    </div>

    <section id="migration">
      <div class="container">
        <div class="section-head">
          <div class="eyebrow">Zero-Downtime Migration</div>
          <h2>Move off Lemon Squeezy in 10 minutes &mdash; or let us do it for you</h2>
          <p class="section-sub">Keep your existing customer keys and device UUIDs intact. Inspect every line of the local exporter on GitHub.</p>
        </div>

        <div class="mig-banner">
          <div>
            <h3>Don't want to spend a weekend writing migration glue?</h3>
            <p>
              Our <strong>$99 Founding Deal</strong> includes <strong>1-on-1 Done-For-You Lemon Squeezy migration</strong> (key export, verbatim import, Stripe webhook wiring, and validation testing) plus 2 full years of Indie hosting on both <code>keys.aiptv.io</code> and <code>agents.aiptv.io</code>.
            </p>
          </div>
          <a href="${STRIPE_FOUNDING_URL}" target="_blank" rel="noopener" class="btn btn-primary btn-lg">Book $99 Concierge Migration &rarr;</a>
        </div>

        <div class="code-shell">
          <div class="code-header">
            <div class="code-tabs">
              <button type="button" class="tab-btn active" onclick="showTab('export', this)">1. Export LS Keys (Local)</button>
              <button type="button" class="tab-btn" onclick="showTab('validate', this)">2. Validate on Edge</button>
              <button type="button" class="tab-btn" onclick="showTab('offline', this)">3. Offline Verify (Ed25519)</button>
              <button type="button" class="tab-btn" onclick="showTab('webhook', this)">4. Stripe Auto-Delivery</button>
            </div>
            <a href="${GITHUB_URL}" target="_blank" rel="noopener" style="font-size:12px;color:#93c5fd;">Open Source on GitHub &nearr;</a>
          </div>
          <pre id="code-display" class="code-body"></pre>
        </div>
      </div>
    </section>

    <section id="features">
      <div class="container">
        <div class="section-head">
          <div class="eyebrow">Universal Entitlement Layer</div>
          <h2>Built to survive every payment migration</h2>
          <p class="section-sub">Keep your payment provider interchangeable while owning your customer entitlements, device seats, and delivery forever.</p>
        </div>
        <div class="grid-2">
          <div class="card">
            <div class="icon-box">&#8644;</div>
            <h3>Zero-Downtime Lemon Squeezy Import</h3>
            <p>Run our zero-dependency local exporter and upload your keys + device instances verbatim. Existing customers stay activated and never re-enter a license key.</p>
          </div>
          <div class="card">
            <div class="icon-box">&#9889;</div>
            <h3>Idempotent BYO Payment Webhooks</h3>
            <p>Connect Stripe, Paddle, PayPal, or Crypto. Order paid triggers key issuance; past due enters grace period; refund revokes access and purges edge KV caches instantly.</p>
          </div>
          <div class="card">
            <div class="icon-box">&#128274;</div>
            <h3>Ed25519 Cryptographic Offline Tokens</h3>
            <p>Every activation returns a signed 7-day offline JWT. Embed your public key inside your desktop app or CLI so paying users stay unlocked even without internet access.</p>
          </div>
          <div class="card">
            <div class="icon-box">&#128230;</div>
            <h3>Email, R2 Downloads &amp; Telegram Delivery</h3>
            <p>Skip building post-checkout glue. Automatically dispatch license keys via Resend email, expiring R2 download links, and Telegram Bot alerts the moment payment settles.</p>
          </div>
        </div>
      </div>
    </section>

    <section id="compare">
      <div class="container">
        <div class="section-head">
          <div class="eyebrow">Why Decouple</div>
          <h2>Stop letting payment vendors own your licensing</h2>
          <p class="section-sub">Use any Merchant of Record for taxes and checkout. Keep your license database independent.</p>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Capability</th>
                <th>All-in-One MoRs (Polar / Paddle)</th>
                <th>Pure Licensing APIs (Keygen)</th>
                <th class="col-highlight">Universal License (Edge)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>Payment Processor Lock-in</strong></td>
                <td>High (switching breaks keys)</td>
                <td>None</td>
                <td class="col-highlight">Zero Lock-in</td>
              </tr>
              <tr>
                <td><strong>Transaction Revenue Cut</strong></td>
                <td>3.9% - 5% + $0.50 / txn</td>
                <td>0% (steep tier jumps)</td>
                <td class="col-highlight">0% Flat Pricing</td>
              </tr>
              <tr>
                <td><strong>Built-in Payment Webhook Glue</strong></td>
                <td>Single gateway only</td>
                <td>DIY custom backend</td>
                <td class="col-highlight">Multi-Gateway BYO Built-in</td>
              </tr>
              <tr>
                <td><strong>Auto Delivery (Email / R2 / TG)</strong></td>
                <td>Basic email only</td>
                <td>Not included</td>
                <td class="col-highlight">Email + R2 + Telegram</td>
              </tr>
              <tr>
                <td><strong>Lemon Squeezy Key Preservation</strong></td>
                <td>Re-locks into new vendor</td>
                <td>Manual scripting</td>
                <td class="col-highlight">1-Click Verbatim Import</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <section id="pricing">
      <div class="container">
        <div class="section-head">
          <div class="eyebrow">Simple, Predictable Pricing</div>
          <h2>Zero revenue cut. Zero per-call surprises.</h2>
          <p class="section-sub">Start free to test your migration, or lock in 2 years of Indie access + concierge migration with our limited Founding Deal.</p>
        </div>
        <div class="grid-3">
          <div class="price-card">
            <div class="price-tier">Sandbox</div>
            <div><span class="price-num">$0</span> <span class="price-unit">/ month</span></div>
            <p class="price-desc">Test your Lemon Squeezy import and edge validation with zero commitment.</p>
            <ul class="feat-list">
              <li><span class="check">&#10003;</span> Up to 50 active entitlements</li>
              <li><span class="check">&#10003;</span> Full Lemon Squeezy verbatim importer</li>
              <li><span class="check">&#10003;</span> Ed25519 offline token signing</li>
              <li><span class="check">&#10003;</span> 1 BYO payment webhook</li>
            </ul>
            <a href="#waitlist" class="btn btn-secondary">Request Free Sandbox</a>
          </div>

          <div class="price-card featured">
            <div class="ribbon">2-in-1 + Concierge</div>
            <div class="price-tier">Founding Deal (20 Spots)</div>
            <div><span class="price-num">$99</span> <span class="price-unit">one-time</span></div>
            <p class="price-desc">2 years of Indie hosting on BOTH keys.aiptv.io &amp; agents.aiptv.io + 1-on-1 migration help.</p>
            <ul class="feat-list">
              <li><span class="check">&#10003;</span> 2 full years Indie plan ($456+ value)</li>
              <li><span class="check">&#10003;</span> 2,000 license keys + 500 AI Agent credentials</li>
              <li><span class="check">&#10003;</span> 1-on-1 Done-For-You Lemon Squeezy migration</li>
              <li><span class="check">&#10003;</span> Unlimited BYO webhooks (Stripe, Paddle, Crypto)</li>
              <li><span class="check">&#10003;</span> Auto Email, R2 Downloads &amp; Telegram Bot</li>
            </ul>
            <a href="${STRIPE_FOUNDING_URL}" target="_blank" rel="noopener" class="btn btn-primary">Claim $99 Founding Bundle &rarr;</a>
          </div>

          <div class="price-card">
            <div class="price-tier">Pro Studio</div>
            <div><span class="price-num">$49</span> <span class="price-unit">/ month</span></div>
            <p class="price-desc">For growing software studios running multiple apps and high-volume seats.</p>
            <ul class="feat-list">
              <li><span class="check">&#10003;</span> Up to 20,000 active entitlements</li>
              <li><span class="check">&#10003;</span> Custom domain (license.yourdomain.com)</li>
              <li><span class="check">&#10003;</span> Custom sender email &amp; white-label portal</li>
              <li><span class="check">&#10003;</span> Webhook audit logs &amp; priority SLA</li>
            </ul>
            <a href="#waitlist" class="btn btn-secondary">Join Pro Waitlist</a>
          </div>
        </div>
      </div>
    </section>

    <section id="waitlist">
      <div class="container">
        <div class="waitlist-box">
          <div class="eyebrow">Early Access</div>
          <h2 style="margin-bottom:10px;">Want to test with your own tenant API key?</h2>
          <p class="section-sub">Leave your email and we will send your free sandbox API key plus our step-by-step Lemon Squeezy zero-downtime migration kit.</p>
          <form id="wl" class="wl-form">
            <input type="email" id="email" required placeholder="founder@yourdomain.com" />
            <select id="provider">
              <option value="lemonsqueezy">Migrating from Lemon Squeezy</option>
              <option value="stripe">Using Stripe / Paddle</option>
              <option value="multi">Multi-Gateway (Crypto / PayPal / Alipay)</option>
            </select>
            <button type="submit" id="wl-btn" class="btn btn-primary">Get Sandbox Key</button>
          </form>
          <div id="msg"></div>
        </div>
      </div>
    </section>

    <section id="faq">
      <div class="container">
        <div class="section-head">
          <div class="eyebrow">FAQ</div>
          <h2>Common questions from migrating founders</h2>
        </div>
        <div class="faq-list">
          <details open>
            <summary>Are you a Merchant of Record (MoR) that handles EU VAT and sales tax?</summary>
            <p>No &mdash; and that is intentional. Keep Stripe Managed Payments, Paddle, or Polar for checkout and global tax compliance. Universal License sits strictly after payment succeeds as your independent licensing, device-seat, and delivery layer so you can swap payment providers anytime without touching your keys.</p>
          </details>
          <details>
            <summary>Will my existing Lemon Squeezy customers have to re-enter their license keys?</summary>
            <p>No. Our importer stores your original Lemon Squeezy keys and active device instance IDs verbatim. Once you point your app's validation endpoint to our API, active installations continue validating seamlessly.</p>
          </details>
          <details>
            <summary>What happens to my users' apps if the API or internet is unreachable?</summary>
            <p>Nothing breaks. Every activation and validation response includes an Ed25519 cryptographically signed offline token (7-day default). Verify it locally inside your app using your tenant public key so paying users stay unlocked offline &mdash; you can test that exact flow live in the sandbox above.</p>
          </details>
          <details>
            <summary>Does the $99 Founding Deal really include Agent Commerce (agents.aiptv.io) too?</summary>
            <p>Yes. Both products share the same Cloudflare Edge tenant ledger. Your $99 one-time payment unlocks 2 years of Indie quotas across keys.aiptv.io and agents.aiptv.io plus 1-on-1 migration assistance.</p>
          </details>
        </div>
      </div>
    </section>
  </main>

  <footer>
    <div class="container foot-inner">
      <div>&copy; 2026 AIPTV.io &middot; Universal License Infrastructure on Cloudflare Edge</div>
      <div class="foot-links">
        <a href="${HUB_URL}">aiptv.io</a>
        <a href="${AGENTS_URL}">agents.aiptv.io</a>
        <a href="${GITHUB_URL}" target="_blank" rel="noopener">GitHub</a>
        <a href="${STRIPE_FOUNDING_URL}" target="_blank" rel="noopener">Founding Deal</a>
        <a href="mailto:licenses@aiptv.io">licenses@aiptv.io</a>
      </div>
    </div>
  </footer>

  <script>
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
        document.getElementById("pg-key-label").textContent = "Key: " + licState.licenseKey;
        document.getElementById("pg-seat-text").textContent =
          "Seats Used: " + licState.usedSeats + " / " + licState.maxSeats + "  |  Ed25519 Token: " + (licState.offlineToken ? "Signed & Ready" : "Activate a device first");
      }
      var prefix = headerNote ? ("// " + headerNote + "\\n") : "";
      document.getElementById("pg-output").textContent = prefix + JSON.stringify(payloadObj, null, 2);
    }

    async function licInit() {
      var btn = document.getElementById("btn-lic-init");
      btn.disabled = true;
      btn.textContent = "Minting...";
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
          setLicUi("200 OK - Sandbox Key Ready", "status-ok", ms + " ms (Edge)", data, "HTTP " + res.status);
        } else {
          setLicUi("HTTP " + res.status, "status-err", ms + " ms", data, "HTTP " + res.status);
        }
      } catch (e) {
        setLicUi("Network Error", "status-err", "-- ms", { error: String(e) }, "Error");
      } finally {
        btn.disabled = false;
        btn.textContent = "Reset 2-Seat Sandbox Key";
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
          setLicUi("200 Activated (" + deviceUuid + ")", "status-ok", ms + " ms (Edge)", data, "HTTP 200 - Signed Ed25519 Offline Token Returned");
        } else {
          setLicUi("403 Seat Limit Enforced", "status-err", ms + " ms (Edge)", data, "HTTP " + res.status + " - Atomic Seat Guard Blocked 3rd Device");
        }
      } catch (e) {
        setLicUi("Network Error", "status-err", "-- ms", { error: String(e) }, "Error");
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
          validSig && !expired ? "Verified Offline (0 Network)" : "Signature Invalid",
          validSig && !expired ? "status-ok" : "status-err",
          elapsed + " ms (Local CPU)",
          {
            network_requests_made: 0,
            algorithm: "Ed25519 (WebCrypto)",
            signature_valid: validSig,
            expired: expired,
            decoded_payload: payload
          },
          "OFFLINE CRYPTOGRAPHIC VERIFICATION (ZERO NETWORK CALLS)"
        );
      } catch (e) {
        setLicUi("Browser Ed25519 Unsupported", "status-warn", "0 ms", {
          note: "Your browser WebCrypto lacks Ed25519; use Node 20+ tools/verify-offline.mjs instead.",
          error: String(e)
        }, "Local Verify Note");
      }
    }

    async function licDeactivate(deviceUuid) {
      if (!licState.licenseKey) return;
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
          data.deactivated ? "200 Seat Freed (" + deviceUuid + ")" : "Already Deactivated",
          data.deactivated ? "status-ok" : "status-warn",
          ms + " ms (Edge)",
          data,
          "HTTP " + res.status + " - KV Validation Cache Purged"
        );
      } catch (e) {
        setLicUi("Network Error", "status-err", "-- ms", { error: String(e) }, "Error");
      }
    }

    var SNIPPETS = {
      export: [
        "# 100% local, zero dependencies - export all LS keys & active devices",
        "LS_API_KEY=your_read_only_key node tools/ls-exporter.mjs > ls_backup.json",
        "",
        "# Import verbatim into your payment-agnostic entitlement ledger",
        "curl -X POST ${API_BASE}/v1/migrations/lemonsqueezy " + b + b + ",",
        "  -H " + q + "Authorization: Bearer uli_live_..." + q + " " + b + b + ",",
        "  -H " + q + "Content-Type: application/json" + q + " " + b + b + ",",
        "  -d @ls_backup.json"
      ].join('\n'),
      validate: [
        "// Validate in 5 lines of code (<50ms global edge latency)",
        "const res = await fetch(" + q + "${API_BASE}/v1/licenses/validate" + q + ", {",
        "  method: " + q + "POST" + q + ",",
        "  headers: { " + q + "Content-Type" + q + ": " + q + "application/json" + q + " },",
        "  body: JSON.stringify({",
        "    tenant_id: " + q + "ten_your_id" + q + ",",
        "    license_key: " + q + "LS-EXISTING-KEY-2026" + q + ",",
        "    device_uuid: machineFingerprint",
        "  })",
        "});",
        "const { valid, status, offline_token } = await res.json();"
      ].join('\n'),
      offline: [
        "// Verify locally with your Ed25519 public key - zero network required",
        "node tools/verify-offline.mjs " + q + "<YOUR_SIGNING_PUBLIC_KEY>" + q + " " + q + "<OFFLINE_TOKEN>" + q + ",",
        "",
        "// Output:",
        "{",
        "  \"verified\": true,",
        "  \"expired\": false,",
        "  \"payload\": { \"sub\": \"ent_9f8a\", \"dev\": \"mac-m4-01\", \"st\": \"active\" }",
        "}"
      ].join('\n'),
      webhook: [
        "# Bind your Stripe webhook signing secret once",
        "curl -X POST ${API_BASE}/v1/manage/providers " + b + b + ",",
        "  -H " + q + "Authorization: Bearer uli_live_..." + q + " " + b + b + ",",
        "  -H " + q + "Content-Type: application/json" + q + " " + b + b + ",",
        "  -d " + q + "{\"provider\":\"stripe\",\"webhook_secret\":\"whsec_...\"}" + q + ",",
        "",
        "# Point Stripe to: ${API_BASE}/v1/webhooks/stripe/YOUR_TENANT_ID",
        "# Paid -> Auto-mint key + Send Resend Email + Send Telegram Bot alert",
        "# Refunded -> Instant revocation + Edge KV cache purge"
      ].join('\n')
    };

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
      btn.textContent = "Submitting...";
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
          msg.textContent = "You are on the list! We will email your sandbox API key & migration script shortly.";
          document.getElementById("email").value = "";
        } else {
          msg.style.color = "#f87171";
          msg.textContent = data.error || "Something went wrong. Please try again.";
        }
      } catch (err) {
        msg.style.color = "#f87171";
        msg.textContent = "Network error. Please try again.";
      } finally {
        btn.disabled = false;
        btn.textContent = "Get Sandbox Key";
      }
    });
  </script>
</body>
</html>`;
}
