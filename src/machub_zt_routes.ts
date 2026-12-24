import { Hono } from "hono";
import {
  startRental,
  reclaimNode,
  pollAgentTask,
  completeAgentTask,
} from "./machub_lifecycle";

type ZtBindings = {
  DB: D1Database;
  ADMIN_SECRET?: string;
  CF_ZT_TOKEN: string;
  CF_ACCOUNT_ID: string;
};

export const machubZtRoutes = new Hono<{ Bindings: ZtBindings }>();

async function sha256Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

function isAdmin(c: { env: ZtBindings; req: { header: (name: string) => string | undefined } }): boolean {
  return Boolean(c.env.ADMIN_SECRET && c.req.header("X-Admin-Secret") === c.env.ADMIN_SECRET);
}

async function authAgentNode(c: { env: ZtBindings; req: { header: (name: string) => string | undefined } }) {
  const raw = (c.req.header("Authorization") || "").replace(/^Bearer\s+/i, "").trim();
  if (!raw) return null;
  const hash = await sha256Hex(raw);
  return c.env.DB.prepare("SELECT id, status FROM machub_nodes WHERE agent_token_hash = ?")
    .bind(hash)
    .first<{ id: string; status: string }>();
}

machubZtRoutes.post("/bind", async (c) => {
  if (!isAdmin(c)) return c.json({ ok: false, error: "UNAUTHORIZED" }, 401);
  const body = await c.req.json<{
    nodeId?: string;
    cfPolicyId?: string;
    vncUrl?: string;
    sshUrl?: string;
    resetMode?: string;
  }>();
  if (!body.nodeId || !body.cfPolicyId) {
    return c.json({ ok: false, error: "MISSING_NODE_OR_POLICY" }, 400);
  }
  const res = await c.env.DB.prepare(
    `UPDATE machub_nodes
     SET cf_policy_id = ?,
         vnc_url = COALESCE(?, vnc_url),
         ssh_url = COALESCE(?, ssh_url),
         reset_mode = COALESCE(?, reset_mode)
     WHERE id = ?`
  )
    .bind(
      body.cfPolicyId.trim(),
      body.vncUrl?.trim() || null,
      body.sshUrl?.trim() || null,
      body.resetMode?.trim() || null,
      body.nodeId.trim()
    )
    .run();
  if (!res.meta.changes) return c.json({ ok: false, error: "NODE_NOT_FOUND" }, 404);
  return c.json({ ok: true, nodeId: body.nodeId.trim(), cfPolicyId: body.cfPolicyId.trim() });
});

machubZtRoutes.post("/rent", async (c) => {
  if (!isAdmin(c)) return c.json({ ok: false, error: "UNAUTHORIZED" }, 401);
  try {
    const body = await c.req.json<{ nodeId?: string; tenantEmail?: string; hours?: number }>();
    if (!body.nodeId || !body.tenantEmail) {
      return c.json({ ok: false, error: "MISSING_PARAMS" }, 400);
    }
    const result = await startRental(
      c.env,
      c.env.DB,
      body.nodeId.trim(),
      body.tenantEmail.trim(),
      Number(body.hours) || 24
    );
    return c.json({ ok: true, ...result });
  } catch (err) {
    return c.json({ ok: false, error: err instanceof Error ? err.message : String(err) }, 400);
  }
});

machubZtRoutes.post("/reclaim", async (c) => {
  if (!isAdmin(c)) return c.json({ ok: false, error: "UNAUTHORIZED" }, 401);
  try {
    const body = await c.req.json<{ nodeId?: string }>();
    if (!body.nodeId) return c.json({ ok: false, error: "MISSING_NODE_ID" }, 400);
    const result = await reclaimNode(c.env, c.env.DB, body.nodeId.trim());
    return c.json({ ok: true, ...result });
  } catch (err) {
    return c.json({ ok: false, error: err instanceof Error ? err.message : String(err) }, 400);
  }
});

machubZtRoutes.post("/agent/poll", async (c) => {
  const node = await authAgentNode(c);
  if (!node) return c.json({ ok: false, error: "UNAUTHORIZED_AGENT" }, 401);
  const task = await pollAgentTask(c.env.DB, node.id);
  return c.json({ ok: true, nodeId: node.id, task });
});

machubZtRoutes.post("/agent/task-done", async (c) => {
  const node = await authAgentNode(c);
  if (!node) return c.json({ ok: false, error: "UNAUTHORIZED_AGENT" }, 401);
  const body = await c.req.json<{ taskId?: string; ok?: boolean; readyStatus?: string }>();
  if (!body.taskId) return c.json({ ok: false, error: "MISSING_TASK_ID" }, 400);
  const result = await completeAgentTask(
    c.env.DB,
    node.id,
    body.taskId.trim(),
    body.ok !== false,
    body.readyStatus || "online"
  );
  return c.json({ ok: true, ...result });
});
