CREATE TABLE IF NOT EXISTS delivery_logs (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL,
    entitlement_id TEXT NOT NULL REFERENCES entitlements(id) ON DELETE CASCADE,
    channel TEXT NOT NULL,
    recipient TEXT NOT NULL,
    status TEXT NOT NULL,
    error_message TEXT,
    sent_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE INDEX IF NOT EXISTS idx_delivery_logs_tenant ON delivery_logs(tenant_id, sent_at);
CREATE INDEX IF NOT EXISTS idx_entitlements_source ON entitlements(tenant_id, source_provider, source_ref_id);
