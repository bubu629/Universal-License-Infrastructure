import type { Lang } from "../i18n_ssr";

export interface GuideStep {
  title: string;
  desc: string;
  code?: string;
}

export interface GuideCopy {
  meta: { titleAiptv: string; titlePlatform: string };
  nav: {
    brandAiptv: string;
    brandPlatform: string;
    keys: string;
    agents: string;
    machub: string;
    mainSite: string;
    openConsole: string;
  };
  hero: {
    badge: string;
    h1Aiptv: string;
    h1Platform: string;
    subAiptv: string;
    subPlatform: string;
  };
  loginCallout: {
    title: string;
    desc: string;
    steps: string[];
  };
  keysSection: { title: string; subtitle: string; cta: string; steps: GuideStep[] };
  agentsSection: { title: string; subtitle: string; cta: string; steps: GuideStep[] };
  machubSection: { title: string; subtitle: string; cta: string; steps: GuideStep[] };
  botSection: {
    title: string;
    subtitle: string;
    openBtn: string;
    rows: ReadonlyArray<readonly [string, string]>;
  };
  faq: {
    title: string;
    itemsAiptv: ReadonlyArray<readonly [string, string]>;
    itemsPlatform: ReadonlyArray<readonly [string, string]>;
  };
}

const en: GuideCopy = {
  meta: {
    titleAiptv: "3-Minute Quickstart Guide — AIPTV.io",
    titlePlatform: "3-Minute Quickstart Guide — MacHub",
  },
  nav: {
    brandAiptv: "AIPTV.io Quickstart Guide",
    brandPlatform: "MacHub Operator Guide",
    keys: "Keys Console",
    agents: "Agents Console",
    machub: "MacHub Console",
    mainSite: "machub.co Main",
    openConsole: "Open Console",
  },
  hero: {
    badge: "3-MINUTE FOOLPROOF GUIDE",
    h1Aiptv: "Go live in 3 steps — no username or password needed",
    h1Platform: "Connect your Mac mini racks in 3 simple steps",
    subAiptv: "Everything you need to sign in with your unified API key, issue software licenses, meter AI agents, connect Apple Silicon Mac minis, or manage via Telegram Bot.",
    subPlatform: "Zero-config onboarding for Apple Silicon Mac mini fleets (M1–M6 & future M-Series): sign in with one key, run one command, hand off customer leases.",
  },
  loginCallout: {
    title: "How to Sign In (Passwordless Single-Key Login)",
    desc: "There is NO separate username or password. Your single uli_live_... production API key unlocks the console immediately and stays synced in your browser.",
    steps: [
      "Copy your uli_live_... API key from your welcome email (or claim a free trial key directly on the login screen).",
      "Open the console, paste the key into the single input box, and click Connect Console.",
      "Keep the key saved in your password manager — you can rotate it anytime if compromised.",
    ],
  },
  keysSection: {
    title: "1. Universal License Keys (keys.aiptv.io)",
    subtitle: "For software, CLI, desktop, and plugin developers selling license keys.",
    cta: "Open Keys Console →",
    steps: [
      {
        title: "Step 1: Create a Software Product",
        desc: "In Keys Console, add a product with default max device seats (e.g. 2) and validity days (365 or 0 for lifetime).",
      },
      {
        title: "Step 2: Mint a Test License Key (or Bind Stripe)",
        desc: "Enter a buyer email and click Issue License Key to mint a ULI-XXXX-... key, or paste your Stripe whsec_... secret for automatic post-checkout delivery.",
      },
      {
        title: "Step 3: Verify Inside Your App",
        desc: "Send one POST request from your app on startup (or verify offline with your Ed25519 public key shown in the console):",
        code: `curl -X POST https://keys.aiptv.io/v1/licenses/activate \\\n  -H "Content-Type: application/json" \\\n  -d '{"license_key":"ULI-XXXX-XXXX-XXXX-XXXX","device_uuid":"dev-001","device_name":"MacBook Pro"}'`,
      },
    ],
  },
  agentsSection: {
    title: "2. AI Agent Commerce & Spending Guardrails (agents.aiptv.io)",
    subtitle: "Give autonomous AI agents scoped tokens with hard cent-level spending caps and instant kill switches.",
    cta: "Open Agents Console →",
    steps: [
      {
        title: "Step 1: Issue a Scoped Agent Token",
        desc: "Name your agent, list allowed scopes (e.g. pdf:parse, search:*), set call limit and budget in cents (2500 = $25.00), then copy the one-time token.",
      },
      {
        title: "Step 2: Gate & Meter Tool Calls",
        desc: "Call /v1/agents/authorize before executing a billable tool. Requests over cap automatically return HTTP 402; disallowed scopes return HTTP 403:",
        code: `curl -X POST https://agents.aiptv.io/v1/agents/authorize \\\n  -H "Authorization: Bearer YOUR_AGENT_TOKEN" \\\n  -H "Content-Type: application/json" \\\n  -d '{"scope":"pdf:parse","cost_cents":5,"request_id":"req_001"}'`,
      },
      {
        title: "Step 3: Top Up or Trigger Kill Switch",
        desc: "Watch real-time spend bars in the console, add +$10 / +500 calls in one click, or hit Kill Switch to revoke runaway agents immediately.",
      },
    ],
  },
  machubSection: {
    title: "3. Mac mini Fleet Control (MacHub)",
    subtitle: "Turn any Apple Silicon Mac mini (M1–M6 & future M-Series) into a managed rental node with zero inbound firewall ports.",
    cta: "Open MacHub Console →",
    steps: [
      {
        title: "Step 1: Select or Create a Rack Cluster",
        desc: "Pick your starter cluster on the left sidebar (or create a new rack with region name). One dedicated Control Host Mac mini is required per rack first.",
      },
      {
        title: "Step 2: Run 1-Click Install on Your Control Host Mac mini",
        desc: "Click ⚡ Install Control Host, copy the single-use command, open Terminal on your Mac mini, paste & press Enter. Enable Remote Login (SSH) and Screen Sharing once in System Settings → General → Sharing.",
      },
      {
        title: "Step 3: Add Worker Mac minis & Deliver Customer Leases",
        desc: "Once the Control Host turns green (ONLINE), click ⚡ Install Worker Mac on additional Mac minis, then click Provision Lease to generate a white-label customer delivery portal link.",
      },
    ],
  },
  botSection: {
    title: "4. Telegram Self-Service Bot (@UniLicInfbot)",
    subtitle: "Claim trial keys, check quota, mint licenses, inspect MacHub fleet status, or ask AI support directly in Telegram.",
    openBtn: "Open @UniLicInfbot in Telegram →",
    rows: [
      ["/start", "Open interactive menu & console shortcuts"],
      ["/trial Name email@co.com", "Claim a free trial key & auto-bind your Telegram"],
      ["/bind uli_live_...", "Bind your existing production API key"],
      ["/status", "Check current plan tier and real-time quota usage"],
      ["/keys", "View latest 10 issued license keys"],
      ["/mint buyer@co.com [seats] [days]", "Mint and email a license key right from Telegram"],
      ["/install [control|worker] [label]", "Generate a 1-Click Mac mini install command directly in Telegram"],
      ["/fleet", "Check MacHub racks, Control Host heartbeats & worker counts"],
      ["Any plain message", "Ask our Gemini AI technical support anything in EN or ZH"],
    ] as const,
  },
  faq: {
    title: "Frequently Asked Questions",
    itemsAiptv: [
      ["Why is there no username or password field?", "All three consoles use passwordless single-key authentication (uli_live_...) for higher security and instant SSO across Keys, Agents, and MacHub."],
      ["Is this a consumer IPTV / TV streaming app?", "No. AIPTV.io is strictly B2B developer & operator infrastructure (software license keys, AI agent billing guardrails, and Mac mini fleet control). It does not provide TV channels or media player logins."],
      ["Why does MacHub block Worker onboarding with HTTP 412?", "Every rack requires 1 bound Control Host Mac mini first to securely orchestrate LAN SSH/VNC commands without opening public ports."],
      ["Which Apple Silicon chips are supported?", "All Apple Silicon Mac mini models (M1, M2, M4, M5, M6 & future M-Series) — chip hardware is detected dynamically on macOS."],
    ] as const,
    itemsPlatform: [
      ["Why is there no username or password field?", "The MacHub Operator Console uses passwordless API key authentication (uli_live_...) — simply paste the key from your onboarding email."],
      ["Why must I install a Control Host before adding Worker Mac minis?", "The Control Host runs an outbound-only HTTPS daemon inside your rack/LAN and executes SSH/VNC provisioning on Worker Mac minis with zero inbound firewall ports."],
      ["Which Apple Silicon chips are supported?", "All Apple Silicon Mac mini models (M1, M2, M4, M5, M6 & future M-Series) are natively supported with zero external dependencies."],
      ["How do customers receive SSH / VNC credentials?", "When you provision a lease on an available Worker Mac mini, MacHub generates a private Customer Delivery Portal link where your customer can copy credentials and self-reboot."],
    ] as const,
  },
};

const zh: GuideCopy = {
  meta: {
    titleAiptv: "3 分钟傻瓜式上手指引 — AIPTV.io",
    titlePlatform: "3 分钟傻瓜式上手指引 — MacHub",
  },
  nav: {
    brandAiptv: "AIPTV.io 客户上手指引",
    brandPlatform: "MacHub 运营上手指引",
    keys: "授权控制台",
    agents: "智能体控制台",
    machub: "机群控制台",
    mainSite: "MacHub 主网",
    openConsole: "进入控制台",
  },
  hero: {
    badge: "3 分钟傻瓜式客户指引",
    h1Aiptv: "免账号密码，3 步跑通全套开发者与机群平台",
    h1Platform: "零配置 3 步上线您的 Mac mini 机柜集群",
    subAiptv: "从领取单一密钥登录，到签发软件许可证、给 AI 智能体加预算护栏、Mac mini 一键装机，以及使用 Telegram 机器人随时运维，一页看懂。",
    subPlatform: "原生支持全系 Apple Silicon Mac mini（M1–M6 及后续 M 系列）：单密钥免账密登录、终端粘贴一条命令自动上线、一键交付客户租约门户。",
  },
  loginCallout: {
    title: "第一步必看：如何登录？（免账号密码！）",
    desc: "本平台没有传统「账号 + 密码」登录框。您只需一把以 uli_live_ 开头的生产密钥，即可直接登录控制台（且在浏览器内自动保持登录态）。",
    steps: [
      "从开通邮件中复制您的 uli_live_... 密钥（或直接在控制台登录页底部输入姓名和邮箱，10 秒免费领取）。",
      "打开控制台页面，把密钥粘贴进唯一的输入框，点击「登录控制台」即可进入。",
      "请将密钥妥善保存在密码管理器中；若不慎泄露，可联系管理员或自行轮换。",
    ],
  },
  keysSection: {
    title: "1. 通用软件授权（keys.aiptv.io）",
    subtitle: "适合桌面软件、CLI 工具、插件与 SaaS 开发者发卡与设备激活校验。",
    cta: "打开授权控制台 →",
    steps: [
      {
        title: "第 1 步：新建软件产品",
        desc: "在授权台右侧「新建软件产品」填好产品名、默认最大设备席位数（如 2 台）和有效天数（365 天，填 0 为永久）。",
      },
      {
        title: "第 2 步：签发许可证（或绑定 Stripe 自动发卡）",
        desc: "输入买家邮箱点击「立即签发许可证」即可生成 ULI-XXXX-... 授权码；绑定 Stripe whsec_... 后可实现付款自动发卡发邮件。",
      },
      {
        title: "第 3 步：在您的软件里接入 1 行校验请求",
        desc: "客户端启动时请求一次激活接口（也可使用控制台展示的 Ed25519 公钥做纯离线验签）：",
        code: `curl -X POST https://keys.aiptv.io/v1/licenses/activate \\\n  -H "Content-Type: application/json" \\\n  -d '{"license_key":"ULI-XXXX-XXXX-XXXX-XXXX","device_uuid":"dev-001","device_name":"MacBook Pro"}'`,
      },
    ],
  },
  agentsSection: {
    title: "2. AI 智能体钱包与消费护栏（agents.aiptv.io）",
    subtitle: "为自主运行的 AI Agent 签发受控凭证，按美分硬性限额防失控超支。",
    cta: "打开智能体控制台 →",
    steps: [
      {
        title: "第 1 步：签发受控智能体令牌",
        desc: "填写智能体名称、允许的作用域（如 pdf:parse, search:*）、调用次数上限及预算美分（2500 = $25.00），生成后立即复制令牌。",
      },
      {
        title: "第 2 步：每次工具调用前做一次实时鉴权计量",
        desc: "请求 /v1/agents/authorize 扣费放行；超预算自动返回 HTTP 402 拦截，越权作用域自动返回 HTTP 403：",
        code: `curl -X POST https://agents.aiptv.io/v1/agents/authorize \\\n  -H "Authorization: Bearer YOUR_AGENT_TOKEN" \\\n  -H "Content-Type: application/json" \\\n  -d '{"scope":"pdf:parse","cost_cents":5,"request_id":"req_001"}'`,
      },
      {
        title: "第 3 步：一键充值或急停熔断",
        desc: "在控制台实时查看消费进度条，支持一键充值 +$10 / +500 次，发现异常可点「一键熔断」立即吊销凭证。",
      },
    ],
  },
  machubSection: {
    title: "3. Mac mini 机群控制面（MacHub）",
    subtitle: "零公网端口暴露，将任意 Apple Silicon Mac mini（M1–M6 及后续 M 系列）快速接入云端调度与租赁交付。",
    cta: "打开机群控制台 →",
    steps: [
      {
        title: "第 1 步：在左侧选择或新建机柜集群",
        desc: "系统已默认创建一个初始机柜（也可新建自定义机柜与区域）。每个机柜需先绑定 1 台局域网内的「控制主机」。",
      },
      {
        title: "第 2 步：在控制主机 Mac mini 运行一键傻瓜装机",
        desc: "点击「⚡ 安装控制主机」复制一次性命令，打开该 Mac 的「终端（Terminal）」粘贴回车并输入开机密码；在系统设置 → 通用 → 共享中开启一次「远程登录 (SSH)」与「屏幕共享」。",
      },
      {
        title: "第 3 步：批量接入工作机并分配客户租约",
        desc: "控制主机变为绿色「在线」后，用同样方式点击「⚡ 安装工作机」接入更多机器；点击「分配租约」即可自动生成独立客户交付门户链接。",
      },
    ],
  },
  botSection: {
    title: "4. Telegram 自助机器人（@UniLicInfbot）",
    subtitle: "无需打开电脑，在 Telegram 聊天框即可领免费试用、查额度、直接发卡、看机群在线状态或问 AI 技术客服。",
    openBtn: "在 Telegram 打开 @UniLicInfbot →",
    rows: [
      ["/start", "打开交互式主菜单与三端控制台快捷入口"],
      ["/trial 姓名 邮箱", "10 秒免费领取试用密钥，并自动绑定当前 Telegram"],
      ["/bind uli_live_...", "绑定您已有的三端生产 API 密钥"],
      ["/status", "实时查询当前套餐等级与三端额度使用情况"],
      ["/keys", "查看最近签发的 10 张软件许可证"],
      ["/mint 买家邮箱 [席位] [天数]", "直接在 Telegram 内签发许可证并邮件发给买家"],
      ["/install [control|worker] [备注]", "直接在 Telegram 生成 Mac mini 一键傻瓜装机命令"],
      ["/fleet", "查看 MacHub 机柜、控制主机在线心跳与工作机数量"],
      ["直接打字提问", "Gemini AI 技术客服按中英文秒回操作指导"],
    ] as const,
  },
  faq: {
    title: "常见问题解答（FAQ）",
    itemsAiptv: [
      ["为什么登录页没有「账号」和「密码」两个框？", "本平台三端统一采用高安全性「免账密单密钥登录」，只需将开通邮件里的 uli_live_... 密钥粘贴进去即可登录，且在 Keys / Agents / MacHub 三端自动免重复登录。"],
      ["这里是看电视 / IPTV 播放器的会员账号吗？", "不是。AIPTV.io 是面向软件开发者与机房服务商的 B2B 基础设施（软件授权码、AI 智能体计费、Mac mini 机群控制），不提供任何影视频道或播放器账密。"],
      ["为什么在 MacHub 里直接添加工作机会提示被锁定（HTTP 412）？", "为保证内网安全且免开公网防火墙端口，每个机柜必须先绑定 1 台「控制主机 Mac mini」，之后即可不限数量批量接入工作机。"],
      ["支持最新的 M5、M6 Mac mini 吗？", "完全支持。底层装机脚本通过 macOS 系统命令动态识别芯片与内存，原生兼容全系 Apple Silicon（M1–M6 及后续 M 系列）。"],
    ] as const,
    itemsPlatform: [
      ["为什么登录页没有账号和密码输入框？", "MacHub 运营控制台采用单密钥免账密登录，只需粘贴开通邮件里的 uli_live_... 密钥即可进入。"],
      ["为什么必须先安装「控制主机」才能安装「工作机」？", "控制主机运行纯出站 HTTPS 守护进程，负责在您的内网代为执行工作机的 SSH/VNC 开通与回收，无需在路由器开放任何公网入站端口。"],
      ["支持 M5、M6 及后续 M 系列 Mac mini 吗？", "完全支持。脚本零外部依赖，动态识别芯片型号与配置，原生兼容全系 Apple Silicon（M1–M6 及后续 M 系列）。"],
      ["租客怎么拿到自己的 SSH / VNC 连接信息？", "您在空闲工作机上点击「分配租约」后，系统会生成专属客户交付门户链接，租客打开即可一键复制连接凭证或自助重启机器。"],
    ] as const,
  },
};

export const GUIDE_COPY: Record<Lang, GuideCopy> = { en, zh };
