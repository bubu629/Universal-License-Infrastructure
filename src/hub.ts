import { STRIPE_FOUNDING_URL } from "./plans";
import { HUB_COPY } from "./copy/hub";
import { type Lang, renderLangToggleButton, renderSsrLangRuntime } from "./i18n_ssr";

const KEYS_URL = "https://keys.aiptv.io";
const GITHUB_URL = "https://github.com/bubu629/Universal-License-Infrastructure";

export function renderHubPage(lang: Lang = "en"): string {
  const t = HUB_COPY[lang] || HUB_COPY.en;
  const htmlLang = lang === "zh" ? "zh-CN" : "en";

  const metaRowsHtml = t.products.flagship.meta
    .map(
      ([k, v]) => `<div class="meta-row">
              <span class="meta-k">${k}</span>
              <span class="meta-v">${v}</span>
            </div>`
    )
    .join("\n            ");

  const cardsHtml = t.products.cards
    .map((card) => {
      const miniTags = card.tags.map((tg) => `<span class="mini-tag">${tg}</span>`).join("\n              ");
      return `<div class="card${card.highlight ? " highlight-agent" : ""}">
            <div><span class="status-tag ${card.tagClass}">${card.tag}</span></div>
            <h3>${card.title}</h3>
            <div class="card-domain">${card.domain}</div>
            <p>${card.desc}</p>
            <div class="mini-tags">
              ${miniTags}
            </div>
            <div>
              <a href="${card.href}" class="btn ${card.primary ? "btn-primary" : "btn-secondary"} btn-sm">${card.cta}</a>
            </div>
          </div>`;
    })
    .join("\n\n          ");

  const principlesHtml = t.principles.items
    .map(
      (p) => `<div class="card">
            <div class="stat-num">${p.stat}</div>
            <h3 style="font-size:17px;">${p.title}</h3>
            <p style="margin-bottom:0;">${p.desc}</p>
          </div>`
    )
    .join("\n          ");

  const optionsHtml = t.updates.options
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
    .nav-inner { display: flex; align-items: center; justify-content: space-between; height: 64px; gap: 12px; }
    .brand { display: flex; align-items: center; gap: 10px; font-weight: 700; font-size: 16px; letter-spacing: -0.02em; white-space: nowrap; flex-shrink: 0; }
    .brand-mark {
      width: 28px; height: 28px; border-radius: 8px;
      background: linear-gradient(135deg, #06b6d4, #3b82f6);
      display: inline-flex; align-items: center; justify-content: center;
      font-size: 13px; font-weight: 800; color: #fff; flex-shrink: 0;
    }
    .nav-links { display: flex; align-items: center; gap: 20px; font-size: 14px; color: var(--muted); white-space: nowrap; }
    .nav-links a { white-space: nowrap; flex-shrink: 0; }
    .nav-links a:hover { color: var(--text); }
    .nav-actions { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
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
      border: 1px solid transparent; cursor: pointer; transition: all 0.16s ease; white-space: nowrap;
    }
    .btn-primary { background: var(--accent); color: #fff; box-shadow: 0 6px 20px rgba(59, 130, 246, 0.3); }
    .btn-primary:hover { background: var(--accent-hover); transform: translateY(-1px); }
    .btn-secondary { background: var(--surface-2); color: var(--text); border-color: var(--border-strong); }
    .btn-secondary:hover { background: #1c2740; }
    .btn-sm { padding: 8px 14px; font-size: 13px; }
    .btn-lg { padding: 13px 24px; font-size: 15px; }

    /* Hero */
    .hero { padding: 88px 0 68px; text-align: center; }
    .badge {
      display: inline-flex; align-items: center; gap: 8px; padding: 6px 14px; border-radius: 999px;
      background: rgba(16, 185, 129, 0.1); border: 1px solid rgba(16, 185, 129, 0.3);
      color: #6ee7b7; font-size: 13px; font-weight: 500; margin-bottom: 24px;
    }
    .dot-live { width: 7px; height: 7px; border-radius: 50%; background: var(--green); box-shadow: 0 0 0 4px rgba(16, 185, 129, 0.22); flex-shrink: 0; }
    h1 {
      font-size: clamp(34px, 5.2vw, 56px); line-height: 1.09; letter-spacing: -0.03em;
      margin: 0 auto 20px; max-width: 820px;
      background: linear-gradient(180deg, #ffffff 35%, #94a3b8 100%);
      -webkit-background-clip: text; -webkit-text-fill-color: transparent;
    }
    .hero-sub { font-size: clamp(16px, 2vw, 19px); color: var(--muted); max-width: 680px; margin: 0 auto 34px; }
    .hero-cta { display: flex; flex-wrap: wrap; justify-content: center; gap: 14px; }

    /* Sections */
    section { padding: 72px 0; border-top: 1px solid var(--border); }
    .section-head { text-align: center; max-width: 660px; margin: 0 auto 44px; }
    .eyebrow { text-transform: uppercase; letter-spacing: 0.08em; font-size: 12px; font-weight: 700; color: #38bdf8; margin-bottom: 10px; }
    h2 { font-size: clamp(26px, 3.6vw, 36px); line-height: 1.18; letter-spacing: -0.025em; margin: 0 0 12px; }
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
      display: inline-flex; align-items: center; gap: 6px; font-size: 11.5px; font-weight: 700;
      text-transform: uppercase; letter-spacing: 0.06em; padding: 4px 10px; border-radius: 99px; margin-bottom: 14px;
    }
    .tag-live { background: rgba(16, 185, 129, 0.15); color: #34d399; border: 1px solid rgba(16, 185, 129, 0.35); }
    .tag-beta { background: rgba(56, 189, 248, 0.14); color: #7dd3fc; border: 1px solid rgba(56, 189, 248, 0.3); }
    .tag-soon { background: rgba(148, 163, 184, 0.12); color: #cbd5e1; border: 1px solid rgba(148, 163, 184, 0.28); }
    .flagship h3 { font-size: 26px; margin: 0 0 10px; letter-spacing: -0.02em; }
    .flagship p { color: var(--muted); margin: 0 0 20px; font-size: 15px; }
    .flagship-meta { background: rgba(6, 9, 17, 0.65); border: 1px solid var(--border); border-radius: 12px; padding: 20px; font-size: 13.5px; }
    .meta-row { display: flex; justify-content: space-between; padding: 9px 0; border-bottom: 1px solid var(--border); gap: 12px; }
    .meta-row:last-child { border-bottom: none; }
    .meta-k { color: var(--muted); }
    .meta-v { color: var(--text); font-weight: 600; text-align: right; }

    .grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; }
    .grid-3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 18px; }
    .card {
      background: var(--surface); border: 1px solid var(--border); border-radius: 16px;
      padding: 26px; display: flex; flex-direction: column;
    }
    .card.highlight-agent {
      background: linear-gradient(180deg, rgba(168, 85, 247, 0.1), rgba(14, 20, 34, 0.98) 55%);
      border-color: rgba(168, 85, 247, 0.38);
    }
    .card h3 { margin: 0 0 10px; font-size: 19px; letter-spacing: -0.015em; }
    .card p { margin: 0 0 18px; color: var(--muted); font-size: 14px; flex: 1; }
    .card-domain { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; color: #60a5fa; margin-bottom: 12px; }
    .mini-tags { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 20px; }
    .mini-tag { font-size: 11.5px; color: #cbd5e1; background: rgba(255, 255, 255, 0.05); border: 1px solid var(--border); padding: 3px 8px; border-radius: 6px; }
    .stat-num { font-size: 28px; font-weight: 800; letter-spacing: -0.03em; color: #fff; margin-bottom: 6px; }

    .cta-box {
      max-width: 740px; margin: 0 auto; background: var(--surface);
      border: 1px solid var(--border-strong); border-radius: 18px; padding: 36px; text-align: center;
    }
    .wl-form { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 22px; }
    .wl-form input, .wl-form select {
      flex: 1; min-width: 210px; padding: 13px 14px; border-radius: 9px;
      border: 1px solid var(--border-strong); background: var(--bg); color: var(--text); font-size: 14.5px;
    }
    #msg { margin-top: 14px; font-size: 14px; min-height: 22px; }

    footer { border-top: 1px solid var(--border); padding: 36px 0 48px; color: var(--muted); font-size: 13.5px; }
    .foot-inner { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 16px; }
    .foot-links { display: flex; gap: 20px; flex-wrap: wrap; }
    .foot-links a:hover { color: var(--text); }

    @media (max-width: 960px) {
      .nav-links { display: none; }
      .flagship, .grid-2, .grid-3 { grid-template-columns: 1fr; }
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
        <a href="#products">${t.nav.products}</a>
        <a href="#principles">${t.nav.infrastructure}</a>
        <a href="${KEYS_URL}">${t.nav.licensing}</a>
        <a href="${GITHUB_URL}" target="_blank" rel="noopener">${t.nav.github}</a>
      </nav>
      <div class="nav-actions">
        <a href="${KEYS_URL}" class="btn btn-primary btn-sm">${t.nav.launch}</a>
        ${renderLangToggleButton(lang)}
      </div>
    </div>
  </header>

  <main>
    <div class="container hero">
      <div class="badge">
        <span class="dot-live"></span>
        <span>${t.hero.badge}</span>
      </div>
      <h1>${t.hero.h1}</h1>
      <p class="hero-sub">${t.hero.sub}</p>
      <div class="hero-cta">
        <a href="#products" class="btn btn-primary btn-lg">${t.hero.ctaPrimary}</a>
        <a href="${GITHUB_URL}" target="_blank" rel="noopener" class="btn btn-secondary btn-lg">${t.hero.ctaSecondary}</a>
      </div>
    </div>

    <section id="products">
      <div class="container">
        <div class="section-head">
          <div class="eyebrow">${t.products.eyebrow}</div>
          <h2>${t.products.h2}</h2>
          <p class="section-sub">${t.products.sub}</p>
        </div>

        <div class="flagship">
          <div>
            <span class="status-tag tag-live">${t.products.flagship.tag}</span>
            <h3>${t.products.flagship.title}</h3>
            <div class="card-domain">keys.aiptv.io</div>
            <p>${t.products.flagship.desc}</p>
            <div style="display:flex;flex-wrap:wrap;gap:12px;">
              <a href="${KEYS_URL}" class="btn btn-primary">${t.products.flagship.ctaPrimary}</a>
              <a href="${STRIPE_FOUNDING_URL}" target="_blank" rel="noopener" class="btn btn-secondary">${t.products.flagship.ctaSecondary}</a>
            </div>
          </div>
          <div class="flagship-meta">
            ${metaRowsHtml}
          </div>
        </div>

        <div class="grid-2">
          ${cardsHtml}
        </div>
      </div>
    </section>

    <section id="principles">
      <div class="container">
        <div class="section-head">
          <div class="eyebrow">${t.principles.eyebrow}</div>
          <h2>${t.principles.h2}</h2>
        </div>
        <div class="grid-3">
          ${principlesHtml}
        </div>
      </div>
    </section>

    <section id="updates">
      <div class="container">
        <div class="cta-box">
          <div class="eyebrow">${t.updates.eyebrow}</div>
          <h2 style="margin-bottom:10px;">${t.updates.h2}</h2>
          <p class="section-sub">${t.updates.sub}</p>
          <form id="hub-wl" class="wl-form">
            <input type="email" id="hub-email" required placeholder="${t.updates.emailPlaceholder}" />
            <select id="hub-interest">
              ${optionsHtml}
            </select>
            <button type="submit" id="hub-btn" class="btn btn-primary">${t.updates.btn}</button>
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
    document.getElementById("hub-wl").addEventListener("submit", async function (e) {
      e.preventDefault();
      var btn = document.getElementById("hub-btn");
      var msg = document.getElementById("msg");
      btn.disabled = true;
      btn.textContent = T.submitting;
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
          msg.textContent = T.ok;
          document.getElementById("hub-email").value = "";
        } else {
          msg.style.color = "#f87171";
          msg.textContent = data.error || T.err;
        }
      } catch (err) {
        msg.style.color = "#f87171";
        msg.textContent = T.netErr;
      } finally {
        btn.disabled = false;
        btn.textContent = T.btn;
      }
    });
  </script>
</body>
</html>`;
}
