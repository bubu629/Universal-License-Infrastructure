const STRIPE_FOUNDING_URL = "https://buy.stripe.com/5kQ28r8U10vSdyy2qFdwc0G";
const GITHUB_URL = "https://github.com/bubu629/Universal-License-Infrastructure";
const API_BASE = "https://keys.aiptv.io";

export function renderLandingPage(): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Universal License Infrastructure — Payment-Agnostic Software Licensing on Cloudflare Edge</title>
  <meta name="description" content="Decouple your software license keys and customer entitlements from Lemon Squeezy, Stripe, Paddle, or Crypto. Edge-fast <50ms validation and Ed25519 offline tokens." />
  <style>
    :root {
      --bg: #070a12;
      --surface: #0f1523;
      --surface-2: #151d2f;
      --border: rgba(148, 163, 184, 0.16);
      --border-strong: rgba(148, 163, 184, 0.28);
      --text: #f1f5f9;
      --muted: #94a3b8;
      --accent: #3b82f6;
      --accent-hover: #2563eb;
      --green: #10b981;
      --amber: #f59e0b;
    }
    * { box-sizing: border-box; }
    html { scroll-behavior: smooth; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif;
      background:
        radial-gradient(900px 500px at 50% -120px, rgba(59, 130, 246, 0.18), transparent 70%),
        var(--bg);
      color: var(--text);
      line-height: 1.6;
      -webkit-font-smoothing: antialiased;
    }
    a { color: inherit; text-decoration: none; }
    .container { max-width: 1080px; margin: 0 auto; padding: 0 24px; }

    /* Navbar */
    .nav {
      position: sticky;
      top: 0;
      z-index: 50;
      backdrop-filter: blur(12px);
      background: rgba(7, 10, 18, 0.78);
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
      font-size: 16px;
      letter-spacing: -0.02em;
    }
    .brand-dot {
      width: 26px;
      height: 26px;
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
      gap: 24px;
      font-size: 14px;
      color: var(--muted);
    }
    .nav-links a:hover { color: var(--text); }
    .nav-actions { display: flex; align-items: center; gap: 12px; }

    /* Buttons */
    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      padding: 11px 20px;
      border-radius: 9px;
      font-size: 14px;
      font-weight: 600;
      border: 1px solid transparent;
      cursor: pointer;
      transition: all 0.16s ease;
    }
    .btn-primary {
      background: var(--accent);
      color: #fff;
      box-shadow: 0 6px 22px rgba(59, 130, 246, 0.32);
    }
    .btn-primary:hover { background: var(--accent-hover); transform: translateY(-1px); }
    .btn-secondary {
      background: var(--surface-2);
      color: var(--text);
      border-color: var(--border-strong);
    }
    .btn-secondary:hover { background: #1d2740; border-color: rgba(148, 163, 184, 0.45); }
    .btn-sm { padding: 8px 14px; font-size: 13px; }
    .btn-lg { padding: 14px 26px; font-size: 15px; }

    /* Hero */
    .hero { padding: 84px 0 64px; text-align: center; }
    .pill {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 6px 14px;
      border-radius: 999px;
      background: rgba(245, 158, 11, 0.1);
      border: 1px solid rgba(245, 158, 11, 0.3);
      color: #fcd34d;
      font-size: 13px;
      font-weight: 500;
      margin-bottom: 24px;
    }
    .pulse {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: var(--amber);
      box-shadow: 0 0 0 4px rgba(245, 158, 11, 0.22);
    }
    h1 {
      font-size: clamp(34px, 5.4vw, 58px);
      line-height: 1.08;
      letter-spacing: -0.03em;
      margin: 0 auto 20px;
      max-width: 840px;
      background: linear-gradient(180deg, #ffffff 30%, #94a3b8 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }
    .hero-sub {
      font-size: clamp(16px, 2vw, 19px);
      color: var(--muted);
      max-width: 680px;
      margin: 0 auto 34px;
    }
    .hero-cta {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 14px;
      margin-bottom: 28px;
    }
    .trust-bar {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 22px;
      font-size: 13px;
      color: var(--muted);
    }
    .trust-bar span { display: inline-flex; align-items: center; gap: 6px; }
    .check { color: var(--green); font-weight: 700; }

    /* Code Window */
    .code-shell {
      max-width: 820px;
      margin: 48px auto 0;
      background: #0b101c;
      border: 1px solid var(--border-strong);
      border-radius: 14px;
      overflow: hidden;
      text-align: left;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.5);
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
      background: rgba(59, 130, 246, 0.14);
      border-color: rgba(59, 130, 246, 0.4);
      color: #93c5fd;
    }
    .code-body {
      margin: 0;
      padding: 20px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 13px;
      line-height: 1.65;
      color: #cbd5e1;
      overflow-x: auto;
    }

    /* Sections */
    section { padding: 72px 0; border-top: 1px solid var(--border); }
    .section-head { text-align: center; max-width: 680px; margin: 0 auto 44px; }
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

    /* Feature Grid */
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
    .col-highlight { background: rgba(59, 130, 246, 0.07); color: #fff; font-weight: 600; }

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
      background: linear-gradient(180deg, rgba(59, 130, 246, 0.14), rgba(15, 21, 35, 0.96) 45%);
      border-color: rgba(59, 130, 246, 0.6);
      box-shadow: 0 20px 50px rgba(37, 99, 235, 0.18);
    }
    .ribbon {
      position: absolute;
      top: -12px;
      right: 20px;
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
    .price-desc { font-size: 14px; color: var(--muted); margin: 12px 0 22px; min-height: 44px; }
    .feat-list { list-style: none; padding: 0; margin: 0 0 26px; flex: 1; }
    .feat-list li {
      font-size: 14px;
      color: #cbd5e1;
      padding: 7px 0;
      display: flex;
      gap: 9px;
      align-items: flex-start;
    }

    /* Waitlist */
    .waitlist-box {
      max-width: 720px;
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
      border: 1px solid var(--border-strong);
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
    .foot-links { display: flex; gap: 20px; }
    .foot-links a:hover { color: var(--text); }

    @media (max-width: 820px) {
      .nav-links { display: none; }
      .grid-2, .grid-3 { grid-template-columns: 1fr; }
      .hero { padding: 56px 0 44px; }
    }
  </style>
</head>
<body>

  <header class="nav">
    <div class="container nav-inner">
      <a href="#" class="brand">
        <span class="brand-dot">U</span>
        <span>Universal License</span>
      </a>
      <nav class="nav-links">
        <a href="#features">Architecture</a>
        <a href="#compare">Why Decouple</a>
        <a href="#pricing">Pricing</a>
        <a href="#faq">FAQ</a>
        <a href="${GITHUB_URL}" target="_blank" rel="noopener">GitHub</a>
      </nav>
      <div class="nav-actions">
        <a href="#waitlist" class="btn btn-secondary btn-sm">Free Sandbox</a>
        <a href="${STRIPE_FOUNDING_URL}" target="_blank" rel="noopener" class="btn btn-primary btn-sm">Founding Deal $99</a>
      </div>
    </div>
  </header>

  <main>
    <div class="container hero">
      <div class="pill">
        <span class="pulse"></span>
        <span>Lemon Squeezy winds down March 31, 2027 — Don't get locked in twice</span>
      </div>
      <h1>Decouple Your License Keys From Your Payment Processor.</h1>
      <p class="hero-sub">
        Import existing Lemon Squeezy keys and active device UUIDs verbatim. Switch between Stripe, Paddle, Polar, PayPal, or Crypto in 5 minutes without breaking a single customer's app.
      </p>
      <div class="hero-cta">
        <a href="${STRIPE_FOUNDING_URL}" target="_blank" rel="noopener" class="btn btn-primary btn-lg">
          Lock $99 Founding Deal (20 Spots) &rarr;
        </a>
        <a href="#waitlist" class="btn btn-secondary btn-lg">
          Get Free Sandbox &amp; LS Exporter
        </a>
      </div>
      <div class="trust-bar">
        <span><span class="check">&#10003;</span> Cloudflare Edge (&lt;50ms global)</span>
        <span><span class="check">&#10003;</span> Ed25519 Offline Verification</span>
        <span><span class="check">&#10003;</span> 0% Transaction Cut</span>
        <span><span class="check">&#10003;</span> BYO Payments — We Never Touch Your Funds</span>
      </div>

      <div class="code-shell">
        <div class="code-header">
          <div class="code-tabs">
            <button type="button" class="tab-btn active" onclick="showTab('export', this)">1. Export LS Keys (Local)</button>
            <button type="button" class="tab-btn" onclick="showTab('validate', this)">2. Validate on Edge</button>
            <button type="button" class="tab-btn" onclick="showTab('offline', this)">3. Offline Verify (Ed25519)</button>
          </div>
          <a href="${GITHUB_URL}" target="_blank" rel="noopener" style="font-size:12px;color:#93c5fd;">Open Source on GitHub &nearr;</a>
        </div>
        <pre id="code-display" class="code-body"></pre>
      </div>
    </div>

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
            <h3>BYO Payment Webhooks (Idempotent)</h3>
            <p>Connect Stripe, Paddle, PayPal, Alipay, or Crypto. Order paid triggers key issuance; past due enters grace period; refund revokes access and purges edge caches instantly.</p>
          </div>
          <div class="card">
            <div class="icon-box">&#128274;</div>
            <h3>Ed25519 Cryptographic Offline Tokens</h3>
            <p>Every activation returns a signed 7-day offline JWT. Embed your public key in your desktop app or CLI so paying users remain unlocked even with zero internet connection.</p>
          </div>
          <div class="card">
            <div class="icon-box">&#128230;</div>
            <h3>Email, R2 Downloads &amp; Telegram Delivery</h3>
            <p>Skip building glue code after checkout. Automatically dispatch license keys, expiring R2 asset links, and Telegram Bot notifications the moment payment settles.</p>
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
          <p class="section-sub">Start free to test your migration, or lock in 2 years of Indie access with our limited Founding Deal.</p>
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
            <div class="ribbon">Limited: 20 Spots</div>
            <div class="price-tier">Founding Deal (2-Year Indie)</div>
            <div><span class="price-num">$99</span> <span class="price-unit">one-time</span></div>
            <p class="price-desc">Save 78% off regular $19/mo Indie pricing. Includes 1-on-1 migration support.</p>
            <ul class="feat-list">
              <li><span class="check">&#10003;</span> 2 full years of Indie plan ($456 value)</li>
              <li><span class="check">&#10003;</span> Up to 2,000 active entitlements</li>
              <li><span class="check">&#10003;</span> Unlimited BYO webhooks (Stripe, Paddle, Crypto)</li>
              <li><span class="check">&#10003;</span> Auto Email, R2 Downloads &amp; Telegram Bot</li>
              <li><span class="check">&#10003;</span> Direct founder assistance for LS migration</li>
            </ul>
            <a href="${STRIPE_FOUNDING_URL}" target="_blank" rel="noopener" class="btn btn-primary">Claim $99 Founding Deal &rarr;</a>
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
          <h2 style="margin-bottom:10px;">Want to test the sandbox first?</h2>
          <p class="section-sub">Leave your email and we will send your sandbox API key plus our step-by-step Lemon Squeezy zero-downtime migration kit.</p>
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
            <p>No — and that is intentional. Keep Stripe Managed Payments, Paddle, or Polar for checkout and global tax compliance. Universal License sits strictly after payment succeeds as your independent licensing, device-seat, and delivery layer so you can swap payment providers anytime without touching your keys.</p>
          </details>
          <details>
            <summary>Will my existing Lemon Squeezy customers have to re-enter their license keys?</summary>
            <p>No. Our importer stores your original Lemon Squeezy keys and active device instance IDs verbatim. Once you point your app's validation endpoint to our API, active installations continue validating seamlessly.</p>
          </details>
          <details>
            <summary>What happens to my users' apps if the API or internet is unreachable?</summary>
            <p>Nothing breaks. Every activation and validation response includes an Ed25519 cryptographically signed offline token (7-day default). Verify it locally inside your app using your tenant public key so paying users stay unlocked offline.</p>
          </details>
          <details>
            <summary>Can I self-host or audit the code before trusting it?</summary>
            <p>Yes. The Lemon Squeezy local exporter, offline Ed25519 verifier, and core Cloudflare Workers architecture are publicly inspectable on GitHub. Choose self-hosting or let us run the managed global edge infrastructure for you.</p>
          </details>
        </div>
      </div>
    </section>
  </main>

  <footer>
    <div class="container foot-inner">
      <div>&copy; 2026 Universal License Infrastructure. Running on Cloudflare Edge.</div>
      <div class="foot-links">
        <a href="${GITHUB_URL}" target="_blank" rel="noopener">GitHub</a>
        <a href="#pricing">Pricing</a>
        <a href="${STRIPE_FOUNDING_URL}" target="_blank" rel="noopener">Founding Deal</a>
      </div>
    </div>
  </footer>

  <script>
    var SNIPPETS = {
      export: "# 100% local, zero dependencies — export all LS keys & active devices\\n"
        + "LS_API_KEY=your_read_only_key node tools/ls-exporter.mjs > ls_backup.json\\n\\n"
        + "# Import verbatim into your payment-agnostic entitlement ledger\\n"
        + "curl -X POST ${API_BASE}/v1/migrations/lemonsqueezy \\\\\\n"
        + "  -H 'Authorization: Bearer uli_live_...' \\\\\\n"
        + "  -H 'Content-Type: application/json' \\\\\\n"
        + "  -d @ls_backup.json",
      validate: "// Validate in 5 lines of code (<50ms global edge latency)\\n"
        + "const res = await fetch('${API_BASE}/v1/licenses/validate', {\\n"
        + "  method: 'POST',\\n"
        + "  headers: { 'Content-Type': 'application/json' },\\n"
        + "  body: JSON.stringify({\\n"
        + "    tenant_id: 'ten_your_id',\\n"
        + "    license_key: 'LS-EXISTING-KEY-2026',\\n"
        + "    device_uuid: machineFingerprint\\n"
        + "  })\\n"
        + "});\\n"
        + "const { valid, status, offline_token } = await res.json();",
      offline: "// Verify locally with your Ed25519 public key — zero network required\\n"
        + "node tools/verify-offline.mjs '<YOUR_SIGNING_PUBLIC_KEY>' '<OFFLINE_TOKEN>'\\n\\n"
        + "// Output:\\n"
        + "{\\n"
        + "  \\\"verified\\\": true,\\n"
        + "  \\\"expired\\\": false,\\n"
        + "  \\\"payload\\\": { \\\"sub\\\": \\\"ent_9f8a\\\", \\\"dev\\\": \\\"mac-m4-01\\\", \\\"st\\\": \\\"active\\\" }\\n"
        + "}"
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
