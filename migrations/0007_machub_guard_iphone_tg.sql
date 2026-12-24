CREATE TABLE IF NOT EXISTS machub_node_security (
  node_id TEXT PRIMARY KEY REFERENCES machub_nodes(id) ON DELETE CASCADE,
  cluster_id TEXT NOT NULL,
  tenant_id TEXT NOT NULL,
  activation_lock TEXT NOT NULL DEFAULT 'unknown',
  mdm_enrolled INTEGER NOT NULL DEFAULT 0,
  supervised INTEGER NOT NULL DEFAULT 0,
  filevault TEXT NOT NULL DEFAULT 'unknown',
  recovery_lock TEXT NOT NULL DEFAULT 'unknown',
  extra_admins_json TEXT NOT NULL DEFAULT '[]',
  alert_level TEXT NOT NULL DEFAULT 'warn',
  security_note TEXT,
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS machub_iphones (
  udid TEXT PRIMARY KEY,
  ecid TEXT,
  cluster_id TEXT NOT NULL REFERENCES machub_clusters(id) ON DELETE CASCADE,
  control_node_id TEXT NOT NULL REFERENCES machub_nodes(id) ON DELETE CASCADE,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  model_name TEXT NOT NULL DEFAULT 'iPhone',
  ios_version TEXT,
  supervised INTEGER NOT NULL DEFAULT 0,
  activation_lock TEXT NOT NULL DEFAULT 'unknown',
  battery_pct INTEGER,
  status TEXT NOT NULL DEFAULT 'ready',
  current_lease_id TEXT,
  customer_email TEXT,
  portal_token TEXT UNIQUE,
  expires_at INTEGER,
  last_seen_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS machub_tg_links (
  tg_user_id TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'renter')),
  tenant_id TEXT,
  portal_token TEXT,
  tg_username TEXT,
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY (tg_user_id, role)
);

CREATE INDEX IF NOT EXISTS idx_machub_sec_tenant ON machub_node_security(tenant_id, alert_level);
CREATE INDEX IF NOT EXISTS idx_machub_iphones_cluster ON machub_iphones(cluster_id, status);
CREATE INDEX IF NOT EXISTS idx_machub_tg_tenant ON machub_tg_links(tenant_id);
