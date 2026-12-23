import { Hono } from "hono";
import {
  FOUNDING_CAP,
  PLAN_META,
  STRIPE_PRO_URL,
  getFoundingStatus,
  getPlanLimits,
  isLimitExceeded,
  isPlaygroundTenant,
  normalizePlan,
} from "./plans";

type TgBindings = {
  DB: D1Database;
  CACHE?: KVNamespace;
  ADMIN_SECRET?: string;
  TELEGRAM_BOT_TOKEN?: string;
  ADMIN_TELEGRAM_CHAT_ID?: string;
  TELEGRAM_WEBHOOK_SECRET?: string;
  GEMINI_API_KEY?: string;
  RESEND_API_KEY?: string;
  RESEND_FROM?: string;
};

const HARDCODED_ADMIN_TG_ID = "7162563887";
const BOT_HANDLE = "@UniLicInfbot";
const GUIDE_URL = "https://keys.aiptv.io/guide";
const MACHUB_BASE = "https://machub.aiptv.io";
const BOOT_TTL_SEC = 1800;

async function sha256Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function toBase64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function generateEd25519KeyPair() {
  const kp = (await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"])) as CryptoKeyPair;
  const pub = new Uint8Array((await crypto.subtle.exportKey("spki", kp.publicKey)) as ArrayBuffer);
  const priv = new Uint8Array((await crypto.subtle.exportKey("pkcs8", kp.privateKey)) as ArrayBuffer);
  return { publicKey: toBase64Url(pub), privateKey: toBase64Url(priv) };
}

function generateLicenseKey(prefix = "ULI"): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const segs: string[] = [];
  for (let s = 0; s < 4; s++) {
    let seg = "";
    for (let i = 0; i < 4; i++) seg += alphabet[bytes[s * 4 + i] % alphabet.length];
    segs.push(seg);
  }
  return `${prefix}-${segs.join("-")}`;
}

function escHtml(v: unknown): string {
  return String(v == null ? "" : v)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function isAdminChat(env: TgBindings, chatId: string): boolean {
  const configured = String(env.ADMIN_TELEGRAM_CHAT_ID || "").trim();
  return chatId === HARDCODED_ADMIN_TG_ID || (Boolean(configured) && chatId === configured);
}

function detectZh(langCode?: string, text?: string): boolean {
  if (text && /[\u4e00-\u9fff]/.test(text)) return true;
  if (langCode && langCode.toLowerCase().startsWith("zh")) return true;
  return false;
}

async function getWebhookSecret(env: TgBindings): Promise<string> {
  if (env.TELEGRAM_WEBHOOK_SECRET) return env.TELEGRAM_WEBHOOK_SECRET.trim();
  const h = await sha256Hex(`${env.TELEGRAM_BOT_TOKEN || ""}:uli_tg_wh_v1`);
  return h.slice(0, 48);
}

async function tgCall(env: TgBindings, method: string, payload: Record<string, any>) {
  if (!env.TELEGRAM_BOT_TOKEN) return null;
  const res = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  }).catch(() => null);
  return res ? res.json().catch(() => null) : null;
}

async function sendMsg(env: TgBindings, chatId: string, htmlText: string, replyMarkup?: any) {
  return tgCall(env, "sendMessage", {
    chat_id: chatId,
    text: htmlText.slice(0, 4000),
    parse_mode: "HTML",
    disable_web_page_preview: true,
    ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
  });
}

async function sendResendEmail(env: TgBindings, to: string, subject: string, html: string): Promise<boolean> {
  if (!env.RESEND_API_KEY || !to) return false;
  const fromAddr = env.RESEND_FROM || "AIPTV.io Infrastructure <ops@aiptv.io>";
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from: fromAddr, to: [to], subject, html }),
  }).catch(() => null);
  return Boolean(res && res.ok);
}

async function ensureBindingsTable(db: D1Database) {
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS telegram_bindings (
        chat_id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        username TEXT,
        lang TEXT DEFAULT 'zh',
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      )`
    )
    .run()
    .catch(() => {});
}

async function getBoundTenant(db: D1Database, chatId: string) {
  await ensureBindingsTable(db);
  return db
    .prepare(
      `SELECT t.id, t.name, t.email, t.plan, t.signing_public_key
       FROM telegram_bindings b
       JOIN tenants t ON t.id = b.tenant_id
       WHERE b.chat_id = ?`
    )
    .bind(chatId)
    .first<any>()
    .catch(() => null);
}

function buildMainMenu(zh: boolean, isAdmin: boolean) {
  const rows: any[][] = zh
    ? [
        [
          { text: "🆓 领免费试用 Key", callback_data: "trial_help" },
          { text: "📖 3 分钟傻瓜指引", callback_data: "guide" },
        ],
        [
          { text: "⚡ Mac mini 一键装机", callback_data: "install_menu" },
          { text: "🖥️ 查看机群状态", callback_data: "fleet" },
        ],
        [
          { text: "🔑 授权台 Keys", url: "https://keys.aiptv.io/console" },
          { text: "🤖 智能体台 Agents", url: "https://agents.aiptv.io/console" },
        ],
        [
          { text: "🛡️ BYOK AI 网关", url: "https://byok.aiptv.io/console" },
          { text: "🏷️ 代理商发卡 Reseller", url: "https://reseller.aiptv.io/portal" },
        ],
        [
          { text: "📊 我的额度与状态", callback_data: "status" },
          { text: "🔗 绑定已有密钥", callback_data: "bind_help" },
        ],
      ]
    : [
        [
          { text: "🆓 Claim Free Trial Key", callback_data: "trial_help" },
          { text: "📖 3-Min Quickstart", callback_data: "guide" },
        ],
        [
          { text: "⚡ 1-Click Mac Install", callback_data: "install_menu" },
          { text: "🖥️ MacHub Fleet", callback_data: "fleet" },
        ],
        [
          { text: "🔑 Keys Console", url: "https://keys.aiptv.io/console" },
          { text: "🤖 Agents Console", url: "https://agents.aiptv.io/console" },
        ],
        [
          { text: "🛡️ BYOK AI Gateway", url: "https://byok.aiptv.io/console" },
          { text: "🏷️ Reseller Portal", url: "https://reseller.aiptv.io/portal" },
        ],
        [
          { text: "📊 My Quota & Status", callback_data: "status" },
          { text: "🔗 Bind Existing Key", callback_data: "bind_help" },
        ],
      ];

  if (isAdmin) {
    rows.push(
      zh
        ? [
            { text: "👑 站长实时数据 (/stats)", callback_data: "admin_stats" },
            { text: "⚙️ 打开总控后台", url: "https://keys.aiptv.io/admin?lang=zh" },
          ]
        : [
            { text: "👑 Admin Stats (/stats)", callback_data: "admin_stats" },
            { text: "⚙️ Open Admin", url: "https://keys.aiptv.io/admin?lang=en" },
          ]
    );
  }
  return { inline_keyboard: rows };
}

function renderWelcomeText(zh: boolean, isAdmin: boolean): string {
  if (zh) {
    return [
      `👋 <b>AIPTV.io 一站式自助助手（${BOT_HANDLE}）</b>`,
      "",
      `💡 <b>免账号密码，直接点下方按钮即可上手：</b>`,
      `• <b>三端通用密钥</b>（Keys / Agents / MacHub）：点「🆓 领免费试用 Key」或发 <code>/trial 姓名 邮箱</code>`,
      `• <b>BYOK AI 网关</b>（byok.aiptv.io）：3 秒免费开通，自带模型 Key 设美元硬熔断`,
      `• <b>代理商离线发卡</b>（reseller.aiptv.io）：Ed25519 离线验签、多级配额与白标门户`,
      isAdmin ? `• 👑 站长指令：<code>/stats</code> 查看实时运营数据` : null,
      "",
      `💬 不会操作？直接打字提问，AI 技术客服秒回。`,
    ]
      .filter((x): x is string => x !== null)
      .join("\n");
  }
  return [
    `👋 <b>AIPTV.io Self-Service Bot (${BOT_HANDLE})</b>`,
    "",
    `💡 <b>Passwordless &amp; Foolproof — tap any button below to start:</b>`,
    `• <b>Unified Suite</b> (Keys / Agents / MacHub): tap "🆓 Claim Free Trial Key" or send <code>/trial Name email</code>`,
    `• <b>BYOK AI Gateway</b> (byok.aiptv.io): 3s free signup with hard micro-USD caps`,
    `• <b>Reseller Licensing</b> (reseller.aiptv.io): offline Ed25519 &amp; white-label multi-tier portals`,
    isAdmin ? `• 👑 Admin: <code>/stats</code> for live KPIs` : null,
    "",
    `💬 Need help? Just type any question for instant AI support.`,
  ]
    .filter((x): x is string => x !== null)
    .join("\n");
}

function renderGuideText(zh: boolean): string {
  if (zh) {
    return [
      `📖 <b>3 分钟傻瓜式上手指引</b>`,
      ``,
      `<b>第 1 步：拿到您的唯一密钥（免账密）</b>`,
      `直接发送 <code>/trial 您的名字 您的邮箱</code>，或在控制台领取免费试用，得到 <code>uli_live_...</code> 密钥。`,
      ``,
      `<b>第 2 步：打开对应控制台，粘贴密钥登录</b>`,
      `• <b>软件授权（Keys）：</b>打开 <code>keys.aiptv.io/console</code> → 建产品 → 签发许可证 → 复制 Ed25519 公钥集成到您的软件。`,
      `• <b>AI 智能体（Agents）：</b>打开 <code>agents.aiptv.io/console</code> → 签发 Agent Token 并设美元消费上限 → 调用 <code>/v1/agents/authorize</code> 自动计量防超支。`,
      `• <b>Mac mini 机群（MacHub）：</b>直接在本机器人发 <code>/install control</code>（或去 <code>machub.aiptv.io/console</code>）生成命令，粘贴到 Mac 终端回车即可自动上线。`,
      `• <b>BYOK AI 网关：</b>打开 <code>byok.aiptv.io/console</code> → 3 秒免费开通 → 贴入模型 Key 一键生成带美元硬上限的虚拟 Key 并在线试聊。`,
      `• <b>代理商离线授权：</b>打开 <code>reseller.aiptv.io/portal</code> → 创建产品与代理钱包 → 批量发卡并接入 TS / Python / Rust 离线 SDK。`,
      ``,
      `<b>第 3 步：在 TG 里随时运维</b>`,
      `发送 <code>/bind 您的密钥</code> 绑定后，可用 <code>/status</code>、<code>/mint 买家邮箱</code>、<code>/fleet</code>、<code>/install</code> 随时在手机管理。`,
      ``,
      `🔗 完整网页图文版：${GUIDE_URL}?lang=zh`,
    ].join("\n");
  }
  return [
    `📖 <b>3-Minute Quickstart Guide</b>`,
    ``,
    `<b>Step 1 — Get your unified API key (no password needed)</b>`,
    `Send <code>/trial YourName you@company.com</code> here or sign up in any console to receive your <code>uli_live_...</code> key.`,
    ``,
    `<b>Step 2 — Paste the key into any console</b>`,
    `• <b>Keys:</b> Open <code>keys.aiptv.io/console</code> → create a product → issue a license key → verify via API or offline Ed25519.`,
    `• <b>Agents:</b> Open <code>agents.aiptv.io/console</code> → issue a scoped token with a cent-level spending cap → meter calls via <code>/v1/agents/authorize</code>.`,
    `• <b>MacHub:</b> Run <code>/install control</code> right here (or open <code>machub.aiptv.io/console</code>) and paste the 1-Click command into macOS Terminal.`,
    `• <b>BYOK AI Gateway:</b> Open <code>byok.aiptv.io/console</code> → 3s free signup → paste your LLM key to mint a dollar-capped virtual key and test live chat.`,
    `• <b>Reseller Licensing:</b> Open <code>reseller.aiptv.io/portal</code> → issue batch licenses with offline Ed25519 TS / Python / Rust SDKs.`,
    ``,
    `<b>Step 3 — Manage from Telegram</b>`,
    `Run <code>/bind uli_live_...</code> to use <code>/status</code>, <code>/mint buyer@co.com</code>, <code>/fleet</code>, and <code>/install</code> right in chat.`,
    ``,
    `🔗 Full web guide: ${GUIDE_URL}?lang=en`,
  ].join("\n");
}

async function handleStatus(env: TgBindings, chatId: string, zh: boolean) {
  const tenant = await getBoundTenant(env.DB, chatId);
  if (!tenant) {
    return sendMsg(
      env,
      chatId,
      zh
        ? `🔗 您尚未绑定账号。\n• 已有密钥请发送：<code>/bind uli_live_你的密钥</code>\n• 还没有账号请发送：<code>/trial 姓名 邮箱</code>`
        : `🔗 No account bound yet.\n• Bind existing key: <code>/bind uli_live_...</code>\n• Claim free trial: <code>/trial Name email@company.com</code>`
    );
  }
  const planKey = normalizePlan(tenant.plan);
  const meta = PLAN_META[planKey];
  const [prods, ents, agts, clss, nodes] = await Promise.all([
    env.DB.prepare(`SELECT COUNT(*) AS cnt FROM products WHERE tenant_id = ?`).bind(tenant.id).first<{ cnt: number }>(),
    env.DB.prepare(`SELECT COUNT(*) AS cnt FROM entitlements WHERE tenant_id = ?`).bind(tenant.id).first<{ cnt: number }>(),
    env.DB.prepare(`SELECT COUNT(*) AS cnt FROM agent_credentials WHERE tenant_id = ?`).bind(tenant.id).first<{ cnt: number }>(),
    env.DB.prepare(`SELECT COUNT(*) AS cnt FROM machub_clusters WHERE tenant_id = ?`).bind(tenant.id).first<{ cnt: number }>(),
    env.DB.prepare(`SELECT COUNT(*) AS cnt FROM machub_nodes WHERE tenant_id = ?`).bind(tenant.id).first<{ cnt: number }>(),
  ]);
  const cap = (n: number | null) => (meta.unlimited || n == null ? (zh ? "无限" : "Unlimited") : String(n));
  const lines = zh
    ? [
        `📊 <b>账号状态与额度</b>`,
        `• 租户：<b>${escHtml(tenant.name)}</b> (<code>${escHtml(tenant.id)}</code>)`,
        `• 邮箱：${escHtml(tenant.email)}`,
        `• 套餐：<b>${escHtml(meta.label)}</b>`,
        `• 软件产品：${prods?.cnt || 0} / ${cap(meta.limits.keys_products)}`,
        `• 许可证数：${ents?.cnt || 0} / ${cap(meta.limits.keys_entitlements)}`,
        `• AI 智能体：${agts?.cnt || 0} / ${cap(meta.limits.agents_credentials)}`,
        `• MacHub 机柜：${clss?.cnt || 0} / ${cap(meta.limits.machub_clusters)}`,
        `• Mac mini 节点：${nodes?.cnt || 0} / ${cap(meta.limits.machub_nodes)}`,
      ]
    : [
        `📊 <b>Account Status & Quota</b>`,
        `• Tenant: <b>${escHtml(tenant.name)}</b> (<code>${escHtml(tenant.id)}</code>)`,
        `• Email: ${escHtml(tenant.email)}`,
        `• Plan: <b>${escHtml(meta.label)}</b>`,
        `• Products: ${prods?.cnt || 0} / ${cap(meta.limits.keys_products)}`,
        `• Licenses: ${ents?.cnt || 0} / ${cap(meta.limits.keys_entitlements)}`,
        `• AI Agents: ${agts?.cnt || 0} / ${cap(meta.limits.agents_credentials)}`,
        `• MacHub Clusters: ${clss?.cnt || 0} / ${cap(meta.limits.machub_clusters)}`,
        `• Mac mini Nodes: ${nodes?.cnt || 0} / ${cap(meta.limits.machub_nodes)}`,
      ];
  return sendMsg(env, chatId, lines.join("\n"), {
    inline_keyboard: [
      zh
        ? [
            { text: "🔑 查看最近许可证", callback_data: "keys" },
            { text: "⚡ Mac mini 一键装机", callback_data: "install_menu" },
          ]
        : [
            { text: "🔑 Recent Licenses", callback_data: "keys" },
            { text: "⚡ 1-Click Mac Install", callback_data: "install_menu" },
          ],
    ],
  });
}

async function handleKeysList(env: TgBindings, chatId: string, zh: boolean) {
  const tenant = await getBoundTenant(env.DB, chatId);
  if (!tenant) return handleStatus(env, chatId, zh);

  const rows = await env.DB.prepare(
    `SELECT license_key, customer_email, status, active_activations_count, max_activations
     FROM entitlements WHERE tenant_id = ? ORDER BY created_at DESC LIMIT 10`
  )
    .bind(tenant.id)
    .all<any>();
  const list = rows.results || [];
  if (!list.length) {
    return sendMsg(
      env,
      chatId,
      zh
        ? `🔑 当前还没有签发任何许可证。\n直接发送 <code>/mint buyer@company.com</code> 即可立即签发一张！`
        : `🔑 No license keys issued yet.\nSend <code>/mint buyer@company.com</code> to mint your first key!`
    );
  }
  const lines = [zh ? `🔑 <b>最近 ${list.length} 张许可证：</b>` : `🔑 <b>Latest ${list.length} License Keys:</b>`];
  for (const e of list) {
    const icon = e.status === "active" ? "🟢" : "🔴";
    lines.push(
      `${icon} <code>${escHtml(e.license_key)}</code> — ${escHtml(e.customer_email || "-")} (${e.active_activations_count}/${e.max_activations})`
    );
  }
  lines.push(zh ? `\n发卡命令：<code>/mint 买家邮箱 [席位数] [有效天数]</code>` : `\nMint new key: <code>/mint buyer@co.com [seats] [days]</code>`);
  return sendMsg(env, chatId, lines.join("\n"));
}

async function handleMint(env: TgBindings, chatId: string, args: string[], zh: boolean) {
  const tenant = await getBoundTenant(env.DB, chatId);
  if (!tenant) return handleStatus(env, chatId, zh);

  const email = (args[0] || "").trim().toLowerCase();
  if (!email || !email.includes("@")) {
    return sendMsg(
      env,
      chatId,
      zh
        ? `用法：<code>/mint buyer@company.com [席位数] [有效天数]</code>\n示例：<code>/mint alice@acme.io 2 365</code>`
        : `Usage: <code>/mint buyer@company.com [seats] [days]</code>\nExample: <code>/mint alice@acme.io 2 365</code>`
    );
  }

  if (!isPlaygroundTenant(tenant.id)) {
    const planKey = normalizePlan(tenant.plan);
    const limit = getPlanLimits(planKey).keys_entitlements;
    const cnt = await env.DB.prepare(`SELECT COUNT(*) AS cnt FROM entitlements WHERE tenant_id = ?`)
      .bind(tenant.id)
      .first<{ cnt: number }>();
    if (isLimitExceeded(cnt?.cnt || 0, limit)) {
      return sendMsg(
        env,
        chatId,
        zh
          ? `⚠️ 您的 ${planKey.toUpperCase()} 套餐许可证已达上限（${limit}）。升级：${STRIPE_PRO_URL}`
          : `⚠️ License limit (${limit}) reached for your ${planKey.toUpperCase()} plan. Upgrade: ${STRIPE_PRO_URL}`
      );
    }
  }

  let prod = await env.DB.prepare(
    `SELECT id, max_activations, default_validity_days FROM products WHERE tenant_id = ? ORDER BY created_at ASC LIMIT 1`
  )
    .bind(tenant.id)
    .first<any>();
  if (!prod) {
    const newProdId = `prod_${crypto.randomUUID().slice(0, 8)}`;
    await env.DB.prepare(
      `INSERT INTO products (id, tenant_id, name, external_price_map, entitlement_type, max_activations, default_validity_days, grace_period_days, revoke_on_refund, delivery_channels)
       VALUES (?, ?, 'Default Product', '{}', 'license_key', 2, 365, 7, 1, '["email"]')`
    )
      .bind(newProdId, tenant.id)
      .run();
    prod = { id: newProdId, max_activations: 2, default_validity_days: 365 };
  }

  const seats = Math.max(1, Number(args[1]) || Number(prod.max_activations) || 2);
  const days = args[2] === "0" ? 0 : Math.max(1, Number(args[2]) || Number(prod.default_validity_days) || 365);
  const now = Math.floor(Date.now() / 1000);
  const expiresAt = days > 0 ? now + days * 86400 : null;
  const entId = `ent_${crypto.randomUUID().slice(0, 8)}`;
  const licenseKey = generateLicenseKey("ULI");
  const keyHash = await sha256Hex(licenseKey);

  await env.DB.prepare(
    `INSERT INTO entitlements (id, tenant_id, product_id, license_key, key_hash, customer_email, source_provider, status, max_activations, active_activations_count, expires_at, metadata)
     VALUES (?, ?, ?, ?, ?, ?, 'telegram_bot', 'active', ?, 0, ?, '{}')`
  )
    .bind(entId, tenant.id, prod.id, licenseKey, keyHash, email, seats, expiresAt)
    .run();

  const emailSent = await sendResendEmail(
    env,
    email,
    `Your License Key from ${tenant.name} / 您的软件授权密钥`,
    `<h2>Your Software License Key / 您的软件许可证</h2><p><strong>License Key / 授权密钥:</strong> <code>${licenseKey}</code></p><p><strong>Max Devices / 最大设备数:</strong> ${seats}</p>`
  );
  await env.DB.prepare(
    `INSERT INTO delivery_logs (id, tenant_id, entitlement_id, channel, recipient, status) VALUES (?, ?, ?, 'email', ?, ?)`
  )
    .bind(`dlv_${crypto.randomUUID().slice(0, 8)}`, tenant.id, entId, email, emailSent ? "sent" : "failed")
    .run()
    .catch(() => {});

  return sendMsg(
    env,
    chatId,
    zh
      ? `✅ <b>许可证签发成功！</b>\n• 授权码：<code>${escHtml(licenseKey)}</code>\n• 买家：${escHtml(email)}\n• 席位：${seats} 台 · 有效期：${days === 0 ? "永久" : `${days} 天`}\n• 邮件交付：${emailSent ? "已发送" : "未配置发信"}`
      : `✅ <b>License Key Minted!</b>\n• Key: <code>${escHtml(licenseKey)}</code>\n• Buyer: ${escHtml(email)}\n• Seats: ${seats} · Validity: ${days === 0 ? "Lifetime" : `${days} days`}\n• Email Sent: ${emailSent ? "Yes" : "No"}`
  );
}

async function issueBootstrapInTg(
  env: TgBindings,
  chatId: string,
  tenant: any,
  clusterId: string,
  role: "control" | "worker",
  label: string,
  zh: boolean
) {
  if (!env.CACHE) {
    return sendMsg(env, chatId, zh ? "❌ 装机口令缓存服务暂不可用。" : "❌ Bootstrap KV cache is unavailable.");
  }

  const cluster = await env.DB.prepare(
    `SELECT id, name FROM machub_clusters WHERE id = ? AND tenant_id = ?`
  )
    .bind(clusterId, tenant.id)
    .first<any>();
  if (!cluster) {
    return sendMsg(env, chatId, zh ? "❌ 未找到对应机柜集群。" : "❌ Rack cluster not found.");
  }

  if (role === "worker") {
    const ctrl = await env.DB.prepare(
      `SELECT id FROM machub_nodes WHERE cluster_id = ? AND role = 'control' LIMIT 1`
    )
      .bind(clusterId)
      .first<any>();
    if (!ctrl) {
      return sendMsg(
        env,
        chatId,
        zh
          ? `🔒 <b>需要先安装控制主机（HTTP 412）</b>\n机柜 <b>${escHtml(cluster.name)}</b>（<code>${escHtml(cluster.id)}</code>）尚未绑定控制主机 Mac mini，请先安装 1 台控制主机后再纳管工作机。`
          : `🔒 <b>Control Host Required First (HTTP 412)</b>\nCluster <b>${escHtml(cluster.name)}</b> (<code>${escHtml(cluster.id)}</code>) has no Control Host Mac mini bound yet. Install a Control Host first.`,
        {
          inline_keyboard: [
            [
              {
                text: zh ? `⚡ 立即生成「控制主机」装机命令` : `⚡ Generate Control Host Command`,
                callback_data: `inst:c:${cluster.id}`,
              },
            ],
          ],
        }
      );
    }
  }

  if (!isPlaygroundTenant(tenant.id)) {
    const limits = getPlanLimits(tenant.plan);
    const nCnt = await env.DB.prepare(`SELECT COUNT(*) AS cnt FROM machub_nodes WHERE tenant_id = ?`)
      .bind(tenant.id)
      .first<{ cnt: number }>();
    if (isLimitExceeded(nCnt?.cnt || 0, limits.machub_nodes)) {
      return sendMsg(
        env,
        chatId,
        zh
          ? `⚠️ 您的套餐最多支持 <b>${limits.machub_nodes}</b> 台 Mac mini 节点，当前已达上限。升级套餐：${STRIPE_PRO_URL}`
          : `⚠️ Your plan allows up to <b>${limits.machub_nodes}</b> Mac mini nodes. Upgrade to expand: ${STRIPE_PRO_URL}`
      );
    }
  }

  const token = `mhb_${crypto.randomUUID().replace(/-/g, "")}`;
  await env.CACHE.put(
    `machub_boot:${token}`,
    JSON.stringify({
      tenant_id: tenant.id,
      tenant_plan: tenant.plan,
      cluster_id: cluster.id,
      role,
      label: (label || "").trim().slice(0, 64),
      created_at: Math.floor(Date.now() / 1000),
    }),
    { expirationTtl: BOOT_TTL_SEC }
  );

  const scriptUrl = `${MACHUB_BASE}/v1/machub/bootstrap/install.sh?token=${token}`;
  const installCmd = `curl -fsSL "${scriptUrl}" -o /tmp/machub-install.sh && sudo bash /tmp/machub-install.sh`;
  const uninstallCmd = `curl -fsSL "${MACHUB_BASE}/v1/machub/bootstrap/uninstall.sh" -o /tmp/machub-uninstall.sh && sudo bash /tmp/machub-uninstall.sh`;
  const roleLabel =
    role === "control"
      ? zh
        ? "控制主机（Control Host）"
        : "Control Host"
      : zh
        ? "工作机（Worker Mac）"
        : "Worker Mac";

  return sendMsg(
    env,
    chatId,
    zh
      ? [
          `⚡ <b>Mac mini 一键装机命令已生成</b>`,
          `• 机柜：<b>${escHtml(cluster.name)}</b>（<code>${escHtml(cluster.id)}</code>）`,
          `• 角色：<b>${roleLabel}</b>${label ? ` · 备注：<code>${escHtml(label)}</code>` : ""}`,
          `• 有效期：30 分钟（单次有效）`,
          ``,
          `<b>📋 复制并在 Mac mini 终端执行：</b>`,
          `<pre>${escHtml(installCmd)}</pre>`,
          ``,
          `<b>3 步完成上线：</b>`,
          `1️⃣ 打开 Mac mini 的「终端（Terminal）」粘贴回车并输入开机密码`,
          `2️⃣ 在「系统设置 → 通用 → 共享」开启一次<b>远程登录 (SSH)</b> 与<b>屏幕共享</b>`,
          `3️⃣ 安装完毕后发送 <code>/fleet</code> 即可看到该机器变绿上线`,
          ``,
          `如需卸载：<code>${escHtml(uninstallCmd)}</code>`,
        ].join("\n")
      : [
          `⚡ <b>1-Click Mac mini Install Command Ready</b>`,
          `• Cluster: <b>${escHtml(cluster.name)}</b> (<code>${escHtml(cluster.id)}</code>)`,
          `• Role: <b>${roleLabel}</b>${label ? ` · Label: <code>${escHtml(label)}</code>` : ""}`,
          `• Expires: 30 min (single-use)`,
          ``,
          `<b>📋 Copy &amp; run in macOS Terminal:</b>`,
          `<pre>${escHtml(installCmd)}</pre>`,
          ``,
          `<b>3 Steps on your Mac mini:</b>`,
          `1️⃣ Paste into <b>Terminal</b> &amp; enter your macOS password`,
          `2️⃣ Enable <b>Remote Login (SSH)</b> &amp; <b>Screen Sharing</b> once in System Settings → General → Sharing`,
          `3️⃣ Run <code>/fleet</code> here to confirm the node is online`,
          ``,
          `Uninstall: <code>${escHtml(uninstallCmd)}</code>`,
        ].join("\n"),
    {
      inline_keyboard: [
        zh
          ? [
              { text: "🖥️ 查看机群上线状态", callback_data: "fleet" },
              { text: "🌐 打开机群控制台", url: `${MACHUB_BASE}/console` },
            ]
          : [
              { text: "🖥️ Check Fleet Status", callback_data: "fleet" },
              { text: "🌐 Open MacHub Console", url: `${MACHUB_BASE}/console` },
            ],
      ],
    }
  );
}

async function handleInstallMenu(env: TgBindings, chatId: string, zh: boolean) {
  const tenant = await getBoundTenant(env.DB, chatId);
  if (!tenant) return handleStatus(env, chatId, zh);

  let clustersRes = await env.DB.prepare(
    `SELECT id, name, region FROM machub_clusters WHERE tenant_id = ? ORDER BY rowid DESC LIMIT 6`
  )
    .bind(tenant.id)
    .all<any>()
    .catch(() => ({ results: [] }));
  let clusters = clustersRes.results || [];

  if (!clusters.length) {
    const newId = `cls_${crypto.randomUUID().slice(0, 8)}`;
    await env.DB.prepare(
      `INSERT INTO machub_clusters (id, tenant_id, name, region, status) VALUES (?, ?, 'rack-01', 'global', 'pending_control')`
    )
      .bind(newId, tenant.id)
      .run();
    clusters = [{ id: newId, name: "rack-01", region: "global" }];
  }

  const ctrlRows = await env.DB.prepare(
    `SELECT cluster_id FROM machub_nodes WHERE tenant_id = ? AND role = 'control'`
  )
    .bind(tenant.id)
    .all<any>()
    .catch(() => ({ results: [] }));
  const hasCtrlSet = new Set((ctrlRows.results || []).map((r: any) => r.cluster_id));

  const keyboard: any[][] = clusters.map((cl: any) => {
    const tag = hasCtrlSet.has(cl.id) ? "🟢" : "🟡";
    return [
      {
        text: zh ? `${tag} 主控 · ${cl.name}` : `${tag} Ctrl · ${cl.name}`,
        callback_data: `inst:c:${cl.id}`,
      },
      {
        text: zh ? `⚡ 工作机 · ${cl.name}` : `⚡ Worker · ${cl.name}`,
        callback_data: `inst:w:${cl.id}`,
      },
    ];
  });

  return sendMsg(
    env,
    chatId,
    zh
      ? [
          `⚡ <b>Mac mini 一键傻瓜装机</b>`,
          `请选择下方机柜与角色，立即生成 30 分钟单次有效装机命令（全系 Apple Silicon M1–M6 及后续 M 系列免配置直连）：`,
          ``,
          `💡 也可直接输入命令并附带备注名：`,
          `• <code>/install control mac-ctrl-01</code>`,
          `• <code>/install worker mac-m4-02</code>`,
        ].join("\n")
      : [
          `⚡ <b>1-Click Mac mini Installer</b>`,
          `Choose a rack cluster &amp; role below to generate a 30-min single-use install command (supports Apple Silicon M1–M6 &amp; future M-Series):`,
          ``,
          `💡 Or send with an optional label:`,
          `• <code>/install control mac-ctrl-01</code>`,
          `• <code>/install worker mac-m4-02</code>`,
        ].join("\n"),
    { inline_keyboard: keyboard }
  );
}

async function handleInstallCmd(env: TgBindings, chatId: string, args: string[], zh: boolean) {
  const tenant = await getBoundTenant(env.DB, chatId);
  if (!tenant) return handleStatus(env, chatId, zh);
  if (!args.length) return handleInstallMenu(env, chatId, zh);

  const rawRole = (args[0] || "").toLowerCase();
  let role: "control" | "worker" | null = null;
  if (rawRole === "control" || rawRole === "ctrl" || rawRole === "c") role = "control";
  else if (rawRole === "worker" || rawRole === "wrk" || rawRole === "w") role = "worker";
  if (!role) return handleInstallMenu(env, chatId, zh);

  const label = args.slice(1).join(" ").trim();
  let cluster = await env.DB.prepare(
    `SELECT id FROM machub_clusters WHERE tenant_id = ? ORDER BY rowid DESC LIMIT 1`
  )
    .bind(tenant.id)
    .first<{ id: string }>();

  if (!cluster) {
    const newId = `cls_${crypto.randomUUID().slice(0, 8)}`;
    await env.DB.prepare(
      `INSERT INTO machub_clusters (id, tenant_id, name, region, status) VALUES (?, ?, 'rack-01', 'global', 'pending_control')`
    )
      .bind(newId, tenant.id)
      .run();
    cluster = { id: newId };
  }

  return issueBootstrapInTg(env, chatId, tenant, cluster.id, role, label, zh);
}

async function handleFleet(env: TgBindings, chatId: string, zh: boolean) {
  const tenant = await getBoundTenant(env.DB, chatId);
  if (!tenant) return handleStatus(env, chatId, zh);

  const [clustersRes, nodesRes] = await Promise.all([
    env.DB.prepare(`SELECT id, name, region, status FROM machub_clusters WHERE tenant_id = ? ORDER BY rowid DESC LIMIT 10`)
      .bind(tenant.id)
      .all<any>()
      .catch(() => ({ results: [] })),
    env.DB.prepare(`SELECT id, cluster_id, role, hostname, last_heartbeat_at FROM machub_nodes WHERE tenant_id = ?`)
      .bind(tenant.id)
      .all<any>()
      .catch(() => ({ results: [] })),
  ]);

  const clusters = clustersRes.results || [];
  const nodes = nodesRes.results || [];
  if (!clusters.length) {
    return sendMsg(
      env,
      chatId,
      zh
        ? `🖥️ 暂无机柜集群，点击下方按钮可自动初始化机柜并生成一键装机命令：`
        : `🖥️ No rack clusters yet. Tap below to initialize a starter rack and generate your 1-Click install command:`,
      {
        inline_keyboard: [
          [{ text: zh ? "⚡ Mac mini 一键装机" : "⚡ 1-Click Mac Install", callback_data: "install_menu" }],
        ],
      }
    );
  }

  const now = Math.floor(Date.now() / 1000);
  const lines = [zh ? `🖥️ <b>MacHub 机群实时状态（${clusters.length} 个机柜）：</b>` : `🖥️ <b>MacHub Fleet Status (${clusters.length} racks):</b>`];
  for (const cl of clusters) {
    const clNodes = nodes.filter((n: any) => n.cluster_id === cl.id);
    const ctrl = clNodes.find((n: any) => n.role === "control");
    const workers = clNodes.filter((n: any) => n.role !== "control");
    const ctrlOnline = Boolean(ctrl && ctrl.last_heartbeat_at && now - Number(ctrl.last_heartbeat_at) <= 90);
    const ctrlBadge = ctrl
      ? ctrlOnline
        ? zh
          ? "🟢 主控在线"
          : "🟢 Ctrl Online"
        : zh
          ? "🔴 主控离线"
          : "🔴 Ctrl Offline"
      : zh
        ? "🟡 待绑主控"
        : "🟡 Needs Ctrl";
    lines.push(`• <b>${escHtml(cl.name)}</b> (<code>${escHtml(cl.id)}</code>) — ${ctrlBadge} · ${workers.length} ${zh ? "台工作机" : "workers"}`);
  }

  return sendMsg(env, chatId, lines.join("\n"), {
    inline_keyboard: [
      zh
        ? [
            { text: "⚡ 生成一键装机命令", callback_data: "install_menu" },
            { text: "🌐 打开机群控制台", url: `${MACHUB_BASE}/console` },
          ]
        : [
            { text: "⚡ 1-Click Install Cmd", callback_data: "install_menu" },
            { text: "🌐 Open MacHub Console", url: `${MACHUB_BASE}/console` },
          ],
    ],
  });
}

async function handleTrial(env: TgBindings, chatId: string, username: string, args: string[], zh: boolean) {
  if (args.length < 2) {
    return sendMsg(
      env,
      chatId,
      zh
        ? `🆓 <b>10 秒领取免费试用密钥</b>\n请按格式发送：\n<code>/trial 您的名字 您的邮箱</code>\n示例：<code>/trial 张三 ops@company.com</code>`
        : `🆓 <b>Claim Free Trial API Key</b>\nSend:\n<code>/trial YourName you@company.com</code>\nExample: <code>/trial Alex ops@company.com</code>`
    );
  }
  const email = (args[args.length - 1] || "").trim().toLowerCase().slice(0, 160);
  const name = args.slice(0, -1).join(" ").trim().slice(0, 80);
  if (!name || !email.includes("@")) {
    return sendMsg(
      env,
      chatId,
      zh ? `❌ 格式有误，示例：<code>/trial 张三 ops@company.com</code>` : `❌ Invalid format. Example: <code>/trial Alex ops@company.com</code>`
    );
  }

  const existing = await env.DB.prepare(`SELECT id FROM tenants WHERE email = ?`).bind(email).first<{ id: string }>();
  if (existing) {
    return sendMsg(
      env,
      chatId,
      zh
        ? `⚠️ 邮箱 <code>${escHtml(email)}</code> 已注册过账号。\n请从开通邮件里复制您的 <code>uli_live_...</code> 密钥，发送 <code>/bind 你的密钥</code> 绑定即可。`
        : `⚠️ Email <code>${escHtml(email)}</code> is already registered.\nSend <code>/bind uli_live_...</code> with your existing key to link it here.`
    );
  }

  const founding = await getFoundingStatus(env.DB);
  const assignedPlan = founding.open ? "founding" : "free";
  const foundingSeat = founding.open ? founding.claimed + 1 : null;
  const tenantId = `ten_${crypto.randomUUID().slice(0, 8)}`;
  const rawApiKey = `uli_live_${crypto.randomUUID().replace(/-/g, "")}${crypto.randomUUID().slice(0, 8)}`;
  const keyHash = await sha256Hex(rawApiKey);
  const { publicKey, privateKey } = await generateEd25519KeyPair();

  await env.DB.prepare(
    `INSERT INTO tenants (id, name, email, api_key_hash, signing_public_key, signing_private_key, plan)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(tenantId, name, email, keyHash, publicKey, privateKey, assignedPlan)
    .run();

  const prodId = `prod_${crypto.randomUUID().slice(0, 8)}`;
  const clusterId = `cls_${crypto.randomUUID().slice(0, 8)}`;
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO products (id, tenant_id, name, external_price_map, entitlement_type, max_activations, default_validity_days, grace_period_days, revoke_on_refund, delivery_channels)
       VALUES (?, ?, 'Starter Product', '{}', 'license_key', 2, 365, 7, 1, '["email"]')`
    ).bind(prodId, tenantId),
    env.DB.prepare(
      `INSERT INTO machub_clusters (id, tenant_id, name, region, status)
       VALUES (?, ?, 'rack-01', 'global', 'pending_control')`
    ).bind(clusterId, tenantId),
  ]);

  await ensureBindingsTable(env.DB);
  const now = Math.floor(Date.now() / 1000);
  await env.DB.prepare(
    `INSERT INTO telegram_bindings (chat_id, tenant_id, username, lang, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(chat_id) DO UPDATE SET tenant_id=excluded.tenant_id, username=excluded.username, lang=excluded.lang, updated_at=excluded.updated_at`
  )
    .bind(chatId, tenantId, username, zh ? "zh" : "en", now, now)
    .run();

  const subject = foundingSeat
    ? `Welcome Founding #${foundingSeat}/${FOUNDING_CAP} — Your AIPTV.io API Key / 您的三端通用密钥`
    : `Your AIPTV.io Free Trial API Key / 您的三端通用密钥`;
  const emailHtml = [
    `<div style="font-family:-apple-system,sans-serif;line-height:1.6;color:#111;">`,
    `<h2>Welcome ${escHtml(name)} / 欢迎使用 AIPTV.io！</h2>`,
    `<div style="background:#f0fdf4;border:1px solid #86efac;border-radius:8px;padding:12px 14px;margin:12px 0;">`,
    `<strong>💡 免账号密码登录 / Passwordless Login：</strong><br/>无需账号密码，直接复制下方密钥粘贴进任意控制台即可登录：<br/>`,
    `<code style="font-size:14px;background:#fff;padding:4px 8px;border-radius:4px;display:inline-block;margin-top:6px;">${rawApiKey}</code>`,
    `</div>`,
    `<ul>`,
    `<li><b>Keys 授权台：</b><a href="https://keys.aiptv.io/console">keys.aiptv.io/console</a></li>`,
    `<li><b>Agents 智能体台：</b><a href="https://agents.aiptv.io/console">agents.aiptv.io/console</a></li>`,
    `<li><b>MacHub 机群台：</b><a href="https://machub.aiptv.io/console">machub.aiptv.io/console</a>（已初始化机柜 <code>${clusterId}</code>）</li>`,
    `<li><b>3 分钟上手指引：</b><a href="${GUIDE_URL}">${GUIDE_URL}</a></li>`,
    `</ul>`,
    `</div>`,
  ].join("");
  await sendResendEmail(env, email, subject, emailHtml);

  if (!isAdminChat(env, chatId)) {
    const adminTarget = String(env.ADMIN_TELEGRAM_CHAT_ID || HARDCODED_ADMIN_TG_ID).trim();
    await sendMsg(
      env,
      adminTarget,
      `🤖 <b>New Trial via ${BOT_HANDLE}</b>\nPlan: ${assignedPlan.toUpperCase()}${foundingSeat ? ` (#${foundingSeat}/${FOUNDING_CAP})` : ""}\nName: ${escHtml(name)}\nEmail: ${escHtml(email)}\nTenant: <code>${tenantId}</code>`
    );
  }

  return sendMsg(
    env,
    chatId,
    zh
      ? [
          `🎉 <b>开通成功${foundingSeat ? `（创始第 #${foundingSeat}/${FOUNDING_CAP} 席无限试用）` : "（免费试用）"}！</b>`,
          ``,
          `🔑 <b>您的三端通用生产密钥（免账号密码）：</b>`,
          `<code>${escHtml(rawApiKey)}</code>`,
          ``,
          `<b>接下来 3 步：</b>`,
          `1️⃣ 长按复制上方 <code>uli_live_...</code> 密钥`,
          `2️⃣ 点击下方任意控制台按钮，直接粘贴登录（无需账密）`,
          `3️⃣ 当前 Telegram 已自动绑定，随时发送 <code>/install</code> 一键装机，或用 <code>/status</code>、<code>/mint</code>、<code>/fleet</code> 管理`,
        ].join("\n")
      : [
          `🎉 <b>Account Provisioned${foundingSeat ? ` (Founding #${foundingSeat}/${FOUNDING_CAP} Unlimited)` : " (Free Trial)"}!</b>`,
          ``,
          `🔑 <b>Your Unified API Key (no password needed):</b>`,
          `<code>${escHtml(rawApiKey)}</code>`,
          ``,
          `<b>Next 3 steps:</b>`,
          `1️⃣ Copy the <code>uli_live_...</code> key above`,
          `2️⃣ Open any console below and paste it to sign in`,
          `3️⃣ Your Telegram is now bound — use <code>/install</code>, <code>/status</code>, <code>/mint</code>, or <code>/fleet</code> anytime`,
        ].join("\n"),
    buildMainMenu(zh, isAdminChat(env, chatId))
  );
}

async function handleAdminStats(env: TgBindings, chatId: string, zh: boolean) {
  if (!isAdminChat(env, chatId)) {
    return sendMsg(env, chatId, zh ? "⛔ 仅管理员可使用此命令。" : "⛔ Admin only.");
  }
  const [founding, tensRes, fbRes] = await Promise.all([
    getFoundingStatus(env.DB),
    env.DB.prepare(`SELECT id, name, email, plan, created_at FROM tenants ORDER BY created_at DESC LIMIT 120`).all<any>(),
    env.DB.prepare(`SELECT COUNT(*) AS cnt FROM feedback_tickets WHERE status = 'open'`).first<{ cnt: number }>(),
  ]);
  const all = tensRes.results || [];
  const real = all.filter((t: any) => {
    const e = String(t.email || "").toLowerCase();
    const n = String(t.name || "").toLowerCase();
    return (
      !isPlaygroundTenant(t.id) &&
      t.id !== "ten_playground" &&
      t.id !== "ten_lic_playground" &&
      t.id !== "ten_machub_playground" &&
      !e.includes("playground@aiptv.io") &&
      e !== "test@aiptv.io" &&
      n !== "smoke test"
    );
  });
  const paid = real.filter((t: any) => t.plan === "pro" || t.plan === "enterprise").length;
  const latest = real.slice(0, 5).map((t: any) => `• <b>${escHtml(t.name)}</b> [${String(t.plan).toUpperCase()}] — ${escHtml(t.email)}`);

  return sendMsg(
    env,
    chatId,
    [
      `👑 <b>AIPTV.io 站长实时数据</b>`,
      `• 创始 100 名已领：<b>${founding.claimed} / ${founding.cap}</b>`,
      `• 真实付费客户（PRO/ENT）：<b>${paid}</b>`,
      `• 真实租户总数：<b>${real.length}</b>（已排除 ${all.length - real.length} 个沙盒/测试）`,
      `• 待处理反馈工单：<b>${fbRes?.cnt || 0}</b>`,
      ``,
      `<b>最近真实租户：</b>`,
      ...(latest.length ? latest : ["暂无"]),
    ].join("\n"),
    {
      inline_keyboard: [[{ text: "⚙️ 打开 /admin 总控后台", url: "https://keys.aiptv.io/admin?lang=zh" }]],
    }
  );
}

async function askGeminiSupport(env: TgBindings, userText: string, zh: boolean, tenant: any): Promise<string> {
  if (!env.GEMINI_API_KEY) {
    return zh
      ? `请发送 <code>/guide</code> 查看 3 分钟上手指引，或访问 ${GUIDE_URL}?lang=zh`
      : `Send <code>/guide</code> for the 3-minute quickstart, or visit ${GUIDE_URL}?lang=en`;
  }
  const sysPrompt = [
    "You are the concise, helpful technical support assistant for AIPTV.io inside Telegram bot @UniLicInfbot.",
    "Platform facts:",
    "1. AIPTV.io is a B2B developer & Mac mini operator SaaS with 5 services: Keys (keys.aiptv.io/console), Agents (agents.aiptv.io/console), MacHub (machub.aiptv.io/console, 1-Click Mac mini fleet control), BYOK AI Gateway (byok.aiptv.io/console, 3s free signup, zero-plaintext multi-LLM proxy with micro-USD hard caps & Telegram alerts), and Reseller License Manager (reseller.aiptv.io/portal, offline Ed25519 licensing, multi-tier reseller ledgers & white-label portals).",
    "2. Login is PASSWORDLESS: there is NO username/password. Users paste their unified uli_live_... API key into any console.",
    "3. This is NOT a consumer IPTV / TV streaming app. If a user asks about TV channels or player login credentials, clarify politely that AIPTV.io is developer software licensing & Mac mini fleet infrastructure.",
    "4. In MacHub, operators must bind 1 Control Host Mac mini before onboarding Worker Mac minis (otherwise HTTP 412). Users can generate a 1-Click install command right inside this bot via /install control or /install worker.",
    "5. Users can run /trial Name email, /bind uli_live_..., /install, /status, /keys, /mint email, /fleet, /guide directly in this bot.",
    tenant ? `Current user is bound to tenant "${tenant.name}" (plan: ${tenant.plan}).` : "Current user has not bound an API key yet.",
    `Respond in ${zh ? "Simplified Chinese" : "English"}, concise (under 180 words), plain text (no raw HTML tags), actionable step-by-step.`,
  ].join("\n");

  for (const model of ["gemini-3.5-flash-lite", "gemini-2.5-flash", "gemini-2.0-flash"]) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: `${sysPrompt}\n\nUser message: ${userText.slice(0, 800)}` }] }],
          generationConfig: { temperature: 0.3, maxOutputTokens: 500 },
        }),
      }
    ).catch(() => null);
    if (res && res.ok) {
      const data: any = await res.json().catch(() => null);
      const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (reply) return escHtml(reply.trim());
    }
  }

  return zh
    ? `暂时无法连接 AI 助手，请先发送 <code>/guide</code> 查看 3 分钟傻瓜指引，或打开 ${GUIDE_URL}?lang=zh`
    : `AI assistant is temporarily busy. Send <code>/guide</code> for the quickstart or visit ${GUIDE_URL}?lang=en`;
}

export const telegramRoutes = new Hono<{ Bindings: TgBindings }>();

telegramRoutes.post("/setup", async (c) => {
  if (!c.env.ADMIN_SECRET || c.req.header("X-Admin-Secret") !== c.env.ADMIN_SECRET) {
    return c.json({ ok: false, error: "UNAUTHORIZED" }, 401);
  }
  if (!c.env.TELEGRAM_BOT_TOKEN) {
    return c.json({ ok: false, error: "TELEGRAM_BOT_TOKEN_NOT_CONFIGURED" }, 503);
  }

  const webhookUrl = "https://keys.aiptv.io/v1/telegram/webhook";
  const secretToken = await getWebhookSecret(c.env);

  const [whRes, cmdRes, meRes] = await Promise.all([
    tgCall(c.env, "setWebhook", {
      url: webhookUrl,
      secret_token: secretToken,
      allowed_updates: ["message", "callback_query"],
      drop_pending_updates: false,
    }),
    tgCall(c.env, "setMyCommands", {
      commands: [
        { command: "start", description: "打开主菜单 / Open Main Menu" },
        { command: "guide", description: "3 分钟傻瓜上手指引 / 3-Min Quickstart" },
        { command: "install", description: "Mac mini 一键装机 (/install control|worker)" },
        { command: "fleet", description: "查看 MacHub 机群在线状态 / Fleet Status" },
        { command: "trial", description: "领免费试用 Key (/trial 姓名 邮箱)" },
        { command: "bind", description: "绑定已有 API 密钥 (/bind uli_live_...)" },
        { command: "status", description: "查看套餐与额度 / Quota & Status" },
        { command: "keys", description: "查看最近许可证 / Recent Licenses" },
        { command: "mint", description: "签发新许可证 (/mint 买家邮箱)" },
        { command: "unbind", description: "解绑当前账号 / Unbind Key" },
      ],
    }),
    tgCall(c.env, "getMe", {}),
  ]);

  return c.json({
    ok: Boolean(whRes?.ok && cmdRes?.ok),
    bot_username: meRes?.result?.username ? `@${meRes.result.username}` : BOT_HANDLE,
    webhook_url: webhookUrl,
    webhook: whRes,
    commands: cmdRes,
  });
});

telegramRoutes.post("/webhook", async (c) => {
  if (!c.env.TELEGRAM_BOT_TOKEN) return c.json({ ok: true, ignored: true });

  const expectedSecret = await getWebhookSecret(c.env);
  const incomingSecret = c.req.header("X-Telegram-Bot-Api-Secret-Token") || "";
  if (incomingSecret !== expectedSecret) {
    return c.json({ ok: false, error: "INVALID_SECRET" }, 401);
  }

  const update = await c.req.json<any>().catch(() => null);
  if (!update) return c.json({ ok: true });

  if (update.callback_query) {
    const cq = update.callback_query;
    const chatId = String(cq.message?.chat?.id || cq.from?.id || "");
    const zh = detectZh(cq.from?.language_code, cq.message?.text);
    const data = String(cq.data || "");
    await tgCall(c.env, "answerCallbackQuery", { callback_query_id: cq.id });
    if (!chatId) return c.json({ ok: true });

    if (data === "guide") {
      await sendMsg(c.env, chatId, renderGuideText(zh));
    } else if (data === "trial_help") {
      await handleTrial(c.env, chatId, cq.from?.username || "", [], zh);
    } else if (data === "bind_help") {
      await sendMsg(
        c.env,
        chatId,
        zh
          ? `🔗 请发送：<code>/bind uli_live_您的完整密钥</code>\n（绑定成功后可删除聊天记录里包含密钥的那一条消息，服务器仅保存哈希关联）`
          : `🔗 Send: <code>/bind uli_live_your_key</code>\n(Only the tenant association is stored — never your plaintext key.)`
      );
    } else if (data === "status") {
      await handleStatus(c.env, chatId, zh);
    } else if (data === "keys") {
      await handleKeysList(c.env, chatId, zh);
    } else if (data === "fleet") {
      await handleFleet(c.env, chatId, zh);
    } else if (data === "install_menu") {
      await handleInstallMenu(c.env, chatId, zh);
    } else if (data.startsWith("inst:c:") || data.startsWith("inst:w:")) {
      const tenant = await getBoundTenant(c.env.DB, chatId);
      if (!tenant) {
        await handleStatus(c.env, chatId, zh);
      } else {
        const role: "control" | "worker" = data.startsWith("inst:c:") ? "control" : "worker";
        const clusterId = data.slice(7);
        await issueBootstrapInTg(c.env, chatId, tenant, clusterId, role, "", zh);
      }
    } else if (data === "admin_stats") {
      await handleAdminStats(c.env, chatId, zh);
    }
    return c.json({ ok: true });
  }

  const msg = update.message;
  if (!msg || !msg.text) return c.json({ ok: true });

  const chatId = String(msg.chat?.id || "");
  const username = String(msg.from?.username || "");
  const rawText = String(msg.text || "").trim();
  const zh = detectZh(msg.from?.language_code, rawText);
  const admin = isAdminChat(c.env, chatId);

  if (rawText.startsWith("/")) {
    const parts = rawText.split(/\s+/);
    const cmd = parts[0].split("@")[0].toLowerCase();
    const args = parts.slice(1);

    if (cmd === "/start" || cmd === "/menu") {
      await sendMsg(c.env, chatId, renderWelcomeText(zh, admin), buildMainMenu(zh, admin));
    } else if (cmd === "/guide" || cmd === "/help") {
      await sendMsg(c.env, chatId, renderGuideText(zh), buildMainMenu(zh, admin));
    } else if (cmd === "/trial") {
      await handleTrial(c.env, chatId, username, args, zh);
    } else if (cmd === "/bind") {
      const rawKey = (args[0] || "").trim();
      if (!rawKey) {
        await sendMsg(
          c.env,
          chatId,
          zh ? `用法：<code>/bind uli_live_您的密钥</code>` : `Usage: <code>/bind uli_live_...</code>`
        );
        return c.json({ ok: true });
      }
      const keyHash = await sha256Hex(rawKey);
      const tenant = await c.env.DB.prepare(`SELECT id, name, email, plan FROM tenants WHERE api_key_hash = ?`)
        .bind(keyHash)
        .first<any>();
      if (!tenant) {
        await sendMsg(
          c.env,
          chatId,
          zh
            ? `❌ 密钥无效，请核对是否完整复制了 <code>uli_live_...</code> 密钥。`
            : `❌ Invalid API key. Please check your full <code>uli_live_...</code> key.`
        );
        return c.json({ ok: true });
      }
      await ensureBindingsTable(c.env.DB);
      const now = Math.floor(Date.now() / 1000);
      await c.env.DB.prepare(
        `INSERT INTO telegram_bindings (chat_id, tenant_id, username, lang, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(chat_id) DO UPDATE SET tenant_id=excluded.tenant_id, username=excluded.username, lang=excluded.lang, updated_at=excluded.updated_at`
      )
        .bind(chatId, tenant.id, username, zh ? "zh" : "en", now, now)
        .run();
      await sendMsg(
        c.env,
        chatId,
        zh
          ? `✅ <b>绑定成功！</b>\n已关联租户：<b>${escHtml(tenant.name)}</b>（${String(tenant.plan).toUpperCase()}）\n\n安全提示：建议长按删除您刚才发送含密钥的消息。\n现在可直接使用 <code>/install</code>、<code>/fleet</code>、<code>/status</code>、<code>/keys</code>、<code>/mint</code>。`
          : `✅ <b>Bound successfully!</b>\nTenant: <b>${escHtml(tenant.name)}</b> (${String(tenant.plan).toUpperCase()})\n\nTip: You may delete your previous message containing the raw key.\nTry <code>/install</code>, <code>/fleet</code>, <code>/status</code>, <code>/keys</code>, or <code>/mint</code>.`,
        buildMainMenu(zh, admin)
      );
    } else if (cmd === "/unbind") {
      await ensureBindingsTable(c.env.DB);
      await c.env.DB.prepare(`DELETE FROM telegram_bindings WHERE chat_id = ?`).bind(chatId).run();
      await sendMsg(c.env, chatId, zh ? `✅ 已解绑当前账号。` : `✅ Account unbound.`);
    } else if (cmd === "/status") {
      await handleStatus(c.env, chatId, zh);
    } else if (cmd === "/keys") {
      await handleKeysList(c.env, chatId, zh);
    } else if (cmd === "/mint") {
      await handleMint(c.env, chatId, args, zh);
    } else if (cmd === "/fleet") {
      await handleFleet(c.env, chatId, zh);
    } else if (cmd === "/install") {
      await handleInstallCmd(c.env, chatId, args, zh);
    } else if (cmd === "/stats") {
      await handleAdminStats(c.env, chatId, zh);
    } else {
      await sendMsg(c.env, chatId, renderWelcomeText(zh, admin), buildMainMenu(zh, admin));
    }
    return c.json({ ok: true });
  }

  const tenant = await getBoundTenant(c.env.DB, chatId);
  const aiReply = await askGeminiSupport(c.env, rawText, zh, tenant);
  await sendMsg(c.env, chatId, aiReply);
  return c.json({ ok: true });
});
