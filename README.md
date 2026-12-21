# Universal License Infrastructure

**Decouple your software license keys & customer entitlements from your payment processor.**

With Lemon Squeezy stopping new signups and winding down payment processing on **March 31, 2027**, indie developers are learning a hard lesson: tying your license key database to a single payment vendor creates painful lock-in.

This project gives you:
1. **Free Local Lemon Squeezy Exporter (`tools/ls-exporter.mjs`)** — Zero-dependency script to back up all your existing Lemon Squeezy license keys and active device instances locally.
2. **Payment-Agnostic License & Entitlement API** — Runs on Cloudflare Edge (Workers + D1 + KV + R2) with `<50ms` global validation, Ed25519 cryptographic offline tokens, BYO payment webhooks (Stripe, Paddle, PayPal, Crypto, Alipay), and automatic Email / Telegram delivery.

---

## 1. Free Lemon Squeezy Backup Script (Runs 100% Locally)

No dependencies, no data leaves your machine. Export every license key and active device instance into a clean JSON file:

~~~bash
LS_API_KEY=your_read_only_api_key node tools/ls-exporter.mjs > ls_backup.json
~~~

---

## 2. Zero-Downtime Migration & Edge Validation

Import `ls_backup.json` verbatim so existing customers never have to re-enter a license key:

~~~bash
curl -X POST https://keys.aiptv.io/v1/migrations/lemonsqueezy \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d @ls_backup.json
~~~

Validate licenses inside your desktop app, CLI, plugin, or SaaS in 5 lines of code:

~~~javascript
const res = await fetch("https://keys.aiptv.io/v1/licenses/validate", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    tenant_id: "ten_your_id",
    license_key: "LS-EXISTING-KEY",
    device_uuid: "customer-machine-uuid"
  })
});
const { valid, status, offline_token } = await res.json();
~~~

### Cryptographic Offline Verification (Ed25519)
Every `activate` and `validate` response includes a signed 7-day `offline_token`. Verify it locally using your tenant's public key so paying users stay unlocked even without internet access:

~~~bash
node tools/verify-offline.mjs "<YOUR_SIGNING_PUBLIC_KEY>" "<OFFLINE_TOKEN>"
~~~

---

## 3. Architecture Highlights

- **Payment & Entitlement Separation**: Connect Stripe (and other BYO webhooks). Paid → issue key & auto-deliver via Email/Telegram. Past due → `grace_period`. Refunded/Canceled → instant revocation & edge cache purge.
- **Idempotent Webhook Ledger**: Prevents duplicate key issuance on payment gateway retries.
- **Atomic Seat Enforcement**: D1 conditional updates prevent concurrent activations from exceeding device limits.
- **We Never Touch Your Funds**: Keep Stripe Managed Payments, Paddle, Polar, PayPal, or Crypto for checkout and tax compliance.

---

## Self-Host or Hosted Cloud

- **Self-Host**: Deploy to your own Cloudflare account (`wrangler d1 execute` + `wrangler deploy`).
- **Managed Edge Cloud**: Free up to 50 active keys, `$19/mo` Indie (2,000 keys, 0% revenue cut). Request early access at [https://keys.aiptv.io](https://keys.aiptv.io).
