-- MacHub Phase 2: Customer Delivery Portal & Control-to-Worker SSH Trust
CREATE TABLE IF NOT EXISTS machub_lease_portals (
  lease_id TEXT PRIMARY KEY,
  portal_token TEXT NOT NULL UNIQUE,
  tenant_id TEXT NOT NULL,
  cluster_id TEXT NOT NULL,
  node_id TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  mac_username TEXT,
  mac_password TEXT,
  remote_endpoint TEXT,
  ssh_cmd TEXT,
  vnc_url TEXT,
  provision_note TEXT,
  last_reboot_at INTEGER DEFAULT 0,
  created_at INTEGER DEFAULT (unixepoch()),
  updated_at INTEGER DEFAULT (unixepoch())
);

CREATE INDEX IF NOT EXISTS idx_machub_portals_token ON machub_lease_portals(portal_token);
CREATE INDEX IF NOT EXISTS idx_machub_portals_tenant ON machub_lease_portals(tenant_id);

CREATE TABLE IF NOT EXISTS machub_node_ssh (
  node_id TEXT PRIMARY KEY,
  cluster_id TEXT NOT NULL,
  tenant_id TEXT NOT NULL,
  role TEXT NOT NULL,
  ssh_user TEXT,
  ssh_public_key TEXT,
  updated_at INTEGER DEFAULT (unixepoch())
);

CREATE INDEX IF NOT EXISTS idx_machub_node_ssh_cluster ON machub_node_ssh(cluster_id, role);
