import os from "node:os";

const API_BASE = (process.env.MACHUB_API_BASE || "https://machub.aiptv.io").replace(/\/$/, "");
const AGENT_TOKEN = process.env.MACHUB_AGENT_TOKEN || "";
const TAILSCALE_IP = process.env.MACHUB_TAILSCALE_IP || "";
const INTERVAL_MS = Number(process.env.MACHUB_POLL_MS || 30000);

if (!AGENT_TOKEN) {
  console.error("Missing MACHUB_AGENT_TOKEN (e.g. mch_control_xxx)");
  process.exit(1);
}

async function handleCommand(cmd) {
  let payload = {};
  try { payload = JSON.parse(cmd.payload || "{}"); } catch {}

  console.log(`[machub-control] executing ${cmd.id} (${cmd.action}) -> target=${cmd.target_node_id || "-"}`, payload);

  // 在此接入你的内网 SSH / VNC / MDM 真实执行脚本，保持高权限凭证仅存在于管理员 Mac mini 本地
  if (cmd.action === "provision_lease") {
    return {
      status: "completed",
      remote_endpoint: `vnc://${cmd.target_node_id}.tailnet.ts.net:5900`,
      result: { provisioned_by: os.hostname(), lease_id: payload.lease_id },
    };
  }
  if (cmd.action === "reclaim_lease") {
    return {
      status: "completed",
      result: { reclaimed_by: os.hostname(), lease_id: payload.lease_id },
    };
  }
  return { status: "completed", result: { note: "handled_by_control_host", action: cmd.action } };
}

async function tick() {
  try {
    const load1m = Number(os.loadavg()[0].toFixed(2));
    const res = await fetch(`${API_BASE}/v1/machub/nodes/heartbeat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${AGENT_TOKEN}`,
      },
      body: JSON.stringify({ load_1m: load1m, tailscale_ip: TAILSCALE_IP || undefined }),
    });
    const data = await res.json();
    if (!res.ok) {
      console.error(`[machub-control] heartbeat failed (${res.status}):`, data);
      return;
    }
    const cmds = Array.isArray(data.commands) ? data.commands : [];
    console.log(`[machub-control] ok node=${data.node_id} load=${load1m} queued=${cmds.length}`);

    for (const cmd of cmds) {
      const outcome = await handleCommand(cmd);
      await fetch(`${API_BASE}/v1/machub/commands/${cmd.id}/ack`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${AGENT_TOKEN}`,
        },
        body: JSON.stringify(outcome),
      });
    }
  } catch (err) {
    console.error("[machub-control] network error:", err.message);
  }
}

console.log(`[machub-control] starting heartbeat loop -> ${API_BASE} every ${INTERVAL_MS}ms`);
await tick();
setInterval(tick, INTERVAL_MS);
