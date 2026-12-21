export function renderMacHubConsolePage(): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>MacHub Operator Console — Fleet Control Plane</title>
  <style>
    :root {
      --bg: #060912; --surface: #0e1526; --surface-2: #162038;
      --border: rgba(148,163,184,0.16); --text: #f8fafc; --muted: #94a3b8;
      --accent: #3b82f6; --green: #10b981; --amber: #f59e0b; --red: #ef4444;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif;
      background: radial-gradient(900px 420px at 50% -120px, rgba(59,130,246,0.18), transparent 68%), var(--bg);
      color: var(--text); line-height: 1.5; min-height: 100vh;
    }
    a { color: inherit; text-decoration: none; }
    code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; background: rgba(148,163,184,0.14); padding: 2px 6px; border-radius: 5px; font-size: 12px; }
    .topbar { position: sticky; top: 0; z-index: 20; backdrop-filter: blur(12px); background: rgba(6,9,18,0.88); border-bottom: 1px solid var(--border); }
    .topbar-inner { max-width: 1260px; margin: 0 auto; padding: 0 20px; height: 60px; display: flex; align-items: center; justify-content: space-between; gap: 14px; }
    .brand { font-weight: 700; display: flex; align-items: center; gap: 10px; font-size: 15px; }
    .mark { width: 26px; height: 26px; border-radius: 7px; background: linear-gradient(135deg,#3b82f6,#10b981); display: inline-flex; align-items: center; justify-content: center; font-weight: 800; font-size: 12px; color: #fff; }
    .wrap { max-width: 1260px; margin: 0 auto; padding: 22px 20px 60px; }
    .btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; padding: 8px 13px; border-radius: 8px; font-weight: 600; font-size: 12.5px; border: 1px solid transparent; cursor: pointer; }
    .btn:disabled { opacity: 0.42; cursor: not-allowed; }
    .btn-sm { padding: 5px 10px; font-size: 12px; border-radius: 7px; }
    .btn-primary { background: var(--accent); color: #fff; }
    .btn-secondary { background: var(--surface-2); color: var(--text); border-color: rgba(148,163,184,0.28); }
    .btn-green { background: rgba(16,185,129,0.15); color: #6ee7b7; border-color: rgba(16,185,129,0.4); }
    .btn-amber { background: rgba(245,158,11,0.15); color: #fcd34d; border-color: rgba(245,158,11,0.4); }
    .btn-danger { background: rgba(239,68,68,0.14); color: #fca5a5; border-color: rgba(239,68,68,0.4); }
    input, select { background: #090e1b; border: 1px solid rgba(148,163,184,0.28); color: var(--text); border-radius: 8px; padding: 8px 11px; font-size: 13px; }
    input:focus, select:focus { outline: none; border-color: var(--accent); }
    .card { background: var(--surface); border: 1px solid var(--border); border-radius: 14px; padding: 18px; }
    .auth-box { max-width: 560px; margin: 56px auto; padding: 28px; }
    .auth-box h1 { margin: 0 0 8px; font-size: 24px; }
    .auth-box p { margin: 0 0 18px; color: var(--muted); font-size: 14px; }
    .kpi-grid { display: grid; grid-template-columns: repeat(4,minmax(0,1fr)); gap: 14px; margin-bottom: 18px; }
    .kpi { background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 14px 16px; }
    .kpi-label { font-size: 11.5px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.06em; }
    .kpi-val { font-size: 24px; font-weight: 800; margin-top: 4px; }
    .layout { display: grid; grid-template-columns: 280px minmax(0,1fr); gap: 18px; align-items: start; }
    .cluster-item { padding: 11px 12px; border-radius: 10px; border: 1px solid var(--border); background: #0a0f1d; margin-bottom: 8px; cursor: pointer; }
    .cluster-item.active { border-color: var(--accent); background: rgba(59,130,246,0.12); }
    .badge { display: inline-flex; align-items: center; padding: 2px 8px; border-radius: 99px; font-size: 11px; font-weight: 700; text-transform: uppercase; background: rgba(148,163,184,0.16); color: var(--muted); }
    .badge-ok { background: rgba(16,185,129,0.16); color: #34d399; }
    .badge-warn { background: rgba(245,158,11,0.16); color: #fbbf24; }
    .badge-err { background: rgba(239,68,68,0.16); color: #f87171; }
    .sec-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 12px; }
    .sec-head h2, .sec-head h3 { margin: 0; font-size: 15.5px; }
    .form-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .row-card { background: #0a0f1d; border: 1px solid var(--border); border-radius: 10px; padding: 12px 14px; margin-bottom: 10px; }
    .row-card:last-child { margin-bottom: 0; }
    .row-top { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; }
    .row-meta { font-size: 12.5px; color: var(--muted); margin-top: 4px; }
    .row-actions { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
    .banner { border-radius: 12px; padding: 14px 16px; margin-bottom: 16px; border: 1px solid rgba(245,158,11,0.4); background: rgba(245,158,11,0.1); font-size: 13px; }
    .banner-ok { border-color: rgba(16,185,129,0.4); background: rgba(16,185,129,0.09); }
    .banner-err { border-color: rgba(239,68,68,0.45); background: rgba(239,68,68,0.1); }
    pre { margin: 8px 0 0; background: #060a14; border: 1px solid var(--border); border-radius: 8px; padding: 10px 12px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; color: #cbd5e1; white-space: pre-wrap; word-break: break-all; }
    .toast { position: fixed; bottom: 76px; right: 20px; z-index: 40; padding: 10px 16px; border-radius: 10px; background: #0f172a; border: 1px solid rgba(59,130,246,0.5); color: #f8fafc; font-size: 13px; box-shadow: 0 12px 30px rgba(0,0,0,0.45); display: none; }
    .hidden { display: none !important; }
    @media (max-width: 920px) { .kpi-grid { grid-template-columns: repeat(2,1fr); } .layout { grid-template-columns: 1fr; } }
  </style>
</head>
<body>
  <header class="topbar">
    <div class="topbar-inner">
      <a href="/" class="brand"><span class="mark">M</span><span>MacHub Operator Console</span></a>
      <div style="display:flex;gap:8px;align-items:center;font-size:12px;">
        <a href="https://keys.aiptv.io/console" style="color:var(--muted);">Keys Console</a>
        <a href="https://agents.aiptv.io/console" style="color:var(--muted);">Agents Console</a>
        <a href="https://machub.aiptv.io/console" style="color:#60a5fa;font-weight:700;">MacHub Console</a>
      </div>
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
        <span id="nav-tenant" style="font-size:12.5px;color:var(--muted);"></span>
        <label id="nav-auto-wrap" class="hidden" style="font-size:12.5px;color:var(--muted);display:flex;align-items:center;gap:5px;cursor:pointer;">
          <input type="checkbox" id="auto-refresh" checked /> Auto 15s
        </label>
        <button type="button" id="btn-refresh" class="btn btn-secondary btn-sm hidden" onclick="loadAll()">Refresh</button>
        <button type="button" id="btn-logout" class="btn btn-danger btn-sm hidden" onclick="signOut()">Sign Out</button>
        <a href="/" class="btn btn-secondary btn-sm">Landing</a>
      </div>
    </div>
  </header>

  <main class="wrap">
    <div id="auth-view" class="card auth-box">
      <h1>Operator Console Login</h1>
      <p>Enter your <code>MACHUB_API_KEY</code> (<code>uli_live_...</code>) to manage your Mac mini racks, monitor Control Host heartbeats, provision customer leases, and dispatch LAN ops commands.</p>
      <div class="form-row" style="margin-bottom:12px;">
        <input type="password" id="key-input" placeholder="uli_live_..." style="flex:1;min-width:240px;" />
        <button type="button" class="btn btn-primary" onclick="loginWithInput()">Connect Console</button>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;font-size:12.5px;color:var(--muted);">
        <span>Key stays in your browser localStorage only.</span>
        <button type="button" class="btn btn-secondary btn-sm" onclick="loginSandbox()">Preview with Sandbox Key</button>
      </div>
      <div id="auth-err" style="color:#f87171;font-size:13px;margin-top:12px;min-height:18px;"></div>
      <div style="border-top:1px solid var(--border);margin-top:18px;padding-top:16px;" id="trial">
        <div id="founding-title" style="font-size:12.5px;font-weight:700;color:#34d399;margin-bottom:6px;">FOUNDING 100 — UNLIMITED FREE TRIAL (NO CREDIT CARD)</div>
        <p id="founding-sub" style="margin:0 0 10px;font-size:12.5px;color:var(--muted);">First 100 customers unlock unlimited Mac mini nodes, Keys & Agents free. After 100 seats fill, free accounts include up to 10 Mac mini nodes.</p>
        <div class="form-row">
          <input type="text" id="tr-name" placeholder="Your name / studio" style="flex:1;min-width:140px;" />
          <input type="email" id="tr-email" placeholder="operator@company.com" style="flex:1;min-width:170px;" />
          <button type="button" id="btn-trial" class="btn btn-green" onclick="startFreeTrial()">Claim Free Trial</button>
        </div>
        <div id="tr-msg" style="font-size:12.5px;margin-top:8px;min-height:18px;"></div>
      </div>
    </div>

    <div id="app-view" class="hidden">
      <div id="mh-quota-bar" class="banner banner-ok hidden" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
        <span id="mh-quota-text"></span>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <a id="mh-up-pro" href="https://buy.stripe.com/14A3cv3zH1zWfGG8P3dwc0J" target="_blank" rel="noopener" class="btn btn-primary btn-sm hidden">Upgrade Pro →</a>
          <a id="mh-up-ent" href="https://buy.stripe.com/4gMbJ19Y52E00LM7KZdwc0K" target="_blank" rel="noopener" class="btn btn-amber btn-sm hidden">Upgrade Enterprise →</a>
        </div>
      </div>
        <div class="kpi"><div class="kpi-label">Control Hosts Online</div><div class="kpi-val" id="kpi-ctrl" style="color:#34d399;">0</div></div>
        <div class="kpi"><div class="kpi-label">Worker Mac minis</div><div class="kpi-val" id="kpi-workers">0</div></div>
        <div class="kpi"><div class="kpi-label">Active / Provisioning Leases</div><div class="kpi-val" id="kpi-leases" style="color:#60a5fa;">0</div></div>
      </div>

      <div id="token-reveal" class="banner banner-ok hidden">
        <div class="sec-head" style="margin-bottom:6px;">
          <strong>Control Host Registered — Copy & Run on Your Control Mac mini Now (Shown Once)</strong>
          <button type="button" class="btn btn-secondary btn-sm" onclick="hideTokenReveal()">Dismiss</button>
        </div>
        <pre id="token-cmd"></pre>
        <div style="margin-top:8px;">
          <button type="button" class="btn btn-green btn-sm" onclick="copyText(document.getElementById('token-cmd').textContent, 'Install command copied')">Copy Install Command</button>
        </div>
      </div>

      <div class="layout">
        <aside class="card">
          <div class="sec-head">
            <h3>Your Rack Clusters</h3>
          </div>
          <div id="cluster-list" style="margin-bottom:14px;"></div>
          <div style="border-top:1px solid var(--border);padding-top:12px;">
            <div style="font-size:12px;font-weight:700;color:#93c5fd;margin-bottom:8px;">+ NEW RACK CLUSTER</div>
            <div style="display:flex;flex-direction:column;gap:8px;">
              <input type="text" id="new-cls-name" placeholder="e.g. sudbury-rack-02" />
              <input type="text" id="new-cls-region" value="ca-east-sudbury" placeholder="Region" />
              <button type="button" class="btn btn-primary btn-sm" onclick="createCluster()">Create Cluster</button>
            </div>
          </div>
        </aside>

        <section style="display:flex;flex-direction:column;gap:16px;">
          <div class="card" id="ctrl-panel">
            <div class="sec-head">
              <h2 id="selected-cls-title">Select or create a rack cluster</h2>
              <span id="selected-cls-badge" class="badge">--</span>
            </div>
            <div id="ctrl-body" style="color:var(--muted);font-size:13.5px;">Choose a cluster on the left to inspect its Control Host and Worker fleet.</div>
            <div id="mh-boot-panel" style="margin-top:14px;padding:14px;border-radius:12px;border:1px solid rgba(59,130,246,0.35);background:rgba(15,23,42,0.85);">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
                <div>
                  <div style="font-size:13.5px;font-weight:700;color:#e2e8f0;">⚡ 1-Click Mac mini Installer (Zero-Config Mode)</div>
                  <div style="font-size:12px;color:var(--muted);margin-top:2px;">Auto-detects Apple chip/RAM/disk/IP, disables sleep, installs launchd daemon &amp; connects automatically.</div>
                </div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
                  <input id="mh-boot-label" type="text" placeholder="Optional label (e.g. mac-m4-01)" style="width:190px;padding:6px 10px;border-radius:8px;border:1px solid var(--border);background:#020617;color:#f8fafc;font-size:12.5px;" />
                  <button type="button" class="btn btn-primary btn-sm" onclick="mhGenBootstrap('control')">⚡ Install Control Host</button>
                  <button type="button" class="btn btn-green btn-sm" onclick="mhGenBootstrap('worker')">⚡ Install Worker Mac</button>
                </div>
              </div>
              <div id="mh-boot-out" class="hidden" style="margin-top:12px;padding-top:12px;border-top:1px solid var(--border);">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
                  <span id="mh-boot-status" style="font-size:12px;color:#34d399;font-weight:600;">Waiting for Mac mini to come online...</span>
                  <div style="display:flex;gap:6px;">
                    <button type="button" class="btn btn-green btn-sm" onclick="copyText(document.getElementById('mh-boot-cmd').textContent, '1-Click install command copied')">Copy Install Command</button>
                    <button type="button" class="btn btn-secondary btn-sm" onclick="copyText(document.getElementById('mh-boot-uninst').textContent, 'Uninstall command copied')">Copy Uninstall</button>
                    <button type="button" class="btn btn-secondary btn-sm" onclick="mhCloseBootstrap()">Hide</button>
                  </div>
                </div>
                <pre id="mh-boot-cmd" style="margin:0;padding:10px 12px;border-radius:8px;background:#020617;border:1px solid var(--border);color:#93c5fd;font-size:12px;overflow-x:auto;white-space:pre-wrap;word-break:break-all;"></pre>
                <div id="mh-boot-uninst" class="hidden"></div>
                <div id="mh-boot-steps" style="margin-top:8px;font-size:11.5px;color:var(--muted);line-height:1.5;">
                  <span class="mh-steps-en"><strong>3 Steps on your Mac mini:</strong> 1) Open <strong>Terminal</strong> &rarr; 2) Paste the command above &amp; enter your Mac password &rarr; 3) Enable <strong>Remote Login (SSH)</strong> &amp; <strong>Screen Sharing</strong> once in <em>System Settings &rarr; General &rarr; Sharing</em>. Command expires in 30 min (single-use).</span>
                  <span class="mh-steps-zh hidden"><strong>Mac mini 3 步接入：</strong>1）打开<strong>终端（Terminal）</strong>&rarr; 2）粘贴上方命令并输入开机密码 &rarr; 3）在<em>系统设置 &rarr; 通用 &rarr; 共享</em>中开启一次<strong>远程登录 (SSH)</strong> 与<strong>屏幕共享</strong>。口令 30 分钟内单次有效。</span>
                </div>
              </div>
            </div>
          </div>

          <div class="card" id="workers-panel">
            <div class="sec-head">
              <h3>Worker Mac mini Fleet</h3>
              <button type="button" id="btn-toggle-wrk" class="btn btn-primary btn-sm" onclick="toggleWorkerForm()" disabled>+ Onboard Worker</button>
            </div>
            <div id="worker-form" class="row-card hidden" style="margin-bottom:12px;border-color:rgba(59,130,246,0.4);">
              <div style="font-size:12px;font-weight:700;color:#93c5fd;margin-bottom:8px;">REGISTER WORKER MAC MINI</div>
              <div class="form-row">
                <input type="text" id="wrk-host" placeholder="Hostname (e.g. m4-rack1-02)" style="min-width:170px;" />
                <input type="text" id="wrk-chip" value="Apple M4" placeholder="Chip" style="width:120px;" />
                <input type="number" id="wrk-ram" value="16" placeholder="RAM GB" style="width:85px;" />
                <input type="number" id="wrk-disk" value="512" placeholder="Disk GB" style="width:95px;" />
                <input type="text" id="wrk-ip" placeholder="LAN / Tailscale IP" style="min-width:150px;" />
                <button type="button" class="btn btn-green btn-sm" onclick="registerWorker()">Add Worker</button>
              </div>
            </div>
            <div id="worker-list" style="color:var(--muted);font-size:13.5px;">No worker Mac minis registered yet.</div>
          </div>

          <div class="card">
            <div class="sec-head">
              <h3>Customer Leases & Handoff</h3>
            </div>
            <div id="lease-list" style="color:var(--muted);font-size:13.5px;">No leases yet. Click "Lease" on an available Worker Mac mini above.</div>
          </div>

          <div class="card">
            <div class="sec-head">
              <h3>Control Host Command Queue & Audit Results</h3>
            </div>
            <div id="cmd-list" style="color:var(--muted);font-size:13.5px;">No commands dispatched yet.</div>
          </div>
        </section>
      </div>
    </div>
  </main>

  <div id="toast" class="toast"></div>

  <script>
    var NL = String.fromCharCode(10);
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

    function esc(v) {
      return String(v == null ? "" : v)
        .replace(/&/g, "&" + "amp;")
        .replace(/</g, "&" + "lt;")
        .replace(/>/g, "&" + "gt;")
        .replace(/"/g, "&" + "quot;");
    }

    function showToast(msg) {
      var el = document.getElementById("toast");
      el.textContent = msg;
      el.style.display = "block";
      clearTimeout(el._t);
      el._t = setTimeout(function () { el.style.display = "none"; }, 3200);
    }

    function copyText(text, label) {
      navigator.clipboard.writeText(text).then(function () {
        showToast(label || "Copied to clipboard");
      }).catch(function () {
        showToast("Copy failed - please select text manually");
      });
    }

    function hideTokenReveal() {
      document.getElementById("token-reveal").classList.add("hidden");
    }

    var mhBootWatch = { timer: null, baseCount: 0, baseCtrlOnline: false, role: "" };

    function mhCloseBootstrap() {
      var box = document.getElementById("mh-boot-out");
      if (box) box.classList.add("hidden");
      if (mhBootWatch.timer) { clearInterval(mhBootWatch.timer); mhBootWatch.timer = null; }
    }

    async function mhGenBootstrap(role) {
      if (!state.selectedClusterId) {
        showToast("Please select or create a cluster first.");
        return;
      }
      var labelEl = document.getElementById("mh-boot-label");
      var label = labelEl ? labelEl.value.trim() : "";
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
        showToast((r.data && (r.data.message || r.data.error)) || ("Failed: HTTP " + r.status));
        return;
      }
      cmdEl.textContent = r.data.install_cmd;
      unEl.textContent = r.data.uninstall_cmd;
      stEl.style.color = "#fbbf24";
      var isZh = (document.cookie.indexOf("aiptv_lang=zh") !== -1) || (document.documentElement.lang || "").toLowerCase().indexOf("zh") === 0;
      stEl.textContent = isZh
        ? ("已就绪（" + role.toUpperCase() + "）— 请粘贴到 Mac mini 终端；每 5 秒自动检测上线状态...")
        : ("Ready (" + role.toUpperCase() + ") — paste in Mac mini Terminal; auto-detecting online status every 5s...");
      box.classList.remove("hidden");
      copyText(r.data.install_cmd, "1-Click " + role + " command generated & copied");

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
          stEl.textContent = "Online! New " + mhBootWatch.role.toUpperCase() + " Mac mini connected to cluster.";
          showToast("Mac mini enrolled and online!");
        }
      }, 5000);
    }

    function toggleWorkerForm() {
      document.getElementById("worker-form").classList.toggle("hidden");
    }

    function fmtAgo(ts) {
      if (!ts) return "never";
      var diff = Math.max(0, Math.floor(Date.now() / 1000) - Number(ts));
      if (diff < 60) return diff + "s ago";
      if (diff < 3600) return Math.floor(diff / 60) + "m ago";
      return Math.floor(diff / 3600) + "h ago";
    }

    function fmtDate(ts) {
      if (!ts) return "--";
      return new Date(Number(ts) * 1000).toISOString().slice(0, 10);
    }

    async function api(path, method, body) {
      var res = await fetch(path, {
        method: method || "GET",
        headers: {
          "Content-Type": "application/json",
          "Authorization": "Bearer " + state.apiKey
        },
        body: body ? JSON.stringify(body) : undefined
      });
      var data = await res.json().catch(function () { return {}; });
      return { ok: res.ok, status: res.status, data: data };
    }

    async function connect(key) {
      state.apiKey = (key || "").trim();
      document.getElementById("auth-err").textContent = "";
      if (!state.apiKey) {
        document.getElementById("auth-err").textContent = "Please enter an API key.";
        return;
      }
      var me = await api("/v1/machub/me", "GET");
      if (!me.ok) {
        document.getElementById("auth-err").textContent = "Authentication failed (" + me.status + "): " + (me.data.error || "Invalid API key");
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

    function loginWithInput() {
      connect(document.getElementById("key-input").value);
    }

    async function loginSandbox() {
      var res = await fetch("/v1/machub/playground/init", { method: "POST" });
      var data = await res.json();
      if (data.demo_api_key) {
        state.selectedClusterId = data.cluster_id || "";
        await connect(data.demo_api_key);
        showToast("Connected with Sandbox Operator key");
      }
    }

    function signOut() {
      localStorage.removeItem(KEY_STORE); clearSsoKey();
      clearInterval(state.timer);
      state = { apiKey: "", tenant: null, clusters: [], selectedClusterId: "", fleet: null, timer: null };
      document.getElementById("key-input").value = "";
      document.getElementById("auth-view").classList.remove("hidden");
      document.getElementById("app-view").classList.add("hidden");
      document.getElementById("btn-refresh").classList.add("hidden");
      document.getElementById("btn-logout").classList.add("hidden");
      document.getElementById("nav-auto-wrap").classList.add("hidden");
      document.getElementById("nav-tenant").textContent = "";
    }

    function startAutoRefresh() {
      clearInterval(state.timer);
      state.timer = setInterval(function () {
        if (document.getElementById("auto-refresh").checked && state.apiKey) {
          loadAll(true);
        }
      }, 15000);
    }

    async function loadAll(silent) {
      var r = await api("/v1/machub/clusters", "GET");
      if (!r.ok) {
        if (!silent) showToast("Failed to load clusters: " + (r.data.error || r.status));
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

      if (!state.selectedClusterId && state.clusters.length) {
        state.selectedClusterId = state.clusters[0].id;
      }
      renderClusterList();
      if (state.selectedClusterId) {
        await loadFleet(state.selectedClusterId);
      }
    }

    function renderClusterList() {
      var el = document.getElementById("cluster-list");
      if (!state.clusters.length) {
        el.innerHTML = '<div style="font-size:13px;color:var(--muted);">No rack clusters yet. Create your first cluster below.</div>';
        return;
      }
      var html = "";
      for (var i = 0; i < state.clusters.length; i++) {
        var c = state.clusters[i];
        var act = c.id === state.selectedClusterId ? " active" : "";
        var bCls = c.control_host_online ? "badge-ok" : (c.control_host_id ? "badge-err" : "badge-warn");
        var bTxt = c.control_host_online ? "ONLINE" : (c.control_host_id ? "OFFLINE" : "NEEDS CTRL");
        html += '<div class="cluster-item' + act + '" onclick="selectCluster(\\'' + esc(c.id) + '\\')">'
          + '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">'
          + '<strong style="font-size:13.5px;">' + esc(c.name) + '</strong>'
          + '<span class="badge ' + bCls + '">' + bTxt + '</span></div>'
          + '<div style="font-size:12px;color:var(--muted);margin-top:4px;">'
          + esc(c.region) + ' · ' + esc(c.worker_count || 0) + ' workers · ' + esc(c.active_leases || 0) + ' leases</div>'
          + '</div>';
      }
      el.innerHTML = html;
    }

    async function selectCluster(id) {
      state.selectedClusterId = id;
      renderClusterList();
      await loadFleet(id);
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
      var nodes = f.nodes || [];
      var leases = f.leases || [];
      var cmds = f.commands || [];
      var ctrl = null;
      var workers = [];
      for (var i = 0; i < nodes.length; i++) {
        if (nodes[i].role === "control") ctrl = nodes[i];
        else workers.push(nodes[i]);
      }

      document.getElementById("selected-cls-title").textContent = f.cluster.name + " (" + f.cluster.id + ")";
      var clsBadge = document.getElementById("selected-cls-badge");
      clsBadge.textContent = f.control_host_online ? "CONTROL ONLINE" : (ctrl ? "CONTROL OFFLINE (423 LOCKED)" : "PENDING CONTROL HOST");
      clsBadge.className = "badge " + (f.control_host_online ? "badge-ok" : (ctrl ? "badge-err" : "badge-warn"));
      document.getElementById("btn-toggle-wrk").disabled = !ctrl;

      var ctrlEl = document.getElementById("ctrl-body");
      if (!ctrl) {
        ctrlEl.innerHTML = '<div class="banner" style="margin-bottom:12px;">Worker onboarding is locked (HTTP 412) until you bind one dedicated Control Host Mac mini inside your rack or LAN.</div>'
          + '<div class="form-row">'
          + '<input type="text" id="ctrl-host" value="mac-ctrl-01" placeholder="Hostname" />'
          + '<input type="text" id="ctrl-chip" value="Apple M4" placeholder="Chip" style="width:120px;" />'
          + '<input type="number" id="ctrl-ram" value="16" placeholder="RAM GB" style="width:85px;" />'
          + '<input type="text" id="ctrl-ip" placeholder="Tailscale / LAN IP" />'
          + '<button type="button" class="btn btn-green btn-sm" onclick="registerControlHost()">Bind Control Mac mini</button>'
          + '</div>';
      } else {
        var bCls = f.control_host_online ? "banner-ok" : "banner-err";
        ctrlEl.innerHTML = '<div class="banner ' + bCls + '" style="margin-bottom:0;">'
          + '<div class="row-top">'
          + '<div><span class="badge badge-ok" style="margin-right:6px;">CONTROL</span><strong>' + esc(ctrl.hostname) + '</strong> <code>' + esc(ctrl.id) + '</code></div>'
          + '<span class="badge ' + (f.control_host_online ? "badge-ok" : "badge-err") + '">' + (f.control_host_online ? "ONLINE" : "OFFLINE") + '</span></div>'
          + '<div class="row-meta">Hardware: ' + esc(ctrl.chip_model) + ' · ' + esc(ctrl.ram_gb) + 'GB RAM · ' + esc(ctrl.storage_gb) + 'GB SSD · IP: <code>' + esc(ctrl.tailscale_ip || "not set") + '</code></div>'
          + '<div class="row-meta">Load (1m): <strong>' + esc(ctrl.load_1m) + '</strong> · Last Heartbeat: <strong>' + fmtAgo(ctrl.last_heartbeat_at) + '</strong></div>'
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
        wEl.innerHTML = '<div style="font-size:13px;color:var(--muted);">No Worker Mac minis onboarded yet. Click "+ Onboard Worker" to add machines to your rental pool.</div>';
      } else {
        var wHtml = "";
        for (var k = 0; k < workers.length; k++) {
          var w = workers[k];
          var l = activeLeaseByNode[w.id];
          var lBadge = l ? '<span class="badge badge-warn">LEASED: ' + esc(l.status) + '</span>' : '<span class="badge badge-ok">AVAILABLE</span>';
          var opsDisabled = !f.control_host_online ? " disabled" : "";
          wHtml += '<div class="row-card">'
            + '<div class="row-top"><div><strong>' + esc(w.hostname) + '</strong> <code>' + esc(w.id) + '</code> ' + lBadge + '</div>'
            + '<span style="font-size:12px;color:var(--muted);">' + esc(w.chip_model) + ' / ' + esc(w.ram_gb) + 'GB / ' + esc(w.storage_gb) + 'GB</span></div>'
            + '<div class="row-meta">LAN / Tailscale IP: <code>' + esc(w.tailscale_ip || "unset") + '</code>'
            + (l ? (' · Renter: <strong>' + esc(l.customer_email) + '</strong>') : '') + '</div>'
            + '<div class="row-actions">'
            + (!l ? ('<button type="button" class="btn btn-primary btn-sm"' + opsDisabled + ' onclick="promptLease(\\'' + esc(w.id) + '\\', \\'' + esc(w.hostname) + '\\')">Provision Lease</button>') : '')
            + '<button type="button" class="btn btn-secondary btn-sm"' + opsDisabled + ' onclick="sendNodeCmd(\\'' + esc(w.id) + '\\', \\'rotate_vnc\\')">Rotate VNC</button>'
            + '<button type="button" class="btn btn-secondary btn-sm"' + opsDisabled + ' onclick="sendNodeCmd(\\'' + esc(w.id) + '\\', \\'collect_telemetry\\')">Telemetry</button>'
            + '<button type="button" class="btn btn-amber btn-sm"' + opsDisabled + ' onclick="sendNodeCmd(\\'' + esc(w.id) + '\\', \\'reset_user_session\\')">Reset Session</button>'
            + '<button type="button" class="btn btn-danger btn-sm"' + opsDisabled + ' onclick="sendNodeCmd(\\'' + esc(w.id) + '\\', \\'reboot_worker\\', true)">Reboot</button>'
            + (!l ? ('<button type="button" class="btn btn-danger btn-sm" onclick="removeNode(\\'' + esc(w.id) + '\\', \\'' + esc(w.hostname) + '\\')">Remove</button>') : '')
            + '</div></div>';
        }
        wEl.innerHTML = wHtml;
      }

      var lEl = document.getElementById("lease-list");
      if (!leases.length) {
        lEl.innerHTML = '<div style="font-size:13px;color:var(--muted);">No leases yet. Provision a Worker Mac mini above to dispatch credentials via your Control Host.</div>';
      } else {
        var lHtml = "";
        for (var m = 0; m < leases.length; m++) {
          var le = leases[m];
          var lsCls = le.status === "active" ? "badge-ok" : (le.status === "reclaimed" ? "" : "badge-warn");
          var canReclaim = (le.status === "active" || le.status === "provisioning") && f.control_host_online;
          lHtml += '<div class="row-card">'
            + '<div class="row-top"><div><strong>' + esc(le.customer_email) + '</strong> <code>' + esc(le.id) + '</code> → <code>' + esc(le.node_id) + '</code></div>'
            + '<span class="badge ' + lsCls + '">' + esc(le.status) + '</span></div>'
            + '<div class="row-meta">Plan: ' + esc(le.plan_tier) + ' · Expires: ' + fmtDate(le.expires_at) + ' · User: <code>' + esc(le.mac_username || "auto") + '</code> · Endpoint: <code>' + esc(le.remote_endpoint || "awaiting Control Host ACK") + '</code>'
            + (le.credentials_ready ? ' · <span style="color:#34d399;font-weight:600;">Credentials Ready</span>' : '') + '</div>'
            + '<div class="row-actions">'
            + (le.portal_url ? ('<a class="btn btn-primary btn-sm" href="' + esc(le.portal_url) + '" target="_blank" rel="noopener">Open Customer Portal</a>'
              + '<button type="button" class="btn btn-secondary btn-sm" onclick="copyText(\\'' + esc(le.portal_url) + '\\', \\'Customer Portal link copied\\')">Copy Portal Link</button>') : '')
            + '<button type="button" class="btn btn-green btn-sm" onclick="copyHandoff(\\'' + esc(le.id) + '\\')">Copy Customer Handoff</button>'
            + (canReclaim ? ('<button type="button" class="btn btn-danger btn-sm" onclick="reclaimLease(\\'' + esc(le.id) + '\\')">Reclaim & Wipe</button>') : '')
            + '</div></div>';
        }
        lEl.innerHTML = lHtml;
      }

      var cEl = document.getElementById("cmd-list");
      if (!cmds.length) {
        cEl.innerHTML = '<div style="font-size:13px;color:var(--muted);">No Control Host commands dispatched yet.</div>';
      } else {
        var cHtml = "";
        for (var p = 0; p < cmds.length; p++) {
          var cm = cmds[p];
          var cCls = cm.status === "completed" ? "badge-ok" : (cm.status === "failed" ? "badge-err" : "badge-warn");
          var resBlock = "";
          if (cm.result && cm.result !== "{}") {
            resBlock = '<pre>' + esc(cm.result) + '</pre>';
          }
          cHtml += '<div class="row-card">'
            + '<div class="row-top"><div><code>' + esc(cm.action) + '</code> <strong>' + esc(cm.id) + '</strong> <span style="color:var(--muted);font-size:12px;">target: ' + esc(cm.target_node_id || "-") + '</span></div>'
            + '<span class="badge ' + cCls + '">' + esc(cm.status) + '</span></div>'
            + '<div class="row-meta">Created: ' + fmtAgo(cm.created_at) + (cm.completed_at ? (' · Completed: ' + fmtAgo(cm.completed_at)) : '') + '</div>'
            + resBlock + '</div>';
        }
        cEl.innerHTML = cHtml;
      }
    }

    async function createCluster() {
      var name = document.getElementById("new-cls-name").value.trim();
      var region = document.getElementById("new-cls-region").value.trim() || "ca-east-sudbury";
      if (!name) return showToast("Enter a cluster name");
      var r = await api("/v1/machub/clusters", "POST", { name: name, region: region });
      if (!r.ok) return showToast("Error: " + (r.data.error || r.status));
      document.getElementById("new-cls-name").value = "";
      state.selectedClusterId = r.data.cluster_id;
      showToast("Rack cluster created: " + r.data.cluster_id);
      await loadAll();
    }

    async function registerControlHost() {
      var hostname = document.getElementById("ctrl-host").value.trim();
      var chip = document.getElementById("ctrl-chip").value.trim() || "Apple M4";
      var ram = Number(document.getElementById("ctrl-ram").value) || 16;
      var ip = document.getElementById("ctrl-ip").value.trim();
      if (!hostname) return showToast("Hostname required");
      var r = await api("/v1/machub/nodes/register", "POST", {
        cluster_id: state.selectedClusterId,
        role: "control",
        hostname: hostname,
        chip_model: chip,
        ram_gb: ram,
        tailscale_ip: ip || undefined
      });
      if (!r.ok) return showToast("Error: " + (r.data.error || r.status));
      var cmd = 'MACHUB_AGENT_TOKEN="' + r.data.agent_token + '" MACHUB_TAILSCALE_IP="' + ip + '" MACHUB_EXEC_MODE="dry-run" bash tools/install-control-host.sh';
      document.getElementById("token-cmd").textContent = cmd;
      document.getElementById("token-reveal").classList.remove("hidden");
      showToast("Control Mac mini bound! Run the install command on it.");
      await loadAll();
    }

    async function registerWorker() {
      var hostname = document.getElementById("wrk-host").value.trim();
      var chip = document.getElementById("wrk-chip").value.trim() || "Apple M4";
      var ram = Number(document.getElementById("wrk-ram").value) || 16;
      var disk = Number(document.getElementById("wrk-disk").value) || 512;
      var ip = document.getElementById("wrk-ip").value.trim();
      if (!hostname) return showToast("Worker hostname required");
      var r = await api("/v1/machub/nodes/register", "POST", {
        cluster_id: state.selectedClusterId,
        role: "worker",
        hostname: hostname,
        chip_model: chip,
        ram_gb: ram,
        storage_gb: disk,
        tailscale_ip: ip || undefined
      });
      if (!r.ok) return showToast("Error (" + r.status + "): " + (r.data.message || r.data.error));
      document.getElementById("wrk-host").value = "";
      document.getElementById("wrk-ip").value = "";
      document.getElementById("worker-form").classList.add("hidden");
      showToast("Worker onboarded: " + r.data.node_id);
      await loadAll();
    }

    async function removeNode(nodeId, hostname) {
      if (!confirm("Remove node " + hostname + " (" + nodeId + ") from this rack?")) return;
      var r = await api("/v1/machub/nodes/" + encodeURIComponent(nodeId), "DELETE");
      if (!r.ok) return showToast("Cannot remove: " + (r.data.error || r.status));
      showToast("Removed " + hostname);
      await loadAll();
    }

    async function promptLease(nodeId, hostname) {
      var email = prompt("Customer email for " + hostname + ":", "renter@machub.co");
      if (!email) return;
      var days = prompt("Lease duration in days:", "30");
      var r = await api("/v1/machub/leases", "POST", {
        cluster_id: state.selectedClusterId,
        node_id: nodeId,
        customer_email: email.trim(),
        plan_tier: "monthly",
        duration_days: Number(days) || 30
      });
      if (!r.ok) return showToast("Blocked (" + r.status + "): " + (r.data.message || r.data.error));
      if (r.data.portal_url) {
        copyText(r.data.portal_url, "Lease queued (" + r.data.lease_id + ") & Customer Portal URL copied!");
      } else {
        showToast("Lease queued (" + r.data.lease_id + "). Control Host will pick it up within 30s.");
      }
      await loadAll();
    }

    async function reclaimLease(leaseId) {
      if (!confirm("Reclaim lease " + leaseId + " and dispatch wipe/disconnect to Control Host?")) return;
      var r = await api("/v1/machub/leases/" + encodeURIComponent(leaseId) + "/reclaim", "POST");
      if (!r.ok) return showToast("Error (" + r.status + "): " + (r.data.message || r.data.error));
      showToast("Reclaim queued for " + leaseId);
      await loadAll();
    }

    async function sendNodeCmd(nodeId, action, needConfirm) {
      if (needConfirm && !confirm("Dispatch " + action + " to " + nodeId + " via Control Host?")) return;
      var r = await api("/v1/machub/nodes/" + encodeURIComponent(nodeId) + "/command", "POST", {
        action: action,
        payload: { source: "operator_console" }
      });
      if (!r.ok) return showToast("Blocked (" + r.status + "): " + (r.data.message || r.data.error));
      showToast("Queued " + action + " (" + r.data.command_id + ")");
      await loadAll();
    }

    function copyHandoff(leaseId) {
      var f = state.fleet || {};
      var leases = f.leases || [];
      var nodes = f.nodes || [];
      var le = null;
      for (var i = 0; i < leases.length; i++) {
        if (leases[i].id === leaseId) { le = leases[i]; break; }
      }
      if (!le) return showToast("Lease not found");
      var nd = null;
      for (var j = 0; j < nodes.length; j++) {
        if (nodes[j].id === le.node_id) { nd = nodes[j]; break; }
      }
      var lines = [
        "Your Dedicated Mac mini is Ready (MacHub)",
        "----------------------------------------",
        "Customer: " + le.customer_email,
        "Hardware: " + (nd ? (nd.chip_model + " · " + nd.ram_gb + "GB RAM · " + nd.storage_gb + "GB SSD") : le.node_id),
        "Status: " + le.status.toUpperCase() + " · Expires: " + fmtDate(le.expires_at),
        le.portal_url ? ("Delivery Portal (Credentials + Self-Service Reboot): " + le.portal_url) : ("Endpoint: " + (le.remote_endpoint || "Pending")),
        "Tip: Open the Delivery Portal link above to copy your SSH/VNC credentials or reboot your Mac mini anytime."
      ];
      copyText(lines.join("\\n"), "Customer handoff package copied");
    }

    async function loadFoundingBadge() {
      try {
        var r = await fetch("/v1/prod/founding/status");
        var d = await r.json();
        if (!d.ok) return;
        if (d.open) {
          document.getElementById("founding-title").textContent = "FOUNDING 100 — UNLIMITED FREE TRIAL (" + d.remaining + " / " + d.cap + " SPOTS LEFT)";
        } else {
          document.getElementById("founding-title").textContent = "FREE LIMITED TRIAL — UP TO 10 MAC MINIS FREE";
          document.getElementById("founding-sub").textContent = "All 100 Founding unlimited spots claimed. Start free with up to 10 Mac mini nodes, then upgrade to Pro (30 nodes) or Enterprise (Unlimited).";
        }
      } catch (e) {}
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
        txt.textContent = d.plan_label + " — Unlimited Mac mini Nodes & Clusters";
        btnPro.classList.add("hidden");
        btnEnt.classList.add("hidden");
      } else {
        txt.textContent = d.plan_label + " — Mac mini Nodes: " + d.usage.machub_nodes + " / " + d.limits.machub_nodes + " · Clusters: " + d.usage.machub_clusters + " / " + d.limits.machub_clusters;
        if (d.plan === "free") {
          btnPro.classList.remove("hidden");
          btnEnt.classList.remove("hidden");
        } else {
          btnPro.classList.add("hidden");
          btnEnt.classList.remove("hidden");
        }
      }
      bar.classList.remove("hidden");
    }

    var _origLoadAll = loadAll;
    loadAll = async function (silent) {
      await _origLoadAll(silent);
      await refreshQuotaBar();
    };

    async function startFreeTrial() {
      var name = document.getElementById("tr-name").value.trim();
      var email = document.getElementById("tr-email").value.trim();
      var msg = document.getElementById("tr-msg");
      if (!name || !email) { msg.style.color = "#f87171"; msg.textContent = "Name and email required."; return; }
      msg.style.color = "#93c5fd"; msg.textContent = "Creating your MacHub account...";
      var res = await fetch("/v1/prod/trial/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name, email: email })
      });
      var d = await res.json().catch(function () { return {}; });
      if (!res.ok) { msg.style.color = "#f87171"; msg.textContent = d.message || d.error || "Signup failed"; return; }
      document.getElementById("key-input").value = d.api_key;
      state.selectedClusterId = d.cluster_id || "";
      await connect(d.api_key);
      var prefix = d.founding_seat ? ("FOUNDING #" + d.founding_seat + "/100 UNLIMITED API KEY (shown once, also emailed): ") : "FREE TRIAL API KEY (shown once, also emailed): ";
      document.getElementById("token-cmd").textContent = prefix + d.api_key;
      document.getElementById("token-reveal").classList.remove("hidden");
      showToast(d.founding_seat ? ("Claimed Founding Seat #" + d.founding_seat + "!") : "Free Trial ready (up to 10 Mac minis)!");
    }

    loadFoundingBadge();
    var saved = getSsoKey() || localStorage.getItem(KEY_STORE);
    if (saved) {
      document.getElementById("key-input").value = saved;
      connect(saved);
    }
  function mhSyncStepsLang() {
      var isZh = (document.cookie.indexOf("aiptv_lang=zh") !== -1) || (document.documentElement.lang || "").toLowerCase().indexOf("zh") === 0;
      var en = document.querySelector(".mh-steps-en");
      var zh = document.querySelector(".mh-steps-zh");
      if (en && zh) {
        if (isZh) { en.classList.add("hidden"); zh.classList.remove("hidden"); }
        else { zh.classList.add("hidden"); en.classList.remove("hidden"); }
      }
    }
    setInterval(mhSyncStepsLang, 600);
    window.addEventListener("DOMContentLoaded", mhSyncStepsLang);
</script>
</body>
</html>`;
}
