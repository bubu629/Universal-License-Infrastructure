CREATE TABLE IF NOT EXISTS feedback_tickets (
    id TEXT PRIMARY KEY,
    site_host TEXT NOT NULL,
    page_path TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'bug',
    contact TEXT,
    message TEXT NOT NULL,
    lang TEXT NOT NULL DEFAULT 'en',
    user_agent TEXT,
    status TEXT NOT NULL DEFAULT 'open',
    created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE INDEX IF NOT EXISTS idx_feedback_created ON feedback_tickets(status, created_at DESC);
