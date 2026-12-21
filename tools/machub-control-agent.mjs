import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

const API_BASE = (process.env.MACHUB_API_BASE || "https://machub.aiptv.io").replace(/\/$/, "");
const AGENT_TOKEN = process.env.MACHUB_AGENT_TOKEN || "";
const TAILSCALE_IP = process.env.MACHUB_TAILSCALE_IP || "";
const INTERVAL_MS = Number(process.env.MACHUB_POLL_MS || 30000);
const EXEC_MODE = (process.env.MACHUB_EXEC_MODE || "dry-run").toLowerCase(); // "dry-run" | "ssh"
const SSH_USER = process.env.MACHUB_SSH_USER || "machubadmin";
const SSH_KEY = process.env.MACHUB_SSH_KEY || path.join(os.homedir(), ".ssh", "id_ed25519");
const HOOK_DIR = process.env.MACHUB_HOOK_DIR || "";

if (!AGENT_TOKEN) {
  console.error("Missing MACHUB_AGENT_TOKEN (e.g. mch_control_xxx)");
  process.exit(1);
}

function genPassword() {
  return crypto.randomBytes(12).toString("base64url").slice(0, 14);
}

function assertSafeHost(host) {
  if (!host || !/^[a-zA-Z0-9._-]+$/.test(host)) {
    throw new Error(`Invalid target IP/hostname for SSH: ${host}`);
  }
}

function runRemoteSsh(targetHost, remoteCmd) {
  assertSafeHost(targetHost);
  const args = [
    "-o", "BatchMode=yes",
    "-o", "StrictHostKeyChecking=accept-new",
    "-o", "ConnectTimeout=10",
  ];
  if (SSH_KEY && fs.existsSync(SSH_KEY)) {
    args.push("-i", SSH_KEY);
  }
  args.push(`${SSH_USER}@${targetHost}`, remoteCmd);
  return execFileSync("ssh", args, { encoding: "utf8", timeout: 25000 }).trim();
}

function tryCustomHook(cmd, payload) {
  if (!HOOK_DIR) return null;
  const hookPath = path.join(HOOK_DIR, `${cmd.action}.sh`);
  if (!fs.existsSync(hookPath)) return null;
  const out = execFileSync("bash", [hookPath], {
    input: JSON.stringify({ command: cmd, payload }),
    encoding: "utf8",
    timeout: 60000,
  }).trim();
  return JSON.parse(out || "{}");
}

async function handleCommand(cmd) {
  let payload = {};
  try { payload = JSON.parse(cmd.payload || "{}"); } catch {}

  const targetHost = cmd.target_ip || cmd.target_hostname || "";
  console.log(`[machub-control] mode=${EXEC_MODE} executing ${cmd.id} (${cmd.action}) target=${targetHost || cmd.target_node_id || "-"}`);

  try {
    const hookRes = tryCustomHook(cmd, payload);
    if (hookRes) {
      return {
        status: hookRes.status === "failed" ? "failed" : "completed",
        remote_endpoint: hookRes.remote_endpoint,
        result: { executed_by: os.hostname(), mode: "hook", ...hookRes },
      };
    }

    const vncEndpoint = targetHost ? `vnc://${targetHost}:5900` : `vnc://${cmd.target_node_id}.tailnet.ts.net:5900`;

    if (cmd.action === "provision_lease") {
      const vncPassword = genPassword();
      const sshCmd = `sudo /System/Library/CoreServices/RemoteManagement/ARDAgent.app/Contents/Resources/kickstart -activate -configure -access -on -clientopts -setvnclegacy -vnclegacy yes -setvncpw -vncpw '${vncPassword}' -restart -agent`;
      if (EXEC_MODE === "ssh") {
        runRemoteSsh(targetHost, sshCmd);
      }
      return {
        status: "completed",
        remote_endpoint: vncEndpoint,
        result: {
          executed_by: os.hostname(),
          mode: EXEC_MODE,
          lease_id: payload.lease_id,
          ssh_user: SSH_USER,
          vnc_password: vncPassword,
        },
      };
    }

    if (cmd.action === "rotate_vnc") {
      const vncPassword = genPassword();
      const sshCmd = `sudo /System/Library/CoreServices/RemoteManagement/ARDAgent.app/Contents/Resources/kickstart -configure -clientopts -setvnclegacy -vnclegacy yes -setvncpw -vncpw '${vncPassword}' -restart -agent`;
      if (EXEC_MODE === "ssh") {
        runRemoteSsh(targetHost, sshCmd);
      }
      return {
        status: "completed",
        remote_endpoint: vncEndpoint,
        result: {
          executed_by: os.hostname(),
          mode: EXEC_MODE,
          vnc_endpoint: vncEndpoint,
          vnc_password: vncPassword,
          rotated_at: new Date().toISOString(),
        },
      };
    }

    if (cmd.action === "reclaim_lease") {
      const lockPassword = genPassword();
      const sshCmd = `sudo /System/Library/CoreServices/RemoteManagement/ARDAgent.app/Contents/Resources/kickstart -configure -clientopts -setvncpw -vncpw '${lockPassword}' -restart -agent && (sudo pkill -u renter || true)`;
      if (EXEC_MODE === "ssh") {
        runRemoteSsh(targetHost, sshCmd);
      }
      return {
        status: "completed",
        result: {
          executed_by: os.hostname(),
          mode: EXEC_MODE,
          lease_id: payload.lease_id,
          reclaimed_at: new Date().toISOString(),
        },
      };
    }

    if (cmd.action === "reset_user_session") {
      if (EXEC_MODE === "ssh") {
        runRemoteSsh(targetHost, "sudo killall -HUP WindowServer || true");
      }
      return {
        status: "completed",
        result: { executed_by: os.hostname(), mode: EXEC_MODE, session_reset: true },
      };
    }

    if (cmd.action === "collect_telemetry") {
      if (EXEC_MODE === "ssh") {
        const raw = runRemoteSsh(targetHost, "uptime && df -h / | tail -n 1 && sw_vers -productVersion");
        return {
          status: "completed",
          result: { executed_by: os.hostname(), mode: "ssh", telemetry: raw },
        };
      }
      return {
        status: "completed",
        result: {
          executed_by: os.hostname(),
          mode: "dry-run",
          target: targetHost || cmd.target_node_id,
          control_load_1m: Number(os.loadavg()[0].toFixed(2)),
          note: "Set MACHUB_EXEC_MODE=ssh on Control Host to query worker over LAN SSH.",
        },
      };
    }

    if (cmd.action === "reboot_worker") {
      if (EXEC_MODE === "ssh") {
        try { runRemoteSsh(targetHost, "nohup sudo shutdown -r +0 >/dev/null 2>&1 &"); } catch {}
      }
      return {
        status: "completed",
        result: { executed_by: os.hostname(), mode: EXEC_MODE, reboot_scheduled: true },
      };
    }

    return { status: "completed", result: { executed_by: os.hostname(), mode: EXEC_MODE, action: cmd.action } };
  } catch (err) {
    console.error(`[machub-control] command ${cmd.id} failed:`, err.message);
    return {
      status: "failed",
      result: { executed_by: os.hostname(), mode: EXEC_MODE, error: err.message },
    };
  }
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
    console.log(`[machub-control] ok node=${data.node_id} mode=${EXEC_MODE} load=${load1m} queued=${cmds.length}`);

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

console.log(`[machub-control] starting heartbeat loop (${EXEC_MODE}) -> ${API_BASE} every ${INTERVAL_MS}ms`);
await tick();
setInterval(tick, INTERVAL_MS);
