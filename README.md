<div align="center">

# AIPTV.io — Edge Infrastructure Suite

**Payment-Agnostic Software Licensing · AI Agent Spending Guardrails (HTTP 402) · Multi-Mac mini Fleet Control**

[![English](https://img.shields.io/badge/README-English-2563eb?style=flat-square)](README.md)
[![简体中文](https://img.shields.io/badge/README-%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-10b981?style=flat-square)](README.zh-CN.md)
[![Cloudflare Workers](https://img.shields.io/badge/Runtime-Cloudflare%20Workers%20%2B%20D1-f38020?style=flat-square)](https://workers.cloudflare.com/)
[![Transaction Cut](https://img.shields.io/badge/Revenue%20Cut-0%25%20(BYO%20Payments)-8b5cf6?style=flat-square)](#pricing--founding-access)

[Hub (`aiptv.io`)](https://aiptv.io/) · [License API (`keys.aiptv.io`)](https://keys.aiptv.io/) · [Agent Guardrails (`agents.aiptv.io`)](https://agents.aiptv.io/) · [MacHub Fleet (`machub.aiptv.io`)](https://machub.aiptv.io/)

</div>

---

## Overview

**AIPTV.io** is a unified, edge-native B2B infrastructure suite running on **Cloudflare Workers, D1, KV, and R2**. It bundles three developer and operator control planes behind a single tenant API key (`uli_live_...`), with **0% revenue cut** (bring your own Stripe, Paddle, Polar, PayPal, Coinbase, or x402) and **live no-signup sandboxes** on every product page.

| Product | Live Site & Sandbox | Self-Service Console | Core Problem Solved |
| :--- | :--- | :--- | :--- |
| **Universal License Infrastructure** | [keys.aiptv.io](https://keys.aiptv.io/) | [/console](https://keys.aiptv.io/console) | Decouple software license keys & device seats from Lemon Squeezy / Stripe with <50ms edge checks and 0ms Ed25519 offline verification. |
| **Agent Commerce Guardrails** | [agents.aiptv.io](https://agents.aiptv.io/) | [/console](https://agents.aiptv.io/console) | Enforce scoped per-agent tokens, atomic cent-level budgets, idempotent metering, HTTP 402 payment triggers, and instant kill switches for paid APIs / MCP tools. |
| **MacHub Fleet Control** | [machub.aiptv.io](https://machub.aiptv.io/) | [/console](https://machub.aiptv.io/console) | Orchestrate multi-Mac mini hosting & rental fleets using a mandatory LAN Mac mini Control Host with zero inbound rack port exposure. |
| **Unified Hub & Ops** | [aiptv.io](https://aiptv.io/) | [/admin](https://aiptv.io/admin) | Cross-subdomain `.aiptv.io` SSO, EN/ZH i18n, D1 feedback ticketing, and built-in Gemini AI onboarding assistant. |

---

## Architecture

```text
                        ┌──────────────────────────────────────────────┐
                        │           Cloudflare Global Edge             │
                        │    Hono Worker (aiptv.io / keys / agents /   │
                        │              machub.aiptv.io)                │
                        └──────┬───────────────┬───────────────┬───────┘
                               │               │               │
                      ┌────────▼────────┐ ┌────▼─────┐ ┌───────▼───────┐
                      │  Cloudflare D1  │ │    KV    │ │ Cloudflare R2 │
                      │ Atomic SQLite   │ │ Rate Lim │ │  Delivery &   │
                      │ Entitlements,   │ │ & Edge   │ │  Binary/Asset │
                      │ Budgets, Leases │ │ Caching  │ │  Distribution │
                      └─────────────────┘ └──────────┘ └───────────────┘
                               │
       ┌───────────────────────┼───────────────────────┐
       ▼                       ▼                       ▼
 Desktop / CLI Apps      MCP Tools / Paid APIs   Mac mini Rack / LAN
 (Ed25519 0ms Offline    (HTTP 402 + x402 /      (Mandatory Control Host
  + Atomic Seat Locks)    Stripe + Kill Switch)   polling via outbound TLS)
```

---

## Core Capabilities

### 1. Universal License Infrastructure (`keys.aiptv.io`)
* **Zero-Downtime Lemon Squeezy Migration**: Open-source, zero-dependency exporter (`tools/ls-exporter.mjs`) exports existing keys and active device UUIDs locally, then imports them verbatim via `POST /v1/migrations/lemonsqueezy`.
* **Atomic Seat Enforcement**: Prevents race-condition seat leaks during concurrent device activations using guarded SQL updates.
* **0ms Offline Verification (Ed25519)**: Issues signed offline tokens verifiable locally without network calls (`tools/verify-offline.mjs` or WebCrypto in the live browser sandbox).
* **Automated Delivery**: Native Stripe webhook HMAC verification (`src/webhooks.ts`) with automated Email (Resend), R2 download links, and Telegram Bot alerts (`src/delivery.ts`).

### 2. Agent Commerce Infrastructure (`agents.aiptv.io`)
* **Scoped Per-Agent Credentials**: Issue `agt_live_...` tokens restricted to explicit tool scopes (e.g., `pdf:parse`, `search:*`).
* **Atomic Cent-Level Spending Caps**: Single-statement conditional SQL updates in D1 guarantee concurrent tool calls never overspend an agent's budget.
* **Strict Idempotency**: Enforced via `UNIQUE(agent_id, request_id)` — retried requests return the exact original status (`200` / `402` / `403`) and headers without double-charging.
* **HTTP 402 Payment Bridge**: Exhausted budgets return `HTTP 402` with `X-Payment-Required: true`, `X-Payment-Protocol`, and `X-Remaining-Cents` headers for Stripe, Coinbase, or x402 top-ups.
* **Instant Kill Switch**: Revoke runaway agents immediately via `POST /v1/agents/credentials/:id/revoke`.

### 3. MacHub Fleet Control (`machub.aiptv.io`)
* **Mandatory Control Host Architecture**: Designed for Mac mini rental & colocation operators. Worker nodes (`role: "worker"`) cannot be onboarded (`412 CONTROL_HOST_REQUIRED`) or provisioned (`423 CONTROL_HOST_OFFLINE`) unless a dedicated Mac mini Control Host (`role: "control"`) is registered and heartbeating within 180 seconds.
* **Zero Inbound Exposure**: The Control Host pulls queued commands (`provision_lease`, maintenance, recovery) over outbound HTTPS/Tailscale; pulled commands atomically transition to `dispatched` and report completion via `/v1/machub/commands/:id/ack`.
* **Double-Lease Prevention**: Blocks overlapping active/provisioning leases on the same worker node (`409 NODE_ALREADY_LEASED`).

### 4. Built-in Platform Experience
* **Bilingual EN / 中文 UI**: Cross-subdomain language persistence (`src/i18n.ts`).
* **Unified Self-Service Consoles**: One `uli_live_...` API key works seamlessly across `keys`, `agents`, and `machub` consoles.
* **Interactive Guidance, Ticketing & AI Assistant**: Floating dock widget (`src/widget.ts`) with contextual guides, D1-backed support tickets (`src/feedback.ts`), and Gemini-powered onboarding chat (`src/gemini.ts`).

---

## Quick Start API Examples

### 0. Claim a Free Unified Tenant Key
```bash
curl -X POST https://aiptv.io/v1/prod/trial/signup \
  -H "Content-Type: application/json" \
  -d '{"email":"builder@yourdomain.com","name":"Indie Studio"}'
```

### 1. Export from Lemon Squeezy & Import Verbatim (`keys.aiptv.io`)
```bash
# Export locally with zero dependencies
LS_API_KEY=your_read_only_key node tools/ls-exporter.mjs > ls_backup.json

# Import verbatim into your payment-agnostic ledger
curl -X POST https://keys.aiptv.io/v1/migrations/lemonsqueezy \
  -H "Authorization: Bearer uli_live_..." \
  -H "Content-Type: application/json" \
  -d @ls_backup.json

# Verify offline token locally (0ms, no network)
node tools/verify-offline.mjs '<SIGNING_PUBLIC_KEY>' '<OFFLINE_TOKEN>'
```

### 2. Issue & Guard an AI Agent Tool Call (`agents.aiptv.io`)
```bash
# Issue a scoped credential with a $25.00 (2500c) cap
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

# Authorize & meter before executing a paid API / MCP tool
curl -X POST https://agents.aiptv.io/v1/agents/authorize \
  -H "Authorization: Bearer agt_live_..." \
  -H "Content-Type: application/json" \
  -d '{"scope":"pdf:parse","cost_cents":5,"request_id":"req_20261220_001"}'
```

### 3. Register a Mac mini Control Host & Pull Commands (`machub.aiptv.io`)
```bash
# 1. Create a rack cluster
curl -X POST https://machub.aiptv.io/v1/machub/clusters \
  -H "Authorization: Bearer uli_live_..." \
  -H "Content-Type: application/json" \
  -d '{"name":"rack-01","region":"ca-east"}'

# 2. Bind the mandatory Mac mini Control Host
curl -X POST https://machub.aiptv.io/v1/machub/nodes/register \
  -H "Authorization: Bearer uli_live_..." \
  -H "Content-Type: application/json" \
  -d '{"cluster_id":"cls_xxx","role":"control","hostname":"mac-ctrl-01","chip_model":"Apple M4"}'

# 3. Control Host heartbeat & command pull
curl -X POST https://machub.aiptv.io/v1/machub/nodes/heartbeat \
  -H "Authorization: Bearer mch_control_..." \
  -H "Content-Type: application/json" \
  -d '{"load_1m":0.38}'
```

---

## Security & Concurrency Guarantees

* **Atomic SQL State Transitions**: License seat increments, agent spend deductions, agent top-ups, and MacHub command dispatches use atomic SQL conditions to eliminate race conditions.
* **Cryptographic Integrity**: Ed25519 signatures for offline license validation; WebCrypto HMAC verification for incoming Stripe webhooks.
* **Hardened Storage & Cookies**: API keys and agent tokens are stored only as SHA-256 hashes in D1; cross-subdomain cookies enforce `SameSite=Lax; Secure`; all dynamic console DOM renders use strict HTML escaping.

---

## Self-Hosting & Local Development

### Prerequisites
* Node.js 20+
* Cloudflare account with Workers, D1, KV, and R2 enabled (`wrangler` CLI)

### Setup
```bash
git clone https://github.com/bubu629/Universal-License-Infrastructure.git
cd Universal-License-Infrastructure
npm install
```

### Database Migrations
```bash
for f in migrations/0001_init.sql migrations/0002_delivery_logs.sql migrations/0003_agent_commerce.sql migrations/0004_machub_fleet.sql migrations/0005_feedback.sql; do
  npx wrangler d1 execute uli-db --local --file="./$f"
  npx wrangler d1 execute uli-db --remote --file="./$f"
done
```

### Secrets & Deployment
```bash
npx wrangler secret put ADMIN_API_KEY
npx wrangler secret put STRIPE_WEBHOOK_SECRET
npx wrangler secret put RESEND_API_KEY
npx wrangler secret put TELEGRAM_BOT_TOKEN
npx wrangler secret put GEMINI_API_KEY

npx wrangler deploy
```

---

## Project Structure

```text
.
├── migrations/
│   ├── 0001_init.sql             # Tenants, products, entitlements, activations, waitlist
│   ├── 0002_delivery_logs.sql    # Email / Telegram / R2 delivery audit logs
│   ├── 0003_agent_commerce.sql   # Agent credentials & idempotent usage logs
│   ├── 0004_machub_fleet.sql     # Clusters, control/worker nodes, leases, command queue
│   └── 0005_feedback.sql         # User feedback & support tickets
├── src/
│   ├── index.ts                  # Main Hono router, host routing & core license API
│   ├── hub.ts                    # aiptv.io unified portal landing page
│   ├── landing.ts                # keys.aiptv.io landing page & Ed25519 live sandbox
│   ├── agents.ts                 # agents.aiptv.io API & 7-step HTTP 402 sandbox
│   ├── machub.ts                 # machub.aiptv.io fleet API & landing page
│   ├── machub_console.ts         # MacHub operator console UI
│   ├── prod_suite.ts             # Self-service signup, Keys/Agents consoles, /admin & Stripe webhooks
│   ├── plans.ts                  # Plan tiers, founding cap & quota helpers
│   ├── webhooks.ts               # Payment webhook signature verification
│   ├── delivery.ts               # Resend email, R2 links & Telegram dispatch
│   ├── i18n.ts                   # Cross-subdomain EN / ZH translations
│   ├── widget.ts                 # Floating guide, feedback & AI chat dock
│   ├── feedback.ts               # D1 feedback ticket endpoints
│   └── gemini.ts                 # Gemini AI onboarding assistant & ticket triage
├── tools/
│   ├── ls-exporter.mjs           # Zero-dependency local Lemon Squeezy exporter
│   └── verify-offline.mjs        # Standalone Ed25519 offline token verifier
├── wrangler.toml
├── tsconfig.json
└── package.json
```

---

## Pricing & Founding Access

All tiers include **0% transaction cut** — connect your own payment accounts directly.

| Plan | Price | Included Access | Checkout / Signup |
| :--- | :--- | :--- | :--- |
| **Founding 100 Trial** | **$0** (First 100 signups) | Unlimited self-service access across Keys, Agents & MacHub | [Claim via Console](https://aiptv.io/) |
| **Founding Deal (2 Years)** | **$99 one-time** | 2-year bundle across all platforms + done-for-you Lemon Squeezy migration & direct onboarding | [Lock $99 Founding Deal](https://buy.stripe.com/5kQ28r8U10vSdyy2qFdwc0G) |
| **Pro** | **$19.90 / month** | Expanded production limits for indie apps, paid MCP tools & small Mac mini racks | [Subscribe Pro](https://buy.stripe.com/14A3cv3zH1zWfGG8P3dwc0J) |
| **Enterprise** | **$99.00 / month** | Unlimited quotas, high-frequency API traffic & priority fleet support | [Subscribe Enterprise](https://buy.stripe.com/4gMbJ19Y52E00LM7KZdwc0K) |

---

## Support & Contact

* **Live Chat & Tickets**: Click the floating help widget on any `*.aiptv.io` page.
* **Email**: `licenses@aiptv.io`
* **Issues & PRs**: Open an issue directly in this repository.
