export type LegalPageType = "terms" | "privacy";

function detectLegalLang(urlStr: string, cookieHeader: string, acceptLang: string): "zh" | "en" {
  try {
    const q = new URL(urlStr).searchParams.get("lang");
    if (q === "zh" || q === "en") return q;
  } catch {}
  const ck = cookieHeader.match(/(?:^|;\s*)(?:aiptv_lang|lang)=(zh|en)\b/i);
  if (ck) return ck[1].toLowerCase() as "zh" | "en";
  if ((acceptLang || "").toLowerCase().startsWith("zh")) return "zh";
  return "en";
}

export function renderLegalPage(
  page: LegalPageType,
  opts: { host: string; url: string; cookie: string; acceptLang: string }
): string {
  const isMacHubWhiteLabel = opts.host.toLowerCase().includes("machub.co");
  const lang = detectLegalLang(opts.url, opts.cookie, opts.acceptLang);
  const brand = isMacHubWhiteLabel ? "MacHub" : "AIPTV.io";
  const email = isMacHubWhiteLabel ? "support@machub.co" : "licenses@aiptv.io";
  const homeUrl = isMacHubWhiteLabel ? "https://platform.machub.co/" : "https://aiptv.io/";
  const otherLang = lang === "zh" ? "en" : "zh";
  const otherPath = `/${page}?lang=${otherLang}`;

  const title =
    page === "terms"
      ? lang === "zh"
        ? `用户服务协议 — ${brand}`
        : `Terms of Service — ${brand}`
      : lang === "zh"
        ? `隐私与数据安全说明 — ${brand}`
        : `Privacy & Data Security Policy — ${brand}`;

  const updated = lang === "zh" ? "最后更新日期：2026 年 12 月 23 日" : "Last Updated: December 23, 2026";

  const bodyHtml =
    page === "terms"
      ? lang === "zh"
        ? `
        <h1>用户服务协议（Terms of Service）</h1>
        <p class="meta">${updated} · 适用主体：${brand}</p>
        <h2>1. 服务范围与声明</h2>
        <p>${brand} 是面向软件开发者、企业团队与基础设施运维商的云端 B2B 开发者平台${isMacHubWhiteLabel ? "，提供 Mac mini 机群控制面与租约编排服务。" : "，涵盖软件授权管理（keys.aiptv.io / reseller.aiptv.io）、AI 智能体商业护栏（agents.aiptv.io）、BYOK AI 治理网关（byok.aiptv.io）及 MacHub 机群控制面（machub.aiptv.io）。本平台不是面向终端消费者的流媒体或电视直播应用。"}</p>
        <h2>2. 密钥安全与账号责任</h2>
        <ul>
          <li>本平台采用免账密的 API 密钥（如 <code>uli_live_...</code>、<code>byok_org_...</code>、<code>rlm_vnd_...</code>）鉴权机制，您需自行妥善保管全部管理员密钥与虚拟密钥。</li>
          <li>因您自行泄露密钥、错误配置路由策略或客户端权限造成的调用消耗与业务损失由您自行承担；如发现密钥泄露，请立即在控制台吊销并重新签发。</li>
        </ul>
        <h2>3. 合规使用与禁止行为</h2>
        <ul>
          <li>禁止利用本平台从事违法违规、欺诈、恶意攻击、滥用第三方模型接口、绕过上游供应商风控或发起自动化恶意注册刷量行为。</li>
          <li>在 BYOK 网关中托管的第三方模型 API Key（如 Google、OpenAI、Anthropic、xAI 等）须遵守对应上游厂商的服务条款。</li>
        </ul>
        <h2>4. 计费、配额与退款</h2>
        <ul>
          <li>免费试用及自助开通配额用于功能验证，平台保留对高频滥用或异常刷号实施限流或回收的权利。</li>
          <li>通过 Stripe 等支付通道购买的付费套餐或一次性创始套餐按订单页面公示标准结算；如发生退款或银行拒付，系统将自动回收对应配额并吊销关联许可证。</li>
        </ul>
        <h2>5. 服务可用性与责任限制</h2>
        <p>我们基于 Cloudflare 边缘网络力求提供高可用服务，但不对因上游模型厂商中断、网络波动、不可抗力或第三方支付通道故障导致的间接损失承担责任。在法律允许范围内，平台累计赔偿上限不超过您最近 12 个月向平台实际支付的服务费用。</p>
        <h2>6. 联系我们</h2>
        <p>如对本协议有任何疑问，请联系：<a href="mailto:${email}">${email}</a>。</p>`
        : `
        <h1>Terms of Service</h1>
        <p class="meta">${updated} · Operator: ${brand}</p>
        <h2>1. Scope of Services</h2>
        <p>${brand} provides B2B edge-native developer and infrastructure software${isMacHubWhiteLabel ? " for Mac mini fleet orchestration and lease provisioning." : " across software licensing (keys.aiptv.io, reseller.aiptv.io), AI agent guardrails (agents.aiptv.io), BYOK AI governance proxying (byok.aiptv.io), and MacHub fleet control (machub.aiptv.io). This platform is developer infrastructure and is not a consumer TV or media streaming service."}</p>
        <h2>2. API Keys & Account Responsibility</h2>
        <ul>
          <li>Access is authenticated via passwordless API keys. You are solely responsible for safeguarding your organization, vendor, reseller, and virtual keys.</li>
          <li>If a key is compromised, revoke it immediately in the console. You remain responsible for usage incurred prior to revocation.</li>
        </ul>
        <h2>3. Acceptable Use</h2>
        <ul>
          <li>You may not use the services for unlawful activity, abuse, automated signup flooding, unauthorized resale, or circumventing upstream AI provider policies.</li>
          <li>Upstream provider API keys vaulted in the BYOK Gateway remain governed by each provider's respective terms.</li>
        </ul>
        <h2>4. Billing, Quotas & Refunds</h2>
        <ul>
          <li>Free starter credits and trial workspaces are intended for evaluation; we reserve the right to rate-limit or suspend abusive accounts.</li>
          <li>Paid plans processed via Stripe or supported gateways are billed as stated at checkout. Chargebacks or refunded orders trigger automatic license revocation and quota reclamation.</li>
        </ul>
        <h2>5. Disclaimer & Limitation of Liability</h2>
        <p>Services are provided on an "as-is" and "as-available" basis on Cloudflare Edge. To the maximum extent permitted by law, ${brand} is not liable for indirect or consequential damages or upstream provider outages, and aggregate liability shall not exceed fees paid by you in the preceding 12 months.</p>
        <h2>6. Contact</h2>
        <p>Questions about these Terms? Contact <a href="mailto:${email}">${email}</a>.</p>`
      : lang === "zh"
        ? `
        <h1>隐私与数据安全说明（Privacy Policy）</h1>
        <p class="meta">${updated} · 数据控制方：${brand}</p>
        <h2>1. 我们收集的信息</h2>
        <ul>
          <li><strong>账户与业务配置数据</strong>：您在开通工作区或控制台操作时主动提交的组织/厂商名称、联系邮箱、项目配置、路由策略与预算规则。</li>
          <li><strong>网关计量与审计元数据</strong>：调用时间、模型名称、HTTP 状态码、首字延迟（TTFT）、五维 Token 用量及微美元成本，用于硬预算熔断、防刷限流与客户分账导出。</li>
          <li><strong>设备激活指纹（仅单向哈希）</strong>：离线授权 SDK 仅在本地对主板、磁盘、CPU 与系统标识执行带盐 <code>HMAC-SHA256</code> 单向哈希后上报，服务器绝不收集或存储明文硬件序列号。</li>
        </ul>
        <h2>2. 零明文加密与提示词隐私</h2>
        <ul>
          <li><strong>BYOK 零明文保险库</strong>：您托管的上游 LLM API Key 与 Telegram 告警 Token 均采用 <code>AES-256-GCM</code> 结合独立主密钥信封加密落盘，绝不以明文存储，也绝不回传至浏览器前端。</li>
          <li><strong>透传不训练原则</strong>：BYOK 代理仅在边缘内存中完成协议归一化与流式透传，我们不会将您的业务 Prompt 或模型回复用于任何 AI 模型训练。</li>
        </ul>
        <h2>3. 数据存储、备份与第三方处理</h2>
        <ul>
          <li>核心业务数据托管于 Cloudflare Workers / D1 / KV / R2 边缘基础设施，并定期生成 AES-256 加密灾备快照（保留 30 天滚动清理）。</li>
          <li>我们仅在您主动配置时向对应上游服务（如您指定的 AI 模型商、Stripe、Telegram 或 Slack Webhook）转发必要请求，绝不向任何第三方出售您的个人或业务数据。</li>
        </ul>
        <h2>4. 您的权利与数据删除</h2>
        <p>您可随时在控制台吊销密钥、删除凭证或导出账单明细；如需彻底注销组织账号并清除历史数据，请发送邮件至 <a href="mailto:${email}">${email}</a>，我们将在 7 个工作日内处理完毕。</p>`
        : `
        <h1>Privacy & Data Security Policy</h1>
        <p class="meta">${updated} · Data Controller: ${brand}</p>
        <h2>1. Information We Collect</h2>
        <ul>
          <li><strong>Account & Workspace Metadata</strong>: Organization or vendor names, contact emails, project settings, routing policies, and budget rules you configure.</li>
          <li><strong>Metering & Audit Telemetry</strong>: Request timestamps, served model, HTTP status, TTFT latency, token counts, and micro-USD costs required for hard budget enforcement and billing exports.</li>
          <li><strong>One-Way Hashed Hardware Traits</strong>: Offline licensing SDKs hash device traits locally using salted <code>HMAC-SHA256</code> before transmission; raw hardware serial numbers are never collected or stored.</li>
        </ul>
        <h2>2. Zero-Plaintext Vault & Prompt Privacy</h2>
        <ul>
          <li><strong>AES-256-GCM Encryption</strong>: Vaulted upstream LLM keys and alert tokens are encrypted at rest with envelope encryption and are never stored in plaintext or returned to the frontend.</li>
          <li><strong>No Training on Customer Traffic</strong>: The BYOK proxy streams and normalizes requests in edge memory and never uses your prompts or completions to train models.</li>
        </ul>
        <h2>3. Infrastructure, Backups & Subprocessors</h2>
        <ul>
          <li>Data is processed on Cloudflare Workers, D1, KV, and R2, with encrypted rolling 30-day disaster recovery snapshots.</li>
          <li>We never sell customer data. Data is only transmitted to third-party providers you explicitly configure (e.g., upstream LLM APIs, Stripe, Telegram, or Slack webhooks).</li>
        </ul>
        <h2>4. Your Rights & Deletion Requests</h2>
        <p>You may revoke keys, rotate credentials, or export billing CSVs anytime in your console. To request full workspace deletion, email <a href="mailto:${email}">${email}</a> and we will process it within 7 business days.</p>`;

  const footLinks = isMacHubWhiteLabel
    ? `<a href="${homeUrl}">MacHub</a>
       <a href="/terms?lang=${lang}">${lang === "zh" ? "用户协议" : "Terms"}</a>
       <a href="/privacy?lang=${lang}">${lang === "zh" ? "隐私说明" : "Privacy"}</a>
       <a href="mailto:${email}">${email}</a>`
    : `<a href="https://aiptv.io">aiptv.io</a>
       <a href="https://keys.aiptv.io">keys.aiptv.io</a>
       <a href="https://agents.aiptv.io">agents.aiptv.io</a>
       <a href="https://machub.aiptv.io">machub.aiptv.io</a>
       <a href="https://reseller.aiptv.io">reseller.aiptv.io</a>
       <a href="https://byok.aiptv.io">byok.aiptv.io</a>
       <a href="/terms?lang=${lang}">${lang === "zh" ? "用户协议" : "Terms"}</a>
       <a href="/privacy?lang=${lang}">${lang === "zh" ? "隐私说明" : "Privacy"}</a>
       <a href="mailto:${email}">${email}</a>`;

  return `<!doctype html>
<html lang="${lang === "zh" ? "zh-CN" : "en"}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${title}</title>
  <style>
    :root { --bg:#070b14; --panel:#0f172a; --line:#23314d; --ink:#f1f5f9; --muted:#94a3b8; --accent:#3b82f6; --accent2:#60a5fa; }
    * { box-sizing:border-box; }
    body { margin:0; font-family:-apple-system,BlinkMacSystemFont,"Inter","PingFang SC","Segoe UI",sans-serif; background:var(--bg); color:var(--ink); min-height:100vh; display:flex; flex-direction:column; }
    a { color:var(--accent2); text-decoration:none; }
    a:hover { text-decoration:underline; }
    header { border-bottom:1px solid var(--line); background:rgba(7,11,20,0.9); backdrop-filter:blur(10px); position:sticky; top:0; z-index:20; }
    .nav { max-width:1120px; margin:0 auto; padding:14px 20px; display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; }
    .brand { display:flex; align-items:center; gap:10px; font-weight:800; font-size:16.5px; color:var(--ink); text-decoration:none; }
    .brand:hover { text-decoration:none; }
    .brand-mark { width:28px; height:28px; border-radius:7px; background:linear-gradient(135deg,#3b82f6,#2563eb); color:#fff; display:inline-flex; align-items:center; justify-content:center; font-size:14px; font-weight:800; }
    .nav-actions { display:flex; align-items:center; gap:10px; flex-wrap:wrap; }
    .btn { display:inline-flex; align-items:center; padding:7px 13px; border-radius:8px; font-size:13px; font-weight:600; border:1px solid var(--line); background:#162033; color:var(--ink); text-decoration:none; }
    .btn:hover { border-color:var(--accent2); text-decoration:none; }
    .btn.active { border-color:var(--accent); color:#93c5fd; }
    main { max-width:860px; width:100%; margin:0 auto; padding:42px 20px 56px; flex:1; }
    .doc { background:var(--panel); border:1px solid var(--line); border-radius:16px; padding:32px 30px; line-height:1.75; }
    .doc h1 { margin:0 0 8px; font-size:28px; line-height:1.25; }
    .meta { margin:0 0 24px; color:var(--muted); font-size:13px; border-bottom:1px solid var(--line); padding-bottom:16px; }
    .doc h2 { margin:24px 0 10px; font-size:17px; color:#e2e8f0; }
    .doc p, .doc li { color:#cbd5e1; font-size:14.5px; }
    .doc ul { padding-left:20px; margin:8px 0 14px; }
    .doc code { background:#060911; border:1px solid var(--line); padding:1px 6px; border-radius:5px; font-size:12.5px; color:#93c5fd; }
    footer { border-top:1px solid var(--line); padding:26px 20px 88px; color:var(--muted); font-size:12.5px; }
    .foot-inner { max-width:1120px; margin:0 auto; display:flex; align-items:center; justify-content:space-between; gap:14px; flex-wrap:wrap; }
    .foot-links { display:flex; gap:16px; flex-wrap:wrap; }
    .foot-links a { color:var(--muted); }
    .foot-links a:hover { color:var(--ink); }
  </style>
</head>
<body>
  <header>
    <div class="nav">
      <a href="${homeUrl}" class="brand"><span class="brand-mark">${isMacHubWhiteLabel ? "M" : "A"}</span><span>${brand}</span></a>
      <div class="nav-actions">
        <a href="/terms?lang=${lang}" class="btn ${page === "terms" ? "active" : ""}">${lang === "zh" ? "用户协议" : "Terms"}</a>
        <a href="/privacy?lang=${lang}" class="btn ${page === "privacy" ? "active" : ""}">${lang === "zh" ? "隐私说明" : "Privacy"}</a>
        <a href="${otherPath}" class="btn">${lang === "zh" ? "EN" : "中文"}</a>
        <a href="${homeUrl}" class="btn">${lang === "zh" ? "返回首页" : "Back Home"}</a>
      </div>
    </div>
  </header>
  <main>
    <article class="doc">${bodyHtml}</article>
  </main>
  <footer>
    <div class="foot-inner">
      <div>© 2026 ${brand} — ${lang === "zh" ? "独立云端与开发者基础设施。" : "Independent Cloud & Developer Infrastructure."}</div>
      <div class="foot-links">${footLinks}</div>
    </div>
  </footer>
</body>
</html>`;
}
