import { Hono } from "hono";
import { getPlanLimits, isLimitExceeded } from "./plans";

type BootstrapBindings = {
  DB: D1Database;
  CACHE?: KVNamespace;
};

type BootstrapVariables = {
  tenant: { id: string; name: string; email: string; plan: string };
};

const MACHUB_BASE = "https://machub.aiptv.io";
const BOOT_TTL_SEC = 1800;

const INSTALL_SCRIPT_TEMPLATE = "#!/bin/bash\nset -euo pipefail\n\nAPI_BASE=\"@@API_BASE@@\"\nBOOT_TOKEN=\"@@BOOT_TOKEN@@\"\nINSTALL_DIR=\"/usr/local/machub\"\nPLIST_PATH=\"/Library/LaunchDaemons/com.aiptv.machub.agent.plist\"\nLOG_PATH=\"/var/log/machub-agent.log\"\n\nif [ \"$(uname -s)\" != \"Darwin\" ]; then\n  echo \"[ERROR] MacHub installer only supports macOS.\" >&2\n  exit 1\nfi\n\nif [ \"$(id -u)\" -ne 0 ]; then\n  echo \"[ERROR] Please run with sudo: sudo bash /tmp/machub-install.sh\" >&2\n  exit 1\nfi\n\ndetect_ip() {\n  local ts_bin=\"\"\n  if command -v tailscale >/dev/null 2>&1; then\n    ts_bin=\"tailscale\"\n  elif [ -x \"/Applications/Tailscale.app/Contents/MacOS/Tailscale\" ]; then\n    ts_bin=\"/Applications/Tailscale.app/Contents/MacOS/Tailscale\"\n  fi\n  if [ -n \"$ts_bin\" ]; then\n    local ts_ip\n    ts_ip=\"$(\"$ts_bin\" ip -4 2>/dev/null | head -n 1 || true)\"\n    if [ -n \"$ts_ip\" ]; then\n      printf '%s' \"$ts_ip\"\n      return\n    fi\n  fi\n  ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || true\n}\n\necho \"==> [1/5] Detecting Mac hardware & network...\"\nHOSTNAME_VAL=\"$(scutil --get ComputerName 2>/dev/null || hostname -s)\"\nCHIP_MODEL=\"$(sysctl -n machdep.cpu.brand_string 2>/dev/null || uname -m)\"\nRAM_BYTES=\"$(sysctl -n hw.memsize 2>/dev/null || echo 17179869184)\"\nRAM_GB=\"$((RAM_BYTES / 1073741824))\"\nSTORAGE_GB=\"$(df -g / | awk 'NR==2 {print $2}' 2>/dev/null || echo 512)\"\nSERIAL_NUM=\"$(ioreg -l | awk '/IOPlatformSerialNumber/ {gsub(/\"/, \"\", $4); print $4; exit}' || true)\"\nNODE_IP=\"$(detect_ip)\"\n\necho \"    Host: ${HOSTNAME_VAL} | Chip: ${CHIP_MODEL} | RAM: ${RAM_GB}GB | Disk: ${STORAGE_GB}GB | IP: ${NODE_IP:-N/A}\"\n\necho \"==> [2/5] Enrolling node with ${API_BASE}...\"\nENROLL_PAYLOAD=\"$(/usr/bin/osascript -l JavaScript -e '\n  function run(argv) {\n    return JSON.stringify({\n      token: argv[0],\n      hostname: argv[1],\n      serial_number: argv[2] || null,\n      chip_model: argv[3],\n      ram_gb: Number(argv[4]) || 16,\n      storage_gb: Number(argv[5]) || 512,\n      tailscale_ip: argv[6] || null\n    });\n  }\n' \"$BOOT_TOKEN\" \"$HOSTNAME_VAL\" \"$SERIAL_NUM\" \"$CHIP_MODEL\" \"$RAM_GB\" \"$STORAGE_GB\" \"$NODE_IP\")\"\n\nENROLL_RES=\"$(curl -fsSL -X POST \"${API_BASE}/v1/machub/bootstrap/enroll\" \\\n  -H \"Content-Type: application/json\" \\\n  -d \"$ENROLL_PAYLOAD\")\"\n\nPARSED=\"$(/usr/bin/osascript -l JavaScript -e '\n  function run(argv) {\n    var d = JSON.parse(argv[0]);\n    if (!d.ok) return \"ERR\\t\" + (d.error || \"ENROLL_FAILED\") + \"\\t\" + (d.message || \"\");\n    return [\"OK\", d.node_id, d.cluster_id, d.role, d.agent_token].join(\"\\t\");\n  }\n' \"$ENROLL_RES\")\"\n\nIFS=$'\\t' read -r STATUS F1 F2 F3 F4 <<< \"$PARSED\"\nif [ \"$STATUS\" != \"OK\" ]; then\n  echo \"[ERROR] Enrollment failed: ${F1} ${F2}\" >&2\n  exit 1\nfi\n\nNODE_ID=\"$F1\"\nCLUSTER_ID=\"$F2\"\nNODE_ROLE=\"$F3\"\nAGENT_TOKEN=\"$F4\"\necho \"    Enrolled OK -> node_id=${NODE_ID} | role=${NODE_ROLE} | cluster=${CLUSTER_ID}\"\n\necho \"==> [3/5] Configuring macOS always-on server power settings (pmset)...\"\npmset -a sleep 0 displaysleep 0 disksleep 0 powernap 0 autorestart 1 womp 1 2>/dev/null || true\n\necho \"==> [4/5] Installing MacHub daemon into ${INSTALL_DIR}...\"\nmkdir -p \"${INSTALL_DIR}/hooks\"\nchmod 755 \"${INSTALL_DIR}\" \"${INSTALL_DIR}/hooks\"\n\ncat << ENVEOF > \"${INSTALL_DIR}/config.env\"\nAPI_BASE=\"${API_BASE}\"\nNODE_ID=\"${NODE_ID}\"\nCLUSTER_ID=\"${CLUSTER_ID}\"\nNODE_ROLE=\"${NODE_ROLE}\"\nAGENT_TOKEN=\"${AGENT_TOKEN}\"\nHEARTBEAT_INTERVAL=\"30\"\nENVEOF\nchmod 600 \"${INSTALL_DIR}/config.env\"\n\ncat << 'AGENTEOF' > \"${INSTALL_DIR}/agent.sh\"\n#!/bin/bash\nset -u\n\nCONFIG_FILE=\"/usr/local/machub/config.env\"\nHOOKS_DIR=\"/usr/local/machub/hooks\"\n[ -f \"$CONFIG_FILE\" ] || { echo \"[MacHub] Missing $CONFIG_FILE\"; exit 1; }\n# shellcheck disable=SC1090\nsource \"$CONFIG_FILE\"\n\ndetect_ip() {\n  local ts_bin=\"\"\n  if command -v tailscale >/dev/null 2>&1; then\n    ts_bin=\"tailscale\"\n  elif [ -x \"/Applications/Tailscale.app/Contents/MacOS/Tailscale\" ]; then\n    ts_bin=\"/Applications/Tailscale.app/Contents/MacOS/Tailscale\"\n  fi\n  if [ -n \"$ts_bin\" ]; then\n    local ts_ip\n    ts_ip=\"$(\"$ts_bin\" ip -4 2>/dev/null | head -n 1 || true)\"\n    if [ -n \"$ts_ip\" ]; then\n      printf '%s' \"$ts_ip\"\n      return\n    fi\n  fi\n  ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || true\n}\n\nack_command() {\n  local cmd_id=\"$1\"\n  local status=\"$2\"\n  local msg=\"$3\"\n  local payload\n  payload=\"$(/usr/bin/osascript -l JavaScript -e '\n    function run(argv) {\n      return JSON.stringify({\n        status: argv[0],\n        result: { message: argv[1], host: argv[2], ts: Math.floor(Date.now() / 1000) }\n      });\n    }\n  ' \"$status\" \"$msg\" \"$(hostname -s)\")\"\n  curl -sS -m 15 -X POST \"${API_BASE}/v1/machub/commands/${cmd_id}/ack\" \\\n    -H \"Authorization: Bearer ${AGENT_TOKEN}\" \\\n    -H \"Content-Type: application/json\" \\\n    -d \"$payload\" >/dev/null 2>&1 || true\n}\n\nrun_command() {\n  local cmd_id=\"$1\"\n  local action=\"$2\"\n  local target_id=\"$3\"\n  local raw_payload=\"$4\"\n  local safe_action\n  safe_action=\"$(printf '%s' \"$action\" | tr -cd 'a-zA-Z0-9_-')\"\n  local hook_file=\"${HOOKS_DIR}/${safe_action}.sh\"\n\n  echo \"[$(date '+%Y-%m-%d %H:%M:%S')] [CMD] id=${cmd_id} action=${safe_action} target=${target_id}\"\n  if [ -x \"$hook_file\" ]; then\n    local out\n    if out=\"$(CMD_ID=\"$cmd_id\" CMD_ACTION=\"$safe_action\" TARGET_NODE_ID=\"$target_id\" CMD_PAYLOAD=\"$raw_payload\" \"$hook_file\" 2>&1)\"; then\n      ack_command \"$cmd_id\" \"completed\" \"${out:0:400}\"\n    else\n      ack_command \"$cmd_id\" \"failed\" \"${out:0:400}\"\n    fi\n    return\n  fi\n\n  case \"$safe_action\" in\n    ping|collect_telemetry)\n      local info\n      info=\"macOS $(sw_vers -productVersion 2>/dev/null || echo unknown), load=$(sysctl -n vm.loadavg 2>/dev/null | awk '{print $2}'), free=$(df -h / | awk 'NR==2 {print $4}')\"\n      ack_command \"$cmd_id\" \"completed\" \"$info\"\n      ;;\n    provision_lease|reclaim_lease|reboot_worker)\n      ack_command \"$cmd_id\" \"completed\" \"Dispatched on control host $(hostname -s). Drop executable ${hook_file} to automate local SSH/Tart execution.\"\n      ;;\n    *)\n      ack_command \"$cmd_id\" \"completed\" \"Acknowledged action=${safe_action} on $(hostname -s)\"\n      ;;\n  esac\n}\n\necho \"[$(date '+%Y-%m-%d %H:%M:%S')] MacHub agent started (node=${NODE_ID}, role=${NODE_ROLE})\"\n\nwhile true; do\n  LOAD_1M=\"$(sysctl -n vm.loadavg 2>/dev/null | awk '{print $2}' | tr -d '{}' || echo 0)\"\n  CUR_IP=\"$(detect_ip)\"\n  HB_BODY=\"$(/usr/bin/osascript -l JavaScript -e '\n    function run(argv) {\n      return JSON.stringify({\n        load_1m: Number(argv[0]) || 0,\n        tailscale_ip: argv[1] || null\n      });\n    }\n  ' \"$LOAD_1M\" \"$CUR_IP\")\"\n\n  HB_RES=\"$(curl -sS -m 15 -X POST \"${API_BASE}/v1/machub/nodes/heartbeat\" \\\n    -H \"Authorization: Bearer ${AGENT_TOKEN}\" \\\n    -H \"Content-Type: application/json\" \\\n    -d \"$HB_BODY\" 2>/dev/null || true)\"\n\n  if [ \"${NODE_ROLE}\" = \"control\" ] && [ -n \"$HB_RES\" ]; then\n    CMDS_LINES=\"$(/usr/bin/osascript -l JavaScript -e '\n      function run(argv) {\n        try {\n          var d = JSON.parse(argv[0]);\n          if (!d.ok || !Array.isArray(d.commands) || !d.commands.length) return \"\";\n          return d.commands.map(function(cmd) {\n            return [cmd.id || \"\", cmd.action || \"\", cmd.target_node_id || \"\", cmd.payload || \"{}\"].join(\"\\t\");\n          }).join(\"\\n\");\n        } catch (e) { return \"\"; }\n      }\n    ' \"$HB_RES\" 2>/dev/null || true)\"\n\n    if [ -n \"$CMDS_LINES\" ]; then\n      while IFS=$'\\t' read -r CID CACT CTGT CPAY; do\n        [ -n \"$CID\" ] || continue\n        run_command \"$CID\" \"$CACT\" \"$CTGT\" \"$CPAY\"\n      done <<< \"$CMDS_LINES\"\n    fi\n  fi\n\n  sleep \"${HEARTBEAT_INTERVAL:-30}\"\ndone\nAGENTEOF\nchmod 755 \"${INSTALL_DIR}/agent.sh\"\n\necho \"==> [5/5] Registering launchd system daemon (auto-start on boot)...\"\ncat << PLISTEOF > \"${PLIST_PATH}\"\n<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<!DOCTYPE plist PUBLIC \"-//Apple//DTD PLIST 1.0//EN\" \"http://www.apple.com/DTDs/PropertyList-1.0.dtd\">\n<plist version=\"1.0\">\n<dict>\n  <key>Label</key>\n  <string>com.aiptv.machub.agent</string>\n  <key>ProgramArguments</key>\n  <array>\n    <string>/bin/bash</string>\n    <string>/usr/local/machub/agent.sh</string>\n  </array>\n  <key>RunAtLoad</key>\n  <true/>\n  <key>KeepAlive</key>\n  <true/>\n  <key>StandardOutPath</key>\n  <string>${LOG_PATH}</string>\n  <key>StandardErrorPath</key>\n  <string>${LOG_PATH}</string>\n</dict>\n</plist>\nPLISTEOF\nchown root:wheel \"${PLIST_PATH}\"\nchmod 644 \"${PLIST_PATH}\"\n\nlaunchctl bootout system/com.aiptv.machub.agent >/dev/null 2>&1 || true\nlaunchctl bootstrap system \"${PLIST_PATH}\" 2>/dev/null || launchctl load -w \"${PLIST_PATH}\"\n\nrm -f /tmp/machub-install.sh\n\necho \"\"\necho \"================================================================\"\necho \"  MacHub Agent Installed & Online!\"\necho \"  Node ID : ${NODE_ID} (${NODE_ROLE})\"\necho \"  Cluster : ${CLUSTER_ID}\"\necho \"  Logs    : tail -f ${LOG_PATH}\"\necho \"  Reminder: Enable 'Remote Login (SSH)' & 'Screen Sharing' once\"\necho \"            in System Settings -> General -> Sharing.\"\necho \"================================================================\"\n";
const UNINSTALL_SCRIPT = "#!/bin/bash\nset -euo pipefail\nif [ \"$(id -u)\" -ne 0 ]; then\n  echo \"[ERROR] Please run with sudo.\" >&2\n  exit 1\nfi\nlaunchctl bootout system/com.aiptv.machub.agent >/dev/null 2>&1 || true\nlaunchctl unload -w /Library/LaunchDaemons/com.aiptv.machub.agent.plist >/dev/null 2>&1 || true\nrm -f /Library/LaunchDaemons/com.aiptv.machub.agent.plist\nrm -rf /usr/local/machub\necho \"MacHub agent removed cleanly.\"\n";

async function sha256Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function requireTenantAuth(c: any, next: any) {
  const auth = c.req.header("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return c.json({ ok: false, error: "MISSING_BEARER_TOKEN" }, 401);
  const keyHash = await sha256Hex(auth.slice(7).trim());
  const tenant = await c.env.DB.prepare(
    `SELECT id, name, email, plan FROM tenants WHERE api_key_hash = ?`
  ).bind(keyHash).first();
  if (!tenant) return c.json({ ok: false, error: "INVALID_API_KEY" }, 401);
  c.set("tenant", tenant);
  await next();
}

export const machubBootstrapRoutes = new Hono<{ Bindings: BootstrapBindings; Variables: BootstrapVariables }>();

// 1. 生成一次性傻瓜装机口令与单行安装命令
machubBootstrapRoutes.post("/token", requireTenantAuth, async (c) => {
  if (!c.env.CACHE) {
    return c.json({ ok: false, error: "KV_NOT_CONFIGURED" }, 503);
  }
  const tenant = c.get("tenant");
  const body = await c.req.json<{ cluster_id?: string; role?: "control" | "worker"; label?: string }>().catch(() => ({} as any));
  const clusterId = (body.cluster_id || "").trim();
  const role: "control" | "worker" = body.role === "control" ? "control" : "worker";

  if (!clusterId) {
    return c.json({ ok: false, error: "cluster_id is required" }, 400);
  }

  const cluster = await c.env.DB.prepare(
    `SELECT id, name FROM machub_clusters WHERE id = ? AND tenant_id = ?`
  ).bind(clusterId, tenant.id).first<any>();
  if (!cluster) {
    return c.json({ ok: false, error: "CLUSTER_NOT_FOUND" }, 404);
  }

  if (role === "worker") {
    const ctrl = await c.env.DB.prepare(
      `SELECT id FROM machub_nodes WHERE cluster_id = ? AND role = 'control' LIMIT 1`
    ).bind(clusterId).first<any>();
    if (!ctrl) {
      return c.json({
        ok: false,
        error: "CONTROL_HOST_REQUIRED",
        message: "Install and bind a Mac mini Control Host first before onboarding Worker nodes.",
      }, 412);
    }
  }

  const limits = getPlanLimits(tenant.plan);
  const nCnt = await c.env.DB.prepare(
    `SELECT COUNT(*) AS cnt FROM machub_nodes WHERE tenant_id = ?`
  ).bind(tenant.id).first<{ cnt: number }>();
  if (isLimitExceeded(nCnt?.cnt || 0, limits.machub_nodes)) {
    return c.json({
      ok: false,
      error: "PLAN_NODE_LIMIT",
      limit: limits.machub_nodes,
      message: `Your plan allows up to ${limits.machub_nodes} Mac mini nodes. Upgrade to expand capacity.`,
    }, 402);
  }

  const token = `mhb_${crypto.randomUUID().replace(/-/g, "")}`;
  await c.env.CACHE.put(
    `machub_boot:${token}`,
    JSON.stringify({
      tenant_id: tenant.id,
      tenant_plan: tenant.plan,
      cluster_id: clusterId,
      role,
      label: (body.label || "").trim().slice(0, 64),
      created_at: Math.floor(Date.now() / 1000),
    }),
    { expirationTtl: BOOT_TTL_SEC }
  );

  const scriptUrl = `${MACHUB_BASE}/v1/machub/bootstrap/install.sh?token=${token}`;
  const installCmd = `curl -fsSL "${scriptUrl}" -o /tmp/machub-install.sh && sudo bash /tmp/machub-install.sh`;
  const uninstallCmd = `curl -fsSL "${MACHUB_BASE}/v1/machub/bootstrap/uninstall.sh" -o /tmp/machub-uninstall.sh && sudo bash /tmp/machub-uninstall.sh`;

  return c.json({
    ok: true,
    bootstrap_token: token,
    cluster_id: clusterId,
    role,
    expires_in: BOOT_TTL_SEC,
    install_cmd: installCmd,
    uninstall_cmd: uninstallCmd,
  });
});

// 2. 下发可执行的 macOS 装机脚本（校验 token 但不提前消耗，防止 sudo 输错密码后需重生成）
machubBootstrapRoutes.get("/install.sh", async (c) => {
  const token = (c.req.query("token") || "").trim();
  if (!token || !/^mhb_[a-f0-9]{32}$/.test(token)) {
    return c.text("#!/bin/bash\necho '[ERROR] Invalid bootstrap token.' >&2\nexit 1\n", 400, {
      "Content-Type": "text/x-shellscript; charset=utf-8",
    });
  }
  if (!c.env.CACHE) {
    return c.text("#!/bin/bash\necho '[ERROR] Bootstrap KV unavailable.' >&2\nexit 503\n", 503);
  }
  const raw = await c.env.CACHE.get(`machub_boot:${token}`);
  if (!raw) {
    return c.text("#!/bin/bash\necho '[ERROR] Bootstrap token expired or already used. Generate a new one in machub.aiptv.io/console.' >&2\nexit 1\n", 404, {
      "Content-Type": "text/x-shellscript; charset=utf-8",
    });
  }

  const script = INSTALL_SCRIPT_TEMPLATE
    .replace("@@API_BASE@@", MACHUB_BASE)
    .replace("@@BOOT_TOKEN@@", token);

  return c.text(script, 200, {
    "Content-Type": "text/x-shellscript; charset=utf-8",
    "Cache-Control": "no-store",
  });
});

// 3. 消费一次性口令，自动注册或幂等更新物理 Mac mini，签发持久化 agent_token
machubBootstrapRoutes.post("/enroll", async (c) => {
  if (!c.env.CACHE) {
    return c.json({ ok: false, error: "KV_NOT_CONFIGURED" }, 503);
  }
  const body = await c.req.json<{
    token?: string;
    hostname?: string;
    serial_number?: string | null;
    chip_model?: string;
    ram_gb?: number;
    storage_gb?: number;
    tailscale_ip?: string | null;
  }>().catch(() => ({} as any));

  const token = (body.token || "").trim();
  if (!token) return c.json({ ok: false, error: "MISSING_TOKEN" }, 400);

  const kvKey = `machub_boot:${token}`;
  const raw = await c.env.CACHE.get(kvKey);
  if (!raw) {
    return c.json({ ok: false, error: "TOKEN_EXPIRED_OR_USED", message: "Generate a fresh install command in the console." }, 401);
  }

  const meta = JSON.parse(raw) as {
    tenant_id: string;
    tenant_plan: string;
    cluster_id: string;
    role: "control" | "worker";
    label?: string;
  };

  const now = Math.floor(Date.now() / 1000);
  const hostname = (meta.label || body.hostname || "mac-mini").trim().slice(0, 80);
  const serial = body.serial_number ? String(body.serial_number).trim().slice(0, 64) : null;
  const chipModel = (body.chip_model || "Apple Silicon").trim().slice(0, 64);
  const ramGb = Math.max(4, Math.min(1024, Math.floor(Number(body.ram_gb) || 16)));
  const storageGb = Math.max(64, Math.min(32768, Math.floor(Number(body.storage_gb) || 512)));
  const nodeIp = body.tailscale_ip ? String(body.tailscale_ip).trim().slice(0, 64) : null;

  if (meta.role === "worker") {
    const ctrl = await c.env.DB.prepare(
      `SELECT id FROM machub_nodes WHERE cluster_id = ? AND role = 'control' LIMIT 1`
    ).bind(meta.cluster_id).first<any>();
    if (!ctrl) {
      return c.json({ ok: false, error: "CONTROL_HOST_REQUIRED" }, 412);
    }
  }

  const rawAgentToken = `mch_${meta.role}_${crypto.randomUUID().replace(/-/g, "")}`;
  const tokenHash = await sha256Hex(rawAgentToken);

  let existingNode: any = null;
  if (serial) {
    existingNode = await c.env.DB.prepare(
      `SELECT id FROM machub_nodes WHERE cluster_id = ? AND tenant_id = ? AND serial_number = ? LIMIT 1`
    ).bind(meta.cluster_id, meta.tenant_id, serial).first<any>();
  }

  let nodeId = "";
  if (existingNode) {
    nodeId = existingNode.id;
    await c.env.DB.prepare(
      `UPDATE machub_nodes
       SET role = ?, hostname = ?, chip_model = ?, ram_gb = ?, storage_gb = ?, tailscale_ip = COALESCE(?, tailscale_ip),
           agent_token_hash = ?, status = 'online', last_heartbeat_at = ?
       WHERE id = ?`
    ).bind(meta.role, hostname, chipModel, ramGb, storageGb, nodeIp, tokenHash, now, nodeId).run();
  } else {
    const limits = getPlanLimits(meta.tenant_plan);
    const nCnt = await c.env.DB.prepare(
      `SELECT COUNT(*) AS cnt FROM machub_nodes WHERE tenant_id = ?`
    ).bind(meta.tenant_id).first<{ cnt: number }>();
    if (isLimitExceeded(nCnt?.cnt || 0, limits.machub_nodes)) {
      return c.json({ ok: false, error: "PLAN_NODE_LIMIT", limit: limits.machub_nodes }, 402);
    }

    nodeId = `mac_${crypto.randomUUID().slice(0, 8)}`;
    await c.env.DB.prepare(
      `INSERT INTO machub_nodes
       (id, cluster_id, tenant_id, role, hostname, serial_number, chip_model, ram_gb, storage_gb, tailscale_ip, agent_token_hash, status, last_heartbeat_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'online', ?)`
    ).bind(nodeId, meta.cluster_id, meta.tenant_id, meta.role, hostname, serial, chipModel, ramGb, storageGb, nodeIp, tokenHash, now).run();
  }

  if (meta.role === "control") {
    await c.env.DB.prepare(
      `UPDATE machub_clusters SET control_host_id = ?, status = 'active', updated_at = ? WHERE id = ?`
    ).bind(nodeId, now, meta.cluster_id).run();
  }

  await c.env.CACHE.delete(kvKey);

  return c.json({
    ok: true,
    node_id: nodeId,
    cluster_id: meta.cluster_id,
    role: meta.role,
    agent_token: rawAgentToken,
    re_enrolled: Boolean(existingNode),
  });
});

// 4. 一键卸载脚本
machubBootstrapRoutes.get("/uninstall.sh", (c) => {
  return c.text(UNINSTALL_SCRIPT, 200, {
    "Content-Type": "text/x-shellscript; charset=utf-8",
    "Cache-Control": "no-store",
  });
});
