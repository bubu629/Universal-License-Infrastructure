import type { Lang } from "../i18n_ssr";

export interface HubCopy {
  meta: { title: string; description: string };
  nav: { products: string; infrastructure: string; licensing: string; github: string; launch: string };
  hero: { badge: string; h1: string; sub: string; ctaPrimary: string; ctaSecondary: string };
  products: {
    eyebrow: string; h2: string; sub: string;
    flagship: {
      tag: string; title: string; desc: string; ctaPrimary: string; ctaSecondary: string;
      meta: ReadonlyArray<readonly [string, string]>;
    };
    cards: ReadonlyArray<{
      highlight: boolean; tagClass: string; tag: string; title: string; domain: string;
      desc: string; tags: readonly string[]; cta: string; href: string; primary: boolean;
    }>;
  };
  principles: {
    eyebrow: string; h2: string;
    items: ReadonlyArray<{ stat: string; title: string; desc: string }>;
  };
  updates: {
    eyebrow: string; h2: string; sub: string; emailPlaceholder: string;
    options: ReadonlyArray<readonly [string, string]>;
    btn: string;
  };
  footer: { copy: string };
  js: Record<string, string>;
}

const en: HubCopy = {
  meta: {
    title: "AIPTV.io — Edge Infrastructure, Licensing & Agent Commerce",
    description: "Independent cloud studio building edge-native licensing infrastructure, AI Agent commerce guardrails, AI search visibility tools, and structured data APIs on Cloudflare.",
  },
  nav: {
    products: "Products",
    infrastructure: "Infrastructure",
    licensing: "Licensing API",
    github: "GitHub",
    launch: "Launch keys.aiptv.io →",
  },
  hero: {
    badge: "Flagship Release: Universal License Infrastructure is now live on keys.aiptv.io",
    h1: "Edge-Native Infrastructure for Software & Autonomous Agents.",
    sub: "We build focused, low-latency cloud utilities on Cloudflare Edge — spanning payment-agnostic software licensing, AI Agent commerce guardrails, AI search visibility, and structured data APIs.",
    ctaPrimary: "Explore Products ↓",
    ctaSecondary: "View Open Source on GitHub",
  },
  products: {
    eyebrow: "Product Suite",
    h2: "Modular utilities. Zero vendor lock-in.",
    sub: "Each product runs independently on dedicated edge subdomains with flat, transparent pricing.",
    flagship: {
      tag: "● Live Production",
      title: "Universal License Infrastructure",
      desc: "Decouple software license keys and customer entitlements from Lemon Squeezy, Stripe, Paddle, PayPal, or Crypto. Includes 1-click verbatim Lemon Squeezy import, Ed25519 offline tokens, and automated Email + Telegram delivery.",
      ctaPrimary: "Open keys.aiptv.io →",
      ctaSecondary: "Founding Deal ($99)",
      meta: [
        ["Edge Latency", "<50ms Global (KV + D1)"],
        ["Offline Security", "Ed25519 Signed Tokens"],
        ["Delivery Channels", "Email, R2 Links & Telegram"],
        ["Revenue Cut", "0% (BYO Payments)"],
      ] as const,
    },
    cards: [
      {
        highlight: true,
        tagClass: "tag-live",
        tag: "● Live Production",
        title: "Agent Commerce Infrastructure",
        domain: "agents.aiptv.io · Live Production",
        desc: "Identity, authorization, spending limits, and real-time usage metering for autonomous AI Agents calling paid APIs — built to bridge Stripe, Coinbase, and x402 payment protocols without vendor lock-in.",
        tags: ["Agent Identity", "Spending Guardrails", "Usage Metering", "x402 / Stripe"] as const,
        cta: "Open agents.aiptv.io →",
        href: "https://agents.aiptv.io",
        primary: true,
      },
      {
        highlight: true,
        tagClass: "tag-live",
        tag: "● Live Production",
        title: "MacHub Fleet Control",
        domain: "machub.aiptv.io · Multi-Mac mini Orchestration",
        desc: "Edge control plane for Mac mini rental & hosting providers like machub.co — enforces a dedicated Control Host Mac mini to orchestrate worker fleets, lease provisioning, heartbeats, and recovery.",
        tags: ["Control Host Guard", "Lease Provisioning", "Zero Inbound Ports", "D1 + Edge"] as const,
        cta: "Open machub.aiptv.io →",
        href: "https://machub.aiptv.io",
        primary: true,
      },
      {
        highlight: true,
        tagClass: "tag-live",
        tag: "● Live Production",
        title: "Reseller License Manager",
        domain: "reseller.aiptv.io · Offline-First & Multi-Tier Resellers",
        desc: "Offline-first Ed25519 software licensing with double-entry multi-tier reseller quota ledgers, custom-domain white-label portals, 30-day seat transfer cooldowns, and Stripe instant edge CRL revocation.",
        tags: ["Ed25519 Offline", "Reseller Ledger", "White-Label Portal", "TS / Python / Rust SDK"] as const,
        cta: "Open reseller.aiptv.io →",
        href: "https://reseller.aiptv.io",
        primary: true,
      },
      {
        highlight: true,
        tagClass: "tag-live",
        tag: "● Live Production",
        title: "BYOK AI Governance Gateway",
        domain: "byok.aiptv.io · Zero-Plaintext Multi-LLM Proxy",
        desc: "Edge-native OpenAI-compatible proxy with AES-256-GCM BYOK vaults, Durable Object micro-USD hard budget caps, Anthropic & Gemini SSE/tool-calling normalization, and 80%/100% real-time alerts.",
        tags: ["AES-256 BYOK Vault", "Micro-USD Hard Cap", "Zero-Buffer SSE", "5D Token Audit"] as const,
        cta: "Open byok.aiptv.io →",
        href: "https://byok.aiptv.io",
        primary: true,
      },
      {
        highlight: false,
        tagClass: "tag-beta",
        tag: "Private Beta",
        title: "AI Search Visibility (GEO)",
        domain: "geo.aiptv.io · Beta",
        desc: "Multi-model brand citation intelligence across ChatGPT, Gemini, and Perplexity. Measure whether AI assistants recommend your SaaS or export brand over competitors with repeatable query benchmarks.",
        tags: ["Citation Audits", "Competitor Share", "Cross-Border"] as const,
        cta: "Request Beta Access",
        href: "#updates",
        primary: false,
      },
      {
        highlight: false,
        tagClass: "tag-soon",
        tag: "In Development",
        title: "Vertical Document-to-JSON API",
        domain: "data.aiptv.io · Roadmap",
        desc: "High-precision structured extraction for complex PDFs, procurement tenders, compliance certificates, and multi-column product catalogs — engineered for downstream automation and AI agents.",
        tags: ["Tender PDFs", "Catalog SKUs", "Strict Schema"] as const,
        cta: "Join Roadmap Updates",
        href: "#updates",
        primary: false,
      },
    ] as const,
  },
  principles: {
    eyebrow: "Engineering Principles",
    h2: "Built for speed, auditability, and uptime",
    items: [
      {
        stat: "100% Edge",
        title: "Cloudflare Native",
        desc: "Workers, D1, KV, and R2 deployed across 300+ global edge locations with sub-50ms responses and zero cold-start bottlenecks.",
      },
      {
        stat: "Open-Core",
        title: "Inspectable & Portable",
        desc: "Core exporters, offline verifiers, and schemas stay public on GitHub so developers never trade one black box for another.",
      },
      {
        stat: "0% Cut",
        title: "Predictable Flat Fees",
        desc: "Keep your own payment processors and margins. Pay simple flat infrastructure pricing with no surprise revenue sharing.",
      },
    ] as const,
  },
  updates: {
    eyebrow: "Stay Connected",
    h2: "Get early access to new tools & APIs",
    sub: "Leave your email to receive sandbox credentials, beta invites, or discuss a custom integration.",
    emailPlaceholder: "you@company.com",
    options: [
      ["hub_license", "Universal License (keys.aiptv.io)"],
      ["hub_agent_commerce", "Agent Commerce Infrastructure (agents.aiptv.io)"],
      ["hub_machub", "MacHub Fleet Control (machub.aiptv.io)"],
      ["hub_reseller", "Reseller License Manager (reseller.aiptv.io)"],
      ["hub_byok", "BYOK AI Governance Gateway (byok.aiptv.io)"],
      ["hub_geo", "AI Search Visibility (GEO Beta)"],
      ["hub_data_api", "Vertical Document Data API"],
      ["hub_general", "All New Releases"],
    ] as const,
    btn: "Notify Me",
  },
  footer: {
    copy: "© 2026 AIPTV.io — Independent Cloud & Developer Infrastructure.",
  },
  js: {
    submitting: "Submitting...",
    ok: "Subscribed! We will reach out with early access details shortly.",
    err: "Something went wrong.",
    netErr: "Network error. Please try again.",
    btn: "Notify Me",
  },
};

const zh: HubCopy = {
  meta: {
    title: "AIPTV.io — 边缘基础设施、软件授权与智能体商业",
    description: "基于 Cloudflare 边缘网络构建软件授权基础设施、AI 智能体商业护栏、Mac mini 机群控制面、AI 搜索可见度与结构化数据 API。",
  },
  nav: {
    products: "产品矩阵",
    infrastructure: "基础设施",
    licensing: "授权 API",
    github: "GitHub",
    launch: "进入 keys.aiptv.io →",
  },
  hero: {
    badge: "旗舰发布：通用软件授权基础设施已在 keys.aiptv.io 正式上线",
    h1: "面向软件与自主 AI 智能体的边缘原生基础设施。",
    sub: "我们基于 Cloudflare Edge 打造专注、低延迟的云基础设施工具——涵盖支付无关的软件授权、AI 智能体商业护栏、AI 搜索可见度与结构化数据 API。",
    ctaPrimary: "探索产品矩阵 ↓",
    ctaSecondary: "在 GitHub 查看开源代码",
  },
  products: {
    eyebrow: "产品矩阵",
    h2: "模块化云工具，零厂商锁定。",
    sub: "每款产品均独立运行于专属边缘子域名，采用固定透明的计费模式。",
    flagship: {
      tag: "● 生产环境已上线",
      title: "通用软件授权基础设施",
      desc: "将软件许可证与客户权益彻底解耦于 Lemon Squeezy、Stripe、Paddle、PayPal 或加密货币。支持一键原样导入 Lemon Squeezy 密钥、Ed25519 离线验签以及自动化邮件与 Telegram 交付。",
      ctaPrimary: "打开 keys.aiptv.io →",
      ctaSecondary: "创始特惠 ($99)",
      meta: [
        ["边缘响应延迟", "全球 <50ms（KV + D1）"],
        ["离线安全验签", "Ed25519 签名令牌"],
        ["自动交付渠道", "邮件、R2 下载链接与 Telegram"],
        ["交易流水抽成", "0%（自带支付通道）"],
      ] as const,
    },
    cards: [
      {
        highlight: true,
        tagClass: "tag-live",
        tag: "● 生产环境已上线",
        title: "AI 智能体商业基础设施",
        domain: "agents.aiptv.io · 生产环境已上线",
        desc: "为调用付费 API 的自主 AI 智能体提供身份认证、权限控制、消费护栏与实时计量——打通 Stripe、Coinbase 与 x402 支付协议，告别厂商锁定。",
        tags: ["智能体身份", "消费护栏", "用量计量", "x402 / Stripe"] as const,
        cta: "打开 agents.aiptv.io →",
        href: "https://agents.aiptv.io",
        primary: true,
      },
      {
        highlight: true,
        tagClass: "tag-live",
        tag: "● 生产环境已上线",
        title: "MacHub 机群控制面",
        domain: "machub.aiptv.io · 多台 Mac mini 编排",
        desc: "面向 machub.co 等 Mac mini 租赁与托管服务商的边缘控制面——强制绑定一台专属控制主机 Mac mini，统一编排工作节点、租约开通、心跳巡检与自动恢复。",
        tags: ["控制主机准入锁", "租约自动开通", "零入站端口", "D1 + Edge"] as const,
        cta: "打开 machub.aiptv.io →",
        href: "https://machub.aiptv.io",
        primary: true,
      },
      {
        highlight: true,
        tagClass: "tag-live",
        tag: "● 生产环境已上线",
        title: "代理商软件授权与离线发卡",
        domain: "reseller.aiptv.io · 离线优先与多级代理分销",
        desc: "离线优先的 Ed25519 软件授权平台，内置多级代理复式配额账本、自定义域名去品牌白标门户、30 天换机解绑冷却与 Stripe 退款毫秒级边缘 CRL 撤权，配套 TS / Python / Rust SDK。",
        tags: ["Ed25519 离线验签", "多级代理账本", "白标分销门户", "TS / Python / Rust SDK"] as const,
        cta: "打开 reseller.aiptv.io →",
        href: "https://reseller.aiptv.io",
        primary: true,
      },
      {
        highlight: true,
        tagClass: "tag-live",
        tag: "● 生产环境已上线",
        title: "BYOK AI 治理网关",
        domain: "byok.aiptv.io · 零明文多模型代理与硬熔断",
        desc: "边缘原生 OpenAI 兼容透明代理，提供 AES-256-GCM 零明文密钥保险库、Durable Object 微美元硬预算熔断、Anthropic / Gemini 流式与工具调用归一化及 80%/100% 实时告警。",
        tags: ["零明文 BYOK 保险库", "微美元硬熔断", "零缓冲 SSE", "五维 Token 审计"] as const,
        cta: "打开 byok.aiptv.io →",
        href: "https://byok.aiptv.io",
        primary: true,
      },
      {
        highlight: false,
        tagClass: "tag-beta",
        tag: "定向内测",
        title: "AI 搜索可见度（GEO）",
        domain: "geo.aiptv.io · 内测版",
        desc: "覆盖 ChatGPT、Gemini 与 Perplexity 的多模型品牌引用监测。通过可复现的查询基准，量化 AI 助手是否优先推荐您的 SaaS 或出海品牌。",
        tags: ["引用审计", "竞品占比", "跨境出海"] as const,
        cta: "申请内测资格",
        href: "#updates",
        primary: false,
      },
      {
        highlight: false,
        tagClass: "tag-soon",
        tag: "研发中",
        title: "垂直文档转 JSON API",
        domain: "data.aiptv.io · 路线图",
        desc: "面向复杂 PDF、采购标书、合规证书与多栏产品目录的高精度结构化提取——专为下游自动化流程与 AI 智能体打造。",
        tags: ["招投标 PDF", "产品目录 SKU", "严格 Schema"] as const,
        cta: "订阅路线图更新",
        href: "#updates",
        primary: false,
      },
    ] as const,
  },
  principles: {
    eyebrow: "工程设计原则",
    h2: "为极致速度、可审计性与高可用而生",
    items: [
      {
        stat: "100% 边缘架构",
        title: "Cloudflare 原生",
        desc: "基于 Workers、D1、KV 与 R2 部署在全球 300+ 边缘节点，实现 50ms 以内响应且无冷启动瓶颈。",
      },
      {
        stat: "开源核心",
        title: "可审计、可迁移",
        desc: "核心导出工具、离线验签器与数据表结构均在 GitHub 公开，确保开发者绝不陷入新的黑盒锁定。",
      },
      {
        stat: "0% 抽成",
        title: "可预测的固定定价",
        desc: "保留您自己的支付通道与全部利润，仅支付简单固定的基础设施费用，无任何隐性营收分成。",
      },
    ] as const,
  },
  updates: {
    eyebrow: "保持联系",
    h2: "抢先体验新工具与边缘 API",
    sub: "留下您的邮箱以获取沙盒凭据、内测邀请，或沟通定制化集成方案。",
    emailPlaceholder: "you@company.com",
    options: [
      ["hub_license", "通用软件授权（keys.aiptv.io）"],
      ["hub_agent_commerce", "AI 智能体商业基础设施（agents.aiptv.io）"],
      ["hub_machub", "MacHub 机群控制面（machub.aiptv.io）"],
      ["hub_reseller", "代理商软件授权与离线发卡（reseller.aiptv.io）"],
      ["hub_byok", "BYOK AI 治理网关（byok.aiptv.io）"],
      ["hub_geo", "AI 搜索可见度（GEO 内测）"],
      ["hub_data_api", "垂直文档数据 API"],
      ["hub_general", "全部新产品发布"],
    ] as const,
    btn: "订阅通知",
  },
  footer: {
    copy: "© 2026 AIPTV.io — 独立云端与开发者基础设施。",
  },
  js: {
    submitting: "提交中...",
    ok: "订阅成功！我们很快会将抢先体验详情发至您的邮箱。",
    err: "提交失败，请稍后重试。",
    netErr: "网络异常，请稍后重试。",
    btn: "订阅通知",
  },
};

export const HUB_COPY: Record<Lang, HubCopy> = { en, zh };
