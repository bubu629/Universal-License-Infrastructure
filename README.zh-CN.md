<div align="center">

# AIPTV.io — 边缘基础设施套件

**支付无关软件授权 · AI Agent 消费护栏 (HTTP 402) · 多台 Mac mini 机群调度**

[![English](https://img.shields.io/badge/README-English-2563eb?style=flat-square)](README.md)
[![简体中文](https://img.shields.io/badge/README-%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-10b981?style=flat-square)](README.zh-CN.md)
[![Cloudflare Workers](https://img.shields.io/badge/Runtime-Cloudflare%20Workers%20%2B%20D1-f38020?style=flat-square)](https://workers.cloudflare.com/)
[![平台抽成](https://img.shields.io/badge/%E4%BA%A4%E6%98%93%E6%8A%BD%E6%88%90-0%25%20(%E8%87%AA%E6%8E%A5%E6%94%AF%E4%BB%98)-8b5cf6?style=flat-square)](#定价与创始权益)

[总官网 (`aiptv.io`)](https://aiptv.io/) · [通用授权 (`keys.aiptv.io`)](https://keys.aiptv.io/) · [Agent 护栏 (`agents.aiptv.io`)](https://agents.aiptv.io/) · [MacHub 机群 (`machub.aiptv.io`)](https://machub.aiptv.io/)

</div>

---

## 项目简介

**AIPTV.io** 是一套完全运行在 **Cloudflare Workers、D1、KV 与 R2** 上的边缘原生 B2B 基础设施套件。通过一把统一的租户 API Key（`uli_live_...`）打通三大开发者与运营商控制面，**平台 0% 交易抽成**（自由对接你自己的 Stripe、Paddle、Polar、PayPal、Coinbase 或 x402），并且每个产品官网都内置**免注册、直连边缘节点的实时交互沙盒**。

| 产品模块 | 官网与实时沙盒 | 自助控制台 | 解决的核心痛点 |
| :--- | :--- | :--- | :--- |
| **通用软件授权 (Universal License)** | [keys.aiptv.io](https://keys.aiptv.io/) | [/console](https://keys.aiptv.io/console) | 将授权码与设备席位从 Lemon Squeezy / Stripe 解耦；提供 <50ms 全球边缘校验与 0ms Ed25519 离线验签。 |
| **AI Agent 消费护栏 (Agent Commerce)** | [agents.aiptv.io](https://agents.aiptv.io/) | [/console](https://agents.aiptv.io/console) | 为调用外部付费 API / MCP 工具的 AI Agent 提供分权凭证、美分级原子预算上限、幂等防重复扣费、HTTP 402 结算触发与一键急停开关。 |
| **MacHub 多机群控 (MacHub Fleet)** | [machub.aiptv.io](https://machub.aiptv.io/) | [/console](https://machub.aiptv.io/console) | 面向 Mac mini 远程租赁与托管服务商，强制绑定一台局域网 Mac mini 管理员主机协同纳管节点与租约，机柜零入站端口暴露。 |
| **统一门户与运维后台** | [aiptv.io](https://aiptv.io/) | [/admin](https://aiptv.io/admin) | 跨子域 `.aiptv.io` 免密互通、全站中英文切换、D1 工单反馈系统及内置 Gemini AI 接入助手。 |

---

## 系统架构

```text
                        ┌──────────────────────────────────────────────┐
                        │           Cloudflare 全球边缘网络             │
                        │    Hono Worker (aiptv.io / keys / agents /   │
                        │              machub.aiptv.io)                │
                        └──────┬───────────────┬───────────────┬───────┘
                               │               │               │
                      ┌────────▼────────┐ ┌────▼─────┐ ┌───────▼───────┐
                      │  Cloudflare D1  │ │    KV    │ │ Cloudflare R2 │
                      │ 原子 SQLite 账本 │ │ 限流与    │ │  安装包与资产  │
                      │ 授权/预算/租约   │ │ 边缘缓存  │ │  自动分发     │
                      └─────────────────┘ └──────────┘ └───────────────┘
                               │
       ┌───────────────────────┼───────────────────────┐
       ▼                       ▼                       ▼
  桌面端 / CLI 软件       MCP 工具 / 付费 API      Mac mini 机柜 / 局域网
 (Ed25519 0ms 离线验签   (HTTP 402 + x402 /      (强制管理员主机通过出站 TLS
  + 原子设备席位锁)       Stripe + 一键急停)      主动拉取租约与运维指令)
```

---

## 核心功能

### 1. 通用软件授权基础设施 (`keys.aiptv.io`)
* **Lemon Squeezy 零停机原样迁移**：内置零依赖本地导出脚本（`tools/ls-exporter.mjs`），完整导出老用户的 License Key 与已激活设备 UUID，通过 `POST /v1/migrations/lemonsqueezy` 原样导入，切换 Stripe/Paddle/PayPal/加密支付时不破坏现有客户端。
* **并发安全的原子席位控制**：采用带 `NOT EXISTS` 守卫的原子 SQL 更新，杜绝同一设备高并发激活导致的席位计数泄漏。
* **0ms 本地离线验签（Ed25519）**：签发加密离线凭证，无网环境也可毫秒级校验（支持 `tools/verify-offline.mjs` 及网页沙盒内 WebCrypto 实测）。
* **全自动发货与告警**：内置 Stripe Webhook 签名校验（`src/webhooks.ts`），付款自动发码并联动 Resend 邮件、R2 下载链接与 Telegram Bot 通知（`src/delivery.ts`）。

### 2. AI Agent 商业化护栏 (`agents.aiptv.io`)
* **按能力域隔离的 Agent 凭证**：为每个 Agent 签发独立的 `agt_live_...` 令牌，精确限制允许调用的 Scope（如 `pdf:parse`、`search:*`）。
* **美分级原子预算护栏**：单条条件 SQL 原子扣减调用次数与消费美分，防止 Agent 死循环或高并发调用打爆外部付费 API 账单。
* **严格幂等重放**：基于 `UNIQUE(agent_id, request_id)` 唯一约束，网络超时重试按原始决策精确回放 `200` / `402` / `403` 状态码与响应头，绝不重复扣费。
* **标准 HTTP 402 支付协议桥接**：余额触顶立刻返回 `HTTP 402` 及 `X-Payment-Required`、`X-Payment-Protocol`、`X-Remaining-Cents` 响应头，直接驱动 Stripe、Coinbase 或 x402 自动充值。
* **秒级急停开关（Kill Switch）**：调用 `POST /v1/agents/credentials/:id/revoke` 即可瞬间熔断失控 Agent。

### 3. MacHub 多台 Mac mini 群控 (`machub.aiptv.io`)
* **强制管理员主机（Control Host）准入**：专为远程 Mac mini 租赁/托管商设计。集群必须先注册并保持一台 `role: "control"` 的 Mac mini 管理员主机在线（180 秒内心跳有效），否则系统硬性拦截工作节点加入（`412 CONTROL_HOST_REQUIRED`）和租约开通（`423 CONTROL_HOST_OFFLINE`）。
* **零公网入站风险**：机柜内的管理员主机通过出站 HTTPS/Tailscale 定时上报心跳并拉取指令队列；拉取后指令状态原子流转为 `dispatched`，执行完毕通过 `/v1/machub/commands/:id/ack` 回传结果，避免重复执行。
* **防重复出租校验**：同一台工作节点存在活跃或开通中租约时自动拒绝分配（`409 NODE_ALREADY_LEASED`）。

### 4. 全站统一体验
* **全站中英文无缝切换**：支持跨 `.aiptv.io` 子域自动同步语言偏好（`src/i18n.ts`）。
* **跨子域统一控制台**：一把 `uli_live_...` 密钥通用 `keys`、`agents`、`machub` 三个控制台。
* **内置引导、工单与 AI 助手**：页面右下角集成使用指南、D1 工单反馈（`src/feedback.ts`）与 Gemini AI 接入问答（`src/gemini.ts`）。

---

## 快速接入示例

### 0. 自助领取统一租户 API Key
```bash
curl -X POST https://aiptv.io/v1/prod/trial/signup \
  -H "Content-Type: application/json" \
  -d '{"email":"builder@yourdomain.com","name":"Indie Studio"}'
```

### 1. 从 Lemon Squeezy 导出并原样导入 (`keys.aiptv.io`)
```bash
# 本地零依赖导出全部 Key 与设备记录
LS_API_KEY=your_read_only_key node tools/ls-exporter.mjs > ls_backup.json

# 原样导入边缘授权账本
curl -X POST https://keys.aiptv.io/v1/migrations/lemonsqueezy \
  -H "Authorization: Bearer uli_live_..." \
  -H "Content-Type: application/json" \
  -d @ls_backup.json

# 本地 0ms Ed25519 离线验签
node tools/verify-offline.mjs '<SIGNING_PUBLIC_KEY>' '<OFFLINE_TOKEN>'
```

### 2. 签发 Agent 凭证并执行带护栏的付费工具鉴权 (`agents.aiptv.io`)
```bash
# 签发 $25.00 (2500 美分) 上限的限定域凭证
curl -X POST https://agents.aiptv.io/v1/agents/credentials \
  -H "Authorization: Bearer uli_live_..." \
  -H "Content-Type: application/json" \
  -d '{
    "agent_name": "research-agent-01",
    "allowed_scopes": ["pdf:parse", "search:*"],
    "call_limit": 500,
    "spending_limit_cents": 2500,
    "payment_protocol": "x402"
  }'

# 调用付费 API / MCP 工具前执行鉴权与计量
curl -X POST https://agents.aiptv.io/v1/agents/authorize \
  -H "Authorization: Bearer agt_live_..." \
  -H "Content-Type: application/json" \
  -d '{"scope":"pdf:parse","cost_cents":5,"request_id":"req_20261220_001"}'
```

### 3. 绑定 Mac mini 管理员主机并拉取调度指令 (`machub.aiptv.io`)
```bash
# 1. 创建机群
curl -X POST https://machub.aiptv.io/v1/machub/clusters \
  -H "Authorization: Bearer uli_live_..." \
  -H "Content-Type: application/json" \
  -d '{"name":"rack-01","region":"ca-east"}'

# 2. 注册必需的 Mac mini 管理员主机（解锁工作节点纳管）
curl -X POST https://machub.aiptv.io/v1/machub/nodes/register \
  -H "Authorization: Bearer uli_live_..." \
  -H "Content-Type: application/json" \
  -d '{"cluster_id":"cls_xxx","role":"control","hostname":"mac-ctrl-01","chip_model":"Apple M4"}'

# 3. 管理员主机心跳上报与指令拉取
curl -X POST https://machub.aiptv.io/v1/machub/nodes/heartbeat \
  -H "Authorization: Bearer mch_control_..." \
  -H "Content-Type: application/json" \
  -d '{"load_1m":0.38}'
```

---

## 安全与并发设计

* **原子化 SQL 账本**：设备席位递增、Agent 扣费与充值、MacHub 指令派发均通过原子 SQL 条件执行，避免高并发竞态超支或重复执行。
* **密码学校验**：离线授权采用 Ed25519 非对称验签；Stripe Webhook 接入 WebCrypto HMAC 签名验证。
* **凭据与前端加固**：所有租户与 Agent 密钥在 D1 中仅保存 SHA-256 哈希；跨子域 Cookie 启用 `SameSite=Lax; Secure`；所有控制台动态 HTML 渲染均做严格 XSS 转义。

---

## 私有化部署与本地开发

### 环境要求
* Node.js 20+
* 已开通 Workers、D1、KV、R2 的 Cloudflare 账号与 `wrangler` CLI

### 安装依赖
```bash
git clone https://github.com/bubu629/Universal-License-Infrastructure.git
cd Universal-License-Infrastructure
npm install
```

### 执行数据库迁移
```bash
for f in migrations/0001_init.sql migrations/0002_delivery_logs.sql migrations/0003_agent_commerce.sql migrations/0004_machub_fleet.sql migrations/0005_feedback.sql; do
  npx wrangler d1 execute uli-db --local --file="./$f"
  npx wrangler d1 execute uli-db --remote --file="./$f"
done
```

### 配置密钥并部署上线
```bash
npx wrangler secret put ADMIN_API_KEY
npx wrangler secret put STRIPE_WEBHOOK_SECRET
npx wrangler secret put RESEND_API_KEY
npx wrangler secret put TELEGRAM_BOT_TOKEN
npx wrangler secret put GEMINI_API_KEY

npx wrangler deploy
```

---

## 目录结构

```text
.
├── migrations/
│   ├── 0001_init.sql             # 租户、产品、授权码、设备激活与候补名单
│   ├── 0002_delivery_logs.sql    # 邮件 / Telegram / R2 发货日志
│   ├── 0003_agent_commerce.sql   # Agent 凭证与幂等消费审计日志
│   ├── 0004_machub_fleet.sql     # 机群、管理员/工作节点、租约与指令队列
│   └── 0005_feedback.sql         # 用户反馈与工单系统
├── src/
│   ├── index.ts                  # Hono 主路由、多域名分发与核心授权接口
│   ├── hub.ts                    # aiptv.io 总官网门户
│   ├── landing.ts                # keys.aiptv.io 官网与 Ed25519 交互沙盒
│   ├── agents.ts                 # agents.aiptv.io 护栏接口与 7 步 402 沙盒
│   ├── machub.ts                 # machub.aiptv.io 机群 API 与官网
│   ├── machub_console.ts         # MacHub 运营商控制台界面
│   ├── prod_suite.ts             # 自助注册、Keys/Agents 控制台、/admin 与 Stripe Webhook
│   ├── plans.ts                  # 套餐配额、创始 100 名额与超额校验
│   ├── webhooks.ts               # 支付网关 Webhook 签名校验
│   ├── delivery.ts               # Resend 邮件、R2 链接与 Telegram 通知
│   ├── i18n.ts                   # 跨子域中英文国际化模块
│   ├── widget.ts                 # 全站悬浮指南、工单与 AI 助手组件
│   ├── feedback.ts               # D1 工单反馈接口
│   └── gemini.ts                 # Gemini AI 接入助手与工单分流
├── tools/
│   ├── ls-exporter.mjs           # 零依赖本地 Lemon Squeezy 导出工具
│   └── verify-offline.mjs        # 独立 Ed25519 离线凭证校验工具
├── wrangler.toml
├── tsconfig.json
└── package.json
```

---

## 定价与创始权益

所有方案均坚持 **0% 平台抽成**，直接绑定你自己的收款通道。

| 方案 | 价格 | 权益说明 | 开通入口 |
| :--- | :--- | :--- | :--- |
| **创始前 100 名免费版** | **$0**（限前 100 位） | Keys、Agents 与 MacHub 全平台自助无限制免费试用 | [前往官网领取](https://aiptv.io/) |
| **创始买断包（2 年）** | **$99 一次性** | 2 年全平台权益 + Lemon Squeezy 一对一代迁移与上线协助 | [锁定 $99 创始包](https://buy.stripe.com/5kQ28r8U10vSdyy2qFdwc0G) |
| **Pro 专业版** | **$19.90 / 月** | 面向独立软件、付费 MCP 工具与中小型 Mac mini 机柜的进阶配额 | [订阅 Pro](https://buy.stripe.com/14A3cv3zH1zWfGG8P3dwc0J) |
| **Enterprise 企业版** | **$99.00 / 月** | 无限制配额、高频边缘调用与多机群优先技术支持 | [订阅 Enterprise](https://buy.stripe.com/4gMbJ19Y52E00LM7KZdwc0K) |

---

## 支持与联系

* **在线咨询与工单**：点击任意 `*.aiptv.io` 页面右下角悬浮助手按钮。
* **联系邮箱**：`licenses@aiptv.io`
* **开源反馈**：欢迎直接在本仓库提交 Issue 或 Pull Request。
