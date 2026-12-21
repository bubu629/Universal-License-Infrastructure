const KEYS_URL = "https://keys.aiptv.io";
const STRIPE_FOUNDING_URL = "https://buy.stripe.com/5kQ28r8U10vSdyy2qFdwc0G";
const GITHUB_URL = "https://github.com/bubu629/Universal-License-Infrastructure";

export function renderHubPage(): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>AIPTV.io — Edge Infrastructure, Licensing &amp; Agent Commerce</title>
  <meta name="description" content="Independent cloud studio building edge-native licensing infrastructure, AI Agent commerce guardrails, AI search visibility tools, and structured data APIs on Cloudflare." />
  <style>
    :root {
      --bg: #060911;
      --surface: #0e1422;
      --surface-2: #151e32;
      --border: rgba(148, 163, 184, 0.16);
      --border-strong: rgba(148, 163, 184, 0.3);
      --text: #f8fafc;
      --muted: #94a3b8;
      --accent: #3b82f6;
      --accent-hover: #2563eb;
      --green: #10b981;
    }
    * { box-sizing: border-box; }
    html { scroll-behavior: smooth; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif;
      background:
        radial-gradient(950px 520px at 50% -140px, rgba(6, 182, 212, 0.16), transparent 68%),
        radial-gradient(700px 400px at 85% 15%, rgba(59, 130, 246, 0.12), transparent 60%),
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
      background: rgba(6, 9, 17, 0.8);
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
    .brand-mark {
      width: 28px;
      height: 28px;
      border-radius: 8px;
      background: linear-gradient(135deg, #06b6d4, #3b82f6);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 13px;
      font-weight: 800;
      color: #fff;
    }
    .nav-links {
      display: flex;
      align-items: center;
      gap: 24px;
      font-size: 14px;
      color: var(--muted);
    }
    .nav-links a:hover { color: var(--text); }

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
      transition: all 0.16s ease;
    }
    .btn-primary {
      background: var(--accent);
      color: #fff;
      box-shadow: 0 6px 20px rgba(59, 130, 246, 0.3);
    }
    .btn-primary:hover { background: var(--accent-hover); transform: translateY(-1px); }
    .btn-secondary {
      background: var(--surface-2);
      color: var(--text);
      border-color: var(--border-strong);
    }
    .btn-secondary:hover { background: #1c2740; }
    .btn-sm { padding: 8px 14px; font-size: 13px; }
    .btn-lg { padding: 13px 24px; font-size: 15px; }

    /* Hero */
    .hero { padding: 88px 0 68px; text-align: center; }
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 6px 14px;
      border-radius: 999px;
      background: rgba(16, 185, 129, 0.1);
      border: 1px solid rgba(16, 185, 129, 0.3);
      color: #6ee7b7;
      font-size: 13px;
      font-weight: 500;
      margin-bottom: 24px;
    }
    .dot-live {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: var(--green);
      box-shadow: 0 0 0 4px rgba(16, 185, 129, 0.22);
    }
    h1 {
      font-size: clamp(34px, 5.2vw, 56px);
      line-height: 1.09;
      letter-spacing: -0.03em;
      margin: 0 auto 20px;
      max-width: 820px;
      background: linear-gradient(180deg, #ffffff 35%, #94a3b8 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }
    .hero-sub {
      font-size: clamp(16px, 2vw, 19px);
      color: var(--muted);
      max-width: 680px;
      margin: 0 auto 34px;
    }
    .hero-cta { display: flex; flex-wrap: wrap; justify-content: center; gap: 14px; }

    /* Sections */
    section { padding: 72px 0; border-top: 1px solid var(--border); }
    .section-head { text-align: center; max-width: 660px; margin: 0 auto 44px; }
    .eyebrow {
      text-transform: uppercase;
      letter-spacing: 0.08em;
      font-size: 12px;
      font-weight: 700;
      color: #38bdf8;
      margin-bottom: 10px;
    }
    h2 {
      font-size: clamp(26px, 3.6vw, 36px);
      line-height: 1.18;
      letter-spacing: -0.025em;
      margin: 0 0 12px;
    }
    .section-sub { color: var(--muted); margin: 0; font-size: 16px; }

    /* Product Cards */
    .flagship {
      background: linear-gradient(135deg, rgba(59, 130, 246, 0.14), rgba(14, 20, 34, 0.96) 55%);
      border: 1px solid rgba(59, 130, 246, 0.45);
      border-radius: 18px;
      padding: 34px;
      margin-bottom: 22px;
      display: grid;
      grid-template-columns: 1.35fr 1fr;
      gap: 28px;
      align-items: center;
      box-shadow: 0 24px 55px rgba(0, 0, 0, 0.35);
    }
    .status-tag {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 11.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      padding: 4px 10px;
      border-radius: 99px;
      margin-bottom: 14px;
    }
    .tag-live { background: rgba(16, 185, 129, 0.15); color: #34d399; border: 1px solid rgba(16, 185, 129, 0.35); }
    .tag-preview { background: rgba(168, 85, 247, 0.16); color: #d8b4fe; border: 1px solid rgba(168, 85, 247, 0.38); }
    .tag-beta { background: rgba(56, 189, 248, 0.14); color: #7dd3fc; border: 1px solid rgba(56, 189, 248, 0.3); }
    .tag-soon { background: rgba(148, 163, 184, 0.12); color: #cbd5e1; border: 1px solid rgba(148, 163, 184, 0.28); }

    .flagship h3 { font-size: 26px; margin: 0 0 10px; letter-spacing: -0.02em; }
    .flagship p { color: var(--muted); margin: 0 0 20px; font-size: 15px; }
    .flagship-meta {
      background: rgba(6, 9, 17, 0.65);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 20px;
      font-size: 13.5px;
    }
    .meta-row {
      display: flex;
      justify-content: space-between;
      padding: 9px 0;
      border-bottom: 1px solid var(--border);
      gap: 12px;
    }
    .meta-row:last-child { border-bottom: none; }
    .meta-k { color: var(--muted); }
    .meta-v { color: var(--text); font-weight: 600; text-align: right; }

    .grid-3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 18px; }
    .card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 26px;
      display: flex;
      flex-direction: column;
    }
    .card.highlight-agent {
      background: linear-gradient(180deg, rgba(168, 85, 247, 0.1), rgba(14, 20, 34, 0.98) 55%);
      border-color: rgba(168, 85, 247, 0.38);
    }
    .card h3 { margin: 0 0 10px; font-size: 19px; letter-spacing: -0.015em; }
    .card p { margin: 0 0 18px; color: var(--muted); font-size: 14px; flex: 1; }
    .card-domain {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 12px;
      color: #60a5fa;
      margin-bottom: 12px;
    }
    .mini-tags {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-bottom: 20px;
    }
    .mini-tag {
      font-size: 11.5px;
      color: #cbd5e1;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid var(--border);
      padding: 3px 8px;
      border-radius: 6px;
    }

    /* Principles */
    .stat-num { font-size: 28px; font-weight: 800; letter-spacing: -0.03em; color: #fff; margin-bottom: 6px; }

    /* Contact / Waitlist */
    .cta-box {
      max-width: 740px;
      margin: 0 auto;
      background: var(--surface);
      border: 1px solid var(--border-strong);
      border-radius: 18px;
      padding: 36px;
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

    @media (max-width: 880px) {
      .nav-links { display: none; }
      .flagship, .grid-3 { grid-template-columns: 1fr; }
      .hero { padding: 56px 0 44px; }
    }
  </style>
</head>
<body>

  <header class="nav">
    <div class="container nav-inner">
      <a href="#" class="brand">
        <span class="brand-mark">A</span>
        <span>AIPTV.io</span>
      </a>
      <nav class="nav-links">
        <a href="#products">Products</a>
        <a href="#principles">Infrastructure</a>
        <a href="${KEYS_URL}">Licensing API</a>
        <a href="${GITHUB_URL}" target="_blank" rel="noopener">GitHub</a>
      </nav>
      <div>
        <a href="${KEYS_URL}" class="btn btn-primary btn-sm">Launch keys.aiptv.io &rarr;</a>
      </div>
    </div>
  </header>

  <main>
    <div class="container hero">
      <div class="badge">
        <span class="dot-live"></span>
        <span>Flagship Release: Universal License Infrastructure is now live on keys.aiptv.io</span>
      </div>
      <h1>Edge-Native Infrastructure for Software &amp; Autonomous Agents.</h1>
      <p class="hero-sub">
        We build focused, low-latency cloud utilities on Cloudflare Edge — spanning payment-agnostic software licensing, AI Agent commerce guardrails, AI search visibility, and structured data APIs.
      </p>
      <div class="hero-cta">
        <a href="#products" class="btn btn-primary btn-lg">Explore Products &darr;</a>
        <a href="${GITHUB_URL}" target="_blank" rel="noopener" class="btn btn-secondary btn-lg">View Open Source on GitHub</a>
      </div>
    </div>

    <section id="products">
      <div class="container">
        <div class="section-head">
          <div class="eyebrow">Product Suite</div>
          <h2>Modular utilities. Zero vendor lock-in.</h2>
          <p class="section-sub">Each product runs independently on dedicated edge subdomains with flat, transparent pricing.</p>
        </div>

        <div class="flagship">
          <div>
            <span class="status-tag tag-live">&#9679; Live Production</span>
            <h3>Universal License Infrastructure</h3>
            <div class="card-domain">keys.aiptv.io</div>
            <p>
              Decouple software license keys and customer entitlements from Lemon Squeezy, Stripe, Paddle, PayPal, or Crypto. Includes 1-click verbatim Lemon Squeezy import, Ed25519 offline tokens, and automated Email + Telegram delivery.
            </p>
            <div style="display:flex;flex-wrap:wrap;gap:12px;">
              <a href="${KEYS_URL}" class="btn btn-primary">Open keys.aiptv.io &rarr;</a>
              <a href="${STRIPE_FOUNDING_URL}" target="_blank" rel="noopener" class="btn btn-secondary">Founding Deal ($99)</a>
            </div>
          </div>
          <div class="flagship-meta">
            <div class="meta-row">
              <span class="meta-k">Edge Latency</span>
              <span class="meta-v">&lt;50ms Global (KV + D1)</span>
            </div>
            <div class="meta-row">
              <span class="meta-k">Offline Security</span>
              <span class="meta-v">Ed25519 Signed Tokens</span>
            </div>
            <div class="meta-row">
              <span class="meta-k">Delivery Channels</span>
              <span class="meta-v">Email, R2 Links &amp; Telegram</span>
            </div>
            <div class="meta-row">
              <span class="meta-k">Revenue Cut</span>
              <span class="meta-v">0% (BYO Payments)</span>
            </div>
          </div>
        </div>

        <div class="grid-3">
          <div class="card highlight-agent">
            <div><span class="status-tag tag-live">● Live Production</span></div>
            <h3>Agent Commerce Infrastructure</h3>
            <div class="card-domain">agents.aiptv.io &middot; Live Preview</div>
            <p>
              Identity, authorization, spending limits, and real-time usage metering for autonomous AI Agents calling paid APIs — built to bridge Stripe, Coinbase, and x402 payment protocols without vendor lock-in.
            </p>
            <div class="mini-tags">
              <span class="mini-tag">Agent Identity</span>
              <span class="mini-tag">Spending Guardrails</span>
              <span class="mini-tag">Usage Metering</span>
              <span class="mini-tag">x402 / Stripe</span>
            </div>
            <div>
              <a href="https://agents.aiptv.io" class="btn btn-primary btn-sm">Open agents.aiptv.io &rarr;</a>
            </div>
          </div>

        <div class="card highlight-agent">
          <div><span class="status-tag tag-live">● Live Production</span></div>
          <h3>MacHub Fleet Control</h3>
          <div class="card-domain">machub.aiptv.io · Multi-Mac mini Orchestration</div>
          <p>
            Edge control plane for Mac mini rental & hosting providers like machub.co — enforces a dedicated Control Host Mac mini to orchestrate worker fleets, lease provisioning, heartbeats, and recovery.
          </p>
          <div class="mini-tags">
            <span class="mini-tag">Control Host Guard</span>
            <span class="mini-tag">Lease Provisioning</span>
            <span class="mini-tag">Zero Inbound Ports</span>
            <span class="mini-tag">D1 + Edge</span>
          </div>
          <div>
            <a href="https://machub.aiptv.io" class="btn btn-primary btn-sm">Open machub.aiptv.io →</a>
          </div>
        </div>

          <div class="card">
            <div><span class="status-tag tag-beta">Private Beta</span></div>
            <h3>AI Search Visibility (GEO)</h3>
            <div class="card-domain">geo.aiptv.io &middot; Beta</div>
            <p>
              Multi-model brand citation intelligence across ChatGPT, Gemini, and Perplexity. Measure whether AI assistants recommend your SaaS or export brand over competitors with repeatable query benchmarks.
            </p>
            <div class="mini-tags">
              <span class="mini-tag">Citation Audits</span>
              <span class="mini-tag">Competitor Share</span>
              <span class="mini-tag">Cross-Border</span>
            </div>
            <div>
              <a href="#updates" class="btn btn-secondary btn-sm">Request Beta Access</a>
            </div>
          </div>

          <div class="card">
            <div><span class="status-tag tag-soon">In Development</span></div>
            <h3>Vertical Document-to-JSON API</h3>
            <div class="card-domain">data.aiptv.io &middot; Roadmap</div>
            <p>
              High-precision structured extraction for complex PDFs, procurement tenders, compliance certificates, and multi-column product catalogs — engineered for downstream automation and AI agents.
            </p>
            <div class="mini-tags">
              <span class="mini-tag">Tender PDFs</span>
              <span class="mini-tag">Catalog SKUs</span>
              <span class="mini-tag">Strict Schema</span>
            </div>
            <div>
              <a href="#updates" class="btn btn-secondary btn-sm">Join Roadmap Updates</a>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section id="principles">
      <div class="container">
        <div class="section-head">
          <div class="eyebrow">Engineering Principles</div>
          <h2>Built for speed, auditability, and uptime</h2>
        </div>
        <div class="grid-3">
          <div class="card">
            <div class="stat-num">100% Edge</div>
            <h3 style="font-size:17px;">Cloudflare Native</h3>
            <p style="margin-bottom:0;">Workers, D1, KV, and R2 deployed across 300+ global edge locations with sub-50ms responses and zero cold-start bottlenecks.</p>
          </div>
          <div class="card">
            <div class="stat-num">Open-Core</div>
            <h3 style="font-size:17px;">Inspectable &amp; Portable</h3>
            <p style="margin-bottom:0;">Core exporters, offline verifiers, and schemas stay public on GitHub so developers never trade one black box for another.</p>
          </div>
          <div class="card">
            <div class="stat-num">0% Cut</div>
            <h3 style="font-size:17px;">Predictable Flat Fees</h3>
            <p style="margin-bottom:0;">Keep your own payment processors and margins. Pay simple flat infrastructure pricing with no surprise revenue sharing.</p>
          </div>
        </div>
      </div>
    </section>

    <section id="updates">
      <div class="container">
        <div class="cta-box">
          <div class="eyebrow">Stay Connected</div>
          <h2 style="margin-bottom:10px;">Get early access to new tools &amp; APIs</h2>
          <p class="section-sub">Leave your email to receive sandbox credentials, beta invites, or discuss a custom integration.</p>
          <form id="hub-wl" class="wl-form">
            <input type="email" id="hub-email" required placeholder="you@company.com" />
            <select id="hub-interest">
              <option value="hub_license">Universal License (keys.aiptv.io)</option>
              <option value="hub_agent_commerce">Agent Commerce Infrastructure (agents.aiptv.io)</option>
          <option value="hub_machub">MacHub Fleet Control (machub.aiptv.io)</option>
              <option value="hub_geo">AI Search Visibility (GEO Beta)</option>
              <option value="hub_data_api">Vertical Document Data API</option>
              <option value="hub_general">All New Releases</option>
            </select>
            <button type="submit" id="hub-btn" class="btn btn-primary">Notify Me</button>
          </form>
          <div id="msg"></div>
        </div>
      </div>
    </section>
  </main>

  <footer>
    <div class="container foot-inner">
      <div>&copy; 2026 AIPTV.io — Independent Cloud &amp; Developer Infrastructure.</div>
      <div class="foot-links">
        <a href="${KEYS_URL}">keys.aiptv.io</a>
        <a href="${GITHUB_URL}" target="_blank" rel="noopener">GitHub</a>
        <a href="mailto:licenses@aiptv.io">licenses@aiptv.io</a>
      </div>
    </div>
  </footer>

  <script>
    document.getElementById("hub-wl").addEventListener("submit", async function (e) {
      e.preventDefault();
      var btn = document.getElementById("hub-btn");
      var msg = document.getElementById("msg");
      btn.disabled = true;
      btn.textContent = "Submitting...";
      try {
        var res = await fetch("/v1/waitlist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: document.getElementById("hub-email").value,
            current_provider: document.getElementById("hub-interest").value
          })
        });
        var data = await res.json();
        if (data.ok) {
          msg.style.color = "#34d399";
          msg.textContent = "Subscribed! We will reach out with early access details shortly.";
          document.getElementById("hub-email").value = "";
        } else {
          msg.style.color = "#f87171";
          msg.textContent = data.error || "Something went wrong.";
        }
      } catch (err) {
        msg.style.color = "#f87171";
        msg.textContent = "Network error. Please try again.";
      } finally {
        btn.disabled = false;
        btn.textContent = "Notify Me";
      }
    });
  </script>
</body>
</html>`;
}
