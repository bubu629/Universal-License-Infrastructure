import type { Lang } from "../i18n_ssr";

export interface AdminCopy {
  meta: { title: string };
  nav: {
    brand: string;
    keys: string;
    agents: string;
    machub: string;
    hub: string;
    refresh: string;
    signOut: string;
  };
  auth: {
    h1: string;
    descHtml: string;
    placeholder: string;
    btn: string;
  };
  kpi: {
    founding: string;
    paid: string;
    paidSub: string;
    tenants: string;
    feedback: string;
    feedbackClear: string;
    feedbackOpen: string;
  };
  reveal: {
    title: string;
    dismiss: string;
    copyKey: string;
  };
  provision: {
    title: string;
    namePh: string;
    emailPh: string;
    rackPh: string;
    btn: string;
    plans: ReadonlyArray<readonly [string, string]>;
  };
  feedback: {
    title: string;
    onlyOpen: string;
    showAll: string;
    emptyOpen: string;
    viewArchived: string;
    emptyAll: string;
  };
  tabs: {
    tenants: string;
    deliveries: string;
    waitlist: string;
  };
  tenants: {
    searchPh: string;
    allPlans: string;
    hideSandbox: string;
    empty: string;
  };
  deliveries: {
    searchPh: string;
    paymentsTitle: string;
    logsTitle: string;
    emptyPayments: string;
    emptyLogs: string;
  };
  waitlist: {
    empty: string;
  };
  js: Record<string, string>;
}

const en: AdminCopy = {
  meta: { title: "AIPTV.io Platform Admin" },
  nav: {
    brand: "AIPTV.io Platform Admin",
    keys: "Keys Console",
    agents: "Agents Console",
    machub: "MacHub Console",
    hub: "Hub",
    refresh: "Refresh",
    signOut: "Sign Out",
  },
  auth: {
    h1: "Platform Admin Login",
    descHtml: "Enter your Cloudflare Worker <code>ADMIN_SECRET</code> to manage real customers, tiers, delivery logs, waitlist leads, and feedback tickets.",
    placeholder: "Enter ADMIN_SECRET...",
    btn: "Unlock Admin",
  },
  kpi: {
    founding: "Founding 100 Claimed",
    paid: "Real Paid (Pro / Ent)",
    paidSub: "Excl. sandbox & test",
    tenants: "Real Tenants",
    feedback: "Open Feedback",
    feedbackClear: "All clear",
    feedbackOpen: "Needs attention",
  },
  reveal: {
    title: "Production API Key Issued (Copy & Save Securely)",
    dismiss: "Dismiss",
    copyKey: "Copy API Key",
  },
  provision: {
    title: "One-Click Provision Customer (All 3 Services + Welcome Email)",
    namePh: "Company or customer name",
    emailPh: "founder@company.com",
    rackPh: "Optional MacHub rack name (e.g. rack-01)",
    btn: "Provision & Email Key",
    plans: [
      ["founding", "FOUNDING 100 (Unlimited Free)"],
      ["pro", "PRO (Paid Tier 1)"],
      ["enterprise", "ENTERPRISE (Paid Tier 2)"],
      ["free", "FREE (Limited Trial)"],
    ] as const,
  },
  feedback: {
    title: "Customer Feedback Tickets",
    onlyOpen: "Open Only",
    showAll: "All Tickets",
    emptyOpen: "No open feedback tickets.",
    viewArchived: "View Archived",
    emptyAll: "No feedback tickets yet.",
  },
  tabs: {
    tenants: "Tenants",
    deliveries: "Deliveries & Payments",
    waitlist: "Waitlist & Leads",
  },
  tenants: {
    searchPh: "Search by name, email, or tenant ID...",
    allPlans: "All Plans",
    hideSandbox: "Hide system sandbox & test accounts",
    empty: "No matching tenants.",
  },
  deliveries: {
    searchPh: "Filter by email, tenant ID, channel, or status...",
    paymentsTitle: "Recent Platform Stripe Events",
    logsTitle: "Email & Telegram Delivery Logs",
    emptyPayments: "No Stripe platform events recorded yet.",
    emptyLogs: "No delivery logs recorded yet.",
  },
  waitlist: {
    empty: "No waitlist signups yet.",
  },
  js: {
    secretReq: "ADMIN_SECRET is required.",
    unauth: "Unauthorized",
    copied: "Copied to clipboard",
    copiedKey: "API key copied",
    subHidden: "+{n} sandbox/test excluded",
    archivedSuffix: "{n} archived ticket(s)",
    statusOpen: "OPEN",
    statusResolved: "RESOLVED",
    contactLabel: "Contact",
    anon: "Anonymous",
    langLabel: "Lang",
    markResolved: "Mark Resolved",
    reopen: "Reopen",
    aiTriage: "AI Triage & Draft Reply",
    aiLoading: "Gemini AI analyzing ticket...",
    aiErr: "AI Error",
    tagSandbox: "SYSTEM SANDBOX",
    tagTest: "TEST",
    createdLabel: "Created",
    keysLabel: "Keys",
    agentsLabel: "Agents",
    nodesLabel: "Nodes",
    sandboxLocked: "Protected demo sandbox (plan & key locked)",
    savePlan: "Save Plan",
    rename: "Rename",
    rotateKey: "Rotate Key",
    inspectDetails: "Deliveries & Orders",
    hideDetails: "Hide Details",
    loadingDetails: "Loading tenant records...",
    detailsPayments: "Stripe Payment Events",
    detailsDeliveries: "Email / Telegram Delivery Logs",
    detailsLicenses: "Issued Licenses",
    noneFound: "None recorded.",
    fillForm: "Fill Provision Form",
    nameEmailReq: "Name and email are required.",
    provisioned: "Customer provisioned!",
    ticketUpdated: "Ticket status updated",
    planUpdated: "Plan updated to ",
    renamePrompt: "Enter new customer / company name:",
    renamed: "Tenant name updated",
    rotateConfirm: "Rotate API key for {name} ({id} / {email})?\nThe previous API key will stop working immediately and a new key will be emailed.",
    keyRotated: "API key rotated!",
    errPrefix: "Error: ",
    seatsLabel: "Seats",
    orderLabel: "Order",
    errorLabel: "Error",
  },
};

const zh: AdminCopy = {
  meta: { title: "AIPTV.io 平台总控后台" },
  nav: {
    brand: "AIPTV.io 平台总控后台",
    keys: "授权控制台",
    agents: "智能体控制台",
    machub: "机群控制台",
    hub: "总览",
    refresh: "刷新",
    signOut: "退出登录",
  },
  auth: {
    h1: "平台总控后台登录",
    descHtml: "输入 Cloudflare Worker 环境变量 <code>ADMIN_SECRET</code>，统一管理真实客户、套餐等级、交付与支付日志、候补名单及反馈工单。",
    placeholder: "输入 ADMIN_SECRET...",
    btn: "解锁总控后台",
  },
  kpi: {
    founding: "创始 100 名已领",
    paid: "真实付费客户（PRO / ENT）",
    paidSub: "已排除沙盒与测试账号",
    tenants: "真实租户总数",
    feedback: "待处理反馈",
    feedbackClear: "全部已处理",
    feedbackOpen: "有待跟进工单",
  },
  reveal: {
    title: "生产 API 密钥已生成（请立即复制妥善保存）",
    dismiss: "收起",
    copyKey: "复制 API 密钥",
  },
  provision: {
    title: "一键开通客户（三端通开 + 自动发欢迎邮件）",
    namePh: "公司名称或客户姓名",
    emailPh: "founder@company.com",
    rackPh: "可选 MacHub 机柜名（例如 rack-01）",
    btn: "开通并发送密钥",
    plans: [
      ["founding", "创始 100 名（无限免费试用）"],
      ["pro", "PRO 专业版（付费等级 1）"],
      ["enterprise", "Enterprise 旗舰版（付费等级 2）"],
      ["free", "FREE 免费版（有限额度）"],
    ] as const,
  },
  feedback: {
    title: "客户问题反馈工单",
    onlyOpen: "仅看未处理",
    showAll: "查看全部",
    emptyOpen: "暂无待处理反馈。",
    viewArchived: "查看已归档",
    emptyAll: "暂无客户反馈记录。",
  },
  tabs: {
    tenants: "租户列表",
    deliveries: "交付与支付日志",
    waitlist: "候补与入驻申请",
  },
  tenants: {
    searchPh: "按姓名、邮箱或租户 ID 搜索...",
    allPlans: "全部等级",
    hideSandbox: "隐藏系统沙盒与测试账号",
    empty: "没有符合条件的租户。",
  },
  deliveries: {
    searchPh: "按邮箱、租户 ID、渠道或状态筛选...",
    paymentsTitle: "平台 Stripe 支付事件流水",
    logsTitle: "邮件与 Telegram 交付日志",
    emptyPayments: "暂无平台 Stripe 支付流水记录。",
    emptyLogs: "暂无邮件或 Telegram 交付日志。",
  },
  waitlist: {
    empty: "暂无候补或入驻申请。",
  },
  js: {
    secretReq: "请输入 ADMIN_SECRET。",
    unauth: "鉴权失败",
    copied: "已复制到剪贴板",
    copiedKey: "API 密钥已复制",
    subHidden: "另有 {n} 个沙盒/测试账号已排除",
    archivedSuffix: "另有 {n} 条已归档工单",
    statusOpen: "待处理",
    statusResolved: "已处理",
    contactLabel: "联系方式",
    anon: "匿名",
    langLabel: "语言",
    markResolved: "标记已处理",
    reopen: "重新打开",
    aiTriage: "AI 智能诊断与草拟回复",
    aiLoading: "Gemini AI 正在分析工单并草拟回复...",
    aiErr: "AI 调用失败",
    tagSandbox: "系统沙盒",
    tagTest: "测试账号",
    createdLabel: "创建于",
    keysLabel: "授权",
    agentsLabel: "智能体",
    nodesLabel: "节点",
    sandboxLocked: "系统演示沙盒已锁定保护（禁止误改等级与密钥）",
    savePlan: "保存等级",
    rename: "修改名称",
    rotateKey: "轮换密钥",
    inspectDetails: "交付与订单详情",
    hideDetails: "收起详情",
    loadingDetails: "正在查询该租户交付与支付记录...",
    detailsPayments: "Stripe 支付记录",
    detailsDeliveries: "邮件 / Telegram 交付日志",
    detailsLicenses: "已签发许可证",
    noneFound: "暂无记录。",
    fillForm: "填入开通表单",
    nameEmailReq: "请填写名称和邮箱。",
    provisioned: "客户开通成功！",
    ticketUpdated: "工单状态已更新",
    planUpdated: "套餐已更新为 ",
    renamePrompt: "请输入新的客户/公司名称：",
    renamed: "租户名称已更新",
    rotateConfirm: "确认要为 {name}（{id} / {email}）轮换 API 密钥吗？\n旧密钥将立即失效，并自动发送新密钥邮件给客户。",
    keyRotated: "API 密钥已轮换！",
    errPrefix: "操作失败：",
    seatsLabel: "席位",
    orderLabel: "订单",
    errorLabel: "报错",
  },
};

export const ADMIN_COPY: Record<Lang, AdminCopy> = { en, zh };
