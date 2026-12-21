# Universal License & Agent Commerce Infrastructure

**Edge-native entitlement, software licensing, and AI Agent spending guardrails built on Cloudflare Workers, D1, KV, and R2.**

🌐 **Product Hub:** [aiptv.io](https://aiptv.io) · 🔑 **Software Licensing:** [keys.aiptv.io](https://keys.aiptv.io) · 🤖 **Agent Commerce & Live Sandbox:** [agents.aiptv.io](https://agents.aiptv.io) · ⚡ **Founding Bundle ($99 / 2 Years):** [Claim Here](https://buy.stripe.com/5kQ28r8U10vSdyy2qFdwc0G)

---

## Why This Exists

1. **Decouple Software Licensing From Payment Processors (`keys.aiptv.io`):** Lemon Squeezy winds down on March 31, 2027. Import existing keys and active device UUIDs verbatim so you can swap between Stripe, Paddle, Polar, PayPal, or Crypto in 5 minutes without breaking a single customer's app.
2. **Guard Autonomous AI Agents Calling Paid APIs (`agents.aiptv.io`):** Never hand raw API keys or uncapped credit cards to an LLM loop. Enforce scoped agent credentials, atomic cent-level spending caps, idempotent metering, and **HTTP 402** payment triggers at the edge.

---

## 1. Software Licensing: Zero-Downtime Lemon Squeezy Migration (`keys.aiptv.io`)

### Step A — Export keys & active devices locally (0 dependencies)
Your Lemon Squeezy API key never leaves your machine.

```bash
LS_API_KEY=your_read_only_key node tools/ls-exporter.mjs > ls_backup.json
```

### Step B — Import verbatim into the edge ledger

```bash
curl -X POST [https://keys.aiptv.io/v1/migrations/lemonsqueezy](https://keys.aiptv.io/v1/migrations/lemonsqueezy) \
  -H "Authorization: Bearer YOUR_TENANT_API_KEY" \
  -H "Content-Type: application/json" \
  -d @ls_backup.json
```

### Step C — Validate in `<50ms` & verify offline with Ed25519

```js
const res = await fetch("[https://keys.aiptv.io/v1/licenses/validate](https://keys.aiptv.io/v1/licenses/validate)", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    tenant_id: "ten_your_id",
    license_key: "LS-EXISTING-KEY",
    device_uuid: "customer-machine-uuid"
  })
});
const { valid, status, offline_token } = await res.json();
```

Every activation and validation returns a signed 7-day **Ed25519 offline token**. Verify it locally inside desktop apps or CLIs with zero network dependency:

```bash
node tools/verify-offline.mjs "<YOUR_SIGNING_PUBLIC_KEY>" "<OFFLINE_TOKEN>"
```

---

## 2. Agent Commerce Infrastructure (`agents.aiptv.io`)

> **Try it live right now (no signup required):** Open the **[Live Edge Guardrail Playground](https://agents.aiptv.io/#playground)** to mint a real 10¢ sandbox agent on Cloudflare D1 and test atomic spending caps, idempotent retries, `403` scope isolation, and `HTTP 402` budget blocking in your browser.

Built for **MCP tool servers**, **OpenAI / Claude agent workflows**, and **paid API providers**:

- **Scoped Per-Agent Identity:** Mint `agt_live_...` tokens restricted to exact scopes (e.g., `pdf:parse`, `search:*`).
- **Atomic Cent-Level Spending Guardrails:** Conditional D1 updates prevent concurrent LLM tool loops from racing past call or budget caps.
- **Idempotent Usage Metering:** Pass a deterministic `request_id`; retries replay the exact prior decision with `0¢` extra charge.
- **HTTP 402 Payment-Ready:** Exhausted budgets return `HTTP 402` with `X-Payment-Required`, `X-Payment-Protocol`, and `X-Remaining-Cents` headers ready for **Stripe**, **Coinbase**, and **x402** auto top-ups.
- **Instant Kill Switch:** Immediately revoke a runaway agent in production via `POST /v1/agents/credentials/:id/revoke`.

### Issue a Scoped Agent Credential

```bash
curl -X POST [https://agents.aiptv.io/v1/agents/credentials](https://agents.aiptv.io/v1/agents/credentials) \
  -H "Authorization: Bearer YOUR_TENANT_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "agent_name": "procurement-bot-01",
    "allowed_scopes": ["pdf:parse", "search:*"],
    "call_limit": 500,
    "spending_limit_cents": 2500,
    "payment_protocol": "x402"
  }'
```

### Authorize & Meter Every Tool Call

```js
const res = await fetch("[https://agents.aiptv.io/v1/agents/authorize](https://agents.aiptv.io/v1/agents/authorize)", {
  method: "POST",
  headers: {
    "Authorization": "Bearer agt_live_...",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    scope: "pdf:parse",
    cost_cents: 5,
    request_id: "req_20261220_001"
  })
});

// 200 OK -> { allowed: true, remaining_cents: 2495, remaining_calls: 499 }
// 403 Forbidden -> { allowed: false, error: "SCOPE_FORBIDDEN" }
// 402 Payment Required -> { allowed: false, error: "GUARDRAIL_LIMIT_EXCEEDED", payment_required: true }
```

---

## 3. Architecture Highlights

- **100% Cloudflare Edge:** Workers + D1 + KV + R2 for global low-latency enforcement and zero cold-start bottlenecks.
- **Payment & Entitlement Separation:** Connect Stripe and BYO webhooks. Paid -> issue key & auto-deliver via Email (Resend) and Telegram Bot. Past due -> `grace_period`. Refunded/Canceled -> instant revocation & edge cache purge.
- **Idempotent Ledgers:** Both payment webhooks and AI agent authorizations deduplicate retries automatically.
- **0% Revenue Cut — We Never Touch Your Funds:** Keep Stripe Managed Payments, Paddle, Polar, PayPal, Coinbase, or x402 directly in your own accounts.

---

## 4. Self-Host or Managed Edge Cloud

- **Self-Host (Open-Core):** Deploy directly to your own Cloudflare account (`wrangler d1 execute` + `wrangler deploy`).
- **Managed Sandbox ($0/mo):** Up to 50 active license keys and 25 active agent credentials. Request free sandbox access at [keys.aiptv.io](https://keys.aiptv.io) or [agents.aiptv.io](https://agents.aiptv.io).
- **2-in-1 Founding Deal ($99 one-time, limited to 20 spots):** Unlocks **2 full years** of Indie access across **both** `keys.aiptv.io` (2,000 keys) and `agents.aiptv.io` (500 agents, 500K authorizations/mo) with 0% revenue cut and 1-on-1 Lemon Squeezy migration support -> **[Lock $99 Founding Bundle](https://buy.stripe.com/5kQ28r8U10vSdyy2qFdwc0G)**.
