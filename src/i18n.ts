import { PORTAL_WIDGET_SNIPPET } from "./widget";

const DICT: Record<string, string> = {
  // === 全站通用导航与按钮 ===
  "Products": "产品矩阵",
  "Infrastructure": "基础设施",
  "Licensing API": "授权 API",
  "Hub": "总览",
  "Live Sandbox": "在线沙盒",
  "Live Rack": "在线机柜",
  "Architecture": "系统架构",
  "Migration": "平滑迁移",
  "Compare": "方案对比",
  "Pricing": "价格方案",
  "Agent Commerce": "智能体商业",
  "Free Sandbox": "免费沙盒",
  "Founding $99": "创始版 $99",
  "Founding Deal ($99)": "创始特惠 ($99)",
  "Operator Console": "运营控制台",
  "Operator Key": "申请密钥",
  "Landing": "产品官网",
  "Refresh": "刷新",
  "Sign Out": "退出登录",
  "Launch keys.aiptv.io →": "进入 keys.aiptv.io →",
  "Open keys.aiptv.io →": "打开 keys.aiptv.io →",
  "Open agents.aiptv.io →": "打开 agents.aiptv.io →",
  "Open machub.aiptv.io →": "打开 machub.aiptv.io →",
  "Request Beta Access": "申请内测资格",
  "Notify Me": "订阅通知",
  "Get Sandbox Key": "获取沙盒密钥",
  "Request Operator Key": "申请运营方密钥",
  "Request Free Key": "申请免费密钥",
  "Lock Founding $99 →": "锁定创始版 $99 →",
  "Talk to Engineering": "联系工程团队",
  "Submitting...": "提交中...",

  // === aiptv.io 总官网产品矩阵与表单 ===
  "NEXT RELEASE": "即将发布",
  "Next Release": "即将发布",
  "LIVE SANDBOX": "在线沙盒",
  "PRIVATE BETA": "定向内测",
  "Private Beta": "定向内测",
  "IN DEVELOPMENT": "研发中",
  "In Development": "研发中",
  "LIVE": "已上线",
  "Live": "已上线",
  "Agent Commerce Infrastructure": "AI 智能体商业基础设施",
  "agents.aiptv.io · Live Preview": "agents.aiptv.io · 在线预览",
  "Identity, authorization, spending limits, and real-time usage metering for autonomous AI Agents calling paid APIs — built to bridge Stripe, Coinbase, and x402 payment protocols without vendor lock-in.": "为调用付费 API 的自主 AI 智能体提供身份认证、权限控制、消费限额与实时计量——无缝打通 Stripe、Coinbase 与 x402 支付协议，告别厂商锁定。",
  "Agent Identity": "智能体身份",
  "Spending Guardrails": "消费护栏",
  "Usage Metering": "用量计量",
  "MacHub Fleet Control": "MacHub 机群控制面",
  "machub.aiptv.io · Multi-Mac mini Orchestration": "machub.aiptv.io · 多台 Mac mini 编排",
  "Edge control plane for Mac mini rental & hosting providers like machub.co — enforces a dedicated Control Host Mac mini to orchestrate worker fleets, lease provisioning, heartbeats, and recovery.": "面向 machub.co 等 Mac mini 租赁与托管服务商的边缘控制面——强制绑定一台专属控制主机 Mac mini，统一编排工作节点、租约开通、心跳巡检与自动恢复。",
  "Control Host Guard": "控制主机准入锁",
  "Lease Provisioning": "租约自动开通",
  "Zero Inbound Ports": "零入站端口暴露",
  "AI Search Visibility (GEO)": "AI 搜索可见度（GEO）",
  "geo.aiptv.io · Beta": "geo.aiptv.io · 内测版",
  "Multi-model brand citation intelligence across ChatGPT, Gemini, and Perplexity. Measure whether AI assistants recommend your SaaS or export brand over competitors with repeatable query benchmarks.": "覆盖 ChatGPT、Gemini 与 Perplexity 的多模型品牌引用监测。通过可复现的查询基准，量化 AI 助手是否优先推荐您的 SaaS 或出海品牌。",
  "Citation Audits": "引用审计",
  "Competitor Share": "竞品占比",
  "Cross-Border": "跨境出海",
  "Vertical Document-to-JSON API": "垂直文档转 JSON API",
  "data.aiptv.io · Roadmap": "data.aiptv.io · 路线图",
  "Stay Connected": "保持联系",
  "STAY CONNECTED": "保持联系",
  "Get early access to new tools & APIs": "抢先体验新工具与边缘 API",
  "Leave your email to receive sandbox credentials, beta invites, or discuss a custom integration.": "留下您的邮箱以获取沙盒凭据、内测邀请，或沟通定制化集成方案。",
  "Universal License (keys.aiptv.io)": "通用软件授权（keys.aiptv.io）",
  "Agent Commerce Infrastructure (agents.aiptv.io)": "AI 智能体商业基础设施（agents.aiptv.io）",
  "MacHub Fleet Control (machub.aiptv.io)": "MacHub 机群控制面（machub.aiptv.io）",
  "AI Search Visibility (GEO Beta)": "AI 搜索可见度（GEO 内测）",
  "Vertical Document Data API": "垂直文档数据 API",
  "All New Releases": "全部新产品发布",
  "you@company.com": "您的企业邮箱",

  // === keys.aiptv.io 常用模块 ===
  "$99 Done-For-You Migration + 2-Yr Bundle →": "$99 协助迁移 + 两年旗舰包 →",
  "Test Live Edge & Ed25519 Sandbox ↓": "体验边缘与 Ed25519 离线沙盒 ↓",
  "Cloudflare Edge (<50ms global)": "Cloudflare 全球边缘（<50ms）",
  "Local Browser Ed25519 Offline Verify": "浏览器本地 Ed25519 离线验签",
  "Auto Email + R2 + Telegram Delivery": "自动邮件 + R2 + Telegram 交付",
  "0% Revenue Cut": "0% 交易抽成",
  "Live Edge License & Ed25519 Offline Playground": "在线边缘授权与 Ed25519 离线验签沙盒",
  "(Real API Calls to keys.aiptv.io)": "（真实请求 keys.aiptv.io 线上接口）",
  "Reset 2-Seat Sandbox Key": "重置 2 席位沙盒密钥",
  "2. Activate Mac (Seat 1/2)": "2. 激活 Mac（席位 1/2）",
  "3. Activate Win (Seat 2/2)": "3. 激活 Win（席位 2/2）",
  "4. 3rd Device (403 Blocked)": "4. 第 3 台设备（403 拦截）",
  "5. Verify Offline in Browser (Ed25519)": "5. 浏览器本地离线验签（Ed25519）",
  "6. Deactivate Mac (Free Seat)": "6. 解绑 Mac（释放席位）",
  "ZERO-DOWNTIME MIGRATION": "零停机平滑迁移",

  // === machub.aiptv.io 官网与沙盒 ===
  "Control Host Required · Built for Mac mini Rental & Hosting Operators": "需绑定控制主机 · 专为 Mac mini 租赁与托管服务商打造",
  "Multi-Mac mini Fleet Orchestration for Rental Providers.": "面向租赁服务商的多台 Mac mini 机群编排平台。",
  "Purpose-built for providers like": "专为类似",
  ". Every cluster enforces": "的服务商打造。每个机群强制要求绑定",
  "one dedicated Mac mini Control Host": "一台专属控制主机（Control Host）Mac mini",
  "inside your rack or LAN to coordinate worker onboarding, lease provisioning, VNC/SSH rotation, heartbeats, and automated recovery.": "，部署在您的机柜或局域网内，统一协调工作节点纳管、租约开通、VNC/SSH 轮换、心跳巡检与自动恢复。",
  "$99 Founding Operator Bundle →": "$99 创始运营商礼包 →",
  "Test Live Rack Control ↓": "体验在线机柜控制 ↓",
  "Mandatory Control Mac mini Guard (412 / 423)": "强制控制主机准入锁（412 / 423）",
  "Zero Inbound Rack Ports": "机房零入站端口暴露",
  "Cloudflare D1 Global Control Plane": "Cloudflare D1 全球边缘控制面",
  "0% Lease Revenue Cut": "0% 租赁流水抽成",
  "Live MacHub Rack & Control Host Playground": "MacHub 实时机柜与控制主机沙盒",
  "(Real D1 API on machub.aiptv.io)": "（真实请求 machub.aiptv.io 线上 D1）",
  "Ready": "就绪",
  "1. New Sandbox Rack": "1. 新建沙盒机柜",
  "2. Add Worker First (412)": "2. 直接加工作机（412 拦截）",
  "3. Bind Control Mac mini": "3. 绑定控制主机 Mac mini",
  "4. Control Heartbeat": "4. 控制主机心跳上线",
  "5. Onboard M4 Worker": "5. 纳管 M4 工作节点",
  "6. Provision Lease": "6. 分配客户租约",
  "7. Control Pull & Ack": "7. 控制主机拉取并回执",
  "8. Reclaim Lease": "8. 回收并清理租约",
  "9. Control Offline (423)": "9. 模拟离线锁单（423）",
  "Live Rack Topology": "实时机柜拓扑",
  "LIVE RACK TOPOLOGY": "实时机柜拓扑",
  "Not initialized": "未初始化",
  "Leases & Control Command Queue": "租约状态与控制指令队列",
  "LEASES & CONTROL COMMAND QUEUE": "租约状态与控制指令队列",
  "Control: None": "控制主机：未绑定",
  "Control: None (Locked)": "控制主机：未绑定（已锁定）",
  "Control: ONLINE": "控制主机：在线",
  "Control: OFFLINE": "控制主机：离线",
  "CONTROL HOST ARCHITECTURE": "控制主机架构",
  "Why Every Cluster Requires a Dedicated Control Mac mini": "为什么每个机群都必须配备一台专属控制主机 Mac mini",
  "Your rack stays completely private behind NAT. Only your Control Host Mac mini talks outbound to Cloudflare Edge, keeping SSH/MDM/VNC credentials inside your local network.": "您的机柜全程隐藏在 NAT 内网之后，仅由控制主机 Mac mini 主动向 Cloudflare 边缘节点发起出站拉取，SSH/MDM/VNC 高权限凭据绝不出内网。",
  "Step 01 · Gate": "步骤 01 · 准入守卫",
  "Bind Control Host": "绑定控制主机",
  "Worker onboarding is hard-blocked (": "未绑定",
  ") until a": "前，添加工作节点会被服务端强制拦截（",
  "Mac mini is bound to the rack.": "Mac mini 绑定后自动解锁）。",
  "Step 02 · Heartbeat": "步骤 02 · 心跳拉取",
  "30s Outbound Poll": "30 秒出站轮询",
  "The Control Mac mini runs": "控制主机运行",
  ", reporting load & pulling queued tasks over HTTPS with zero open ports.": "常驻服务，通过 HTTPS 上报负载并拉取队列指令，无需开放任何公网端口。",
  "Step 03 · Execute": "步骤 03 · 本地执行",
  "LAN Provision & Wipe": "局域网开通与回收",
  "Control Host configures local Worker Mac minis over LAN SSH/Tailscale, returns VNC endpoints, and ACKs completion.": "控制主机通过局域网 SSH/Tailscale 配置目标工作机、生成 VNC 地址并向云端回传执行结果。",
  "Step 04 · Safety": "步骤 04 · 断线保护",
  "180s Offline Lock": "180 秒离线锁单",
  "If the Control Host stops pulsing, lease assignment automatically locks (": "一旦控制主机超过 180 秒无心跳，系统自动触发锁单（",
  ") so customers never get stuck on dead racks.": "），防止客户买到离线故障机。",
  "OPERATOR QUICKSTART": "运营方快速接入",
  "Deploy Your Control Host in Under 2 Minutes": "2 分钟内上线您的控制主机",
  "Zero external dependencies on macOS. Native support for all Apple Silicon Mac mini (M1–M6 & future M-Series).": "macOS 零外部依赖，原生兼容全系 Apple Silicon Mac mini（M1–M6 及后续 M 系列）。",
  "1. Control Daemon (launchd)": "1. 控制主机守护进程（launchd）",
  "2. Rack & Control Bind": "2. 创建机柜与绑定主控",
  "3. Lease & Reclaim": "3. 租约开通与回收",
  "4. Remote Node Ops": "4. 远程节点运维",
  "OPERATOR COMPARISON": "方案横向对比",
  "Built for Independent Bare-Metal Mac mini Hosts": "专为独立物理机 Mac mini 服务商设计",
  "Capability": "核心能力",
  "Manual SSH + Spreadsheets": "手工 SSH + 表格登记",
  "AWS EC2 Mac Dedicated": "AWS EC2 Mac 专属宿主机",
  "MacHub Fleet (machub.aiptv.io)": "MacHub 机群（machub.aiptv.io）",
  "Dedicated Control Mac mini Guard": "专属控制主机准入校验",
  "None (ad-hoc scripts)": "无（零散脚本）",
  "AWS Nitro hardware": "AWS Nitro 硬件",
  "Enforced in D1 (412 / 423 API locks)": "D1 服务端强校验（412 / 423 拦截）",
  "Inbound Rack Firewall Exposure": "机房公网入站端口暴露",
  "Public SSH/VNC ports exposed": "公网直接暴露 SSH/VNC 端口",
  "VPC / Bastion setup": "需配置 VPC 与跳板机",
  "Zero inbound ports (Outbound poll)": "零入站端口（纯出站轮询）",
  "Hardware Economics": "硬件采购与成本",
  "Own Mac minis": "自有 Mac mini",
  "~$1.08+/hr ($780+/mo min 24h)": "约 $1.08+/小时（最低 24h，月均 $780+）",
  "Bring your own Apple Silicon Mac minis ($0 markup)": "自带任意 Apple Silicon Mac mini（零硬件加价）",
  "Lease Lifecycle & Reclaim Queue": "租约生命周期与回收队列",
  "Manual user deletion": "人工手动删号清理",
  "Manual AMI scrub": "人工重建镜像",
  "Queued provision / reclaim + ACK trail": "队列自动开通/回收 + 全程回执审计",
  "Licensing & Billing Integration": "授权与计费联动",
  "Disconnected": "相互割裂",
  "AWS Marketplace fees": "AWS 市场高额抽成",
  "Native share with keys.aiptv.io (0% cut)": "与 keys.aiptv.io 原生互通（0% 抽成）",
  "TRANSPARENT OPERATOR PRICING": "透明的运营商定价",
  "Flat Control Plane Pricing — 0% Cut on Your Leases": "固定控制面费用——租赁收入 0% 抽成",
  "Keep 100% of what you charge Mac mini renters on": "您在",
  "or Stripe.": "或 Stripe 收取的 Mac mini 租金 100% 归您所有。",
  "STARTER RACK": "入门机柜版",
  "Validate your first home or office Mac mini rack.": "适合验证首个家庭或办公室 Mac mini 机柜。",
  "✓ 1 Control Host Mac mini + up to 5 Workers": "✓ 1 台控制主机 + 最多 5 台工作节点",
  "✓ 412 / 423 Control Host guardrails": "✓ 412 / 423 控制主机准入与离线保护",
  "✓ macOS launchd heartbeat & command agent": "✓ macOS launchd 常驻心跳与指令代理",
  "✓ Full REST API & D1 audit log": "✓ 完整 REST API 与 D1 审计日志",
  "FOUNDING OPERATOR BUNDLE": "创始运营商旗舰包",
  "One-time launch pass across MacHub, Keys & Agents.": "一次性买断两年通行证，打通 MacHub、Keys 与 Agents。",
  "✓ Unlimited clusters & up to 100 Mac mini nodes": "✓ 无限机柜集群，支持多达 100 台 Mac mini",
  "✓ Automated Stripe webhook → Lease provisioning": "✓ Stripe 支付回调自动开通租约",
  "✓ Remote VNC rotation & wipe command hooks": "✓ 远程 VNC 密码轮换与自定义清理钩子",
  "✓ Includes keys.aiptv.io & agents.aiptv.io Pro": "✓ 同步包含 keys.aiptv.io 与 agents.aiptv.io 专业版",
  "COLOCATION / MULTI-RACK": "托管机房 / 多机柜版",
  "For regional bare-metal Mac clouds and CI farms.": "面向区域物理机 Mac 云与大型 CI 构建集群。",
  "✓ Multi-region racks with dedicated Control Hosts": "✓ 多区域机柜与独立控制主机调度",
  "✓ Telegram / Webhook offline alerts (<60s)": "✓ Telegram / Webhook 离线告警（<60s）",
  "✓ Custom MDM / Tart / macOS VM wipe scripts": "✓ 定制 MDM / Tart / macOS 虚拟机重置脚本",
  "✓ Priority engineering onboarding": "✓ 专属工程团队优先接入支持",
  "OPERATOR ONBOARDING": "服务商入驻申请",
  "Get Your Production Operator API Key": "获取您的生产环境运营商 API 密钥",
  "Tell us how many Mac minis you run (minimum 1 Control Host Mac mini required) and we will email your tenant key & Tailscale setup guide.": "填写您的 Mac mini 规模（至少需配备 1 台控制主机），我们将把生产密钥与 Tailscale 部署指南发送至您的邮箱。",
  "1 Control + 2-5 Worker Mac minis": "1 台控制主机 + 2–5 台工作机",
  "1 Control + 6-25 Worker Mac minis": "1 台控制主机 + 6–25 台工作机",
  "Multi-Rack (25+ Mac minis)": "多机柜集群（25 台以上 Mac mini）",

  // === machub.aiptv.io/console 运营控制台 ===
  "MacHub Operator Console": "MacHub 运营控制台",
  "Auto 15s": "每 15 秒自动刷新",
  "Operator Console Login": "运营控制台登录",
  "Connect Console": "登录控制台",
  "Key stays in your browser localStorage only.": "密钥仅保存在您本地浏览器 localStorage，不会上传第三方。",
  "Preview with Sandbox Key": "使用沙盒密钥预览",
  "Rack Clusters": "机柜集群",
  "Control Hosts Online": "在线控制主机",
  "Worker Mac minis": "工作节点 Mac mini",
  "Active / Provisioning Leases": "活跃 / 开通中租约",
  "Control Host Registered — Copy & Run on Your Control Mac mini Now (Shown Once)": "控制主机已绑定——请立即复制并在控制主机 Mac mini 上执行（仅展示一次）",
  "Dismiss": "关闭",
  "Copy Install Command": "复制安装命令",
  "Your Rack Clusters": "您的机柜集群",
  "+ NEW RACK CLUSTER": "+ 新建机柜集群",
  "Create Cluster": "创建机柜",
  "Select or create a rack cluster": "请选择或创建一个机柜集群",
  "Choose a cluster on the left to inspect its Control Host and Worker fleet.": "在左侧选择一个机柜，即可查看控制主机心跳与工作节点池。",
  "Worker Mac mini Fleet": "工作节点 Mac mini 列表",
  "+ Onboard Worker": "+ 纳管工作机",
  "REGISTER WORKER MAC MINI": "纳管工作节点 MAC MINI",
  "Add Worker": "确认纳管",
  "No worker Mac minis registered yet.": "暂未纳管任何工作节点 Mac mini。",
  "No Worker Mac minis onboarded yet. Click \"+ Onboard Worker\" to add machines to your rental pool.": "暂未纳管工作节点，点击右上角「+ 纳管工作机」添加待出租的 Mac mini。",
  "Customer Leases & Handoff": "客户租约与交付凭证",
  "No leases yet. Click \"Lease\" on an available Worker Mac mini above.": "暂无租约。点击上方空闲工作机的「分配租约」即可下发开通。",
  "No leases yet. Provision a Worker Mac mini above to dispatch credentials via your Control Host.": "暂无租约。请先为上方工作机分配租约，控制主机将在 30 秒内自动开通。",
  "Control Host Command Queue & Audit Results": "控制主机指令队列与回执审计",
  "No commands dispatched yet.": "暂无已下发的控制指令。",
  "No Control Host commands dispatched yet.": "暂无已下发的控制主机指令。",
  "Provision Lease": "分配租约",
  "Rotate VNC": "轮换 VNC 密码",
  "Telemetry": "采集遥测",
  "Reset Session": "重置会话",
  "Reboot": "远程重启",
  "Remove": "移除节点",
  "Copy Customer Handoff": "复制买家交付信息",
  "Reclaim & Wipe": "回收并清理",
  "Bind Control Mac mini": "绑定控制主机 Mac mini",
  "CONTROL ONLINE": "控制主机在线",
  "CONTROL OFFLINE (423 LOCKED)": "控制主机离线（423 已锁单）",
  "PENDING CONTROL HOST": "待绑定控制主机",
  "AVAILABLE": "空闲可租",
  "ONLINE": "在线",
  "OFFLINE": "离线",
  "NEEDS CTRL": "待绑主控",
  "Worker onboarding is locked (HTTP 412) until you bind one dedicated Control Host Mac mini inside your rack or LAN.": "在机柜/局域网内绑定一台专属控制主机 Mac mini 之前，纳管工作节点将被服务端锁定（HTTP 412）。",
  "Hostname (e.g. m4-rack1-02)": "主机名（如 m4-rack1-02）",
  "LAN / Tailscale IP": "局域网 / Tailscale IP",
  "Tailscale / LAN IP": "Tailscale / 局域网 IP",
  "e.g. sudbury-rack-02": "例如 sudbury-rack-02",
  "Region": "机房区域",
  // === aiptv.io 补全词条 ===
  "AIPTV.io — Edge Infrastructure, Licensing & Agent Commerce": "AIPTV.io — 边缘基础设施、软件授权与智能体商业",
  "Flagship Release: Universal License Infrastructure is now live on keys.aiptv.io": "旗舰发布：通用软件授权基础设施已在 keys.aiptv.io 正式上线",
  "Edge-Native Infrastructure for Software & Autonomous Agents.": "面向软件与自主 AI 智能体的边缘原生基础设施。",
  "We build focused, low-latency cloud utilities on Cloudflare Edge — spanning payment-agnostic software licensing, AI Agent commerce guardrails, AI search visibility, and structured data APIs.": "我们基于 Cloudflare 边缘网络构建专注、低延迟的云基础设施工具——涵盖不绑定支付商的软件授权、AI 智能体商业护栏、AI 搜索可见度以及结构化数据 API。",
  "Explore Products ↓": "探索产品矩阵 ↓",
  "View Open Source on GitHub": "在 GitHub 查看开源代码",
  "Product Suite": "产品矩阵",
  "Modular utilities. Zero vendor lock-in.": "模块化云工具，零厂商锁定。",
  "Each product runs independently on dedicated edge subdomains with flat, transparent pricing.": "每款产品均独立运行于专属边缘子域名，采用固定、透明的计费模式。",
  "● Live Production": "● 生产环境已上线",
  "Universal License Infrastructure": "通用软件授权基础设施",
  "Decouple software license keys and customer entitlements from Lemon Squeezy, Stripe, Paddle, PayPal, or Crypto. Includes 1-click verbatim Lemon Squeezy import, Ed25519 offline tokens, and automated Email + Telegram delivery.": "将软件许可证密钥与客户权益彻底解耦于 Lemon Squeezy、Stripe、Paddle、PayPal 或加密货币支付。支持一键原样导入 Lemon Squeezy 密钥、Ed25519 离线令牌验证，以及自动化邮件与 Telegram 交付。",
  "Edge Latency": "边缘响应延迟",
  "<50ms Global (KV + D1)": "全球 <50ms（KV + D1）",
  "Offline Security": "离线安全验签",
  "Ed25519 Signed Tokens": "Ed25519 签名令牌",
  "Delivery Channels": "自动交付渠道",
  "Email, R2 Links & Telegram": "邮件、R2 下载链接与 Telegram",
  "Revenue Cut": "交易流水抽成",
  "0% (BYO Payments)": "0%（自带支付通道）",
  "High-precision structured extraction for complex PDFs, procurement tenders, compliance certificates, and multi-column product catalogs — engineered for downstream automation and AI agents.": "面向复杂 PDF、采购标书、合规证书与多栏产品目录的高精度结构化提取——专为下游自动化与 AI 智能体打造。",
  "Tender PDFs": "招投标 PDF",
  "Catalog SKUs": "产品目录 SKU",
  "Strict Schema": "严格 Schema 校验",
  "Join Roadmap Updates": "订阅路线图更新",
  "Engineering Principles": "工程设计原则",
  "Built for speed, auditability, and uptime": "为极致速度、可审计性与高可用而生",
  "100% Edge": "100% 边缘架构",
  "Cloudflare Native": "Cloudflare 原生",
  "Workers, D1, KV, and R2 deployed across 300+ global edge locations with sub-50ms responses and zero cold-start bottlenecks.": "基于 Workers、D1、KV 与 R2 部署在全球 300+ 边缘节点，实现 50ms 以内响应且无冷启动瓶颈。",
  "Open-Core": "开源核心",
  "Inspectable & Portable": "可审计、可迁移",
  "Core exporters, offline verifiers, and schemas stay public on GitHub so developers never trade one black box for another.": "核心导出工具、离线验签器与数据表结构均在 GitHub 公开，确保开发者绝不陷入新的黑盒锁定。",
  "0% Cut": "0% 抽成",
  "Predictable Flat Fees": "可预测的固定定价",
  "Keep your own payment processors and margins. Pay simple flat infrastructure pricing with no surprise revenue sharing.": "保留您自己的支付通道与全部利润，仅支付简单固定的基础设施费用，无任何隐性营收分成。",
  "© 2026 AIPTV.io — Independent Cloud & Developer Infrastructure.": "© 2026 AIPTV.io — 独立云端与开发者基础设施。",
  // === 三端正式控制台与 Admin 词条 ===
  "Console": "生产控制台",
  "Keys Console": "授权控制台",
  "Agents Console": "智能体控制台",
  "MacHub Console": "机群控制台",
  "Keys Production Console": "通用授权生产控制台",
  "Keys Production Console Login": "通用授权生产控制台登录",
  "Agent Commerce Console": "智能体商业控制台",
  "Agent Commerce Console Login": "智能体商业控制台登录",
  "AIPTV.io Platform Admin": "AIPTV.io 平台总控后台",
  "Platform Admin Login": "平台总控后台登录",
  "Unlock Admin": "登录总控后台",
  "Back to Landing": "返回官网首页",
  "Active Licenses": "有效许可证",
  "Active Devices": "已激活设备",
  "Webhook Providers": "已绑定支付商",
  "Ed25519 Offline Verification & Stripe Webhook": "Ed25519 离线验签与 Stripe 支付回调",
  "Copy Public Key": "复制公钥",
  "Bind Stripe Secret": "绑定 Stripe 密钥",
  "Mint Production License Key": "签发正式许可证密钥",
  "Email Buyer": "同时发邮件给买家",
  "Issue License Key": "立即签发许可证",
  "+ CREATE PRODUCT": "+ 新建软件产品",
  "Add Product": "添加产品",
  "Issued License Keys": "已签发许可证列表",
  "Device Activations": "设备激活记录",
  "Copy Key": "复制密钥",
  "Revoke": "吊销",
  "Restore": "恢复",
  "Deactivate Device": "远程解绑设备",
  "Total AI Agents": "智能体总数",
  "Active Agents": "运行中智能体",
  "Metered Calls": "已计量调用",
  "Total Spend": "累计消费金额",
  "Issue Scoped AI Agent Credential": "签发受控 AI 智能体凭证",
  "Issue Agent Token": "签发智能体令牌",
  "AI Agent Wallets & Spending Guardrails": "AI 智能体钱包与消费护栏",
  "Real-Time Authorization & Metering Audit Log": "实时鉴权与用量计量审计日志",
  "+ Top Up ($10 / +500 calls)": "+ 充值（$10 / +500 次）",
  "Kill Switch (Revoke)": "一键熔断（吊销）",
  "Reactivate": "恢复启用",
  "Total Tenants": "总租户数",
  "Pro / Paid Tenants": "付费 / Pro 租户",
  "Waitlist Leads": "候补名单线索",
  "Open Feedback": "待处理反馈",
  "One-Click Provision Paid Customer (All 3 Services + Welcome Email)": "一键开通付费客户（三端通开 + 自动发欢迎邮件）",
  "Provision & Email Key": "开通并发送密钥",
  "Customer Feedback Tickets": "客户问题反馈工单",
  "Tenants Directory": "租户列表",
  "Waitlist & Onboarding Requests": "候补与入驻申请",
  "Mark Resolved": "标记已处理",
  "Reopen": "重新打开",
  "Upgrade Pro": "升为 Pro",
  "Set Free": "降为 Free",
  "Rotate Key": "轮换密钥",
  "Fill Provision Form": "填入开通表单",
  "agents.aiptv.io · Live Production": "agents.aiptv.io · 生产环境已上线",
  // === 三端免费有限试用词条 ===
  "✓ Free Trial: Control up to 10 Mac mini nodes (1 Control + 9 Workers)": "✓ 免费有限试用：最多免费控制 10 台 Mac mini（1 台主控 + 9 台工作机）",
  "Start Free Trial →": "开启免费试用 →",
  "Start Free Trial": "立即免费开通",
  "FREE LIMITED TRIAL (NO CREDIT CARD)": "免费有限试用（免信用卡）",
  "FREE LIMITED TRIAL — UP TO 10 MAC MINIS FREE": "免费有限试用 — 最多免费控制 10 台 Mac mini",
  "Get an instant unified API key: up to 25 License Keys, 5 AI Agents, and 10 Mac mini nodes on MacHub.": "立即获取三端通用 API 密钥：包含 25 个软件许可证、5 个 AI 智能体及 MacHub 免费控制 10 台 Mac mini。",
  "No credit card required. Control up to 10 Mac mini nodes (1 Control Host + 9 Workers) plus free Keys & Agents quotas.": "免信用卡即刻开通：免费控制最多 10 台 Mac mini 节点（1 台控制主机 + 9 台工作机），同时包含 Keys 与 Agents 免费试用额度。",
  "Upgrade Founding $99 →": "升级创始版 $99 →",
  "Your name / company": "您的姓名或公司名",
  "Your name / studio": "您的姓名或机房名称",
  "operator@company.com": "运营方邮箱",
  // === 创始 100 名与双付费等级词条 ===
  "FOUNDING 100 & TWO PAID TIERS": "前 100 名创始免费 · 双付费等级",
  "First 100 Customers Unlimited Free — 0% Cut on Leases": "前 100 名创始客户无限免费试用——租赁收入 0% 抽成",
  "First 100 Founding customers enjoy unlimited free trial across Keys, Agents & MacHub. After 100 seats fill, free accounts include up to 10 Mac minis, followed by PRO & Enterprise paid tiers.": "前 100 名创始客户全站三大服务无限免费试用；满额后新免费用户仍享最多 10 台 Mac mini 免费控制，随后按 PRO 与 Enterprise 两个付费等级区分使用。",
  "FOUNDING 100 (FIRST 100)": "创始客户（限前 100 名）",
  "Unlimited access for the first 100 customers. After 100 seats fill, free tier covers up to 10 Mac minis.": "前 100 名客户全站不限额度免费试用；名额满后标准免费版仍支持控制最多 10 台 Mac mini。",
  "✓ Unlimited Mac mini nodes & rack clusters": "✓ 无限 Mac mini 节点与机柜集群",
  "✓ Unlimited Keys licenses & AI Agent wallets": "✓ 无限软件许可证与 AI 智能体凭证",
  "✓ Full 412 / 423 Control Host guardrails": "✓ 完整 412 / 423 控制主机准入与断线保护",
  "✓ No credit card required to start": "✓ 免信用卡即刻开通",
  "Claim Free Spot →": "抢占免费名额 →",
  "Founding Pass": "创始通行证",
  "PRO TIER (PAID LEVEL 1)": "专业版 PRO（付费等级 1）",
  "For growing Mac mini rental studios and indie SaaS teams.": "适合成长型 Mac mini 租赁服务商与独立 SaaS 团队。",
  "✓ Up to 5 rack clusters & 30 Mac mini nodes": "✓ 最多 5 个机柜集群与 30 台 Mac mini 节点",
  "✓ Up to 10 products & 2,000 Keys licenses": "✓ 最多 10 个软件产品与 2,000 个许可证",
  "✓ Up to 50 AI Agent wallets on agents.aiptv.io": "✓ 最多 50 个 AI 智能体凭证",
  "✓ Automated Stripe webhook → Lease & Key delivery": "✓ Stripe 回调自动开通租约与发码",
  "Upgrade Pro →": "升级专业版 PRO →",
  "ENTERPRISE TIER (PAID LEVEL 2)": "旗舰版 Enterprise（付费等级 2）",
  "For colocation Mac clouds, multi-rack fleets & high-volume APIs.": "面向托管机房 Mac 云、多机柜集群与高并发 API 业务。",
  "✓ Unlimited rack clusters & unlimited Mac mini nodes": "✓ 无限机柜集群与无限 Mac mini 节点",
  "✓ Unlimited Keys licenses & unlimited AI Agents": "✓ 无限软件许可证与无限 AI 智能体凭证",
  "✓ Custom MDM / Tart VM wipe hooks & Telegram alerts": "✓ 自定义 MDM / Tart 虚拟机清理钩子与 Telegram 告警",
  "Go Enterprise →": "升级旗舰版 Enterprise →",
  "Upgrade Enterprise →": "升级旗舰版 Enterprise →",
  "Claim Free Trial": "抢占免费试用",
  "FOUNDING 100 — UNLIMITED FREE TRIAL (NO CREDIT CARD)": "创始前 100 名 — 无限免费试用（免信用卡）",
  "First 100 customers unlock unlimited free trial across Keys, Agents & MacHub. Paid tiers (Pro & Enterprise) apply after 100 seats fill.": "前 100 名客户全站三大服务无限免费试用；100 名满额后提供标准免费试用及 PRO / Enterprise 两个付费等级。",
  "First 100 customers unlock unlimited Mac mini nodes, Keys & Agents free. After 100 seats fill, free accounts include up to 10 Mac mini nodes.": "前 100 名客户免费不限台数使用 MacHub、Keys 与 Agents；100 名满额后免费账号支持最多 10 台 Mac mini。",
  "Founding 100 Seats": "创始 100 名已领",
  "Paid (Pro / Ent)": "付费客户（Pro / Ent）",
  "Save Plan": "保存等级",
  "One-Click Provision Customer (All 3 Services + Welcome Email)": "一键开通客户（三端通开 + 自动发欢迎邮件）",

  // MacHub Phase 1 & 2 1-Click Installer & Customer Portal
  '⚡ 1-Click Mac mini Installer (Zero-Config Mode)': '⚡ Mac mini 一键傻瓜装机（零配置模式）',
  'Auto-detects Apple chip/RAM/disk/IP, disables sleep, installs launchd daemon & connects automatically.': '自动识别芯片/内存/硬盘/IP、关闭休眠、安装开机自启守护进程并自动上线。',
  'Optional label (e.g. mac-m4-01)': '可选备注名（如 mac-m4-01）',
  '⚡ Install Control Host': '⚡ 安装控制主机',
  '⚡ Install Worker Mac': '⚡ 安装工作机',
  'Copy Uninstall': '复制卸载命令',
  'Hide': '收起',
  'Waiting for Mac mini to come online...': '等待 Mac mini 执行命令并上线...',
  'Open Customer Portal': '打开客户交付页',
  'Copy Portal Link': '复制交付链接',
  'Credentials Ready': '凭证已就绪',
  // Phase B: keys.aiptv.io full bilingual coverage
  "Import existing Lemon Squeezy keys and active device UUIDs verbatim. Switch between Stripe, Paddle, Polar, PayPal, or Crypto in 5 minutes without breaking a single customer's app.": "原样导入现有 Lemon Squeezy 授权码与活跃设备 UUID；5 分钟内切换 Stripe、Paddle、Polar、PayPal 或加密支付，不影响任何现有客户。",
  "$99 Assisted Migration + 2-Year Flagship Pack ->": "$99 协助迁移 + 两年旗舰包 →",
  "Explore Edge & Ed25519 Offline Sandbox ↓": "体验边缘授权与 Ed25519 离线沙盒 ↓",
  "Cloudflare Global Edge (<50ms)": "Cloudflare 全球边缘（<50ms）",
  "Browser-Local Ed25519 Offline Verify": "浏览器本地 Ed25519 离线验签",
  "Automated Email + R2 + Telegram Delivery": "自动邮件 + R2 + Telegram 交付",
  "Live Edge Licensing & Ed25519 Offline Sandbox": "在线边缘授权与 Ed25519 离线沙盒",
  "No active sandbox license yet": "暂无激活的沙盒授权",
  "Export LS Keys (Local)": "导出 LS 授权（本地）",
  "Validate on Edge": "边缘校验",
  "Offline Verify (Ed25519)": "离线验签（Ed25519）",
  "Stripe Auto-Delivery": "Stripe 自动交付",
  "Open Source on GitHub": "GitHub 开源仓库",
  "UNIVERSAL ENTITLEMENT LAYER": "通用权益与授权层",
  "Built to survive every payment migration": "为每一次支付通道迁移而生",
  "Keep your payment provider interchangeable while owning your customer entitlements, device seats, and delivery forever.": "让支付渠道可随时替换，同时永久掌握客户权益、设备席位与交付链路。",
  "Zero-Downtime Lemon Squeezy Import": "零停机 Lemon Squeezy 导入",
  "Run our zero-dependency local exporter and upload your keys + device instances verbatim. Existing customers stay activated and never re-enter a license key.": "运行零依赖本地导出脚本，原样上传授权码与设备实例；存量客户保持已激活，无需重新输入授权码。",
  "Idempotent BYO Payment Webhooks": "幂等自带支付 Webhook",
  "Connect Stripe, Paddle, PayPal, or Crypto. Order paid triggers key issuance; refund revokes access instantly.": "接入 Stripe、Paddle、PayPal 或加密支付；付款自动发码，退款即时吊销权限。",
  "AI Agents": "智能体商业",

  // Phase B-2: keys.aiptv.io misses + HTML entity variants
  "Universal License Infrastructure - Zero-Downtime Lemon Squeezy Migration & Edge Licensing": "通用授权基础设施 — 零停机 Lemon Squeezy 迁移与边缘授权",
  "Universal License Infrastructure - Zero-Downtime Lemon Squeezy Migration &amp; Edge Licensing": "通用授权基础设施 — 零停机 Lemon Squeezy 迁移与边缘授权",
  "Universal License · AIPTV.io": "通用授权 · AIPTV.io",
  "Universal License &middot; AIPTV.io": "通用授权 · AIPTV.io",
  "Decouple Your License Keys From Your Payment Processor.": "将授权体系与支付通道彻底解耦。",
  "$99 Done-For-You Migration + 2-Yr Bundle ->": "$99 代办迁移 + 两年旗舰包 →",
  "Test Live Edge &amp; Ed25519 Sandbox ↓": "体验在线边缘授权与 Ed25519 沙盒 ↓",
  "Live Edge License &amp; Ed25519 Offline Playground": "在线边缘授权与 Ed25519 离线演练场",
  "Step 1: Mint Sandbox Key": "第 1 步：签发沙盒授权码",
  "1. Mint 2-Seat Sandbox Key": "1. 签发 2 席位沙盒码",
  "Seats Used: 0 / 2 · Ed25519 Token: Waiting": "已用席位：0 / 2 · Ed25519 令牌：等待签发",
  "Seats Used: 0 / 2 &middot; Ed25519 Token: Waiting": "已用席位：0 / 2 · Ed25519 令牌：等待签发",
  "// Click \"1. Mint 2-Seat Sandbox Key\" above to create a real entitlement on Cloudflare D1.": "// 点击上方「1. 签发 2 席位沙盒码」在 Cloudflare D1 创建真实权益",
  "// Test atomic seat limits (403), deactivation, and real 0ms local Ed25519 signature verification directly in your browser.": "// 在浏览器内直接测试原子席位上限（403）、解绑与 0ms 本地 Ed25519 验签",
  "Zero-Downtime Migration": "零停机迁移",
  "Move off Lemon Squeezy in 10 minutes — or let us do it for you": "10 分钟脱离 Lemon Squeezy — 或由我们代办",
  "Move off Lemon Squeezy in 10 minutes &mdash; or let us do it for you": "10 分钟脱离 Lemon Squeezy — 或由我们代办",
  "Keep your existing customer keys and device UUIDs intact. Inspect every line of the local exporter on GitHub.": "完整保留现有客户授权码与设备 UUID；本地导出脚本逐行开源可审。",
  "Don't want to spend a weekend writing migration glue?": "不想花周末写迁移胶水代码？",
  "$99 Founding Deal": "$99 创始版套餐",
  "includes": "包含内容",
  "1-on-1 Done-For-You Lemon Squeezy migration": "1 对 1 代办 Lemon Squeezy 迁移",
  "(key export, verbatim import, Stripe webhook wiring, and validation testing) plus 2 full years of Indie hosting on both": "（授权导出、原样导入、Stripe Webhook 接线与验证测试）及以下双站点完整 2 年独立托管：",
  "Book $99 Concierge Migration ->": "预约 $99 专属迁移 →",
  "1. Export LS Keys (Local)": "1. 本地导出 LS 授权",
  "2. Validate on Edge": "2. 边缘校验",
  "3. Offline Verify (Ed25519)": "3. 离线验签（Ed25519）",
  "4. Stripe Auto-Delivery": "4. Stripe 自动交付",
  "Open Source on GitHub ↗": "GitHub 开源仓库 ↗",
  "Open Source on GitHub &nearr;": "GitHub 开源仓库 ↗",
  "Universal Entitlement Layer": "通用权益层",
  "Connect Stripe, Paddle, PayPal, or Crypto. Order paid triggers key issuance; past due enters grace period; refund revokes access and purges edge KV caches instantly.": "接入 Stripe、Paddle、PayPal 或加密支付；付款自动发码，逾期进入宽限期，退款即时吊销权限并清理边缘 KV 缓存。",
  "Every activation returns a signed 7-day offline JWT. Embed your public key inside your desktop app or CLI so paying users stay unlocked even without internet access.": "每次激活返回签名的 7 天离线 JWT；将公钥嵌入桌面端或 CLI，断网环境下付费用户依然可用。",
  "Email, R2 Downloads & Telegram Delivery": "邮件、R2 下载与 Telegram 交付",
  "Email, R2 Downloads &amp; Telegram Delivery": "邮件、R2 下载与 Telegram 交付",
  "Skip building post-checkout glue. Automatically dispatch license keys via Resend email, expiring R2 download links, and Telegram Bot alerts the moment payment settles.": "省去支付后胶水开发；结算瞬间通过 Resend 邮件、限时 R2 下载链接与 Telegram Bot 自动交付。",
  "Why Decouple": "为什么必须解耦",
  "Stop letting payment vendors own your licensing": "别让支付商替你掌控授权主权",
  "Use any Merchant of Record for taxes and checkout. Keep your license database independent.": "税务与收银可任选 MoR 渠道，授权库保持完全独立。",
  "All-in-One MoRs (Polar / Paddle)": "一体化 MoR（Polar / Paddle）",
  "Pure Licensing APIs (Keygen)": "纯授权 API（Keygen）",
  "Universal License (Edge)": "通用授权（Edge）",
  "Payment Processor Lock-in": "支付通道锁定",
  "High (switching breaks keys)": "高（切通道会打断授权）",

};

const REGEX_RULES: Array<[string, string]> = [
  ["^Seats Used:\\s*(\\d+)\\s*/\\s*(\\d+)\\s*\\|\\s*Ed25519 Token:\\s*(.+)$", "已用席位：$1 / $2 | Ed25519 令牌：$3"],
  ["^(\\d+)\\s+workers\\s*·\\s*(\\d+)\\s+leases$", "$1 台工作机 · $2 个租约"],
  ["^Hardware:\\s*(.+?)\\s*·\\s*(\\d+)GB RAM\\s*·\\s*(\\d+)GB SSD\\s*·\\s*IP:$", "硬件配置：$1 · $2GB 内存 · $3GB 硬盘 · IP："],
  ["^Load \\(1m\\):$", "1 分钟负载："],
  ["^· Last Heartbeat:$", "· 最近心跳："],
  ["^LAN / Tailscale IP:$", "局域网 / Tailscale IP："],
  ["^· Renter:$", "· 租户邮箱："],
  ["^Plan:\\s*(.+?)\\s*·\\s*Expires:\\s*(.+?)\\s*·\\s*Endpoint:$", "套餐：$1 · 到期：$2 · 连接地址："],
  ["^Created:\\s*(.+?)\\s*·\\s*Completed:\\s*(.+)$", "创建于：$1 · 完成于：$2"],
  ["^Created:\\s*(.+)$", "创建于：$1"],
  ["^LEASED:\\s*(.+)$", "已租出：$1"],
  ["^(\\d+)s ago$", "$1 秒前"],
  ["^(\\d+)m ago$", "$1 分钟前"],
  ["^(\\d+)h ago$", "$1 小时前"],
  ["^never$", "从未上报"],
  ["^Free Trial Plan — Mac mini Nodes:\\s*(\\d+)\\s*/\\s*(\\d+)\\s*·\\s*Clusters:\\s*(\\d+)\\s*/\\s*(\\d+)$", "免费试用版 — Mac mini 节点：$1 / $2 · 机柜：$3 / $4"],
  ["^Free Trial Plan — Licenses:\\s*(\\d+)/(\\d+)\\s*·\\s*Products:\\s*(\\d+)/(\\d+)\\s*·\\s*MacHub Nodes:\\s*(\\d+)/(\\d+)$", "免费试用版 — 许可证：$1/$2 · 产品：$3/$4 · MacHub 节点：$5/$6"],
  ["^Free Trial Plan — AI Agents:\\s*(\\d+)/(\\d+)\\s*·\\s*Licenses:\\s*(\\d+)/(\\d+)\\s*·\\s*MacHub Nodes:\\s*(\\d+)/(\\d+)$", "免费试用版 — AI 智能体：$1/$2 · 许可证：$3/$4 · MacHub 节点：$5/$6"],
  ["^FOUNDING 100 — UNLIMITED FREE TRIAL \\((\\d+) / (\\d+) SPOTS LEFT\\)$", "创始前 100 名无限免费试用（剩余 $1 / $2 席）"],
  ["^Founding 100 \\(Unlimited Free Trial\\) — (.+)$", "创始 100 名（无限免费试用）— 全部三端服务不限额度"],
  ["^Enterprise \\(Paid Tier 2\\) — (.+)$", "旗舰版 Enterprise（付费等级 2）— 全部三端服务不限额度"],
  ["^Pro \\(Paid Tier 1\\) — Mac mini Nodes:\\s*(\\d+)\\s*/\\s*(\\d+)\\s*·\\s*Clusters:\\s*(\\d+)\\s*/\\s*(\\d+)$", "专业版 PRO（付费等级 1）— Mac mini 节点：$1 / $2 · 机柜：$3 / $4"],
  ["^Free Limited Trial — Mac mini Nodes:\\s*(\\d+)\\s*/\\s*(\\d+)\\s*·\\s*Clusters:\\s*(\\d+)\\s*/\\s*(\\d+)$", "免费有限试用 — Mac mini 节点：$1 / $2 · 机柜：$3 / $4"],
  ["^Pro \\(Paid Tier 1\\) — Licenses:\\s*(\\d+)/(\\d+)\\s*·\\s*Products:\\s*(\\d+)/(\\d+)\\s*·\\s*MacHub Nodes:\\s*(\\d+)/(\\d+)$", "专业版 PRO（付费等级 1）— 许可证：$1/$2 · 产品：$3/$4 · MacHub 节点：$5/$6"],
  ["^Free Limited Trial — Licenses:\\s*(\\d+)/(\\d+)\\s*·\\s*Products:\\s*(\\d+)/(\\d+)\\s*·\\s*MacHub Nodes:\\s*(\\d+)/(\\d+)$", "免费有限试用 — 许可证：$1/$2 · 产品：$3/$4 · MacHub 节点：$5/$6"],
  ["^Pro \\(Paid Tier 1\\) — AI Agents:\\s*(\\d+)/(\\d+)\\s*·\\s*Licenses:\\s*(\\d+)/(\\d+)\\s*·\\s*MacHub Nodes:\\s*(\\d+)/(\\d+)$", "专业版 PRO（付费等级 1）— 智能体：$1/$2 · 许可证：$3/$4 · MacHub 节点：$5/$6"],
  ["^Free Limited Trial — AI Agents:\\s*(\\d+)/(\\d+)\\s*·\\s*Licenses:\\s*(\\d+)/(\\d+)\\s*·\\s*MacHub Nodes:\\s*(\\d+)/(\\d+)$", "免费有限试用 — 智能体：$1/$2 · 许可证：$3/$4 · MacHub 节点：$5/$6"],
];

const RUNTIME_SCRIPT = `
(function () {
  var DICT = __DICT__;
  var REGEX_RAW = __REGEX__;
  var REGEX = REGEX_RAW.map(function (r) { return [new RegExp(r[0]), r[1]]; });
  var origText = new WeakMap();
  var origAttr = new WeakMap();
  var isApplying = false;

  function norm(s) {
    return String(s == null ? "" : s).replace(/\\u00a0/g, " ").replace(/\\s+/g, " ").trim();
  }

  function getCookie(name) {
    var m = document.cookie.match(new RegExp("(?:^|; )" + name + "=([^;]*)"));
    return m ? decodeURIComponent(m[1]) : "";
  }

  function setLangStore(lang) {
    try { localStorage.setItem("aiptv_lang", lang); } catch (e) {}
    try {
      var host = location.hostname || "";
      var dom = host.endsWith("aiptv.io") ? "; domain=.aiptv.io" : "";
      document.cookie = "aiptv_lang=" + lang + "; path=/" + dom + "; max-age=31536000; SameSite=Lax" + (location.protocol === "https:" ? "; Secure" : "");
    } catch (e) {}
  }

  function detectLang() {
    try {
      var qp = new URLSearchParams(location.search).get("lang");
      if (qp === "zh" || qp === "en") { setLangStore(qp); return qp; }
    } catch (e) {}
    var c = getCookie("aiptv_lang");
    if (c === "zh" || c === "en") return c;
    try {
      var ls = localStorage.getItem("aiptv_lang");
      if (ls === "zh" || ls === "en") return ls;
    } catch (e) {}
    return (navigator.language || "").toLowerCase().startsWith("zh") ? "zh" : "en";
  }

  var currentLang = detectLang();

  function translateRaw(raw) {
    var trimmed = norm(raw);
    if (!trimmed) return raw;
    var lead = (raw.match(/^\\s*/) || [""])[0];
    var trail = (raw.match(/\\s*$/) || [""])[0];
    if (Object.prototype.hasOwnProperty.call(DICT, trimmed)) {
      return lead + DICT[trimmed] + trail;
    }
    for (var i = 0; i < REGEX.length; i++) {
      if (REGEX[i][0].test(trimmed)) {
        return lead + trimmed.replace(REGEX[i][0], REGEX[i][1]) + trail;
      }
    }
    return raw;
  }

  function isSkippedEl(el) {
    if (!el || el.nodeType !== 1) return false;
    var tag = el.tagName;
    if (tag === "SCRIPT" || tag === "STYLE" || tag === "PRE" || tag === "CODE" || tag === "TEXTAREA") return true;
    if (el.getAttribute && el.getAttribute("data-no-i18n") === "1") return true;
    return false;
  }

  function walk(node, lang) {
    if (!node) return;
    if (node.nodeType === 3) {
      if (!origText.has(node)) origText.set(node, node.nodeValue || "");
      var base = origText.get(node);
      var target = lang === "zh" ? translateRaw(base) : base;
      if (node.nodeValue !== target) node.nodeValue = target;
      return;
    }
    if (node.nodeType !== 1 || isSkippedEl(node)) return;

    var attrs = ["placeholder", "title"];
    for (var a = 0; a < attrs.length; a++) {
      var attr = attrs[a];
      if (node.hasAttribute(attr)) {
        var map = origAttr.get(node);
        if (!map) { map = {}; origAttr.set(node, map); }
        if (!(attr in map)) map[attr] = node.getAttribute(attr) || "";
        var origV = map[attr];
        var nextV = lang === "zh" ? translateRaw(origV) : origV;
        if (node.getAttribute(attr) !== nextV) node.setAttribute(attr, nextV);
      }
    }

    var child = node.firstChild;
    while (child) {
      walk(child, lang);
      child = child.nextSibling;
    }
  }

  function updateToggleBtn() {
    var btn = document.getElementById("aiptv-lang-btn");
    if (!btn) return;
    btn.textContent = currentLang === "zh" ? "EN" : "中文";
    btn.title = currentLang === "zh" ? "Switch to English" : "切换为中文";
    document.documentElement.lang = currentLang === "zh" ? "zh-CN" : "en";
  }

  var origTitle = document.title;
  function applyLang(lang) {
    currentLang = lang;
    setLangStore(lang);
    isApplying = true;
    try {
      document.title = lang === "zh" ? translateRaw(origTitle) : origTitle;
      walk(document.body, lang);
      updateToggleBtn();
      try { window.dispatchEvent(new CustomEvent("aiptv:lang", { detail: lang })); } catch (e) {}
    } finally {
      isApplying = false;
    }
  }

  function mountToggle() {
    if (document.getElementById("aiptv-lang-btn")) return;
    var btn = document.createElement("button");
    btn.id = "aiptv-lang-btn";
    btn.type = "button";
    btn.setAttribute("data-no-i18n", "1");
    btn.style.cssText = "padding:6px 11px;border-radius:8px;border:1px solid rgba(148,163,184,0.34);background:rgba(15,23,42,0.88);color:#f8fafc;font-size:12.5px;font-weight:700;cursor:pointer;line-height:1.2;white-space:nowrap;flex-shrink:0;";var st=document.createElement("style");st.textContent="nav a,.nav a{white-space:nowrap;flex-shrink:0;}";document.head.appendChild(st);
    btn.addEventListener("click", function () {
      applyLang(currentLang === "zh" ? "en" : "zh");
    });

    var navTarget = document.querySelector(".nav-inner, .topbar-inner");
    if (navTarget) {
      navTarget.appendChild(btn);
    } else {
      btn.style.position = "fixed";
      btn.style.bottom = "16px";
      btn.style.left = "16px";
      btn.style.zIndex = "9999";
      document.body.appendChild(btn);
    }
    updateToggleBtn();
  }

  window.__AIPTV_GET_LANG__ = function () { return currentLang; };
  window.__AIPTV_SET_LANG__ = applyLang;

  function init() {
    mountToggle();
    if (currentLang === "zh") applyLang("zh");

    var obs = new MutationObserver(function (muts) {
      if (isApplying || currentLang !== "zh") return;
      isApplying = true;
      try {
        for (var i = 0; i < muts.length; i++) {
          var m = muts[i];
          if (m.type === "characterData" && m.target && m.target.nodeType === 3) {
            if (!isSkippedEl(m.target.parentNode)) {
              origText.set(m.target, m.target.nodeValue || "");
              walk(m.target, "zh");
            }
          } else if (m.type === "childList") {
            for (var j = 0; j < m.addedNodes.length; j++) {
              walk(m.addedNodes[j], "zh");
            }
          }
        }
      } finally {
        isApplying = false;
      }
    });
    obs.observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
`;

const I18N_SNIPPET = `<script id="aiptv-i18n">${RUNTIME_SCRIPT
  .replace("__DICT__", JSON.stringify(DICT).replace(/</g, "\\u003c"))
  .replace("__REGEX__", JSON.stringify(REGEX_RULES).replace(/</g, "\\u003c"))}</script>`;

export function injectBilingualSupport(html: string): string {
  if (!html) return html;
  if (html.includes('data-ssr-i18n="1"') && html.includes('data-no-widget="1"')) return html;
  if (html.includes('data-ssr-i18n="1"')) {
    return html.includes("</body>")
      ? html.replace("</body>", `${PORTAL_WIDGET_SNIPPET}\n</body>`)
      : html + PORTAL_WIDGET_SNIPPET;
  }
  if (html.includes('id="aiptv-i18n"')) return html;
  const payload = `${I18N_SNIPPET}\n${PORTAL_WIDGET_SNIPPET}`;
  if (html.includes("</body>")) {
    return html.replace("</body>", `${payload}\n</body>`);
  }
  return html + payload;
}
