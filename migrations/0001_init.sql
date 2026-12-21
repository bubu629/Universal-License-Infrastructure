CREATE TABLE IF NOT EXISTS tenants (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    api_key_hash TEXT NOT NULL,
    signing_public_key TEXT NOT NULL,
    signing_private_key TEXT NOT NULL,
    plan TEXT NOT NULL DEFAULT 'free',
    created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS payment_providers (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    provider TEXT NOT NULL,
    webhook_secret TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL DEFAULT (unixepoch()),
    UNIQUE(tenant_id, provider)
);

CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    external_price_map TEXT DEFAULT '{}',
    entitlement_type TEXT NOT NULL DEFAULT 'license',
    max_activations INTEGER NOT NULL DEFAULT 2,
    default_validity_days INTEGER,
    grace_period_days INTEGER NOT NULL DEFAULT 3,
    revoke_on_refund INTEGER NOT NULL DEFAULT 1,
    r2_asset_key TEXT,
    delivery_channels TEXT NOT NULL DEFAULT '["email"]',
    created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS payment_events (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    provider TEXT NOT NULL,
    provider_event_id TEXT NOT NULL,
    event_type TEXT NOT NULL,
    external_order_id TEXT,
    customer_email TEXT,
    raw_payload TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'processed',
    received_at INTEGER NOT NULL DEFAULT (unixepoch()),
    UNIQUE(tenant_id, provider, provider_event_id)
);

CREATE TABLE IF NOT EXISTS entitlements (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    product_id TEXT NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
    license_key TEXT NOT NULL,
    key_hash TEXT NOT NULL,
    customer_email TEXT NOT NULL,
    customer_telegram_id TEXT,
    source_provider TEXT NOT NULL DEFAULT 'manual',
    source_ref_id TEXT,
    status TEXT NOT NULL DEFAULT 'active',
    max_activations INTEGER NOT NULL DEFAULT 2,
    active_activations_count INTEGER NOT NULL DEFAULT 0,
    quota_limit INTEGER,
    quota_used INTEGER NOT NULL DEFAULT 0,
    expires_at INTEGER,
    metadata TEXT DEFAULT '{}',
    created_at INTEGER NOT NULL DEFAULT (unixepoch()),
    updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
    UNIQUE(tenant_id, license_key)
);

CREATE TABLE IF NOT EXISTS activations (
    id TEXT PRIMARY KEY,
    entitlement_id TEXT NOT NULL REFERENCES entitlements(id) ON DELETE CASCADE,
    tenant_id TEXT NOT NULL,
    device_uuid TEXT NOT NULL,
    device_name TEXT,
    ip_address TEXT,
    app_version TEXT,
    status TEXT NOT NULL DEFAULT 'active',
    activated_at INTEGER NOT NULL DEFAULT (unixepoch()),
    last_seen_at INTEGER NOT NULL DEFAULT (unixepoch()),
    UNIQUE(entitlement_id, device_uuid)
);

CREATE TABLE IF NOT EXISTS waitlist (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    current_provider TEXT,
    active_keys_estimate TEXT,
    created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE INDEX IF NOT EXISTS idx_entitlements_lookup ON entitlements(tenant_id, key_hash);
CREATE INDEX IF NOT EXISTS idx_activations_entitlement ON activations(entitlement_id, status);
