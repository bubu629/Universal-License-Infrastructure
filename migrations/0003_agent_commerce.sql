CREATE TABLE IF NOT EXISTS agent_credentials (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    agent_name TEXT NOT NULL,
    agent_token_hash TEXT UNIQUE NOT NULL,
    allowed_scopes TEXT NOT NULL DEFAULT '["*"]',
    status TEXT NOT NULL DEFAULT 'active',
    call_limit INTEGER,
    calls_used INTEGER NOT NULL DEFAULT 0,
    spending_limit_cents INTEGER NOT NULL DEFAULT 1000,
    spending_used_cents INTEGER NOT NULL DEFAULT 0,
    payment_protocol TEXT NOT NULL DEFAULT 'stripe',
    payment_ref_id TEXT,
    created_at INTEGER NOT NULL DEFAULT (unixepoch()),
    updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS agent_usage_logs (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL,
    agent_id TEXT NOT NULL REFERENCES agent_credentials(id) ON DELETE CASCADE,
    scope TEXT NOT NULL,
    cost_cents INTEGER NOT NULL DEFAULT 0,
    units INTEGER NOT NULL DEFAULT 1,
    decision TEXT NOT NULL,
    request_id TEXT,
    metadata TEXT DEFAULT '{}',
    created_at INTEGER NOT NULL DEFAULT (unixepoch()),
    UNIQUE(agent_id, request_id)
);

CREATE INDEX IF NOT EXISTS idx_agent_creds_tenant ON agent_credentials(tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_agent_usage_agent ON agent_usage_logs(agent_id, created_at);
