CREATE TABLE IF NOT EXISTS machub_clusters (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    region TEXT NOT NULL DEFAULT 'ca-east-sudbury',
    control_host_id TEXT,
    status TEXT NOT NULL DEFAULT 'pending_control',
    created_at INTEGER NOT NULL DEFAULT (unixepoch()),
    updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS machub_nodes (
    id TEXT PRIMARY KEY,
    cluster_id TEXT NOT NULL REFERENCES machub_clusters(id) ON DELETE CASCADE,
    tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('control', 'worker')),
    hostname TEXT NOT NULL,
    serial_number TEXT,
    chip_model TEXT NOT NULL DEFAULT 'Apple M4',
    ram_gb INTEGER NOT NULL DEFAULT 16,
    storage_gb INTEGER NOT NULL DEFAULT 512,
    tailscale_ip TEXT,
    agent_token_hash TEXT UNIQUE NOT NULL,
    status TEXT NOT NULL DEFAULT 'offline',
    load_1m REAL NOT NULL DEFAULT 0,
    last_heartbeat_at INTEGER,
    created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS machub_leases (
    id TEXT PRIMARY KEY,
    cluster_id TEXT NOT NULL REFERENCES machub_clusters(id) ON DELETE CASCADE,
    node_id TEXT NOT NULL REFERENCES machub_nodes(id) ON DELETE CASCADE,
    customer_email TEXT NOT NULL,
    plan_tier TEXT NOT NULL DEFAULT 'monthly',
    remote_endpoint TEXT,
    status TEXT NOT NULL DEFAULT 'provisioning',
    expires_at INTEGER,
    created_at INTEGER NOT NULL DEFAULT (unixepoch()),
    updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS machub_commands (
    id TEXT PRIMARY KEY,
    cluster_id TEXT NOT NULL REFERENCES machub_clusters(id) ON DELETE CASCADE,
    control_node_id TEXT NOT NULL REFERENCES machub_nodes(id) ON DELETE CASCADE,
    target_node_id TEXT REFERENCES machub_nodes(id) ON DELETE SET NULL,
    action TEXT NOT NULL,
    payload TEXT NOT NULL DEFAULT '{}',
    status TEXT NOT NULL DEFAULT 'queued',
    result TEXT,
    created_at INTEGER NOT NULL DEFAULT (unixepoch()),
    completed_at INTEGER
);

CREATE INDEX IF NOT EXISTS idx_machub_nodes_cluster ON machub_nodes(cluster_id, role, status);
CREATE INDEX IF NOT EXISTS idx_machub_leases_node ON machub_leases(node_id, status);
CREATE INDEX IF NOT EXISTS idx_machub_commands_ctrl ON machub_commands(control_node_id, status, created_at);
