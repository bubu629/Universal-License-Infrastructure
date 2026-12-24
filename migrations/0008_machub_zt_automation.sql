ALTER TABLE machub_nodes ADD COLUMN cf_policy_id TEXT;
ALTER TABLE machub_nodes ADD COLUMN vnc_url TEXT;
ALTER TABLE machub_nodes ADD COLUMN ssh_url TEXT;
ALTER TABLE machub_nodes ADD COLUMN reset_mode TEXT DEFAULT 'tart_vm';
ALTER TABLE machub_nodes ADD COLUMN tenant_email TEXT;
ALTER TABLE machub_nodes ADD COLUMN portal_token TEXT;
ALTER TABLE machub_nodes ADD COLUMN lease_expires_at INTEGER;

CREATE TABLE IF NOT EXISTS machub_agent_tasks (
  id TEXT PRIMARY KEY,
  node_id TEXT NOT NULL,
  action TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  payload TEXT,
  created_at INTEGER NOT NULL,
  completed_at INTEGER
);

CREATE INDEX IF NOT EXISTS idx_tasks_node_status ON machub_agent_tasks(node_id, status);
