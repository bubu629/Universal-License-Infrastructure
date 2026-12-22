import type { Lang } from "../i18n_ssr";

export interface KeysCopy {
  meta: { title: string; description: string };
  nav: {
    brand: string; sandbox: string; migration: string; compare: string;
    pricing: string; agents: string; github: string; freeSandbox: string; founding: string;
  };
  hero: {
    pill: string; h1: string; sub: string; ctaPrimary: string; ctaSecondary: string;
    trust: readonly string[];
  };
  pg: {
    title: string; subtitle: string; statusInit: string; btnInit: string; btnD1: string;
    btnD2: string; btnD3: string; btnOff: string; btnDeact: string; keyIdle: string;
    seatsIdle: string; outInit: string;
  };
  migration: {
    eyebrow: string; h2: string; sub: string; bannerTitle: string;
    bannerDescHtml: string; bannerCta: string;
    tabs: { export: string; validate: string; offline: string; webhook: string };
    githubLink: string;
  };
  features: {
    eyebrow: string; h2: string; sub: string;
    cards: ReadonlyArray<{ icon: string; title: string; desc: string }>;
  };
  compare: {
    eyebrow: string; h2: string; sub: string;
    headers: readonly string[];
    rows: ReadonlyArray<readonly string[]>;
  };
  pricing: {
    eyebrow: string; h2: string; sub: string;
    tiers: ReadonlyArray<{
      featured: boolean; ribbon: string; name: string; price: string; unit: string;
      desc: string; feats: readonly string[]; cta: string; external: boolean;
    }>;
  };
  waitlist: {
    eyebrow: string; h2: string; sub: string; emailPlaceholder: string;
    options: ReadonlyArray<readonly [string, string]>;
    btn: string;
  };
  faq: {
    eyebrow: string; h2: string;
    items: ReadonlyArray<{ q: string; a: string }>;
  };
  footer: { copy: string; founding: string };
  js: Record<string, string>;
}

const en: KeysCopy = {
  meta: {
    title: "Universal License Infrastructure — Zero-Downtime Lemon Squeezy Migration & Edge Licensing",
    description: "Decouple software license keys and customer entitlements from Lemon Squeezy, Stripe, Paddle, or Crypto. Sub-50ms Cloudflare Edge validation, Ed25519 offline tokens, and automated Email/Telegram delivery.",
  },
  nav: {
    brand: "Universal License · AIPTV.io",
    sandbox: "Live Sandbox",
    migration: "Migration",
    compare: "Compare",
    pricing: "Pricing",
    agents: "Agent Commerce",
    github: "GitHub",
    freeSandbox: "Free Sandbox",
    founding: "Founding $99",
  },
  hero: {
    pill: "Lemon Squeezy winds down March 31, 2027 — Migrate once, own your keys forever",
    h1: "Decouple Your License Keys From Your Payment Processor.",
    sub: "Import existing Lemon Squeezy keys and active device UUIDs verbatim. Switch between Stripe, Paddle, Polar, PayPal, or Crypto in 5 minutes without breaking a single customer's app.",
    ctaPrimary: "$99 Done-For-You Migration + 2-Yr Bundle →",
    ctaSecondary: "Test Live Edge & Ed25519 Sandbox ↓",
    trust: [
      "Cloudflare Edge (<50ms global)",
      "Local Browser Ed25519 Offline Verify",
      "Auto Email + R2 + Telegram Delivery",
      "0% Revenue Cut",
    ] as const,
  },
  pg: {
    title: "Live Edge License & Ed25519 Offline Playground",
    subtitle: "(Real API Calls to keys.aiptv.io)",
    statusInit: "Step 1: Mint Sandbox Key",
    btnInit: "1. Mint 2-Seat Sandbox Key",
    btnD1: "2. Activate Mac (Seat 1/2)",
    btnD2: "3. Activate Win (Seat 2/2)",
    btnD3: "4. 3rd Device (403 Blocked)",
    btnOff: "5. Verify Offline in Browser (Ed25519)",
    btnDeact: "6. Deactivate Mac (Free Seat)",
    keyIdle: "No active sandbox license yet",
    seatsIdle: "Seats Used: 0 / 2 · Ed25519 Token: Waiting",
    outInit: '// Click "1. Mint 2-Seat Sandbox Key" above to create a real entitlement on Cloudflare D1.\n// Test atomic seat limits (403), deactivation, and real 0ms local Ed25519 signature verification directly in your browser.',
  },
  migration: {
    eyebrow: "Zero-Downtime Migration",
    h2: "Move off Lemon Squeezy in 10 minutes — or let us do it for you",
    sub: "Keep your existing customer keys and device UUIDs intact. Inspect every line of the local exporter on GitHub.",
    bannerTitle: "Don't want to spend a weekend writing migration glue?",
    bannerDescHtml: 'Our <strong>$99 Founding Deal</strong> includes <strong>1-on-1 Done-For-You Lemon Squeezy migration</strong> (key export, verbatim import, Stripe webhook wiring, and validation testing) plus 2 full years of Indie hosting on both <code>keys.aiptv.io</code> and <code>agents.aiptv.io</code>.',
    bannerCta: "Book $99 Concierge Migration →",
    tabs: {
      export: "1. Export LS Keys (Local)",
      validate: "2. Validate on Edge",
      offline: "3. Offline Verify (Ed25519)",
      webhook: "4. Stripe Auto-Delivery",
    },
    githubLink: "Open Source on GitHub ↗",
  },
  features: {
    eyebrow: "Universal Entitlement Layer",
    h2: "Built to survive every payment migration",
    sub: "Keep your payment provider interchangeable while owning your customer entitlements, device seats, and delivery forever.",
    cards: [
      {
        icon: "&#8644;",
        title: "Zero-Downtime Lemon Squeezy Import",
        desc: "Run our zero-dependency local exporter and upload your keys + device instances verbatim. Existing customers stay activated and never re-enter a license key.",
      },
      {
        icon: "&#9889;",
        title: "Idempotent BYO Payment Webhooks",
        desc: "Connect Stripe, Paddle, PayPal, or Crypto. Order paid triggers key issuance; past due enters grace period; refund revokes access and purges edge KV caches instantly.",
      },
      {
        icon: "&#128274;",
        title: "Ed25519 Cryptographic Offline Tokens",
        desc: "Every activation returns a signed 7-day offline JWT. Embed your public key inside your desktop app or CLI so paying users stay unlocked even without internet access.",
      },
      {
        icon: "&#128230;",
        title: "Email, R2 Downloads & Telegram Delivery",
        desc: "Skip building post-checkout glue. Automatically dispatch license keys via Resend email, expiring R2 download links, and Telegram Bot alerts the moment payment settles.",
      },
    ] as const,
  },
  compare: {
    eyebrow: "Why Decouple",
    h2: "Stop letting payment vendors own your licensing",
    sub: "Use any Merchant of Record for taxes and checkout. Keep your license database independent.",
    headers: [
      "Capability",
      "All-in-One MoRs (Polar / Paddle)",
      "Pure Licensing APIs (Keygen)",
      "Universal License (Edge)",
    ] as const,
    rows: [
      ["Payment Processor Lock-in", "High (switching breaks keys)", "None", "Zero Lock-in"],
      ["Transaction Revenue Cut", "3.9% - 5% + $0.50 / txn", "0% (steep tier jumps)", "0% Flat Pricing"],
      ["Built-in Payment Webhook Glue", "Single gateway only", "DIY custom backend", "Multi-Gateway BYO Built-in"],
      ["Auto Delivery (Email / R2 / TG)", "Basic email only", "Not included", "Email + R2 + Telegram"],
      ["Lemon Squeezy Key Preservation", "Re-locks into new vendor", "Manual scripting", "1-Click Verbatim Import"],
    ] as const,
  },
  pricing: {
    eyebrow: "Simple, Predictable Pricing",
    h2: "Zero revenue cut. Zero per-call surprises.",
    sub: "Start free to test your migration, or lock in 2 years of Indie access + concierge migration with our limited Founding Deal.",
    tiers: [
      {
        featured: false,
        ribbon: "",
        name: "Sandbox",
        price: "$0",
        unit: "/ month",
        desc: "Test your Lemon Squeezy import and edge validation with zero commitment.",
        feats: [
          "Up to 50 active entitlements",
          "Full Lemon Squeezy verbatim importer",
          "Ed25519 offline token signing",
          "1 BYO payment webhook",
        ] as const,
        cta: "Request Free Sandbox",
        external: false,
      },
      {
        featured: true,
        ribbon: "2-in-1 + Concierge",
        name: "Founding Deal (20 Spots)",
        price: "$99",
        unit: "one-time",
        desc: "2 years of Indie hosting on BOTH keys.aiptv.io & agents.aiptv.io + 1-on-1 migration help.",
        feats: [
          "2 full years Indie plan ($456+ value)",
          "2,000 license keys + 500 AI Agent credentials",
          "1-on-1 Done-For-You Lemon Squeezy migration",
          "Unlimited BYO webhooks (Stripe, Paddle, Crypto)",
          "Auto Email, R2 Downloads & Telegram Bot",
        ] as const,
        cta: "Claim $99 Founding Bundle →",
        external: true,
      },
      {
        featured: false,
        ribbon: "",
        name: "Pro Studio",
        price: "$49",
        unit: "/ month",
        desc: "For growing software studios running multiple apps and high-volume seats.",
        feats: [
          "Up to 20,000 active entitlements",
          "Custom domain (license.yourdomain.com)",
          "Custom sender email & white-label portal",
          "Webhook audit logs & priority SLA",
        ] as const,
        cta: "Join Pro Waitlist",
        external: false,
      },
    ] as const,
  },
  waitlist: {
    eyebrow: "Early Access",
    h2: "Want to test with your own tenant API key?",
    sub: "Leave your email and we will send your free sandbox API key plus our step-by-step Lemon Squeezy zero-downtime migration kit.",
    emailPlaceholder: "founder@yourdomain.com",
    options: [
      ["lemonsqueezy", "Migrating from Lemon Squeezy"],
      ["stripe", "Using Stripe / Paddle"],
      ["multi", "Multi-Gateway (Crypto / PayPal / Alipay)"],
    ] as const,
    btn: "Get Sandbox Key",
  },
  faq: {
    eyebrow: "FAQ",
    h2: "Common questions from migrating founders",
    items: [
      {
        q: "Are you a Merchant of Record (MoR) that handles EU VAT and sales tax?",
        a: "No — and that is intentional. Keep Stripe Managed Payments, Paddle, or Polar for checkout and global tax compliance. Universal License sits strictly after payment succeeds as your independent licensing, device-seat, and delivery layer so you can swap payment providers anytime without touching your keys.",
      },
      {
        q: "Will my existing Lemon Squeezy customers have to re-enter their license keys?",
        a: "No. Our importer stores your original Lemon Squeezy keys and active device instance IDs verbatim. Once you point your app's validation endpoint to our API, active installations continue validating seamlessly.",
      },
      {
        q: "What happens to my users' apps if the API or internet is unreachable?",
        a: "Nothing breaks. Every activation and validation response includes an Ed25519 cryptographically signed offline token (7-day default). Verify it locally inside your app using your tenant public key so paying users stay unlocked offline — you can test that exact flow live in the sandbox above.",
      },
      {
        q: "Does the $99 Founding Deal really include Agent Commerce (agents.aiptv.io) too?",
        a: "Yes. Both products share the same Cloudflare Edge tenant ledger. Your $99 one-time payment unlocks 2 years of Indie quotas across keys.aiptv.io and agents.aiptv.io plus 1-on-1 migration assistance.",
      },
    ] as const,
  },
  footer: {
    copy: "© 2026 AIPTV.io · Universal License Infrastructure on Cloudflare Edge",
    founding: "Founding Deal",
  },
  js: {
    keyPrefix: "Key: ",
    seatsPrefix: "Seats Used: ",
    tokenSep: "  |  Ed25519 Token: ",
    tokenReady: "Signed & Ready",
    tokenWait: "Activate a device first",
    minting: "Minting...",
    resetBtn: "Reset 2-Seat Sandbox Key",
    readyStatus: "200 OK - Sandbox Key Ready",
    edgeUnit: " ms (Edge)",
    localCpuUnit: " ms (Local CPU)",
    netErr: "Network Error",
    activatedStatus: "200 Activated",
    activatedNote: "HTTP 200 - Signed Ed25519 Offline Token Returned",
    seatLimitStatus: "403 Seat Limit Enforced",
    seatLimitNote: "Atomic Seat Guard Blocked 3rd Device",
    offOkStatus: "Verified Offline (0 Network)",
    offBadStatus: "Signature Invalid",
    offHeader: "OFFLINE CRYPTOGRAPHIC VERIFICATION (ZERO NETWORK CALLS)",
    offUnsupported: "Browser Ed25519 Unsupported",
    offUnsupportedNote: "Your browser WebCrypto lacks Ed25519; use Node 20+ tools/verify-offline.mjs instead.",
    offLocalNote: "Local Verify Note",
    seatFreedStatus: "200 Seat Freed",
    alreadyDeactStatus: "Already Deactivated",
    kvPurgedNote: "KV Validation Cache Purged",
    seatFreeNote: "Seat Already Free",
    submitting: "Submitting...",
    wlOk: "You are on the list! We will email your sandbox API key & migration script shortly.",
    wlErr: "Something went wrong. Please try again.",
    wlNetErr: "Network error. Please try again.",
    wlBtn: "Get Sandbox Key",
  },
};

const zh: KeysCopy = {
  meta: {
    title: "通用软件授权基础设施 — 零停机 Lemon Squeezy 迁移与边缘授权",
    description: "将软件许可证与客户权益彻底解耦于 Lemon Squeezy、Stripe、Paddle 或加密货币支付。支持 50ms 内 Cloudflare 边缘校验、Ed25519 离线验签以及自动化邮件与 Telegram 交付。",
  },
  nav: {
    brand: "通用授权 · AIPTV.io",
    sandbox: "在线沙盒",
    migration: "平滑迁移",
    compare: "方案对比",
    pricing: "价格方案",
    agents: "智能体商业",
    github: "GitHub",
    freeSandbox: "免费沙盒",
    founding: "创始版 $99",
  },
  hero: {
    pill: "Lemon Squeezy 将于 2027 年 3 月 31 日关停 — 一次迁移，永久掌握授权主权",
    h1: "将软件授权码与支付通道彻底解耦。",
    sub: "原样导入现有 Lemon Squeezy 授权码与已激活设备 UUID。5 分钟内在 Stripe、Paddle、Polar、PayPal 或加密货币之间自由切换，不打断任何现有客户的客户端。",
    ctaPrimary: "$99 协助迁移 + 两年旗舰包 →",
    ctaSecondary: "体验在线边缘与 Ed25519 离线沙盒 ↓",
    trust: [
      "Cloudflare 全球边缘（<50ms）",
      "浏览器本地 Ed25519 离线验签",
      "自动邮件 + R2 + Telegram 交付",
      "0% 交易流水抽成",
    ] as const,
  },
  pg: {
    title: "在线边缘授权与 Ed25519 离线验签沙盒",
    subtitle: "（真实请求 keys.aiptv.io 线上接口）",
    statusInit: "第 1 步：签发沙盒授权码",
    btnInit: "1. 签发 2 席位沙盒码",
    btnD1: "2. 激活 Mac（席位 1/2）",
    btnD2: "3. 激活 Win（席位 2/2）",
    btnD3: "4. 第 3 台设备（403 拦截）",
    btnOff: "5. 浏览器本地离线验签（Ed25519）",
    btnDeact: "6. 解绑 Mac（释放席位）",
    keyIdle: "暂未签发沙盒授权码",
    seatsIdle: "已用席位：0 / 2 · Ed25519 令牌：等待激活",
    outInit: "// 点击上方「1. 签发 2 席位沙盒码」，在 Cloudflare D1 创建真实权益记录。\n// 直接在浏览器内测试原子席位上限（403）、设备解绑，以及 0ms 零联网本地 Ed25519 验签。",
  },
  migration: {
    eyebrow: "零停机平滑迁移",
    h2: "10 分钟脱离 Lemon Squeezy — 或由我们代办",
    sub: "完整保留存量客户授权码与设备 UUID；本地导出脚本在 GitHub 全量开源可审。",
    bannerTitle: "不想花整个周末写迁移胶水代码？",
    bannerDescHtml: '我们的 <strong>$99 创始特惠包</strong> 包含 <strong>1 对 1 代办 Lemon Squeezy 迁移</strong>（密钥导出、原样导入、Stripe Webhook 对接与验证测试），另赠 <code>keys.aiptv.io</code> 与 <code>agents.aiptv.io</code> 双站完整 2 年独立托管。',
    bannerCta: "预约 $99 专属代办迁移 →",
    tabs: {
      export: "1. 本地导出 LS 授权",
      validate: "2. 边缘接口校验",
      offline: "3. 离线验签（Ed25519）",
      webhook: "4. Stripe 自动交付",
    },
    githubLink: "GitHub 开源仓库 ↗",
  },
  features: {
    eyebrow: "通用权益与授权层",
    h2: "为每一次支付通道切换而生",
    sub: "让收银与税务渠道随时可替换，同时永久把客户权益、设备席位与交付链路握在自己手里。",
    cards: [
      {
        icon: "&#8644;",
        title: "零停机 Lemon Squeezy 原样导入",
        desc: "运行零依赖本地导出脚本，原样上传授权码与已激活设备实例。老客户保持已激活状态，无需重新输入授权码。",
      },
      {
        icon: "&#9889;",
        title: "幂等自带支付 Webhook",
        desc: "自由接入 Stripe、Paddle、PayPal 或加密货币。付款成功自动发码，扣款逾期自动进入宽限期，退款即时吊销权限并刷新边缘 KV 缓存。",
      },
      {
        icon: "&#128274;",
        title: "Ed25519 密码学离线令牌",
        desc: "每次激活均签发 7 天有效离线 JWT。在桌面客户端或 CLI 中内置公钥，断网环境下付费用户依旧正常解锁。",
      },
      {
        icon: "&#128230;",
        title: "邮件、R2 下载与 Telegram 自动交付",
        desc: "省去支付后胶水开发。订单结算瞬间自动通过 Resend 邮件、限时 R2 下载链接与 Telegram Bot 完成交付与通知。",
      },
    ] as const,
  },
  compare: {
    eyebrow: "为什么要解耦",
    h2: "别让支付商掌控你的软件授权库",
    sub: "收银与全球税务任选 MoR 渠道，许可证与设备席位库保持完全独立。",
    headers: [
      "核心能力",
      "一体化 MoR（Polar / Paddle）",
      "纯授权 API（Keygen）",
      "通用授权基础设施（Edge）",
    ] as const,
    rows: [
      ["支付通道锁定风险", "高（切换支付商即断码）", "无锁定", "零锁定"],
      ["交易流水抽成", "3.9% - 5% + $0.50 / 笔", "0%（阶梯涨价陡峭）", "0% 固定基础设施费"],
      ["内置支付回调胶水", "仅限自家单通道", "需自建后端对接", "内置多通道自带 Webhook"],
      ["自动交付（邮件 / R2 / TG）", "仅基础邮件", "不包含", "邮件 + R2 限时链 + Telegram"],
      ["Lemon Squeezy 存量保留", "迁入后被新厂商再锁定", "需手写脚本", "一键原样无损导入"],
    ] as const,
  },
  pricing: {
    eyebrow: "简单透明的定价",
    h2: "零流水抽成，无按次计费惊喜。",
    sub: "先用免费沙盒验证迁移流程，或锁定限量创始特惠包：含两年双站独立托管与 1 对 1 协助迁移。",
    tiers: [
      {
        featured: false,
        ribbon: "",
        name: "沙盒体验版",
        price: "$0",
        unit: "/ 月",
        desc: "零成本验证 Lemon Squeezy 导入与全球边缘授权校验。",
        feats: [
          "最多 50 个活跃授权权益",
          "完整 Lemon Squeezy 原样导入器",
          "Ed25519 离线令牌签发",
          "1 个自带支付 Webhook",
        ] as const,
        cta: "申请免费沙盒",
        external: false,
      },
      {
        featured: true,
        ribbon: "双站买断 + 协助迁移",
        name: "创始特惠包（限 20 席）",
        price: "$99",
        unit: "一次性",
        desc: "同时解锁 keys.aiptv.io 与 agents.aiptv.io 两年独立托管 + 1 对 1 协助迁移。",
        feats: [
          "完整 2 年 Indie 套餐（价值 $456+）",
          "2,000 个软件授权码 + 500 个 AI 智能体凭证",
          "1 对 1 代办 Lemon Squeezy 零停机迁移",
          "不限数量自带 Webhook（Stripe / Paddle / 加密支付）",
          "自动邮件、R2 限时下载与 Telegram 通知",
        ] as const,
        cta: "锁定 $99 创始特惠包 →",
        external: true,
      },
      {
        featured: false,
        ribbon: "",
        name: "Pro 工作室版",
        price: "$49",
        unit: "/ 月",
        desc: "面向多产品线、高并发设备席位校验的成长型软件工作室。",
        feats: [
          "最多 20,000 个活跃授权权益",
          "自定义域名（license.yourdomain.com）",
          "自定义发件邮箱与白标客户门户",
          "Webhook 审计日志与优先 SLA 支持",
        ] as const,
        cta: "加入 Pro 候补名单",
        external: false,
      },
    ] as const,
  },
  waitlist: {
    eyebrow: "抢先体验",
    h2: "想用自己的租户 API 密钥实测？",
    sub: "留下您的邮箱，我们将发送免费沙盒 API 密钥及 Lemon Squeezy 零停机迁移手册。",
    emailPlaceholder: "founder@yourdomain.com",
    options: [
      ["lemonsqueezy", "正在从 Lemon Squeezy 迁移"],
      ["stripe", "正在使用 Stripe / Paddle"],
      ["multi", "多通道组合（加密货币 / PayPal / 支付宝）"],
    ] as const,
    btn: "获取沙盒密钥",
  },
  faq: {
    eyebrow: "常见问题",
    h2: "迁移团队最常问的 4 个问题",
    items: [
      {
        q: "你们是负责处理欧盟 VAT 和全球销售税的 MoR（记录商户）吗？",
        a: "不是——这正是刻意设计的边界。您可以继续用 Stripe Managed Payments、Paddle 或 Polar 处理收银与税务合规；通用授权基础设施只位于支付成功之后，作为您独立的发码、设备席位与交付层，随时更换支付商都不影响客户授权码。",
      },
      {
        q: "存量 Lemon Squeezy 客户需要重新输入授权码吗？",
        a: "不需要。导入器会原样保存您原有的 Lemon Squeezy 授权码与已激活设备实例 ID；只要把客户端校验接口切到我们的边缘 API，已激活设备就能无感续用。",
      },
      {
        q: "如果接口或用户网络断开，客户端会锁死吗？",
        a: "不会。每次激活与校验都会下发一枚 Ed25519 签名的离线令牌（默认 7 天有效）。在客户端内置您的租户公钥即可零联网本地验签——您可以在上方沙盒直接体验这一步。",
      },
      {
        q: "$99 创始特惠包真的同时包含智能体商业（agents.aiptv.io）吗？",
        a: "是的。两款产品共用同一套 Cloudflare Edge 租户账本。一次性支付 $99 即可在 keys.aiptv.io 和 agents.aiptv.io 同时获得 2 年 Indie 额度，外加 1 对 1 迁移协助。",
      },
    ] as const,
  },
  footer: {
    copy: "© 2026 AIPTV.io · 运行于 Cloudflare Edge 的通用软件授权基础设施",
    founding: "创始特惠包",
  },
  js: {
    keyPrefix: "授权码：",
    seatsPrefix: "已用席位：",
    tokenSep: "  |  Ed25519 令牌：",
    tokenReady: "已签名就绪",
    tokenWait: "请先激活一台设备",
    minting: "签发中...",
    resetBtn: "重置 2 席位沙盒码",
    readyStatus: "200 OK - 沙盒授权码已就绪",
    edgeUnit: " ms（边缘）",
    localCpuUnit: " ms（本机 CPU）",
    netErr: "网络请求失败",
    activatedStatus: "200 已激活",
    activatedNote: "HTTP 200 - 已签发 Ed25519 离线令牌",
    seatLimitStatus: "403 触发席位上限拦截",
    seatLimitNote: "原子席位守卫已拦截第 3 台设备",
    offOkStatus: "离线验签通过（0 次联网）",
    offBadStatus: "签名校验无效",
    offHeader: "本地密码学离线验签（零网络请求）",
    offUnsupported: "当前浏览器不支持 Ed25519",
    offUnsupportedNote: "当前浏览器 WebCrypto 未开启 Ed25519，可改用 Node 20+ 运行 tools/verify-offline.mjs。",
    offLocalNote: "本地验签说明",
    seatFreedStatus: "200 已释放席位",
    alreadyDeactStatus: "该设备此前已解绑",
    kvPurgedNote: "边缘 KV 校验缓存已清除",
    seatFreeNote: "该席位原本即为空闲",
    submitting: "提交中...",
    wlOk: "登记成功！我们很快会将沙盒 API 密钥与迁移脚本发至您的邮箱。",
    wlErr: "提交失败，请稍后重试。",
    wlNetErr: "网络异常，请稍后重试。",
    wlBtn: "获取沙盒密钥",
  },
};

export const KEYS_COPY: Record<Lang, KeysCopy> = { en, zh };
