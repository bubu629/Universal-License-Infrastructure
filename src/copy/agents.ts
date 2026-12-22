import type { Lang } from "../i18n_ssr";

export interface AgentsCopy {
  meta: { title: string; description: string };
  nav: {
    brand: string; sandbox: string; docs: string; compare: string;
    pricing: string; keys: string; freeKey: string; founding: string;
  };
  hero: {
    pill: string; h1: string; sub: string; ctaPrimary: string; ctaSecondary: string;
    chips: readonly string[];
  };
  pg: {
    title: string; subtitle: string; statusInit: string; btnInit: string; btnSpend: string;
    btnReplay: string; btnScope: string; btnCap: string; btnTopup: string; btnKill: string;
    agentIdle: string; budgetIdle: string; outInit: string; auditHead: string; auditIdle: string;
  };
  arch: {
    eyebrow: string; h2: string; sub: string;
    steps: ReadonlyArray<{ step: string; title: string; descHtml: string }>;
    tabs: { issue: string; auth: string; kill: string; mcp: string };
    githubLink: string;
  };
  compare: {
    eyebrow: string; h2: string; sub: string;
    headers: readonly string[];
    rows: ReadonlyArray<readonly string[]>;
  };
  pricing: {
    eyebrow: string; h2: string; subHtml: string;
    tiers: ReadonlyArray<{
      featured: boolean; ribbon: string; name: string; price: string; unit: string;
      desc: string; feats: readonly string[]; cta: string; external: boolean;
    }>;
  };
  faq: {
    eyebrow: string; h2: string;
    items: ReadonlyArray<{ q: string; aHtml: string }>;
  };
  early: {
    eyebrow: string; h2: string; sub: string; emailPlaceholder: string;
    options: ReadonlyArray<readonly [string, string]>;
    btn: string;
  };
  footer: { copy: string };
  js: Record<string, string>;
}

const en: AgentsCopy = {
  meta: {
    title: "Agent Commerce Infrastructure — Identity, Spending Guardrails & HTTP 402 Metering",
    description: "Edge-native identity, scoped authorization, atomic cent-level spending limits, instant kill switches, and HTTP 402 usage metering for autonomous AI Agents calling paid APIs.",
  },
  nav: {
    brand: "Agent Commerce · AIPTV.io",
    sandbox: "Live Sandbox",
    docs: "API Docs",
    compare: "Compare",
    pricing: "Pricing",
    keys: "License API",
    freeKey: "Free Key",
    founding: "Founding $99",
  },
  hero: {
    pill: "Live on Cloudflare Edge · Atomic D1 Spending Guardrails + HTTP 402 + Kill Switch",
    h1: "Authorization, Spending Limits & Metering for AI Agents.",
    sub: "Stop handing raw API keys or uncapped credit cards to LLM loops. Issue scoped per-agent credentials with cent-level spending caps, idempotent metering, instant kill switches, and HTTP 402 payment triggers.",
    ctaPrimary: "Try Live Guardrail Sandbox ↓",
    ctaSecondary: "Lock $99 Founding Bundle",
    chips: [
      "MCP Tool Servers",
      "OpenAI / Claude Agents",
      "Stripe Billing Ready",
      "Coinbase & x402 Protocol",
      "0% Transaction Cut",
    ] as const,
  },
  pg: {
    title: "Live Edge Guardrail Playground",
    subtitle: "(Real API Calls to agents.aiptv.io)",
    statusInit: "Step 1: Issue Sandbox Agent",
    btnInit: "1. Issue 10¢ Agent",
    btnSpend: "2. Spend 6¢ (pdf:parse)",
    btnReplay: "3. Retry req_id (0¢)",
    btnScope: "4. Bad Scope (403)",
    btnCap: "5. Over Cap (402)",
    btnTopup: "6. Top-Up +10¢",
    btnKill: "7. Kill Switch",
    agentIdle: "No active sandbox agent yet",
    budgetIdle: "Cap: 10¢ · Allowed Scopes: pdf:parse, search:web",
    outInit: '// Click "1. Issue 10c Agent" above to mint a real temporary credential on Cloudflare D1.\n// Test the full lifecycle: atomic spend -> idempotent retry -> 403 scope block -> 402 over-cap -> +10c top-up -> Kill Switch.',
    auditHead: "Live Edge Audit Trail (Last 5 Events)",
    auditIdle: "Waiting for first sandbox request...",
  },
  arch: {
    eyebrow: "How It Works",
    h2: "Drop-in commerce guardrails in 3 steps",
    sub: "Sit directly in front of your paid APIs, MCP tools, or internal LLM workflows with sub-50ms edge enforcement.",
    steps: [
      {
        step: "01 · Identity & Scopes",
        title: "Mint Scoped Agent Keys",
        descHtml: 'Issue per-agent <code>agt_live_</code> tokens restricted to exact scopes like <code>pdf:parse</code> or <code>search:*</code> with hard call and cent limits.',
      },
      {
        step: "02 · Atomic Guardrails",
        title: "Authorize Before Execution",
        descHtml: 'One POST to <code>/v1/agents/authorize</code> verifies scope, deduplicates <code>request_id</code>, and deducts budget atomically in D1.',
      },
      {
        step: "03 · 402 & Payment Bridge",
        title: "Trigger Auto Top-Up",
        descHtml: 'When budget hits zero, receive HTTP <code>402</code> with <code>X-Payment-Protocol</code> headers to prompt Stripe, Coinbase, or x402 settlement.',
      },
    ] as const,
    tabs: {
      issue: "1. Issue Credential",
      auth: "2. Authorize & Meter",
      kill: "3. Top-Up & Kill Switch",
      mcp: "4. MCP / Node Guard",
    },
    githubLink: "Inspect Code on GitHub ↗",
  },
  compare: {
    eyebrow: "Why Edge Guardrails",
    h2: "Built for external paid APIs & MCP tool calls",
    sub: "LLM token caps do not stop an agent from burning thousands of dollars on third-party APIs or data tools.",
    headers: [
      "Capability",
      "LLM Provider Spend Caps",
      "Raw Stripe / Crypto Keys",
      "Agent Commerce (Edge)",
    ] as const,
    rows: [
      ["Protects External Paid APIs / MCP", "No (tokens only)", "No per-call guardrails", "Yes (Any Tool / Endpoint)"],
      ["Atomic Cent-Level Concurrency Cap", "Delayed (minutes)", "Risk of race conditions", "Atomic D1 SQL Enforcement"],
      ["Idempotent Retry Protection", "Not applicable", "DIY ledger required", "Built-in via request_id"],
      ["HTTP 402 + Multi-Protocol Ready", "No", "Single vendor lock-in", "Stripe, Coinbase & x402"],
      ["Instant Kill Switch & Audit Log", "Account-wide only", "Manual key rotation", "1-Call Per-Agent Revoke"],
    ] as const,
  },
  pricing: {
    eyebrow: "Flat Infrastructure Pricing",
    h2: "Keep 100% of your agent API revenue",
    subHtml: 'Start free in the sandbox, or grab the $99 Founding Deal to unlock both <strong>keys.aiptv.io</strong> and <strong>agents.aiptv.io</strong> for 2 full years.',
    tiers: [
      {
        featured: false,
        ribbon: "",
        name: "Developer Sandbox",
        price: "$0",
        unit: "/ month",
        desc: "Prototype scoped agent keys, HTTP 402 flows, and MCP middleware with zero commitment.",
        feats: [
          "Up to 25 active agent credentials",
          "10,000 metered authorizations / mo",
          "Atomic spending & call guardrails",
          "Instant kill switch & audit logs",
        ] as const,
        cta: "Request Free Sandbox",
        external: false,
      },
      {
        featured: true,
        ribbon: "2-in-1 Founding Bundle",
        name: "Founding Deal (2 Years)",
        price: "$99",
        unit: "one-time",
        desc: "Unlocks 2 years of Indie access across BOTH Agent Commerce & Universal Licensing.",
        feats: [
          "Up to 500 active agents + 2,000 license keys",
          "500,000 edge authorizations / mo",
          "0% revenue cut (BYO Stripe / x402 / Crypto)",
          "Auto Email & Telegram operational alerts",
          "Direct founder onboarding & integration help",
        ] as const,
        cta: "Claim $99 Founding Bundle →",
        external: true,
      },
      {
        featured: false,
        ribbon: "",
        name: "Scale API",
        price: "$49",
        unit: "/ month",
        desc: "For AI platforms and paid MCP tool providers running high-frequency agent traffic.",
        feats: [
          "Up to 10,000 active agent credentials",
          "5,000,000 edge authorizations / mo",
          "Custom domain (guard.yourdomain.com)",
          "Priority SLA & custom webhook relays",
        ] as const,
        cta: "Contact for Scale",
        external: false,
      },
    ] as const,
  },
  faq: {
    eyebrow: "FAQ",
    h2: "Questions from AI builders",
    items: [
      {
        q: "How is this different from OpenAI or Anthropic token spend limits?",
        aHtml: "Model providers only cap LLM inference tokens. Agent Commerce guards what your agents spend on <em>external paid APIs, data enrichment, PDF parsers, browser automation, and MCP tools</em> — enforcing per-agent scope isolation and exact cent-level budgets across any downstream service.",
      },
      {
        q: "What happens when an agent receives HTTP 402 Payment Required?",
        aHtml: "The response returns <code>allowed: false</code>, <code>payment_required: true</code>, and standard headers (<code>X-Payment-Required</code>, <code>X-Payment-Protocol</code>, <code>X-Remaining-Cents</code>). Your orchestrator can pause the agent, prompt a human approval, trigger a Stripe top-up webhook, or settle via an x402 wallet and call <code>/topup</code>.",
      },
      {
        q: "Do you custody funds or take a percentage cut?",
        aHtml: "Never. We operate purely as the edge authorization, guardrail, and usage ledger. Connect Stripe, Coinbase, or x402 directly to your own accounts and keep 100% of your revenue.",
      },
      {
        q: "Can I immediately stop a malfunctioning agent in production?",
        aHtml: "Yes. Calling <code>POST /v1/agents/credentials/:id/revoke</code> sets the credential to <code>revoked</code> immediately in D1 so the very next tool call is rejected with HTTP 403 — test button 7 in the sandbox above to see it live.",
      },
    ] as const,
  },
  early: {
    eyebrow: "Get Your Production Key",
    h2: "Start guarding your AI agents today",
    sub: "Leave your email to get a free tenant API key and MCP integration template, or lock in the $99 Founding Bundle above.",
    emailPlaceholder: "builder@yourdomain.com",
    options: [
      ["agent_mcp", "Monetizing Paid MCP / API Tools"],
      ["agent_stripe", "Agent Billing via Stripe"],
      ["agent_x402", "x402 / Crypto Agent Micropayments"],
      ["agent_internal", "Internal Agent Budget Guardrails"],
    ] as const,
    btn: "Get Sandbox Key",
  },
  footer: {
    copy: "© 2026 AIPTV.io · Agent Commerce Infrastructure on Cloudflare Edge",
  },
  js: {
    edgeUnit: " ms (Edge)",
    agentPrefix: "Agent: ",
    revokedTag: " [REVOKED]",
    protoTag: " (Protocol: x402)",
    remainingPrefix: "Remaining: ",
    callsLeftSep: "  |  Calls Left: ",
    minting: "Minting...",
    resetBtn: "Reset 10c Agent",
    auditMint: "Mint Sandbox Agent",
    auditCap: "Cap 10c",
    readyStatus: "200 OK - Sandbox Ready",
    netErr: "Network Error",
    status402: "402 Payment Required (Blocked)",
    forbiddenFallback: "Forbidden",
    replayDetail: "0c replay",
    blockedDetail: "blocked",
    okSpend: "200 Allowed (-6c)",
    auditSpend: "Authorize pdf:parse",
    okReplay: "200 Idempotent Replay (0c)",
    auditReplay: "Idempotent Replay",
    okAllowed: "200 Allowed",
    auditScope: "Scope admin:delete",
    auditOverCap: "Over-Cap Spend 6c",
    auditTopup: "Top-Up (+10c x402)",
    balPrefix: "Bal ",
    okTopup: "200 Topped Up (+10c)",
    auditTopupFail: "Top-Up Failed",
    auditKill: "Kill Switch Engaged",
    okKill: "Kill Switch Engaged (Revoked)",
    submitting: "Submitting...",
    wlOk: "Request received! We will email your Agent Commerce sandbox key shortly.",
    wlErr: "Error",
    wlNetErr: "Network error. Please try again.",
    wlBtn: "Get Sandbox Key",
  },
};

const zh: AgentsCopy = {
  meta: {
    title: "AI 智能体商业基础设施 — 身份鉴权、消费护栏与 HTTP 402 计量",
    description: "为调用付费 API 与 MCP 工具的自主 AI 智能体提供边缘原生身份认证、细粒度权限、原子美分级消费上限、一键熔断与 HTTP 402 用量计量。",
  },
  nav: {
    brand: "智能体商业 · AIPTV.io",
    sandbox: "在线沙盒",
    docs: "API 文档",
    compare: "方案对比",
    pricing: "价格方案",
    keys: "授权 API",
    freeKey: "免费密钥",
    founding: "创始版 $99",
  },
  hero: {
    pill: "已上线 Cloudflare Edge · D1 原子消费护栏 + HTTP 402 + 一键熔断",
    h1: "专为 AI 智能体打造的鉴权、消费上限与用量计量。",
    sub: "别再把裸 API Key 或不封顶信用卡交给失控的 LLM 循环。为每个智能体签发独立作用域凭证，强制美分级预算护栏、幂等计量、秒级急停熔断与 HTTP 402 支付触发。",
    ctaPrimary: "体验在线消费护栏沙盒 ↓",
    ctaSecondary: "锁定 $99 创始特惠包",
    chips: [
      "MCP 工具服务",
      "OpenAI / Claude 智能体",
      "原生兼容 Stripe 计费",
      "Coinbase 与 x402 协议",
      "0% 交易抽成",
    ] as const,
  },
  pg: {
    title: "在线边缘消费护栏演练场",
    subtitle: "（真实请求 agents.aiptv.io 线上接口）",
    statusInit: "第 1 步：签发沙盒智能体",
    btnInit: "1. 签发 10¢ 智能体",
    btnSpend: "2. 扣费 6¢（pdf:parse）",
    btnReplay: "3. 重复 req_id（0¢）",
    btnScope: "4. 越权作用域（403）",
    btnCap: "5. 超额拦截（402）",
    btnTopup: "6. 模拟充值 +10¢",
    btnKill: "7. 一键熔断",
    agentIdle: "暂未签发沙盒智能体凭证",
    budgetIdle: "额度上限：10¢ · 允许作用域：pdf:parse, search:web",
    outInit: "// 点击上方「1. 签发 10¢ 智能体」，在 Cloudflare D1 创建真实临时凭证。\n// 完整实测：原子扣费 -> 幂等重试不重复扣款 -> 403 越权拦截 -> 402 超额触发支付 -> +10¢ 充值 -> 秒级熔断。",
    auditHead: "边缘实时审计流水（最近 5 条）",
    auditIdle: "等待发起第一条沙盒请求...",
  },
  arch: {
    eyebrow: "工作原理",
    h2: "3 步接入即插即用的商业护栏",
    sub: "部署在付费 API、MCP 工具或内部 LLM 工作流前方，全球 50ms 以内完成边缘拦截与计量。",
    steps: [
      {
        step: "01 · 身份与作用域",
        title: "签发受限智能体密钥",
        descHtml: '为每个智能体签发独立 <code>agt_live_</code> 令牌，严格限定如 <code>pdf:parse</code>、<code>search:*</code> 等权限，并绑定调用次数与美分级硬上限。',
      },
      {
        step: "02 · 原子护栏",
        title: "执行前先完成边缘鉴权",
        descHtml: '工具调用前向 <code>/v1/agents/authorize</code> 发一次 POST，即可校验权限、按 <code>request_id</code> 幂等去重并在 D1 内原子扣减预算。',
      },
      {
        step: "03 · 402 与支付桥接",
        title: "自动触发充值与结算",
        descHtml: '预算耗尽时返回标准 HTTP <code>402</code> 及 <code>X-Payment-Protocol</code> 响应头，自动唤起 Stripe、Coinbase 或 x402 结算。',
      },
    ] as const,
    tabs: {
      issue: "1. 签发凭证",
      auth: "2. 鉴权与计量",
      kill: "3. 充值与熔断",
      mcp: "4. MCP / Node 中间件",
    },
    githubLink: "在 GitHub 查看源码 ↗",
  },
  compare: {
    eyebrow: "为什么需要边缘护栏",
    h2: "专为外部付费 API 与 MCP 工具调用设计",
    sub: "大模型厂商的 Token 限额拦不住智能体在第三方数据接口或付费工具上刷爆账单。",
    headers: [
      "核心能力",
      "大模型厂商 Token 限额",
      "裸 Stripe / 加密钱包密钥",
      "智能体商业护栏（Edge）",
    ] as const,
    rows: [
      ["保护外部付费 API / MCP", "不支持（仅限模型 Token）", "无单次调用护栏", "全面支持（任意工具 / 接口）"],
      ["并发原子美分级上限", "延迟高达数分钟", "高并发易出现竞态超支", "D1 原子 SQL 强一致拦截"],
      ["重试幂等防重复扣费", "不适用", "需自建账本去重", "内置 request_id 幂等保护"],
      ["HTTP 402 与多支付协议", "不支持", "单一支付商锁定", "支持 Stripe、Coinbase 与 x402"],
      ["一键熔断与审计流水", "只能停用整个账号", "需人工轮换密钥", "单次调用即刻吊销单个智能体"],
    ] as const,
  },
  pricing: {
    eyebrow: "固定基础设施定价",
    h2: "100% 保留你的智能体 API 收入",
    subHtml: '先用免费沙盒验证闭环，或锁定 $99 创始特惠包，一次性解锁 <strong>keys.aiptv.io</strong> 与 <strong>agents.aiptv.io</strong> 完整 2 年托管。',
    tiers: [
      {
        featured: false,
        ribbon: "",
        name: "开发者沙盒版",
        price: "$0",
        unit: "/ 月",
        desc: "零成本验证受限智能体密钥、HTTP 402 流程与 MCP 中间件。",
        feats: [
          "最多 25 个活跃智能体凭证",
          "每月 10,000 次计量鉴权",
          "原子消费上限与调用次数护栏",
          "秒级熔断开关与审计日志",
        ] as const,
        cta: "申请免费沙盒",
        external: false,
      },
      {
        featured: true,
        ribbon: "双站创始特惠包",
        name: "创始特惠包（2 年）",
        price: "$99",
        unit: "一次性",
        desc: "同时解锁智能体商业与通用软件授权双站 2 年 Indie 托管额度。",
        feats: [
          "最多 500 个活跃智能体 + 2,000 个软件授权码",
          "每月 500,000 次边缘鉴权",
          "0% 流水抽成（自带 Stripe / x402 / 加密支付）",
          "自动邮件与 Telegram 运维告警",
          "创始人直接协助接入与联调",
        ] as const,
        cta: "锁定 $99 创始特惠包 →",
        external: true,
      },
      {
        featured: false,
        ribbon: "",
        name: "Scale 规模版",
        price: "$49",
        unit: "/ 月",
        desc: "面向高频调用的 AI 平台与商业化 MCP 工具提供商。",
        feats: [
          "最多 10,000 个活跃智能体凭证",
          "每月 5,000,000 次边缘鉴权",
          "自定义域名（guard.yourdomain.com）",
          "优先 SLA 与定制 Webhook 中继",
        ] as const,
        cta: "联系开通 Scale",
        external: false,
      },
    ] as const,
  },
  faq: {
    eyebrow: "常见问题",
    h2: "AI 开发者最常问的 4 个问题",
    items: [
      {
        q: "这和 OpenAI 或 Anthropic 自带的 Token 消费上限有什么区别？",
        aHtml: "模型厂商只能限制推理 Token 费用；智能体商业护栏管的是智能体在<em>外部付费 API、数据增强、PDF 解析、浏览器自动化与 MCP 工具</em>上的真实花销，跨任意下游服务强制执行作用域隔离与美分级预算上限。",
      },
      {
        q: "当智能体收到 HTTP 402 Payment Required 时会发生什么？",
        aHtml: "接口会返回 <code>allowed: false</code>、<code>payment_required: true</code> 及标准响应头（<code>X-Payment-Required</code>、<code>X-Payment-Protocol</code>、<code>X-Remaining-Cents</code>）。您的编排器可以暂停任务、等待人工审批、触发 Stripe 充值回调，或通过 x402 钱包结算后调用 <code>/topup</code> 恢复执行。",
      },
      {
        q: "你们会托管资金或按交易比例抽成吗？",
        aHtml: "绝不托管，也不抽成。我们只做边缘鉴权、消费护栏与用量账本。Stripe、Coinbase 或 x402 均直连您自己的收款账户，100% 营收归您所有。",
      },
      {
        q: "生产环境里某个智能体失控了，能立刻停掉吗？",
        aHtml: "可以。调用 <code>POST /v1/agents/credentials/:id/revoke</code> 会瞬间在 D1 中将该凭证置为 <code>revoked</code>，下一毫秒的任意工具调用都会被 HTTP 403 拦截——点击上方沙盒按钮 7 即可实时验证。",
      },
    ] as const,
  },
  early: {
    eyebrow: "获取生产密钥",
    h2: "今天就开始为你的 AI 智能体加上安全护栏",
    sub: "留下邮箱即可获取免费租户 API 密钥与 MCP 接入模板，或直接锁定上方 $99 创始特惠包。",
    emailPlaceholder: "builder@yourdomain.com",
    options: [
      ["agent_mcp", "商业化收费 MCP / API 工具"],
      ["agent_stripe", "通过 Stripe 为智能体计费"],
      ["agent_x402", "x402 / 加密货币微支付"],
      ["agent_internal", "企业内部智能体预算管控"],
    ] as const,
    btn: "获取沙盒密钥",
  },
  footer: {
    copy: "© 2026 AIPTV.io · 运行于 Cloudflare Edge 的 AI 智能体商业基础设施",
  },
  js: {
    edgeUnit: " ms（边缘）",
    agentPrefix: "智能体：",
    revokedTag: " [已熔断]",
    protoTag: "（协议：x402）",
    remainingPrefix: "剩余额度：",
    callsLeftSep: "  |  剩余次数：",
    minting: "签发中...",
    resetBtn: "重置 10¢ 智能体",
    auditMint: "签发沙盒智能体",
    auditCap: "上限 10¢",
    readyStatus: "200 OK - 沙盒已就绪",
    netErr: "网络请求失败",
    status402: "402 需要支付（已拦截）",
    forbiddenFallback: "权限拒绝",
    replayDetail: "0¢ 幂等重放",
    blockedDetail: "已拦截",
    okSpend: "200 放行（-6¢）",
    auditSpend: "鉴权 pdf:parse",
    okReplay: "200 幂等重放（0¢）",
    auditReplay: "幂等重试",
    okAllowed: "200 已放行",
    auditScope: "作用域 admin:delete",
    auditOverCap: "超额扣费 6¢",
    auditTopup: "充值（+10¢ x402）",
    balPrefix: "余额 ",
    okTopup: "200 充值成功（+10¢）",
    auditTopupFail: "充值失败",
    auditKill: "已触发急停熔断",
    okKill: "急停熔断生效（已吊销）",
    submitting: "提交中...",
    wlOk: "登记成功！我们很快会将智能体商业沙盒密钥发送至您的邮箱。",
    wlErr: "提交失败",
    wlNetErr: "网络异常，请稍后重试。",
    wlBtn: "获取沙盒密钥",
  },
};

export const AGENTS_COPY: Record<Lang, AgentsCopy> = { en, zh };
