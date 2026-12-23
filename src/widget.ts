const WIDGET_DATA = {
  sites: [
    {
      key: "hub",
      host: "aiptv.io",
      path: "/",
      url: "https://aiptv.io/",
      en: { name: "AIPTV.io Hub", desc: "Product matrix & edge architecture overview" },
      zh: { name: "AIPTV.io 总官网", desc: "产品矩阵总览与 Cloudflare 边缘架构入口" },
    },
    {
      key: "keys",
      host: "keys.aiptv.io",
      path: "/",
      url: "https://keys.aiptv.io/",
      en: { name: "Universal License (keys)", desc: "Payment-agnostic license keys & Ed25519 offline verify" },
      zh: { name: "通用软件授权 (keys)", desc: "跨支付商许可证密钥、席位限制与 Ed25519 离线验签" },
    },
    {
      key: "agents",
      host: "agents.aiptv.io",
      path: "/",
      url: "https://agents.aiptv.io/",
      en: { name: "Agent Commerce (agents)", desc: "AI Agent budgets, 402 guardrails & kill switch" },
      zh: { name: "智能体商业 (agents)", desc: "AI 智能体消费限额、402 支付护栏与一键熔断" },
    },
    {
      key: "machub",
      host: "machub.aiptv.io",
      path: "/",
      url: "https://machub.aiptv.io/",
      en: { name: "MacHub Fleet (machub)", desc: "Multi-Mac mini rack orchestration & live sandbox" },
      zh: { name: "MacHub 机群 (machub)", desc: "多台 Mac mini 租赁编排、控制主机准入与在线沙盒" },
    },
    {
      key: "reseller",
      host: "reseller.aiptv.io",
      path: "/",
      url: "https://reseller.aiptv.io/",
      en: { name: "Reseller Licensing (reseller)", desc: "Offline Ed25519 licensing & multi-tier reseller ledgers" },
      zh: { name: "代理商离线授权 (reseller)", desc: "Ed25519 离线发卡、多级代理配额账本与白标分销" },
    },
    {
      key: "byok",
      host: "byok.aiptv.io",
      path: "/",
      url: "https://byok.aiptv.io/",
      en: { name: "BYOK AI Gateway (byok)", desc: "Zero-plaintext multi-LLM proxy & micro-USD hard caps" },
      zh: { name: "BYOK AI 治理网关 (byok)", desc: "零明文多模型代理、微美元硬熔断与五维 Token 审计" },
    },
    {
      key: "keys-console",
      host: "keys.aiptv.io",
      path: "/console",
      url: "https://keys.aiptv.io/console",
      en: { name: "Keys Production Console", desc: "Mint & revoke licenses, devices, Ed25519 & Stripe" },
      zh: { name: "授权生产控制台 (Keys)", desc: "签发/吊销许可证、管理设备、Ed25519 公钥与 Stripe" },
    },
    {
      key: "agents-console",
      host: "agents.aiptv.io",
      path: "/console",
      url: "https://agents.aiptv.io/console",
      en: { name: "Agents Production Console", desc: "Issue AI agent wallets, top-ups, kill switch & logs" },
      zh: { name: "智能体生产控制台 (Agents)", desc: "签发智能体凭证、预算充值、熔断开关与审计流水" },
    },
    {
      key: "console",
      host: "machub.aiptv.io",
      path: "/console",
      url: "https://machub.aiptv.io/console",
      en: { name: "MacHub Operator Console", desc: "Live dashboard for racks, leases & remote VNC ops" },
      zh: { name: "MacHub 运营控制台", desc: "服务商实时机柜管理、租约开通与远程运维后台" },
    },
    {
      key: "reseller-portal",
      host: "reseller.aiptv.io",
      path: "/portal",
      url: "https://reseller.aiptv.io/portal",
      en: { name: "Reseller White-Label Portal", desc: "Batch CSV issuance, quota transfers & seat reset" },
      zh: { name: "代理商白标发卡门户 (Reseller)", desc: "批量发卡 CSV 导出、配额划拨与自助换机解绑" },
    },
    {
      key: "byok-console",
      host: "byok.aiptv.io",
      path: "/console",
      url: "https://byok.aiptv.io/console",
      en: { name: "BYOK Governance Console", desc: "Encrypted LLM vaults, kill switch, alerts & billing CSV" },
      zh: { name: "BYOK 治理控制台 (Gateway)", desc: "密钥保险库、虚拟 Key 急停、阈值告警与分账报表" },
    },
  ],
  guides: {
    hub: {
      en: {
        title: "Quick Guide — AIPTV.io Hub",
        steps: [
          "Browse the product cards to pick Licensing (keys), Agent Commerce (agents), MacHub Fleet (machub), Reseller Licensing (reseller), or BYOK AI Gateway (byok).",
          "Every product includes a live Cloudflare D1/Edge sandbox — click into any subdomain to test real APIs with zero signup.",
          "Use the top-right language button to sync Chinese/English across all *.aiptv.io subdomains automatically.",
        ],
      },
      zh: {
        title: "使用指南 — AIPTV.io 总官网",
        steps: [
          "按业务需求选择对应模块：软件授权（keys）、智能体商业（agents）、MacHub 机群（machub）、代理商离线发卡（reseller）或 BYOK AI 网关（byok）。",
          "每个子站均内置真实 Cloudflare 边缘在线沙盒，无需注册即可直接点击体验完整 API 流程。",
          "右上角或本导航内切换中英文后，将自动跨全部 *.aiptv.io 子域名保持同步。",
        ],
      },
    },
    keys: {
      en: {
        title: "Quick Guide — Universal License (keys.aiptv.io)",
        steps: [
          "Click 'Reset 2-Seat Sandbox Key' to mint a fresh 2-seat key and Ed25519 public key in D1.",
          "Test Steps 2–4 to activate Mac/Win seats and verify atomic HTTP 403 seat-limit enforcement on a 3rd device.",
          "Click Step 5 to verify the signed offline token locally in your browser via WebCrypto (0 network calls).",
          "Use the Migration tab below to export Lemon Squeezy keys verbatim and bind Stripe webhooks.",
        ],
      },
      zh: {
        title: "使用指南 — 通用软件授权 (keys.aiptv.io)",
        steps: [
          "点击「重置 2 席位沙盒密钥」在 D1 生成新的测试密钥与 Ed25519 公钥。",
          "依次点击步骤 2–4 激活两台设备，验证第 3 台设备触发原子级 HTTP 403 席位拦截。",
          "点击步骤 5 使用浏览器本地 WebCrypto 直接完成 Ed25519 离线验签（0 次网络请求）。",
          "页面下方提供 Lemon Squeezy 一键导出迁移脚本与 Stripe Webhook 自动签发示例。",
        ],
      },
    },
    agents: {
      en: {
        title: "Quick Guide — Agent Commerce (agents.aiptv.io)",
        steps: [
          "Initialize a sandbox AI Agent wallet and issue a scoped token with spending & call caps.",
          "Simulate paid API calls to observe real-time metering and HTTP 402 top-up guardrails.",
          "Test Top-Up, instant Kill Switch revocation, and inspect the live audit trail below.",
        ],
      },
      zh: {
        title: "使用指南 — 智能体商业 (agents.aiptv.io)",
        steps: [
          "初始化沙盒智能体钱包并签发带预算上限与调用限额的凭证。",
          "模拟付费 API 扣费调用，观察实时用量计量及余额不足时的 HTTP 402 拦截护栏。",
          "体验在线充值、一键熔断开关（Kill Switch）与实时审计流水记录。",
        ],
      },
    },
    machub: {
      en: {
        title: "Quick Guide — MacHub Fleet (machub.aiptv.io)",
        steps: [
          "Run Steps 1–3 in the sandbox to see HTTP 412 block worker onboarding until a Control Mac mini is bound.",
          "Send a Control Heartbeat (Step 4), onboard an M4 Worker (Step 5), then test Lease Provision, ACK, Reclaim, and 423 Offline Lock.",
          "Ready for production? Click 'Operator Console' in the top bar, sign in with your uli_live_ key, and install the launchd agent on your Control Mac mini.",
        ],
      },
      zh: {
        title: "使用指南 — MacHub 机群 (machub.aiptv.io)",
        steps: [
          "按沙盒步骤 1–3 体验「未绑定控制主机时禁止纳管工作机（HTTP 412）」服务端强校验。",
          "完成控制主机心跳上线（步骤 4）、纳管 M4 工作机（步骤 5），并依次测试租约分配、回执、回收与 180 秒离线锁单（423）。",
          "生产接入请点击顶部「运营控制台」进入 /console，使用 uli_live_ 密钥登录并在管理员 Mac mini 上安装 launchd 守护进程。",
        ],
      },
    },
    "keys-console": {
      en: {
        title: "Quick Guide — Keys Production Console",
        steps: [
          "Sign in with your unified uli_live_... API key.",
          "Copy your Ed25519 Public Key for offline client verification and bind your Stripe whsec_ secret.",
          "Create products, mint production license keys (with optional buyer email delivery), and manage active devices.",
        ],
      },
      zh: {
        title: "使用指南 — 授权生产控制台 (Keys)",
        steps: [
          "使用您的统一 uli_live_... 生产密钥登录控制台。",
          "复制 Ed25519 公钥集成到客户端离线验签，并绑定您自己的 Stripe whsec_ 回调密钥。",
          "创建软件产品、一键签发/吊销正式许可证，并随时远程解绑客户激活设备。",
        ],
      },
    },
    "agents-console": {
      en: {
        title: "Quick Guide — Agent Commerce Console",
        steps: [
          "Sign in with your unified uli_live_... API key.",
          "Issue scoped AI Agent credentials with call and spending limits, then pass the agt_ token to /v1/agents/authorize.",
          "Top up budgets anytime, trigger the instant Kill Switch if an agent misbehaves, and inspect real-time metering logs.",
        ],
      },
      zh: {
        title: "使用指南 — 智能体生产控制台 (Agents)",
        steps: [
          "使用您的统一 uli_live_... 生产密钥登录控制台。",
          "为 AI 智能体签发带权限范围、调用上限与预算限额的凭证，并接入 /v1/agents/authorize 实时鉴权。",
          "随时在线充值预算、对异常智能体一键熔断或恢复，并查看完整调用审计流水。",
        ],
      },
    },
    console: {
      en: {
        title: "Quick Guide — MacHub Operator Console",
        steps: [
          "Sign in with your Operator API key (uli_live_...) or click 'Preview with Sandbox Key' to explore safely.",
          "Create a rack cluster on the left, bind your dedicated Control Host Mac mini, and run the one-line launchd installer on it.",
          "Once the Control Host turns ONLINE (30s heartbeat), onboard Worker Mac minis with their LAN/Tailscale IP.",
          "Click 'Provision Lease' to dispatch VNC setup, then use 'Copy Customer Handoff' to send credentials to your buyer.",
        ],
      },
      zh: {
        title: "使用指南 — MacHub 运营控制台",
        steps: [
          "输入您的生产运营方密钥（uli_live_...）登录，或点击「使用沙盒密钥预览」安全体验。",
          "在左侧新建机柜集群，先绑定一台专属控制主机 Mac mini，并复制一次性安装命令到该主机执行。",
          "等待控制主机变为绿色「在线」（每 30 秒心跳上报），即可录入局域网/Tailscale IP 批量纳管工作机。",
          "点击「分配租约」自动下发开通与 VNC 密码，完成后点「复制买家交付信息」即可发给 C 端客户。",
        ],
      },
    },
  },
  ui: {
    en: {
      dockAi: "AI Copilot",
      dockGuide: "Guide & Nav",
      dockFeedback: "Feedback",
      close: "Close",
      currentTag: "Current",
      sitesTitle: "All AIPTV.io Portals",
      stepsTitle: "How to Use This Page",
      needHelp: "Found a bug or need help?",
      openFbBtn: "Submit Feedback →",
      fbTitle: "Report an Issue / Feedback",
      fbSub: "We read every report and log your ticket directly into our edge queue.",
      fbPageLabel: "Current Page:",
      fbCatLabel: "Category",
      fbContactLabel: "Email or Telegram (optional)",
      fbContactPh: "you@company.com or @telegram",
      fbMsgLabel: "Details",
      fbMsgPh: "Describe the issue, expected behavior, or feature request...",
      fbSubmit: "Send Feedback",
      fbSending: "Sending...",
      fbOkPrefix: "Received! Ticket ID: ",
      fbErrMin: "Please enter at least 4 characters.",
      fbErrNet: "Network error. Please try again.",
      aiTitle: "AIPTV.io Gemini AI Copilot",
      aiSub: "Ask anything about Keys, Agents, MacHub Control Host setup, or pricing.",
      aiPh: "e.g. How do I bind my Control Host Mac mini?",
      aiSend: "Ask Gemini",
      aiThinking: "Gemini is thinking...",
      cats: [
        ["bug", "Bug / Error"],
        ["onboarding", "Setup / Onboarding Help"],
        ["feature", "Feature Request"],
        ["billing", "Pricing / Founding Bundle"],
        ["other", "Other"],
      ],
    },
    zh: {
      dockAi: "AI 助手",
      dockGuide: "使用导航",
      dockFeedback: "问题反馈",
      close: "关闭",
      currentTag: "当前页面",
      sitesTitle: "全站产品与子页面导航",
      stepsTitle: "当前页面使用步骤",
      needHelp: "遇到问题或需要接入协助？",
      openFbBtn: "提交问题反馈 →",
      fbTitle: "问题反馈与建议",
      fbSub: "每条反馈都会直接写入工单系统，附带当前页面上下文以便快速定位。",
      fbPageLabel: "来源页面：",
      fbCatLabel: "反馈类型",
      fbContactLabel: "联系邮箱或 Telegram（选填）",
      fbContactPh: "您的邮箱或 @Telegram 账号",
      fbMsgLabel: "详细描述",
      fbMsgPh: "请描述您遇到的问题、报错信息或希望新增的功能...",
      fbSubmit: "提交反馈",
      fbSending: "提交中...",
      fbOkPrefix: "已收到您的反馈！工单编号：",
      fbErrMin: "请至少输入 4 个字符。",
      fbErrNet: "网络异常，请稍后重试。",
      aiTitle: "AIPTV.io Gemini 智能助手",
      aiSub: "可直接询问授权集成、智能体限额、MacHub 控制主机部署或套餐问题。",
      aiPh: "例如：如何把 Mac mini 绑定为控制主机并跑起心跳？",
      aiSend: "发送提问",
      aiThinking: "Gemini 正在思考...",
      cats: [
        ["bug", "故障 / Bug 反馈"],
        ["onboarding", "接入 / 部署协助"],
        ["feature", "功能建议"],
        ["billing", "定价 / 创始版咨询"],
        ["other", "其他问题"],
      ],
    },
  },
};

const WIDGET_CSS = `
#apw-root { font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif; color: #f8fafc; }
#apw-dock { position: fixed; right: 18px; bottom: 18px; z-index: 9500; display: flex; gap: 8px; align-items: center; }
.apw-dock-btn { display: inline-flex; align-items: center; gap: 6px; padding: 9px 14px; border-radius: 999px; border: 1px solid rgba(148,163,184,0.34); background: rgba(14,21,38,0.92); backdrop-filter: blur(10px); color: #f8fafc; font-size: 13px; font-weight: 600; cursor: pointer; box-shadow: 0 10px 28px rgba(0,0,0,0.42); transition: transform 0.15s, border-color 0.15s; }
.apw-dock-btn:hover { transform: translateY(-1px); border-color: rgba(59,130,246,0.75); }
.apw-dock-btn.apw-primary { background: linear-gradient(135deg, #2563eb, #3b82f6); border-color: rgba(96,165,250,0.6); }
.apw-backdrop { position: fixed; inset: 0; z-index: 9800; background: rgba(2,6,23,0.72); backdrop-filter: blur(6px); display: none; align-items: center; justify-content: center; padding: 16px; }
.apw-backdrop.apw-open { display: flex; }
.apw-modal { width: 100%; max-width: 640px; max-height: 88vh; overflow-y: auto; background: #0d1424; border: 1px solid rgba(148,163,184,0.24); border-radius: 16px; padding: 22px; box-shadow: 0 24px 64px rgba(0,0,0,0.65); text-align: left; }
.apw-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding-bottom: 12px; border-bottom: 1px solid rgba(148,163,184,0.16); margin-bottom: 14px; }
.apw-head h3 { margin: 0; font-size: 17px; color: #f8fafc; }
.apw-close { background: rgba(148,163,184,0.14); border: 1px solid rgba(148,163,184,0.25); color: #cbd5e1; border-radius: 8px; padding: 5px 10px; font-size: 12.5px; font-weight: 600; cursor: pointer; }
.apw-sec-lbl { font-size: 11.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #60a5fa; margin: 14px 0 8px; }
.apw-site-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.apw-site-link { display: block; padding: 10px 12px; border-radius: 10px; border: 1px solid rgba(148,163,184,0.16); background: rgba(255,255,255,0.025); color: #f8fafc; text-decoration: none; transition: border-color 0.15s, background 0.15s; }
.apw-site-link:hover { border-color: rgba(59,130,246,0.6); background: rgba(59,130,246,0.08); }
.apw-site-link.apw-cur { border-color: rgba(16,185,129,0.6); background: rgba(16,185,129,0.09); }
.apw-site-top { display: flex; justify-content: space-between; align-items: center; gap: 6px; font-size: 13.5px; font-weight: 700; }
.apw-site-desc { font-size: 12px; color: #94a3b8; margin-top: 3px; line-height: 1.4; }
.apw-cur-tag { font-size: 10px; font-weight: 700; padding: 2px 6px; border-radius: 99px; background: rgba(16,185,129,0.2); color: #34d399; white-space: nowrap; }
.apw-steps { margin: 0; padding-left: 18px; font-size: 13.5px; color: #cbd5e1; line-height: 1.65; }
.apw-steps li { margin-bottom: 6px; }
.apw-foot { margin-top: 16px; padding-top: 12px; border-top: 1px solid rgba(148,163,184,0.16); display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; font-size: 13px; color: #94a3b8; }
.apw-field { margin-bottom: 12px; }
.apw-field label { display: block; font-size: 12.5px; font-weight: 600; color: #cbd5e1; margin-bottom: 5px; }
.apw-field input, .apw-field select, .apw-field textarea { width: 100%; box-sizing: border-box; background: #070b14; border: 1px solid rgba(148,163,184,0.28); border-radius: 9px; color: #f8fafc; padding: 9px 12px; font-size: 13.5px; font-family: inherit; }
.apw-field textarea { min-height: 108px; resize: vertical; }
.apw-ctx-pill { display: inline-block; padding: 3px 9px; border-radius: 6px; background: rgba(59,130,246,0.14); color: #93c5fd; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; }
.apw-submit { width: 100%; padding: 10px 16px; border-radius: 9px; border: none; background: #3b82f6; color: #fff; font-size: 14px; font-weight: 700; cursor: pointer; }
.apw-submit:disabled { opacity: 0.5; cursor: not-allowed; }
.apw-msg { margin-top: 10px; font-size: 13px; min-height: 20px; }
@media (max-width: 640px) { .apw-site-grid { grid-template-columns: 1fr; } #apw-dock { right: 12px; bottom: 12px; } .apw-dock-btn { padding: 8px 12px; font-size: 12.5px; } }
`;

const WIDGET_JS = `
(function () {
  var DATA = __DATA__;
  if (document.getElementById("apw-root")) return;

  function escHtml(v) {
    var d = document.createElement("div");
    d.textContent = String(v == null ? "" : v);
    return d.innerHTML;
  }

  
  var __IS_MACHUB_PLATFORM = (location.hostname || "").toLowerCase() === "platform.machub.co";
  if (__IS_MACHUB_PLATFORM) {
    try {
      if (typeof SITES !== "undefined" && Array.isArray(SITES)) {
        var __mhOnly = SITES
          .filter(function (s) { return s && (s.host === "machub.aiptv.io" || s.host === "platform.machub.co"); })
          .map(function (s) {
            var copy = Object.assign({}, s);
            copy.host = "platform.machub.co";
            copy.url = String(copy.url || "").replace("machub.aiptv.io", "platform.machub.co");
            return copy;
          });
        var __mainItem = __mhOnly[0] ? Object.assign({}, __mhOnly[0]) : {};
        if ("id" in __mainItem) __mainItem.id = "machub-main";
        if ("key" in __mainItem) __mainItem.key = "machub-main";
        __mainItem.host = "machub.co";
        __mainItem.path = "/";
        __mainItem.url = "https://machub.co/";
        __mainItem.en = { name: "MacHub Main Site", desc: "Dedicated Mac mini hosting & rental home" };
        __mainItem.zh = { name: "MacHub 主网", desc: "Mac mini 独立物理机托管与租赁官网" };
        __mhOnly.unshift(__mainItem);
        SITES.length = 0;
        for (var __i = 0; __i < __mhOnly.length; __i++) SITES.push(__mhOnly[__i]);
      }
      
    } catch (e) {}
  }

  function getLang() {
    if (typeof window.__AIPTV_GET_LANG__ === "function") return window.__AIPTV_GET_LANG__();
    return (document.documentElement.lang || "").toLowerCase().startsWith("zh") ? "zh" : "en";
  }

  function detectPageKey() {
    var h = (location.hostname || "").toLowerCase();
    var p = (location.pathname || "/").toLowerCase();
    if ((h.indexOf("machub.") === 0 || h === "platform.machub.co") && p.indexOf("/console") === 0) return "console";
    if ((h.indexOf("machub.") === 0 || h === "platform.machub.co")) return "machub";
    if (h.indexOf("keys.") === 0 && p.indexOf("/console") === 0) return "keys-console";
    if (h.indexOf("agents.") === 0 && p.indexOf("/console") === 0) return "agents-console";
    if (h.indexOf("keys.") === 0) return "keys";
    if (h.indexOf("agents.") === 0) return "agents";
    return "hub";
  }

  var root = document.createElement("div");
  root.id = "apw-root";
  root.setAttribute("data-no-i18n", "1");

  var dock = document.createElement("div");
  dock.id = "apw-dock";
  dock.innerHTML = '<button type="button" id="apw-btn-ai" class="apw-dock-btn" style="border-color:rgba(16,185,129,0.55);color:#6ee7b7;"></button><button type="button" id="apw-btn-guide" class="apw-dock-btn"></button><button type="button" id="apw-btn-fb" class="apw-dock-btn apw-primary"></button>';
  root.appendChild(dock);

  var guideBg = document.createElement("div");
  guideBg.id = "apw-guide-bg";
  guideBg.className = "apw-backdrop";
  guideBg.innerHTML = '<div class="apw-modal" id="apw-guide-modal"></div>';
  root.appendChild(guideBg);

  var fbBg = document.createElement("div");
  fbBg.id = "apw-fb-bg";
  fbBg.className = "apw-backdrop";
  fbBg.innerHTML = '<div class="apw-modal" id="apw-fb-modal"></div>';
  root.appendChild(fbBg);
  var aiBg = document.createElement("div");
  aiBg.id = "apw-ai-bg";
  aiBg.className = "apw-backdrop";
  aiBg.innerHTML = '<div class="apw-modal" id="apw-ai-modal"></div>';
  root.appendChild(aiBg);

  function closeAll() {
    guideBg.classList.remove("apw-open");
    fbBg.classList.remove("apw-open");
    aiBg.classList.remove("apw-open");
  }

  function renderGuideModal(lang) {
    var t = DATA.ui[lang] || DATA.ui.en;
    var pageKey = detectPageKey();
    var g = (DATA.guides[pageKey] || DATA.guides.hub)[lang] || DATA.guides.hub.en;

    var sitesHtml = "";
    for (var i = 0; i < DATA.sites.length; i++) {
      var s = DATA.sites[i];
      var info = s[lang] || s.en;
      var isCur = s.key === pageKey;
      sitesHtml += '<a class="apw-site-link' + (isCur ? " apw-cur" : "") + '" href="' + escHtml(s.url) + '">'
        + '<div class="apw-site-top"><span>' + escHtml(info.name) + '</span>'
        + (isCur ? '<span class="apw-cur-tag">' + escHtml(t.currentTag) + '</span>' : '')
        + '</div><div class="apw-site-desc">' + escHtml(info.desc) + '</div></a>';
    }

    var stepsHtml = "";
    for (var j = 0; j < g.steps.length; j++) {
      stepsHtml += '<li>' + escHtml(g.steps[j]) + '</li>';
    }

    var modal = document.getElementById("apw-guide-modal");
    modal.innerHTML = '<div class="apw-head"><h3>' + escHtml(g.title) + '</h3>'
      + '<div style="display:flex;gap:8px;align-items:center;">'
      + '<button type="button" class="apw-close" id="apw-g-lang">' + (lang === "zh" ? "EN" : "中文") + '</button>'
      + '<button type="button" class="apw-close" id="apw-g-close">' + escHtml(t.close) + '</button>'
      + '</div></div>'
      + '<div class="apw-sec-lbl">' + escHtml(t.stepsTitle) + '</div>'
      + '<ol class="apw-steps">' + stepsHtml + '</ol>'
      + '<div class="apw-sec-lbl">' + escHtml(t.sitesTitle) + '</div>'
      + '<div class="apw-site-grid">' + sitesHtml + '</div>'
      + '<div class="apw-foot"><span>' + escHtml(t.needHelp) + '</span>'
      + '<button type="button" class="apw-dock-btn apw-primary" style="padding:7px 13px;box-shadow:none;" id="apw-g-to-fb">' + escHtml(t.openFbBtn) + '</button></div>';

    document.getElementById("apw-g-close").onclick = closeAll;
    document.getElementById("apw-g-to-fb").onclick = function () {
      guideBg.classList.remove("apw-open");
      renderFbModal(getLang());
      fbBg.classList.add("apw-open");
    };
    document.getElementById("apw-g-lang").onclick = function () {
      var next = getLang() === "zh" ? "en" : "zh";
      if (typeof window.__AIPTV_SET_LANG__ === "function") window.__AIPTV_SET_LANG__(next);
    };
  }

  function renderFbModal(lang) {
    var t = DATA.ui[lang] || DATA.ui.en;
    var catOpts = "";
    for (var i = 0; i < t.cats.length; i++) {
      catOpts += '<option value="' + escHtml(t.cats[i][0]) + '">' + escHtml(t.cats[i][1]) + '</option>';
    }
    var ctxPath = (location.hostname || "aiptv.io") + (location.pathname || "/");

    var modal = document.getElementById("apw-fb-modal");
    modal.innerHTML = '<div class="apw-head"><h3>' + escHtml(t.fbTitle) + '</h3>'
      + '<div style="display:flex;gap:8px;align-items:center;">'
      + '<button type="button" class="apw-close" id="apw-f-lang">' + (lang === "zh" ? "EN" : "中文") + '</button>'
      + '<button type="button" class="apw-close" id="apw-f-close">' + escHtml(t.close) + '</button>'
      + '</div></div>'
      + '<p style="margin:0 0 12px;font-size:13px;color:#94a3b8;">' + escHtml(t.fbSub) + '</p>'
      + '<div style="margin-bottom:12px;font-size:12.5px;color:#94a3b8;">' + escHtml(t.fbPageLabel) + ' <span class="apw-ctx-pill">' + escHtml(ctxPath) + '</span></div>'
      + '<form id="apw-fb-form">'
      + '<div class="apw-field"><label for="apw-cat">' + escHtml(t.fbCatLabel) + '</label><select id="apw-cat">' + catOpts + '</select></div>'
      + '<div class="apw-field"><label for="apw-contact">' + escHtml(t.fbContactLabel) + '</label><input id="apw-contact" type="text" placeholder="' + escHtml(t.fbContactPh) + '" /></div>'
      + '<div class="apw-field"><label for="apw-msg-input">' + escHtml(t.fbMsgLabel) + '</label><textarea id="apw-msg-input" required placeholder="' + escHtml(t.fbMsgPh) + '"></textarea></div>'
      + '<button type="submit" id="apw-fb-submit" class="apw-submit">' + escHtml(t.fbSubmit) + '</button>'
      + '<div id="apw-fb-status" class="apw-msg"></div>'
      + '</form>';

    document.getElementById("apw-f-close").onclick = closeAll;
    document.getElementById("apw-f-lang").onclick = function () {
      var next = getLang() === "zh" ? "en" : "zh";
      if (typeof window.__AIPTV_SET_LANG__ === "function") window.__AIPTV_SET_LANG__(next);
    };
    document.getElementById("apw-fb-form").onsubmit = async function (e) {
      e.preventDefault();
      var curLang = getLang();
      var ui = DATA.ui[curLang] || DATA.ui.en;
      var msgEl = document.getElementById("apw-msg-input");
      var stEl = document.getElementById("apw-fb-status");
      var btn = document.getElementById("apw-fb-submit");
      var text = (msgEl.value || "").trim();
      if (text.length < 4) {
        stEl.style.color = "#f87171";
        stEl.textContent = ui.fbErrMin;
        return;
      }
      btn.disabled = true;
      btn.textContent = ui.fbSending;
      stEl.textContent = "";
      try {
        var res = await fetch("/v1/feedback", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            category: document.getElementById("apw-cat").value,
            contact: document.getElementById("apw-contact").value.trim(),
            message: text,
            site_host: location.hostname || "aiptv.io",
            page_path: location.pathname || "/",
            lang: curLang
          })
        });
        var data = await res.json();
        if (res.ok && data.ok) {
          stEl.style.color = "#34d399";
          stEl.textContent = ui.fbOkPrefix + data.ticket_id;
          msgEl.value = "";
        } else {
          stEl.style.color = "#f87171";
          stEl.textContent = data.error || ui.fbErrNet;
        }
      } catch (err) {
        stEl.style.color = "#f87171";
        stEl.textContent = ui.fbErrNet;
      } finally {
        btn.disabled = false;
        btn.textContent = ui.fbSubmit;
      }
    };
  }


  function renderAiModal(lang) {
    var t = DATA.ui[lang] || DATA.ui.en;
    var modal = document.getElementById("apw-ai-modal");
    modal.innerHTML = '<div class="apw-head"><h3>' + escHtml(t.aiTitle) + '</h3>'
      + '<div style="display:flex;gap:8px;align-items:center;">'
      + '<button type="button" class="apw-close" id="apw-a-lang">' + (lang === "zh" ? "EN" : "中文") + '</button>'
      + '<button type="button" class="apw-close" id="apw-a-close">' + escHtml(t.close) + '</button>'
      + '</div></div>'
      + '<p style="margin:0 0 12px;font-size:13px;color:#94a3b8;">' + escHtml(t.aiSub) + '</p>'
      + '<div id="apw-ai-out" style="background:#070b14;border:1px solid rgba(148,163,184,0.2);border-radius:10px;padding:12px;min-height:110px;max-height:320px;overflow-y:auto;font-size:13px;color:#e2e8f0;white-space:pre-wrap;margin-bottom:12px;">' + escHtml(t.aiSub) + '</div>'
      + '<form id="apw-ai-form" style="display:flex;gap:8px;">'
      + '<input id="apw-ai-in" type="text" required placeholder="' + escHtml(t.aiPh) + '" style="flex:1;background:#070b14;border:1px solid rgba(148,163,184,0.28);border-radius:9px;color:#f8fafc;padding:9px 12px;font-size:13px;" />'
      + '<button type="submit" id="apw-ai-send" class="apw-submit" style="width:auto;padding:9px 16px;">' + escHtml(t.aiSend) + '</button>'
      + '</form>';
    document.getElementById("apw-a-close").onclick = closeAll;
    document.getElementById("apw-a-lang").onclick = function () {
      var next = getLang() === "zh" ? "en" : "zh";
      if (typeof window.__AIPTV_SET_LANG__ === "function") window.__AIPTV_SET_LANG__(next);
    };
    document.getElementById("apw-ai-form").onsubmit = async function (e) {
      e.preventDefault();
      var curLang = getLang();
      var ui = DATA.ui[curLang] || DATA.ui.en;
      var inp = document.getElementById("apw-ai-in");
      var out = document.getElementById("apw-ai-out");
      var btn = document.getElementById("apw-ai-send");
      var q = (inp.value || "").trim();
      if (!q) return;
      btn.disabled = true;
      out.textContent = ui.aiThinking;
      try {
        var r = await fetch("/v1/ai/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: q, page_host: location.hostname || "aiptv.io", page_path: location.pathname || "/", lang: curLang })
        });
        var d = await r.json().catch(function () { return {}; });
        out.textContent = (r.ok && d.ok) ? d.reply : (d.message || d.error || ui.fbErrNet);
        if (r.ok && d.ok) inp.value = "";
      } catch (err) {
        out.textContent = ui.fbErrNet;
      } finally {
        btn.disabled = false;
      }
    };
  }

  function renderDock(lang) {
    var t = DATA.ui[lang] || DATA.ui.en;
    document.getElementById("apw-btn-ai").textContent = t.dockAi;
    document.getElementById("apw-btn-guide").textContent = t.dockGuide;
    document.getElementById("apw-btn-fb").textContent = t.dockFeedback;
  }

  function syncLang(lang) {
    renderDock(lang);
    if (guideBg.classList.contains("apw-open")) renderGuideModal(lang);
    if (fbBg.classList.contains("apw-open")) renderFbModal(lang);
    if (aiBg.classList.contains("apw-open")) renderAiModal(lang);
  }

  function mount() {
    document.body.appendChild(root);
    renderDock(getLang());

    document.getElementById("apw-btn-ai").onclick = function () { renderAiModal(getLang()); aiBg.classList.add("apw-open"); };
    aiBg.onclick = function (e) { if (e.target === aiBg) closeAll(); };
    document.getElementById("apw-btn-guide").onclick = function () {
      renderGuideModal(getLang());
      guideBg.classList.add("apw-open");
    };
    document.getElementById("apw-btn-fb").onclick = function () {
      renderFbModal(getLang());
      fbBg.classList.add("apw-open");
    };
    guideBg.onclick = function (e) { if (e.target === guideBg) closeAll(); };
    fbBg.onclick = function (e) { if (e.target === fbBg) closeAll(); };
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeAll(); });
    window.addEventListener("aiptv:lang", function (e) { syncLang((e && e.detail) || getLang()); });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mount);
  } else {
    mount();
  }
})();
`;

export const PORTAL_WIDGET_SNIPPET = `<style id="apw-style">${WIDGET_CSS}</style><script id="apw-script">${WIDGET_JS.replace(
  "__DATA__",
  JSON.stringify(WIDGET_DATA).replace(/</g, "\\u003c")
)}</script>`;
