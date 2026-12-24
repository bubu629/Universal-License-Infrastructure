import type { Lang } from "../i18n_ssr";

export interface KeysConsoleCopy {
  meta: { title: string };
  nav: {
    brand: string; keys: string; agents: string; machub: string; hub: string;
    refresh: string; signOut: string;
  };
  auth: {
    h1: string; descHtml: string; keyPh: string; loginBtn: string;
    localHint: string; backLanding: string;
    trialTitle: string; trialSub: string; namePh: string; emailPh: string; trialBtn: string;
  };
  quota: { upgradePro: string; upgradeEnt: string };
  kpi: { products: string; licenses: string; devices: string; providers: string };
  reveal: { title: string; dismiss: string; copyKey: string };
  infra: {
    title: string; tenantLabel: string; planLabel: string;
    copyTenant: string; pubKeyLabel: string; copyPubKey: string;
    webhookLabel: string; copyWebhook: string; whPlaceholder: string; bindBtn: string;
    providersBound: string; noProvider: string;
  };
  mint: {
    title: string; productLabel: string; emailLabel: string; emailPh: string;
    seatsLabel: string; daysLabel: string; emailBuyer: string; issueBtn: string;
    createProdTitle: string; prodNameLabel: string; prodNamePh: string;
    prodSeatsLabel: string; prodDaysLabel: string; addProdBtn: string;
  };
  tabs: { licenses: string; activations: string; products: string; deliveries: string };
  searchPh: string;
  allStatus: string;
  statusActive: string;
  statusRevoked: string;
  js: Record<string, string>;
}

export interface AgentsConsoleCopy {
  meta: { title: string };
  nav: {
    brand: string; keys: string; agents: string; machub: string; hub: string;
    refresh: string; signOut: string;
  };
  auth: {
    h1: string; descHtml: string; keyPh: string; loginBtn: string;
    localHint: string; backLanding: string;
    trialTitle: string; trialSub: string; namePh: string; emailPh: string; trialBtn: string;
  };
  quota: { upgradePro: string; upgradeEnt: string };
  kpi: { total: string; active: string; calls: string; spend: string };
  reveal: { title: string; dismiss: string; copyToken: string };
  create: {
    title: string; nameLabel: string; namePh: string; scopesLabel: string; scopesPh: string;
    callsLabel: string; budgetLabel: string; protocolLabel: string; issueBtn: string;
  };
  tabs: { agents: string; logs: string };
  agentSearchPh: string;
  logSearchPh: string;
  allStatus: string;
  statusActive: string;
  statusRevoked: string;
  allDecisions: string;
  decAllowed: string;
  decDenied: string;
  js: Record<string, string>;
}

const keysEn: KeysConsoleCopy = {
  meta: { title: "Universal License Console — keys.aiptv.io" },
  nav: {
    brand: "Keys Production Console",
    keys: "Keys Console",
    agents: "Agents Console",
    machub: "MacHub Console",
    hub: "Hub",
    refresh: "Refresh",
    signOut: "Sign Out",
  },
  auth: {
    h1: "Keys Production Console Login",
    descHtml: "Sign in with your unified AIPTV.io <code>uli_live_...</code> API key to manage products, mint & revoke license keys, inspect active devices, and bind Stripe webhooks.",
    keyPh: "uli_live_...",
    loginBtn: "Connect Console",
    localHint: "Stored locally in your browser only.",
    backLanding: "Back to Landing",
    trialTitle: "FOUNDING 100 — UNLIMITED FREE TRIAL (NO CREDIT CARD)",
    trialSub: "First 100 customers unlock unlimited free trial across Keys, Agents & MacHub. Paid tiers (Pro & Enterprise) apply after 100 seats fill.",
    namePh: "Your name or company",
    emailPh: "you@company.com",
    trialBtn: "Claim Free Trial",
  },
  quota: { upgradePro: "Upgrade Pro →", upgradeEnt: "Upgrade Enterprise →" },
  kpi: {
    products: "Products",
    licenses: "Active Licenses",
    devices: "Active Devices",
    providers: "Webhook Providers",
  },
  reveal: {
    title: "Key Issued — Copy & Save Securely",
    dismiss: "Dismiss",
    copyKey: "Copy Key",
  },
  infra: {
    title: "Ed25519 Offline Verification & Stripe Webhook",
    tenantLabel: "Tenant ID",
    planLabel: "Plan",
    copyTenant: "Copy ID",
    pubKeyLabel: "Ed25519 Public Key (embed in your desktop / CLI app):",
    copyPubKey: "Copy Public Key",
    webhookLabel: "Your Stripe Webhook Endpoint:",
    copyWebhook: "Copy Endpoint",
    whPlaceholder: "whsec_...",
    bindBtn: "Bind Stripe Secret",
    providersBound: "Bound providers:",
    noProvider: "No payment webhook bound yet.",
  },
  mint: {
    title: "Mint Production License Key",
    productLabel: "Product",
    emailLabel: "Buyer Email",
    emailPh: "buyer@company.com",
    seatsLabel: "Max Device Seats",
    daysLabel: "Validity Days (0 = Lifetime)",
    emailBuyer: "Email license key to buyer",
    issueBtn: "Issue License Key",
    createProdTitle: "+ Create Software Product",
    prodNameLabel: "Product Name",
    prodNamePh: "e.g. Desktop Pro",
    prodSeatsLabel: "Default Seats",
    prodDaysLabel: "Default Days",
    addProdBtn: "Add Product",
  },
  tabs: {
    licenses: "Issued Licenses",
    activations: "Device Activations",
    products: "Products",
    deliveries: "Delivery Logs",
  },
  searchPh: "Search by key, email, or device UUID...",
  allStatus: "All Status",
  statusActive: "Active",
  statusRevoked: "Revoked",
  js: {
    copied: "Copied to clipboard",
    copiedTenant: "Tenant ID copied",
    copiedPub: "Ed25519 public key copied",
    copiedWh: "Webhook endpoint copied",
    copiedKey: "Key copied",
    lifetime: "Lifetime",
    keyReq: "API key is required.",
    authFail: "Auth failed",
    invalidKey: "Invalid API key",
    foundingSpots: "FOUNDING 100 — UNLIMITED FREE TRIAL ({rem} / {cap} SPOTS LEFT)",
    trialFullTitle: "FREE LIMITED TRIAL (100 FOUNDING SPOTS CLAIMED)",
    trialFullSub: "Start free with up to 25 License Keys, 5 AI Agents, and 10 Mac mini nodes on MacHub.",
    quotaUnlimited: "{label} — Unlimited Licenses, Products, AI Agents & MacHub Nodes",
    quotaLimited: "{label} — Licenses: {lu}/{ll} · Products: {pu}/{pl} · MacHub Nodes: {nu}/{nl}",
    autoProd: "Auto / Default Product",
    seatsSuffix: "seats",
    noLicenses: "No license keys issued yet.",
    noActivations: "No device activations recorded yet.",
    noProducts: "No products created yet.",
    noDeliveries: "No email or Telegram deliveries recorded yet.",
    seatsLabel: "Seats",
    sourceLabel: "Source",
    expiresLabel: "Expires",
    copyKeyBtn: "Copy Key",
    revokeBtn: "Revoke",
    restoreBtn: "Restore",
    deactivateBtn: "Deactivate Device",
    uuidLabel: "UUID",
    ipLabel: "IP",
    appLabel: "App",
    daysLabel: "Validity",
    daysUnit: "days",
    nameEmailReq: "Name and email are required.",
    provisioning: "Provisioning account...",
    signupFail: "Signup failed",
    enterWh: "Enter whsec_... signing secret",
    whBound: "Stripe webhook secret bound",
    prodNameReq: "Product name is required",
    prodCreated: "Product created: ",
    buyerEmailReq: "Customer email is required",
    minted: "License key minted!",
    statusUpdated: "License status updated",
    deviceDeact: "Device deactivated",
    errPrefix: "Error: ",
    confirmRevoke: "Revoke license key {key}? Active devices will lose access on next validation.",
  },
};

const keysZh: KeysConsoleCopy = {
  meta: { title: "通用授权生产控制台 — keys.aiptv.io" },
  nav: {
    brand: "通用授权生产控制台",
    keys: "授权控制台",
    agents: "智能体控制台",
    machub: "机群控制台",
    hub: "总览",
    refresh: "刷新",
    signOut: "退出登录",
  },
  auth: {
    h1: "通用授权生产控制台登录",
    descHtml: "使用三端通用的 <code>uli_live_...</code> API 密钥登录，管理软件产品、签发与吊销许可证、查看激活设备并绑定 Stripe 支付回调。",
    keyPh: "uli_live_...",
    loginBtn: "登录控制台",
    localHint: "密钥仅保存在您本地浏览器中。",
    backLanding: "返回官网首页",
    trialTitle: "创始前 100 名 — 无限免费试用（免信用卡）",
    trialSub: "前 100 名客户全站三大服务无限免费试用；100 名满额后提供标准免费试用及 PRO / Enterprise 两个付费等级。",
    namePh: "您的姓名或公司名",
    emailPh: "you@company.com",
    trialBtn: "抢占免费试用",
  },
  quota: { upgradePro: "升级专业版 PRO →", upgradeEnt: "升级旗舰版 Enterprise →" },
  kpi: {
    products: "软件产品",
    licenses: "有效许可证",
    devices: "已激活设备",
    providers: "已绑定支付商",
  },
  reveal: {
    title: "密钥已签发 — 请立即复制妥善保存",
    dismiss: "收起",
    copyKey: "复制密钥",
  },
  infra: {
    title: "Ed25519 离线验签与 Stripe 支付回调",
    tenantLabel: "租户 ID",
    planLabel: "当前套餐",
    copyTenant: "复制 ID",
    pubKeyLabel: "Ed25519 公钥（内置到桌面端或 CLI 客户端做离线验签）：",
    copyPubKey: "复制公钥",
    webhookLabel: "您的 Stripe Webhook 回调地址：",
    copyWebhook: "复制地址",
    whPlaceholder: "输入 whsec_... 签名密钥",
    bindBtn: "绑定 Stripe 密钥",
    providersBound: "已接入通道：",
    noProvider: "暂未绑定支付回调密钥。",
  },
  mint: {
    title: "签发正式许可证密钥",
    productLabel: "所属软件产品",
    emailLabel: "买家邮箱",
    emailPh: "buyer@company.com",
    seatsLabel: "最大设备席位数",
    daysLabel: "有效天数（0 = 永久）",
    emailBuyer: "同时发邮件交付给买家",
    issueBtn: "立即签发许可证",
    createProdTitle: "+ 新建软件产品",
    prodNameLabel: "产品名称",
    prodNamePh: "例如 Desktop Pro",
    prodSeatsLabel: "默认席位",
    prodDaysLabel: "默认天数",
    addProdBtn: "添加产品",
  },
  tabs: {
    licenses: "已签发许可证",
    activations: "设备激活记录",
    products: "软件产品",
    deliveries: "邮件 / TG 交付日志",
  },
  searchPh: "按授权码、买家邮箱或设备 UUID 搜索...",
  allStatus: "全部状态",
  statusActive: "有效",
  statusRevoked: "已吊销",
  js: {
    copied: "已复制到剪贴板",
    copiedTenant: "租户 ID 已复制",
    copiedPub: "Ed25519 公钥已复制",
    copiedWh: "Webhook 地址已复制",
    copiedKey: "密钥已复制",
    lifetime: "永久有效",
    keyReq: "请输入 API 密钥。",
    authFail: "登录失败",
    invalidKey: "API 密钥无效",
    foundingSpots: "创始前 100 名无限免费试用（剩余 {rem} / {cap} 席）",
    trialFullTitle: "免费有限试用（创始 100 席已满）",
    trialFullSub: "免信用卡开通：含 25 个许可证、5 个 AI 智能体及 MacHub 免费控制 10 台 Mac mini。",
    quotaUnlimited: "{label} — 全部三端服务不限额度",
    quotaLimited: "{label} — 许可证：{lu}/{ll} · 产品：{pu}/{pl} · MacHub 节点：{nu}/{nl}",
    autoProd: "自动 / 默认产品",
    seatsSuffix: "席位",
    noLicenses: "暂未签发任何许可证。",
    noActivations: "暂无设备激活记录。",
    noProducts: "暂未创建软件产品。",
    noDeliveries: "暂无邮件或 Telegram 交付日志。",
    seatsLabel: "席位",
    sourceLabel: "来源",
    expiresLabel: "到期",
    copyKeyBtn: "复制密钥",
    revokeBtn: "吊销",
    restoreBtn: "恢复",
    deactivateBtn: "远程解绑设备",
    uuidLabel: "设备 UUID",
    ipLabel: "IP",
    appLabel: "版本",
    daysLabel: "有效期",
    daysUnit: "天",
    nameEmailReq: "请填写姓名和邮箱。",
    provisioning: "正在开通账号...",
    signupFail: "开通失败",
    enterWh: "请输入 whsec_... 签名密钥",
    whBound: "Stripe 回调密钥绑定成功",
    prodNameReq: "请填写产品名称",
    prodCreated: "产品已创建：",
    buyerEmailReq: "请填写买家邮箱",
    minted: "许可证签发成功！",
    statusUpdated: "许可证状态已更新",
    deviceDeact: "设备已解绑",
    errPrefix: "操作失败：",
    confirmRevoke: "确认吊销许可证 {key} 吗？已激活设备将在下次校验时失效。",
  },
};

const agentsEn: AgentsConsoleCopy = {
  meta: { title: "Agent Commerce Console — agents.aiptv.io" },
  nav: {
    brand: "Agent Commerce Console",
    keys: "Keys Console",
    agents: "Agents Console",
    machub: "MacHub Console",
    hub: "Hub",
    refresh: "Refresh",
    signOut: "Sign Out",
  },
  auth: {
    h1: "Agent Commerce Console Login",
    descHtml: "Sign in with your unified AIPTV.io <code>uli_live_...</code> API key to issue AI Agent wallets, enforce spending & call guardrails, top up balances, trigger kill switches, and inspect metering logs.",
    keyPh: "uli_live_...",
    loginBtn: "Connect Console",
    localHint: "Stored locally in your browser only.",
    backLanding: "Back to Landing",
    trialTitle: "FOUNDING 100 — UNLIMITED FREE TRIAL (NO CREDIT CARD)",
    trialSub: "First 100 customers unlock unlimited free trial across Keys, Agents & MacHub. Paid tiers (Pro & Enterprise) apply after 100 seats fill.",
    namePh: "Your name or company",
    emailPh: "you@company.com",
    trialBtn: "Claim Free Trial",
  },
  quota: { upgradePro: "Upgrade Pro →", upgradeEnt: "Upgrade Enterprise →" },
  kpi: {
    total: "Total AI Agents",
    active: "Active Agents",
    calls: "Metered Calls",
    spend: "Total Spend",
  },
  reveal: {
    title: "Agent Token Issued — Copy & Save Securely (Shown Once)",
    dismiss: "Dismiss",
    copyToken: "Copy Token",
  },
  create: {
    title: "Issue Scoped AI Agent Credential",
    nameLabel: "Agent Name",
    namePh: "e.g. research-bot-01",
    scopesLabel: "Allowed Scopes (comma-separated)",
    scopesPh: "pdf:parse, search:*",
    callsLabel: "Call Limit",
    budgetLabel: "Spending Cap (cents)",
    protocolLabel: "Settlement Protocol",
    issueBtn: "Issue Agent Token",
  },
  tabs: {
    agents: "AI Agent Wallets & Guardrails",
    logs: "Authorization & Metering Audit Log",
  },
  agentSearchPh: "Search by agent name, ID, or scope...",
  logSearchPh: "Search by agent, scope, or request_id...",
  allStatus: "All Status",
  statusActive: "Active",
  statusRevoked: "Revoked",
  allDecisions: "All Decisions",
  decAllowed: "Allowed",
  decDenied: "Blocked (402/403)",
  js: {
    copied: "Copied to clipboard",
    copiedToken: "Token copied",
    keyReq: "API key is required.",
    authFail: "Auth failed",
    invalidKey: "Invalid API key",
    foundingSpots: "FOUNDING 100 — UNLIMITED FREE TRIAL ({rem} / {cap} SPOTS LEFT)",
    trialFullTitle: "FREE LIMITED TRIAL (100 FOUNDING SPOTS CLAIMED)",
    trialFullSub: "Start free with up to 5 AI Agents, 25 License Keys, and 10 Mac mini nodes on MacHub.",
    quotaUnlimited: "{label} — Unlimited AI Agents, Licenses & MacHub Nodes",
    quotaLimited: "{label} — AI Agents: {au}/{al} · Licenses: {lu}/{ll} · MacHub Nodes: {nu}/{nl}",
    noAgents: "No AI agent credentials issued yet.",
    noLogs: "No authorization logs recorded yet.",
    scopesLabel: "Scopes",
    callsLabel: "Calls",
    budgetLabel: "Budget",
    unlimited: "Unlimited",
    topupBtn: "+ Top Up ($10 / +500 calls)",
    revokeBtn: "Kill Switch (Revoke)",
    reactivateBtn: "Reactivate",
    copyCurlBtn: "Copy Auth cURL",
    costLabel: "Cost",
    unitsLabel: "Units",
    reqLabel: "Request",
    agentLabel: "Agent",
    nameEmailReq: "Name and email are required.",
    provisioning: "Provisioning account...",
    signupFail: "Signup failed",
    agentNameReq: "Agent name is required",
    issued: "AI Agent credential issued!",
    toppedUp: "Added $10.00 + 500 calls",
    revoked: "Agent revoked via Kill Switch",
    reactivated: "Agent reactivated",
    confirmKill: "Trigger Kill Switch for agent {name} ({id})?\nAll subsequent tool calls will be blocked with HTTP 403.",
    errPrefix: "Error: ",
    decAllowed: "ALLOWED",
    decDeniedLimit: "402 CAP EXCEEDED",
    decDeniedScope: "403 SCOPE DENIED",
  },
};

const agentsZh: AgentsConsoleCopy = {
  meta: { title: "智能体商业控制台 — agents.aiptv.io" },
  nav: {
    brand: "智能体商业控制台",
    keys: "授权控制台",
    agents: "智能体控制台",
    machub: "机群控制台",
    hub: "总览",
    refresh: "刷新",
    signOut: "退出登录",
  },
  auth: {
    h1: "智能体商业控制台登录",
    descHtml: "使用三端通用的 <code>uli_live_...</code> API 密钥登录，签发受控 AI 智能体凭证、配置美分级消费护栏、一键充值或急停熔断，并实时审计每次调用计量。",
    keyPh: "uli_live_...",
    loginBtn: "登录控制台",
    localHint: "密钥仅保存在您本地浏览器中。",
    backLanding: "返回官网首页",
    trialTitle: "创始前 100 名 — 无限免费试用（免信用卡）",
    trialSub: "前 100 名客户全站三大服务无限免费试用；100 名满额后提供标准免费试用及 PRO / Enterprise 两个付费等级。",
    namePh: "您的姓名或公司名",
    emailPh: "you@company.com",
    trialBtn: "抢占免费试用",
  },
  quota: { upgradePro: "升级专业版 PRO →", upgradeEnt: "升级旗舰版 Enterprise →" },
  kpi: {
    total: "智能体总数",
    active: "运行中智能体",
    calls: "已计量调用",
    spend: "累计消费金额",
  },
  reveal: {
    title: "智能体令牌已签发 — 仅展示一次，请立即复制保存",
    dismiss: "收起",
    copyToken: "复制令牌",
  },
  create: {
    title: "签发受控 AI 智能体凭证",
    nameLabel: "智能体名称",
    namePh: "例如 research-bot-01",
    scopesLabel: "允许作用域（逗号分隔）",
    scopesPh: "pdf:parse, search:*",
    callsLabel: "调用次数上限",
    budgetLabel: "消费预算上限（美分）",
    protocolLabel: "结算协议",
    issueBtn: "签发智能体令牌",
  },
  tabs: {
    agents: "AI 智能体钱包与消费护栏",
    logs: "实时鉴权与用量计量审计日志",
  },
  agentSearchPh: "按智能体名称、ID 或作用域搜索...",
  logSearchPh: "按智能体、作用域或 request_id 搜索...",
  allStatus: "全部状态",
  statusActive: "运行中",
  statusRevoked: "已熔断",
  allDecisions: "全部决策",
  decAllowed: "已放行",
  decDenied: "已拦截（402/403）",
  js: {
    copied: "已复制到剪贴板",
    copiedToken: "令牌已复制",
    keyReq: "请输入 API 密钥。",
    authFail: "登录失败",
    invalidKey: "API 密钥无效",
    foundingSpots: "创始前 100 名无限免费试用（剩余 {rem} / {cap} 席）",
    trialFullTitle: "免费有限试用（创始 100 席已满）",
    trialFullSub: "免信用卡开通：含 5 个 AI 智能体、25 个许可证及 MacHub 免费控制 10 台 Mac mini。",
    quotaUnlimited: "{label} — 全部三端服务不限额度",
    quotaLimited: "{label} — 智能体：{au}/{al} · 许可证：{lu}/{ll} · MacHub 节点：{nu}/{nl}",
    noAgents: "暂未签发任何 AI 智能体凭证。",
    noLogs: "暂无鉴权与计量审计日志。",
    scopesLabel: "作用域",
    callsLabel: "已用次数",
    budgetLabel: "已用预算",
    unlimited: "不限",
    topupBtn: "+ 充值（$10 / +500 次）",
    revokeBtn: "一键熔断（吊销）",
    reactivateBtn: "恢复启用",
    copyCurlBtn: "复制鉴权 cURL",
    costLabel: "扣费",
    unitsLabel: "计量单位",
    reqLabel: "请求 ID",
    agentLabel: "智能体",
    nameEmailReq: "请填写姓名和邮箱。",
    provisioning: "正在开通账号...",
    signupFail: "开通失败",
    agentNameReq: "请填写智能体名称",
    issued: "AI 智能体凭证签发成功！",
    toppedUp: "已充值 $10.00 + 500 次调用",
    revoked: "已触发一键熔断并吊销凭证",
    reactivated: "已恢复启用智能体",
    confirmKill: "确认对智能体 {name}（{id}）触发急停熔断吗？\n后续所有工具调用将被 HTTP 403 立即拦截。",
    errPrefix: "操作失败：",
    decAllowed: "已放行",
    decDeniedLimit: "402 超额拦截",
    decDeniedScope: "403 越权拦截",
  },
};

export const KEYS_CONSOLE_COPY: Record<Lang, KeysConsoleCopy> = { en: keysEn, zh: keysZh };
export const AGENTS_CONSOLE_COPY: Record<Lang, AgentsConsoleCopy> = { en: agentsEn, zh: agentsZh };
