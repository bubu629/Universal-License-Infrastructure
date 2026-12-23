import type { Lang } from "../i18n_ssr";

export interface MacHubConsoleCopy {
  meta: { titleAiptv: string; titlePlatform: string };
  nav: {
    brand: string;
    keys: string;
    agents: string;
    machub: string;
    mainSite: string;
    autoRefresh: string;
    refresh: string;
    signOut: string;
    landing: string;
  };
  auth: {
    h1: string;
    descHtml: string;
    keyPh: string;
    loginBtn: string;
    localHint: string;
    sandboxBtn: string;
    trialTitle: string;
    trialSubAiptv: string;
    trialSubPlatform: string;
    namePh: string;
    emailPh: string;
    trialBtn: string;
  };
  quota: { upgradePro: string; upgradeEnt: string };
  kpi: { clusters: string; ctrlOnline: string; workers: string; leases: string };
  reveal: { title: string; dismiss: string; copyCmd: string };
  sidebar: {
    title: string;
    newClusterTitle: string;
    nameLabel: string;
    namePh: string;
    regionLabel: string;
    regionPh: string;
    createBtn: string;
  };
  boot: {
    title: string;
    desc: string;
    labelPh: string;
    installCtrl: string;
    installWrk: string;
    copyInstall: string;
    copyUninstall: string;
    hide: string;
    stepsHtml: string;
  };
  workers: {
    title: string;
    addBtn: string;
    formTitle: string;
    hostLabel: string;
    hostPh: string;
    chipLabel: string;
    chipPh: string;
    ramLabel: string;
    diskLabel: string;
    ipLabel: string;
    ipPh: string;
    submitBtn: string;
    empty: string;
  };
  leases: { title: string; empty: string };
  cmds: { title: string; empty: string };
  js: Record<string, string>;
}

const en: MacHubConsoleCopy = {
  meta: {
    titleAiptv: "MacHub Operator Console — machub.aiptv.io",
    titlePlatform: "MacHub Operator Console — platform.machub.co",
  },
  nav: {
    brand: "MacHub Operator Console",
    keys: "Keys Console",
    agents: "Agents Console",
    machub: "MacHub Console",
    mainSite: "machub.co Main",
    autoRefresh: "Auto 15s",
    refresh: "Refresh",
    signOut: "Sign Out",
    landing: "Landing",
  },
  auth: {
    h1: "Operator Console Login",
    descHtml: "Enter your <code>MACHUB_API_KEY</code> (<code>uli_live_...</code>) to manage Mac mini racks, monitor Control Host heartbeats, provision customer leases, and dispatch LAN ops commands.",
    keyPh: "uli_live_...",
    loginBtn: "Connect Console",
    localHint: "Key stays in your browser localStorage only.",
    sandboxBtn: "Preview with Sandbox Key",
    trialTitle: "FOUNDING 100 — UNLIMITED FREE TRIAL (NO CREDIT CARD)",
    trialSubAiptv: "First 100 customers unlock unlimited Mac mini nodes, Keys & Agents free. After 100 seats fill, free accounts include up to 10 Mac mini nodes.",
    trialSubPlatform: "First 100 operators unlock unlimited Mac mini nodes & racks free. After 100 seats fill, free accounts include up to 10 Mac mini nodes.",
    namePh: "Your name or studio",
    emailPh: "operator@company.com",
    trialBtn: "Claim Free Trial",
  },
  quota: { upgradePro: "Upgrade Pro →", upgradeEnt: "Upgrade Enterprise →" },
  kpi: {
    clusters: "Rack Clusters",
    ctrlOnline: "Control Hosts Online",
    workers: "Worker Mac minis",
    leases: "Active / Provisioning Leases",
  },
  reveal: {
    title: "Control Host / Key Ready — Copy & Save Now (Shown Once)",
    dismiss: "Dismiss",
    copyCmd: "Copy Command / Key",
  },
  sidebar: {
    title: "Your Rack Clusters",
    newClusterTitle: "+ New Rack Cluster",
    nameLabel: "Cluster Name",
    namePh: "e.g. rack-01",
    regionLabel: "Region",
    regionPh: "e.g. ca-east-sudbury",
    createBtn: "Create Cluster",
  },
  boot: {
    title: "⚡ 1-Click Mac mini Installer (Zero-Config Mode)",
    desc: "Auto-detects Apple Silicon (M1–M6 & future M-Series), RAM, disk & IP, disables sleep, installs launchd daemon & connects automatically.",
    labelPh: "Optional label (e.g. mac-01)",
    installCtrl: "⚡ Install Control Host",
    installWrk: "⚡ Install Worker Mac",
    copyInstall: "Copy Install Command",
    copyUninstall: "Copy Uninstall",
    hide: "Hide",
    stepsHtml: "<strong>3 Steps on your Mac mini:</strong> 1) Open <strong>Terminal</strong> → 2) Paste the command above &amp; enter your Mac password → 3) Enable <strong>Remote Login (SSH)</strong> &amp; <strong>Screen Sharing</strong> once in <em>System Settings → General → Sharing</em>. Token expires in 30 min (single-use).",
  },
  workers: {
    title: "Worker Mac mini Fleet",
    addBtn: "+ Manual Onboard",
    formTitle: "Manual Worker Mac mini Registration",
    hostLabel: "Hostname",
    hostPh: "e.g. mac-rack1-02",
    chipLabel: "Apple Silicon Chip",
    chipPh: "e.g. Apple M4 / M5",
    ramLabel: "RAM (GB)",
    diskLabel: "SSD (GB)",
    ipLabel: "LAN / Tailscale IP",
    ipPh: "e.g. 100.64.0.12",
    submitBtn: "Add Worker",
    empty: "No Worker Mac minis onboarded yet.",
  },
  leases: {
    title: "Customer Leases & Handoff",
    empty: "No leases yet. Provision an available Worker Mac mini above.",
  },
  cmds: {
    title: "Control Host Command Queue & Audit Results",
    empty: "No Control Host commands dispatched yet.",
  },
  js: {
    copied: "Copied to clipboard",
    copyFail: "Copy failed — please select text manually",
    cmdCopied: "1-Click install command generated & copied",
    uninstCopied: "Uninstall command copied",
    portalCopied: "Customer Portal link copied",
    handoffCopied: "Customer handoff package copied",
    selectClusterFirst: "Create or select a rack cluster on the left first.",
    bootReady: "Ready ({role}) — paste in Mac mini Terminal; auto-detecting online status every 5s...",
    bootOnline: "Online! New {role} Mac mini connected to cluster.",
    bootOnlineToast: "Mac mini enrolled and online!",
    bootHintNoCluster: "Select or create a rack cluster on the left to unlock 1-Click Install.",
    bootHintNeedCtrl: "Step 1: Install your Control Host Mac mini first (Worker onboarding unlocks automatically after binding).",
    bootHintReady: "Control Host bound — you can install Worker Mac minis or re-enroll the Control Host.",
    never: "never",
    sAgo: "{n}s ago",
    mAgo: "{n}m ago",
    hAgo: "{n}h ago",
    keyReq: "Please enter an API key.",
    authFail: "Authentication failed",
    invalidKey: "Invalid API key",
    sandboxConnected: "Connected with Sandbox Operator key",
    loadClustersFail: "Failed to load clusters: ",
    noClusters: "No rack clusters yet. Create your first cluster below.",
    statusOnline: "ONLINE",
    statusOffline: "OFFLINE",
    statusNeedsCtrl: "NEEDS CTRL",
    workersUnit: "workers",
    leasesUnit: "leases",
    clsTitleEmpty: "Select or create a rack cluster",
    clsDescEmpty: "Choose a cluster on the left to inspect its Control Host and Worker fleet.",
    badgeCtrlOnline: "CONTROL ONLINE",
    badgeCtrlOffline: "CONTROL OFFLINE (423 LOCKED)",
    badgePendingCtrl: "PENDING CONTROL HOST",
    ctrlLockBanner: "Worker onboarding is locked (HTTP 412) until you bind one dedicated Control Host Mac mini inside your rack or LAN. Use the 1-Click Installer below, or register manually:",
    hostnamePh: "Hostname (e.g. mac-ctrl-01)",
    chipPh: "Chip (e.g. Apple M4)",
    ramPh: "RAM GB",
    ipPh: "Tailscale / LAN IP",
    bindCtrlBtn: "Bind Control Mac mini",
    hardwareLabel: "Hardware",
    loadLabel: "Load (1m)",
    heartbeatLabel: "Last Heartbeat",
    notSet: "not set",
    noWorkers: "No Worker Mac minis onboarded yet. Use the 1-Click Installer above or click Manual Onboard.",
    badgeLeased: "LEASED: ",
    badgeAvailable: "AVAILABLE",
    renterLabel: "Renter",
    lanIpLabel: "LAN / Tailscale IP",
    unset: "unset",
    btnLease: "Provision Lease",
    btnRotateVnc: "Rotate VNC",
    btnTelemetry: "Telemetry",
    btnResetSession: "Reset Session",
    btnReboot: "Reboot",
    btnRemove: "Remove",
    noLeases: "No leases yet. Provision a Worker Mac mini above to dispatch credentials via your Control Host.",
    planLabel: "Plan",
    expiresLabel: "Expires",
    userLabel: "User",
    endpointLabel: "Endpoint",
    awaitingAck: "awaiting Control Host ACK",
    credsReady: "Credentials Ready",
    btnOpenPortal: "Open Customer Portal",
    btnCopyPortal: "Copy Portal Link",
    btnCopyHandoff: "Copy Handoff",
    btnReclaim: "Reclaim & Wipe",
    noCmds: "No Control Host commands dispatched yet.",
    targetLabel: "Target",
    createdLabel: "Created",
    completedLabel: "Completed",
    enterClusterName: "Enter a cluster name",
    clusterCreated: "Rack cluster created: ",
    hostnameReq: "Hostname is required",
    ctrlBound: "Control Mac mini bound! Run the install command on it.",
    wrkHostnameReq: "Worker hostname is required",
    wrkOnboarded: "Worker onboarded: ",
    confirmRemove: "Remove node {host} ({id}) from this rack?",
    removed: "Removed ",
    promptEmail: "Customer email for {host}:",
    promptDays: "Lease duration in days:",
    leaseQueuedPortal: "Lease queued ({id}) & Customer Portal URL copied!",
    leaseQueued: "Lease queued ({id}). Control Host will pick it up within 30s.",
    blockedPrefix: "Blocked (",
    confirmReclaim: "Reclaim lease {id} and dispatch wipe/disconnect to Control Host?",
    reclaimQueued: "Reclaim queued for ",
    confirmCmd: "Dispatch {action} to {id} via Control Host?",
    cmdQueued: "Queued {action} ({id})",
    leaseNotFound: "Lease not found",
    foundingSpots: "FOUNDING 100 — UNLIMITED FREE TRIAL ({rem} / {cap} SPOTS LEFT)",
    trialFullTitle: "FREE LIMITED TRIAL — UP TO 10 MAC MINIS FREE",
    trialFullSub: "All 100 Founding unlimited spots claimed. Start free with up to 10 Mac mini nodes, then upgrade to Pro (30 nodes) or Enterprise (Unlimited).",
    quotaUnlimited: "{label} — Unlimited Mac mini Nodes & Clusters",
    quotaLimited: "{label} — Mac mini Nodes: {nu}/{nl} · Clusters: {cu}/{cl}",
    nameEmailReq: "Name and email are required.",
    creatingAcc: "Creating your MacHub account...",
    signupFail: "Signup failed",
    claimedSeat: "Claimed Founding Seat #{seat}!",
    trialReady: "Free Trial ready (up to 10 Mac minis)!",
    errPrefix: "Error: ",
  },
};

const zh: MacHubConsoleCopy = {
  meta: {
    titleAiptv: "MacHub 运营控制台 — machub.aiptv.io",
    titlePlatform: "MacHub 运营控制台 — platform.machub.co",
  },
  nav: {
    brand: "MacHub 运营控制台",
    keys: "授权控制台",
    agents: "智能体控制台",
    machub: "机群控制台",
    mainSite: "MacHub 主网",
    autoRefresh: "每 15 秒自动刷新",
    refresh: "刷新",
    signOut: "退出登录",
    landing: "产品官网",
  },
  auth: {
    h1: "机群运营控制台登录",
    descHtml: "输入您的 <code>MACHUB_API_KEY</code>（<code>uli_live_...</code>）登录，统一管理 Mac mini 机柜集群、监控控制主机心跳、开通客户租约并下发局域网运维指令。",
    keyPh: "uli_live_...",
    loginBtn: "登录控制台",
    localHint: "密钥仅保存在您本地浏览器中。",
    sandboxBtn: "免密体验沙盒机柜",
    trialTitle: "创始前 100 名 — 无限免费试用（免信用卡）",
    trialSubAiptv: "前 100 名客户全站不限额度免费试用（含 Mac mini 机群、授权与智能体）；100 席满额后免费版仍支持控制最多 10 台 Mac mini。",
    trialSubPlatform: "前 100 名服务商不限机柜与节点免费试用；100 席满额后免费版仍支持控制最多 10 台 Mac mini。",
    namePh: "您的姓名或机房名称",
    emailPh: "operator@company.com",
    trialBtn: "抢占免费试用",
  },
  quota: { upgradePro: "升级专业版 PRO →", upgradeEnt: "升级旗舰版 Enterprise →" },
  kpi: {
    clusters: "机柜集群",
    ctrlOnline: "在线控制主机",
    workers: "工作节点 Mac mini",
    leases: "活跃 / 开通中租约",
  },
  reveal: {
    title: "安装指令 / 密钥已生成 — 仅展示一次，请立即复制保存",
    dismiss: "收起",
    copyCmd: "复制命令 / 密钥",
  },
  sidebar: {
    title: "您的机柜集群",
    newClusterTitle: "+ 新建机柜集群",
    nameLabel: "机柜名称",
    namePh: "例如 rack-01",
    regionLabel: "所在区域",
    regionPh: "例如 ca-east-sudbury",
    createBtn: "创建机柜",
  },
  boot: {
    title: "⚡ Mac mini 一键傻瓜装机（零配置模式）",
    desc: "自动识别全系 Apple Silicon（M1–M6 及后续 M 系列）、内存、硬盘与 IP，自动关闭休眠、安装开机自启守护进程并自动上线。",
    labelPh: "可选备注名（如 mac-01）",
    installCtrl: "⚡ 安装控制主机",
    installWrk: "⚡ 安装工作机",
    copyInstall: "复制装机命令",
    copyUninstall: "复制卸载命令",
    hide: "收起",
    stepsHtml: "<strong>Mac mini 3 步接入：</strong>1）打开<strong>终端（Terminal）</strong>→ 2）粘贴上方命令并输入开机密码 → 3）在<em>系统设置 → 通用 → 共享</em>中开启一次<strong>远程登录 (SSH)</strong> 与<strong>屏幕共享</strong>。口令 30 分钟内单次有效。",
  },
  workers: {
    title: "工作节点 Mac mini 列表",
    addBtn: "+ 手动纳管",
    formTitle: "手动登记工作节点 Mac mini",
    hostLabel: "主机名",
    hostPh: "例如 mac-rack1-02",
    chipLabel: "Apple Silicon 芯片",
    chipPh: "例如 Apple M4 / M5",
    ramLabel: "内存 (GB)",
    diskLabel: "硬盘 (GB)",
    ipLabel: "局域网 / Tailscale IP",
    ipPh: "例如 100.64.0.12",
    submitBtn: "添加工作机",
    empty: "暂未纳管任何工作节点 Mac mini。",
  },
  leases: {
    title: "客户租约与交付凭证",
    empty: "暂无租约。点击上方空闲工作机的「分配租约」即可下发开通。",
  },
  cmds: {
    title: "控制主机指令队列与回执审计",
    empty: "暂无已下发的控制指令。",
  },
  js: {
    copied: "已复制到剪贴板",
    copyFail: "复制失败，请手动选中复制",
    cmdCopied: "一键装机命令已生成并复制",
    uninstCopied: "卸载命令已复制",
    portalCopied: "客户自助交付页链接已复制",
    handoffCopied: "客户交付包已复制",
    selectClusterFirst: "请先在左侧选择或创建一个机柜集群。",
    bootReady: "已就绪（{role}）— 请粘贴到 Mac mini 终端；每 5 秒自动检测上线状态...",
    bootOnline: "已上线！新的 {role} Mac mini 已成功接入机柜。",
    bootOnlineToast: "Mac mini 已自动纳管并上线！",
    bootHintNoCluster: "请先在左侧新建或选择一个机柜，即可解锁一键装机命令。",
    bootHintNeedCtrl: "第 1 步：请先安装 1 台「控制主机」，绑定后自动解锁「安装工作机」。",
    bootHintReady: "控制主机已绑定 — 现在可以随时批量安装工作机或重装控制主机。",
    never: "从未",
    sAgo: "{n} 秒前",
    mAgo: "{n} 分钟前",
    hAgo: "{n} 小时前",
    keyReq: "请输入 API 密钥。",
    authFail: "登录鉴权失败",
    invalidKey: "API 密钥无效",
    sandboxConnected: "已接入演示沙盒机柜",
    loadClustersFail: "加载机柜列表失败：",
    noClusters: "暂无机柜集群，请在下方创建第一个机柜。",
    statusOnline: "在线",
    statusOffline: "离线",
    statusNeedsCtrl: "待绑主控",
    workersUnit: "台工作机",
    leasesUnit: "个租约",
    clsTitleEmpty: "请选择或创建一个机柜集群",
    clsDescEmpty: "在左侧选择一个机柜，即可查看控制主机心跳与工作节点池。",
    badgeCtrlOnline: "主控在线",
    badgeCtrlOffline: "主控离线（423 已锁单）",
    badgePendingCtrl: "待绑定控制主机",
    ctrlLockBanner: "在绑定 1 台局域网/机柜内的专属控制主机 Mac mini 之前，系统会强制拦截工作机纳管（HTTP 412）。推荐直接使用下方「一键装机」，或手动登记：",
    hostnamePh: "主机名（如 mac-ctrl-01）",
    chipPh: "芯片（如 Apple M4）",
    ramPh: "内存 GB",
    ipPh: "Tailscale / 局域网 IP",
    bindCtrlBtn: "绑定控制主机",
    hardwareLabel: "硬件规格",
    loadLabel: "1 分钟负载",
    heartbeatLabel: "最近心跳",
    notSet: "未填写",
    noWorkers: "暂未纳管任何工作机。可使用上方「一键安装工作机」，或点击右上角「手动纳管」。",
    badgeLeased: "已租用：",
    badgeAvailable: "空闲可租",
    renterLabel: "租户邮箱",
    lanIpLabel: "局域网 / Tailscale IP",
    unset: "未填写",
    btnLease: "分配租约",
    btnRotateVnc: "轮换 VNC 密码",
    btnTelemetry: "采集硬件指标",
    btnResetSession: "重置用户会话",
    btnReboot: "重启机器",
    btnRemove: "移除节点",
    noLeases: "暂无客户租约。点击上方空闲工作机的「分配租约」，控制主机将自动开通并生成交付门户。",
    planLabel: "套餐",
    expiresLabel: "到期",
    userLabel: "系统账号",
    endpointLabel: "连接地址",
    awaitingAck: "等待控制主机回执",
    credsReady: "凭证已就绪",
    btnOpenPortal: "打开客户交付页",
    btnCopyPortal: "复制交付链接",
    btnCopyHandoff: "复制交付文本",
    btnReclaim: "回收并清理",
    noCmds: "暂无控制主机指令记录。",
    targetLabel: "目标节点",
    createdLabel: "下发于",
    completedLabel: "完成于",
    enterClusterName: "请输入机柜名称",
    clusterCreated: "机柜创建成功：",
    hostnameReq: "请填写主机名",
    ctrlBound: "控制主机已绑定！请在其终端运行上方安装命令。",
    wrkHostnameReq: "请填写工作机主机名",
    wrkOnboarded: "工作机已纳管：",
    confirmRemove: "确认从当前机柜移除节点 {host}（{id}）吗？",
    removed: "已移除节点 ",
    promptEmail: "请输入 {host} 的客户邮箱：",
    promptDays: "租期天数：",
    leaseQueuedPortal: "租约已入队（{id}），客户交付页链接已复制！",
    leaseQueued: "租约已入队（{id}），控制主机将在 30 秒内自动拉取开通。",
    blockedPrefix: "已拦截（",
    confirmReclaim: "确认回收租约 {id} 并向控制主机下发清理断开指令吗？",
    reclaimQueued: "已下发回收指令：",
    confirmCmd: "确认通过控制主机向 {id} 下发 {action} 指令吗？",
    cmdQueued: "指令 {action} 已入队（{id}）",
    leaseNotFound: "未找到对应租约",
    foundingSpots: "创始前 100 名无限免费试用（剩余 {rem} / {cap} 席）",
    trialFullTitle: "免费有限试用 — 免费控制最多 10 台 Mac mini",
    trialFullSub: "创始 100 席已满。免信用卡即可免费控制最多 10 台 Mac mini，随时可升级 PRO（30 台）或 Enterprise（无限）。",
    quotaUnlimited: "{label} — Mac mini 节点与机柜集群不限额度",
    quotaLimited: "{label} — Mac mini 节点：{nu}/{nl} · 机柜集群：{cu}/{cl}",
    nameEmailReq: "请填写姓名和邮箱。",
    creatingAcc: "正在创建您的 MacHub 账号...",
    signupFail: "开通失败",
    claimedSeat: "已成功抢占创始第 #{seat} 席！",
    trialReady: "免费试用已开通（最多支持 10 台 Mac mini）！",
    errPrefix: "操作失败：",
  },
};

export const MACHUB_CONSOLE_COPY: Record<Lang, MacHubConsoleCopy> = { en, zh };
