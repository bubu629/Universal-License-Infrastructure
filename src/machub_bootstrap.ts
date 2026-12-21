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

const INSTALL_SCRIPT_TEMPLATE = "#!/bin/bash\nset -euo pipefail\n\nAPI_BASE=\"@@API_BASE@@\"\nBOOT_TOKEN=\"@@BOOT_TOKEN@@\"\nTARGET_ROLE=\"@@NODE_ROLE@@\"\nINSTALL_DIR=\"/usr/local/machub\"\nPLIST_PATH=\"/Library/LaunchDaemons/com.aiptv.machub.agent.plist\"\nLOG_PATH=\"/var/log/machub-agent.log\"\n\nif [ \"$(uname -s)\" != \"Darwin\" ]; then\n  echo \"[ERROR] MacHub installer only supports macOS.\" >&2\n  exit 1\nfi\n\nif [ \"$(id -u)\" -ne 0 ]; then\n  echo \"[ERROR] Please run with sudo: sudo bash /tmp/machub-install.sh\" >&2\n  exit 1\nfi\n\ndetect_ip() {\n  local ts_bin=\"\"\n  if command -v tailscale >/dev/null 2>&1; then\n    ts_bin=\"tailscale\"\n  elif [ -x \"/Applications/Tailscale.app/Contents/MacOS/Tailscale\" ]; then\n    ts_bin=\"/Applications/Tailscale.app/Contents/MacOS/Tailscale\"\n  fi\n  if [ -n \"$ts_bin\" ]; then\n    local ts_ip\n    ts_ip=\"$(\"$ts_bin\" ip -4 2>/dev/null | head -n 1 || true)\"\n    if [ -n \"$ts_ip\" ]; then\n      printf '%s' \"$ts_ip\"\n      return\n    fi\n  fi\n  ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || true\n}\n\ndetect_admin_user() {\n  if [ -n \"${SUDO_USER:-}\" ] && [ \"${SUDO_USER}\" != \"root\" ]; then\n    printf '%s' \"${SUDO_USER}\"\n    return\n  fi\n  local cu\n  cu=\"$(stat -f '%Su' /dev/console 2>/dev/null || true)\"\n  if [ -n \"$cu\" ] && [ \"$cu\" != \"root\" ] && [ \"$cu\" != \"loginwindow\" ]; then\n    printf '%s' \"$cu\"\n    return\n  fi\n  dscl . -read /Groups/admin GroupMembership 2>/dev/null | awk '{for(i=2;i<=NF;i++) if($i!=\"root\"){print $i; exit}}' || true\n}\n\necho \"==> [1/6] Detecting Mac hardware, network & SSH identity...\"\nHOSTNAME_VAL=\"$(scutil --get ComputerName 2>/dev/null || hostname -s)\"\nCHIP_MODEL=\"$(sysctl -n machdep.cpu.brand_string 2>/dev/null || uname -m)\"\nRAM_BYTES=\"$(sysctl -n hw.memsize 2>/dev/null || echo 17179869184)\"\nRAM_GB=\"$((RAM_BYTES / 1073741824))\"\nSTORAGE_GB=\"$(df -g / | awk 'NR==2 {print $2}' 2>/dev/null || echo 512)\"\nSERIAL_NUM=\"$(ioreg -l | awk '/IOPlatformSerialNumber/ {gsub(/\"/, \"\", $4); print $4; exit}' || true)\"\nNODE_IP=\"$(detect_ip)\"\nLOCAL_ADMIN=\"$(detect_admin_user)\"\n\nmkdir -p \"${INSTALL_DIR}/hooks\"\nchmod 755 \"${INSTALL_DIR}\" \"${INSTALL_DIR}/hooks\"\n\nCTRL_PUB_KEY=\"\"\nif [ \"${TARGET_ROLE}\" = \"control\" ]; then\n  if [ ! -f \"${INSTALL_DIR}/id_ed25519\" ]; then\n    ssh-keygen -t ed25519 -N \"\" -C \"machub-control@${HOSTNAME_VAL}\" -f \"${INSTALL_DIR}/id_ed25519\" >/dev/null\n  fi\n  chmod 600 \"${INSTALL_DIR}/id_ed25519\"\n  chmod 644 \"${INSTALL_DIR}/id_ed25519.pub\"\n  CTRL_PUB_KEY=\"$(cat \"${INSTALL_DIR}/id_ed25519.pub\")\"\nfi\n\necho \"    Host: ${HOSTNAME_VAL} | Role: ${TARGET_ROLE} | Chip: ${CHIP_MODEL} | RAM: ${RAM_GB}GB | IP: ${NODE_IP:-N/A} | Admin: ${LOCAL_ADMIN:-N/A}\"\n\necho \"==> [2/6] Enrolling node with ${API_BASE}...\"\nENROLL_PAYLOAD=\"$(/usr/bin/osascript -l JavaScript -e '\n  function run(argv) {\n    return JSON.stringify({\n      token: argv[0],\n      hostname: argv[1],\n      serial_number: argv[2] || null,\n      chip_model: argv[3],\n      ram_gb: Number(argv[4]) || 16,\n      storage_gb: Number(argv[5]) || 512,\n      tailscale_ip: argv[6] || null,\n      ssh_user: argv[7] || null,\n      ssh_public_key: argv[8] || null\n    });\n  }\n' \"$BOOT_TOKEN\" \"$HOSTNAME_VAL\" \"$SERIAL_NUM\" \"$CHIP_MODEL\" \"$RAM_GB\" \"$STORAGE_GB\" \"$NODE_IP\" \"$LOCAL_ADMIN\" \"$CTRL_PUB_KEY\")\"\n\nENROLL_RES=\"$(curl -fsSL -X POST \"${API_BASE}/v1/machub/bootstrap/enroll\" \\\n  -H \"Content-Type: application/json\" \\\n  -d \"$ENROLL_PAYLOAD\")\"\n\nPARSED=\"$(/usr/bin/osascript -l JavaScript -e '\n  function run(argv) {\n    var d = JSON.parse(argv[0]);\n    if (!d.ok) return \"ERR\\t\" + (d.error || \"ENROLL_FAILED\") + \"\\t\" + (d.message || \"\");\n    return [\"OK\", d.node_id, d.cluster_id, d.role, d.agent_token, d.control_ssh_public_key || \"\"].join(\"\\t\");\n  }\n' \"$ENROLL_RES\")\"\n\nIFS=$'\\t' read -r STATUS F1 F2 F3 F4 F5 <<< \"$PARSED\"\nif [ \"$STATUS\" != \"OK\" ]; then\n  echo \"[ERROR] Enrollment failed: ${F1} ${F2}\" >&2\n  exit 1\nfi\n\nNODE_ID=\"$F1\"\nCLUSTER_ID=\"$F2\"\nNODE_ROLE=\"$F3\"\nAGENT_TOKEN=\"$F4\"\nREMOTE_CTRL_PUBKEY=\"$F5\"\necho \"    Enrolled OK -> node_id=${NODE_ID} | role=${NODE_ROLE} | cluster=${CLUSTER_ID}\"\n\necho \"==> [3/6] Configuring macOS always-on server power settings (pmset)...\"\npmset -a sleep 0 displaysleep 0 disksleep 0 powernap 0 autorestart 1 womp 1 2>/dev/null || true\n\nif [ \"${NODE_ROLE}\" = \"worker\" ] && [ -n \"${LOCAL_ADMIN}\" ]; then\n  echo \"==> [4/6] Configuring Control-to-Worker SSH trust & least-privilege sudoers...\"\n  ADMIN_HOME=\"$(dscl . -read \"/Users/${LOCAL_ADMIN}\" NFSHomeDirectory 2>/dev/null | awk '{print $2}' || echo \"/Users/${LOCAL_ADMIN}\")\"\n  if [ -n \"${REMOTE_CTRL_PUBKEY}\" ] && [ -d \"${ADMIN_HOME}\" ]; then\n    mkdir -p \"${ADMIN_HOME}/.ssh\"\n    touch \"${ADMIN_HOME}/.ssh/authorized_keys\"\n    if ! grep -Fq \"${REMOTE_CTRL_PUBKEY}\" \"${ADMIN_HOME}/.ssh/authorized_keys\"; then\n      printf '%s\\n' \"${REMOTE_CTRL_PUBKEY}\" >> \"${ADMIN_HOME}/.ssh/authorized_keys\"\n    fi\n    chown -R \"${LOCAL_ADMIN}:staff\" \"${ADMIN_HOME}/.ssh\"\n    chmod 700 \"${ADMIN_HOME}/.ssh\"\n    chmod 600 \"${ADMIN_HOME}/.ssh/authorized_keys\"\n    echo \"    Control Host SSH key authorized for ${LOCAL_ADMIN}\"\n  fi\n\n  TMP_SUDO=\"/tmp/machub-sudoers.$$\"\n  cat << SUDOEOF > \"${TMP_SUDO}\"\n# Managed by MacHub \u2014 least-privilege lease automation for rent_* accounts only\n${LOCAL_ADMIN} ALL=(root) NOPASSWD: /usr/sbin/sysadminctl, /usr/sbin/dseditgroup, /usr/bin/pkill, /bin/rm -rf /Users/rent_*, /sbin/shutdown -r *\nSUDOEOF\n  if /usr/sbin/visudo -cf \"${TMP_SUDO}\" >/dev/null 2>&1; then\n    install -m 0440 -o root -g wheel \"${TMP_SUDO}\" /etc/sudoers.d/machub-worker\n    echo \"    Least-privilege sudoers validated & installed (/etc/sudoers.d/machub-worker)\"\n  else\n    echo \"    [WARN] visudo validation failed; skipped sudoers drop-in.\"\n  fi\n  rm -f \"${TMP_SUDO}\"\nelse\n  echo \"==> [4/6] Installing Control Host lease & maintenance hooks...\"\nfi\n\necho \"==> [5/6] Writing MacHub daemon & hooks into ${INSTALL_DIR}...\"\ncat << ENVEOF > \"${INSTALL_DIR}/config.env\"\nAPI_BASE=\"${API_BASE}\"\nNODE_ID=\"${NODE_ID}\"\nCLUSTER_ID=\"${CLUSTER_ID}\"\nNODE_ROLE=\"${NODE_ROLE}\"\nAGENT_TOKEN=\"${AGENT_TOKEN}\"\nHEARTBEAT_INTERVAL=\"30\"\nENVEOF\nchmod 600 \"${INSTALL_DIR}/config.env\"\n\nif [ \"${NODE_ROLE}\" = \"control\" ]; then\n  cat << 'PROVISIONEOF' > \"${INSTALL_DIR}/hooks/provision_lease.sh\"\n#!/bin/bash\nset -euo pipefail\n\nSSH_KEY=\"/usr/local/machub/id_ed25519\"\nPARSED=\"$(/usr/bin/osascript -l JavaScript -e '\n  function run(argv) {\n    var p = {};\n    try { p = JSON.parse(argv[0] || \"{}\"); } catch (e) {}\n    return [\n      p.lease_id || \"\",\n      p.worker_ip || \"\",\n      p.worker_ssh_user || \"\",\n      p.mac_username || \"\",\n      p.mac_password || \"\",\n      p.customer_email || \"\"\n    ].join(\"\\t\");\n  }\n' \"${CMD_PAYLOAD:-{}}\")\"\n\nIFS=$'\\t' read -r LEASE_ID WORKER_IP WORKER_USER MAC_USER MAC_PASS CUST_EMAIL <<< \"$PARSED\"\n\nif [ -z \"$WORKER_IP\" ] || [ -z \"$WORKER_USER\" ]; then\n  echo \"Missing worker_ip or worker_ssh_user. Re-enroll the worker node via 1-Click Installer.\" >&2\n  exit 1\nfi\n\nif [ -z \"$MAC_USER\" ]; then\n  MAC_USER=\"rent_$(openssl rand -hex 3)\"\nfi\nif [ -z \"$MAC_PASS\" ]; then\n  MAC_PASS=\"$(openssl rand -base64 15 | tr -dc 'A-Za-z0-9' | head -c 16)\"\nfi\n\nif ! printf '%s' \"$MAC_USER\" | grep -Eq '^rent_[a-z0-9_]{3,20}$'; then\n  echo \"Unsafe mac_username rejected: ${MAC_USER}\" >&2\n  exit 1\nfi\nif ! printf '%s' \"$MAC_PASS\" | grep -Eq '^[A-Za-z0-9_@#%+-]{8,32}$'; then\n  echo \"Unsafe mac_password format rejected\" >&2\n  exit 1\nfi\n\nREMOTE_CMD=\"set -e; \\\nif id '${MAC_USER}' >/dev/null 2>&1; then sudo /usr/bin/pkill -9 -u '${MAC_USER}' 2>/dev/null || true; sudo /usr/sbin/sysadminctl -deleteUser '${MAC_USER}' >/dev/null 2>&1 || true; fi; \\\nsudo /usr/sbin/sysadminctl -addUser '${MAC_USER}' -fullName 'MacHub Tenant' -password '${MAC_PASS}' -home '/Users/${MAC_USER}' >/dev/null 2>&1; \\\nid '${MAC_USER}' >/dev/null 2>&1; \\\nsudo /usr/sbin/dseditgroup -o edit -a '${MAC_USER}' -t user com.apple.access_ssh >/dev/null 2>&1 || true; \\\nsudo /usr/sbin/dseditgroup -o edit -a '${MAC_USER}' -t user com.apple.access_screensharing >/dev/null 2>&1 || true\"\n\nssh -i \"$SSH_KEY\" -o StrictHostKeyChecking=accept-new -o BatchMode=yes -o ConnectTimeout=12 \\\n  \"${WORKER_USER}@${WORKER_IP}\" \"$REMOTE_CMD\"\n\n/usr/bin/osascript -l JavaScript -e '\n  function run(argv) {\n    return JSON.stringify({\n      lease_id: argv[0],\n      mac_username: argv[1],\n      mac_password: argv[2],\n      remote_endpoint: argv[3],\n      ssh_cmd: \"ssh \" + argv[1] + \"@\" + argv[3],\n      vnc_url: \"vnc://\" + argv[3],\n      message: \"Isolated macOS account \" + argv[1] + \" provisioned on \" + argv[3]\n    });\n  }\n' \"$LEASE_ID\" \"$MAC_USER\" \"$MAC_PASS\" \"$WORKER_IP\"\nPROVISIONEOF\n\n  cat << 'RECLAIMEOF' > \"${INSTALL_DIR}/hooks/reclaim_lease.sh\"\n#!/bin/bash\nset -euo pipefail\n\nSSH_KEY=\"/usr/local/machub/id_ed25519\"\nPARSED=\"$(/usr/bin/osascript -l JavaScript -e '\n  function run(argv) {\n    var p = {};\n    try { p = JSON.parse(argv[0] || \"{}\"); } catch (e) {}\n    return [\n      p.lease_id || \"\",\n      p.worker_ip || \"\",\n      p.worker_ssh_user || \"\",\n      p.mac_username || \"\"\n    ].join(\"\\t\");\n  }\n' \"${CMD_PAYLOAD:-{}}\")\"\n\nIFS=$'\\t' read -r LEASE_ID WORKER_IP WORKER_USER MAC_USER <<< \"$PARSED\"\n\nif [ -z \"$WORKER_IP\" ] || [ -z \"$WORKER_USER\" ]; then\n  echo \"Missing worker_ip or worker_ssh_user for reclaim.\" >&2\n  exit 1\nfi\n\nif [ -z \"$MAC_USER\" ]; then\n  /usr/bin/osascript -l JavaScript -e 'function run(a){return JSON.stringify({lease_id:a[0],reclaimed:true,message:\"No mac_username recorded; marked reclaimed.\"});}' \"$LEASE_ID\"\n  exit 0\nfi\n\nif ! printf '%s' \"$MAC_USER\" | grep -Eq '^rent_[a-z0-9_]{3,20}$'; then\n  echo \"Refusing to delete non-tenant user: ${MAC_USER}\" >&2\n  exit 1\nfi\n\nREMOTE_CMD=\"set -e; \\\nsudo /usr/bin/pkill -9 -u '${MAC_USER}' 2>/dev/null || true; \\\nsleep 1; \\\nif id '${MAC_USER}' >/dev/null 2>&1; then sudo /usr/sbin/sysadminctl -deleteUser '${MAC_USER}' >/dev/null 2>&1 || true; fi; \\\nsudo /bin/rm -rf '/Users/${MAC_USER}'\"\n\nssh -i \"$SSH_KEY\" -o StrictHostKeyChecking=accept-new -o BatchMode=yes -o ConnectTimeout=12 \\\n  \"${WORKER_USER}@${WORKER_IP}\" \"$REMOTE_CMD\"\n\n/usr/bin/osascript -l JavaScript -e '\n  function run(argv) {\n    return JSON.stringify({\n      lease_id: argv[0],\n      mac_username: argv[1],\n      reclaimed: true,\n      message: \"Purged user \" + argv[1] + \" and wiped /Users/\" + argv[1] + \" on \" + argv[2]\n    });\n  }\n' \"$LEASE_ID\" \"$MAC_USER\" \"$WORKER_IP\"\nRECLAIMEOF\n\n  cat << 'REBOOTEOF' > \"${INSTALL_DIR}/hooks/reboot_worker.sh\"\n#!/bin/bash\nset -euo pipefail\n\nSSH_KEY=\"/usr/local/machub/id_ed25519\"\nPARSED=\"$(/usr/bin/osascript -l JavaScript -e '\n  function run(argv) {\n    var p = {};\n    try { p = JSON.parse(argv[0] || \"{}\"); } catch (e) {}\n    return [p.lease_id || \"\", p.worker_ip || \"\", p.worker_ssh_user || \"\"].join(\"\\t\");\n  }\n' \"${CMD_PAYLOAD:-{}}\")\"\n\nIFS=$'\\t' read -r LEASE_ID WORKER_IP WORKER_USER <<< \"$PARSED\"\n\nif [ -z \"$WORKER_IP\" ] || [ -z \"$WORKER_USER\" ]; then\n  echo \"Missing worker_ip or worker_ssh_user for reboot.\" >&2\n  exit 1\nfi\n\nssh -i \"$SSH_KEY\" -o StrictHostKeyChecking=accept-new -o BatchMode=yes -o ConnectTimeout=12 \\\n  \"${WORKER_USER}@${WORKER_IP}\" \"nohup sh -c 'sleep 2; sudo /sbin/shutdown -r now' >/dev/null 2>&1 </dev/null &\"\n\n/usr/bin/osascript -l JavaScript -e '\n  function run(argv) {\n    return JSON.stringify({\n      lease_id: argv[0],\n      rebooting: true,\n      message: \"Soft reboot triggered on \" + argv[1]\n    });\n  }\n' \"$LEASE_ID\" \"$WORKER_IP\"\nREBOOTEOF\n\n  chmod 755 \"${INSTALL_DIR}/hooks/provision_lease.sh\" \"${INSTALL_DIR}/hooks/reclaim_lease.sh\" \"${INSTALL_DIR}/hooks/reboot_worker.sh\"\nfi\n\ncat << 'AGENTEOF' > \"${INSTALL_DIR}/agent.sh\"\n#!/bin/bash\nset -u\n\nCONFIG_FILE=\"/usr/local/machub/config.env\"\nHOOKS_DIR=\"/usr/local/machub/hooks\"\n[ -f \"$CONFIG_FILE\" ] || { echo \"[MacHub] Missing $CONFIG_FILE\"; exit 1; }\n# shellcheck disable=SC1090\nsource \"$CONFIG_FILE\"\n\ndetect_ip() {\n  local ts_bin=\"\"\n  if command -v tailscale >/dev/null 2>&1; then\n    ts_bin=\"tailscale\"\n  elif [ -x \"/Applications/Tailscale.app/Contents/MacOS/Tailscale\" ]; then\n    ts_bin=\"/Applications/Tailscale.app/Contents/MacOS/Tailscale\"\n  fi\n  if [ -n \"$ts_bin\" ]; then\n    local ts_ip\n    ts_ip=\"$(\"$ts_bin\" ip -4 2>/dev/null | head -n 1 || true)\"\n    if [ -n \"$ts_ip\" ]; then\n      printf '%s' \"$ts_ip\"\n      return\n    fi\n  fi\n  ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || true\n}\n\nack_command() {\n  local cmd_id=\"$1\"\n  local status=\"$2\"\n  local raw_out=\"$3\"\n  local payload\n  payload=\"$(/usr/bin/osascript -l JavaScript -e '\n    function run(argv) {\n      var st = argv[0];\n      var raw = (argv[1] || \"\").trim();\n      var host = argv[2];\n      var resObj = null;\n      if (raw.charAt(0) === \"{\") {\n        try {\n          var parsed = JSON.parse(raw);\n          if (parsed && typeof parsed === \"object\") resObj = parsed;\n        } catch (e) {}\n      }\n      if (!resObj) resObj = { message: raw.slice(0, 600) };\n      resObj.host = host;\n      resObj.ts = Math.floor(Date.now() / 1000);\n      return JSON.stringify({ status: st, result: resObj });\n    }\n  ' \"$status\" \"$raw_out\" \"$(hostname -s)\")\"\n  curl -sS -m 15 -X POST \"${API_BASE}/v1/machub/commands/${cmd_id}/ack\" \\\n    -H \"Authorization: Bearer ${AGENT_TOKEN}\" \\\n    -H \"Content-Type: application/json\" \\\n    -d \"$payload\" >/dev/null 2>&1 || true\n}\n\nrun_command() {\n  local cmd_id=\"$1\"\n  local action=\"$2\"\n  local target_id=\"$3\"\n  local raw_payload=\"$4\"\n  local safe_action\n  safe_action=\"$(printf '%s' \"$action\" | tr -cd 'a-zA-Z0-9_-')\"\n  local hook_file=\"${HOOKS_DIR}/${safe_action}.sh\"\n\n  echo \"[$(date '+%Y-%m-%d %H:%M:%S')] [CMD] id=${cmd_id} action=${safe_action} target=${target_id}\"\n  if [ -x \"$hook_file\" ]; then\n    local out\n    if out=\"$(CMD_ID=\"$cmd_id\" CMD_ACTION=\"$safe_action\" TARGET_NODE_ID=\"$target_id\" CMD_PAYLOAD=\"$raw_payload\" \"$hook_file\" 2>&1)\"; then\n      local last_line\n      last_line=\"$(printf '%s\\n' \"$out\" | tail -n 1)\"\n      ack_command \"$cmd_id\" \"completed\" \"$last_line\"\n    else\n      ack_command \"$cmd_id\" \"failed\" \"${out:0:500}\"\n    fi\n    return\n  fi\n\n  case \"$safe_action\" in\n    ping|collect_telemetry)\n      local info\n      info=\"macOS $(sw_vers -productVersion 2>/dev/null || echo unknown), load=$(sysctl -n vm.loadavg 2>/dev/null | awk '{print $2}'), free=$(df -h / | awk 'NR==2 {print $4}')\"\n      ack_command \"$cmd_id\" \"completed\" \"$info\"\n      ;;\n    *)\n      ack_command \"$cmd_id\" \"completed\" \"Acknowledged action=${safe_action} on $(hostname -s)\"\n      ;;\n  esac\n}\n\necho \"[$(date '+%Y-%m-%d %H:%M:%S')] MacHub agent started (node=${NODE_ID}, role=${NODE_ROLE})\"\n\nwhile true; do\n  LOAD_1M=\"$(sysctl -n vm.loadavg 2>/dev/null | awk '{print $2}' | tr -d '{}' || echo 0)\"\n  CUR_IP=\"$(detect_ip)\"\n  HB_BODY=\"$(/usr/bin/osascript -l JavaScript -e '\n    function run(argv) {\n      return JSON.stringify({\n        load_1m: Number(argv[0]) || 0,\n        tailscale_ip: argv[1] || null\n      });\n    }\n  ' \"$LOAD_1M\" \"$CUR_IP\")\"\n\n  HB_RES=\"$(curl -sS -m 15 -X POST \"${API_BASE}/v1/machub/nodes/heartbeat\" \\\n    -H \"Authorization: Bearer ${AGENT_TOKEN}\" \\\n    -H \"Content-Type: application/json\" \\\n    -d \"$HB_BODY\" 2>/dev/null || true)\"\n\n  if [ \"${NODE_ROLE}\" = \"control\" ] && [ -n \"$HB_RES\" ]; then\n    CMDS_LINES=\"$(/usr/bin/osascript -l JavaScript -e '\n      function run(argv) {\n        try {\n          var d = JSON.parse(argv[0]);\n          if (!d.ok || !Array.isArray(d.commands) || !d.commands.length) return \"\";\n          return d.commands.map(function(cmd) {\n            return [cmd.id || \"\", cmd.action || \"\", cmd.target_node_id || \"\", cmd.payload || \"{}\"].join(\"\\t\");\n          }).join(\"\\n\");\n        } catch (e) { return \"\"; }\n      }\n    ' \"$HB_RES\" 2>/dev/null || true)\"\n\n    if [ -n \"$CMDS_LINES\" ]; then\n      while IFS=$'\\t' read -r CID CACT CTGT CPAY; do\n        [ -n \"$CID\" ] || continue\n        run_command \"$CID\" \"$CACT\" \"$CTGT\" \"$CPAY\"\n      done <<< \"$CMDS_LINES\"\n    fi\n  fi\n\n  sleep \"${HEARTBEAT_INTERVAL:-30}\"\ndone\nAGENTEOF\nchmod 755 \"${INSTALL_DIR}/agent.sh\"\n\necho \"==> [6/6] Registering launchd system daemon (auto-start on boot)...\"\ncat << PLISTEOF > \"${PLIST_PATH}\"\n<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<!DOCTYPE plist PUBLIC \"-//Apple//DTD PLIST 1.0//EN\" \"http://www.apple.com/DTDs/PropertyList-1.0.dtd\">\n<plist version=\"1.0\">\n<dict>\n  <key>Label</key>\n  <string>com.aiptv.machub.agent</string>\n  <key>ProgramArguments</key>\n  <array>\n    <string>/bin/bash</string>\n    <string>/usr/local/machub/agent.sh</string>\n  </array>\n  <key>RunAtLoad</key>\n  <true/>\n  <key>KeepAlive</key>\n  <true/>\n  <key>StandardOutPath</key>\n  <string>${LOG_PATH}</string>\n  <key>StandardErrorPath</key>\n  <string>${LOG_PATH}</string>\n</dict>\n</plist>\nPLISTEOF\nchown root:wheel \"${PLIST_PATH}\"\nchmod 644 \"${PLIST_PATH}\"\n\nlaunchctl bootout system/com.aiptv.machub.agent >/dev/null 2>&1 || true\nlaunchctl bootstrap system \"${PLIST_PATH}\" 2>/dev/null || launchctl load -w \"${PLIST_PATH}\"\n\nrm -f /tmp/machub-install.sh\n\necho \"\"\necho \"================================================================\"\necho \"  MacHub Agent Installed & Online! (Phase 2 Automation Ready)\"\necho \"  Node ID : ${NODE_ID} (${NODE_ROLE})\"\necho \"  Cluster : ${CLUSTER_ID}\"\necho \"  Logs    : tail -f ${LOG_PATH}\"\necho \"  Reminder: Enable 'Remote Login (SSH)' & 'Screen Sharing' once\"\necho \"            in System Settings -> General -> Sharing.\"\necho \"================================================================\"\n";
const UNINSTALL_SCRIPT = "#!/bin/bash\nset -euo pipefail\nif [ \"$(id -u)\" -ne 0 ]; then\n  echo \"[ERROR] Please run with sudo.\" >&2\n  exit 1\nfi\nlaunchctl bootout system/com.aiptv.machub.agent >/dev/null 2>&1 || true\nlaunchctl unload -w /Library/LaunchDaemons/com.aiptv.machub.agent.plist >/dev/null 2>&1 || true\nrm -f /Library/LaunchDaemons/com.aiptv.machub.agent.plist\nrm -f /etc/sudoers.d/machub-worker\nrm -rf /usr/local/machub\necho \"MacHub agent & sudoers drop-in removed cleanly.\"\n";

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

// 2. 下发可执行的 macOS 装机脚本（自动注入 role，配置 SSH 互信与 3 个真实执行钩子）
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

  const meta = JSON.parse(raw) as { role?: "control" | "worker" };
  const role = meta.role === "control" ? "control" : "worker";
  const script = INSTALL_SCRIPT_TEMPLATE
    .replace("@@API_BASE@@", MACHUB_BASE)
    .replace("@@BOOT_TOKEN@@", token)
    .replace("@@NODE_ROLE@@", role);

  return c.text(script, 200, {
    "Content-Type": "text/x-shellscript; charset=utf-8",
    "Cache-Control": "no-store",
  });
});

// 3. 消费一次性口令，落库节点与 SSH 互信信息，签发持久化 agent_token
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
    ssh_user?: string | null;
    ssh_public_key?: string | null;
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
  const sshUser = body.ssh_user ? String(body.ssh_user).trim().replace(/[^a-zA-Z0-9._-]/g, "").slice(0, 48) : null;
  const sshPubKey = body.ssh_public_key ? String(body.ssh_public_key).trim().slice(0, 512) : null;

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

  await c.env.DB.prepare(
    `INSERT INTO machub_node_ssh (node_id, cluster_id, tenant_id, role, ssh_user, ssh_public_key, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(node_id) DO UPDATE SET
       role = excluded.role,
       ssh_user = COALESCE(excluded.ssh_user, machub_node_ssh.ssh_user),
       ssh_public_key = COALESCE(excluded.ssh_public_key, machub_node_ssh.ssh_public_key),
       updated_at = excluded.updated_at`
  ).bind(nodeId, meta.cluster_id, meta.tenant_id, meta.role, sshUser, sshPubKey, now).run();

  if (meta.role === "control") {
    await c.env.DB.prepare(
      `UPDATE machub_clusters SET control_host_id = ?, status = 'active', updated_at = ? WHERE id = ?`
    ).bind(nodeId, now, meta.cluster_id).run();
  }

  let controlSshPublicKey: string | null = null;
  if (meta.role === "worker") {
    const ctrlSsh = await c.env.DB.prepare(
      `SELECT ssh_public_key FROM machub_node_ssh WHERE cluster_id = ? AND role = 'control' AND ssh_public_key IS NOT NULL ORDER BY updated_at DESC LIMIT 1`
    ).bind(meta.cluster_id).first<{ ssh_public_key: string }>();
    controlSshPublicKey = ctrlSsh?.ssh_public_key || null;
  }

  await c.env.CACHE.delete(kvKey);

  return c.json({
    ok: true,
    node_id: nodeId,
    cluster_id: meta.cluster_id,
    role: meta.role,
    agent_token: rawAgentToken,
    control_ssh_public_key: controlSshPublicKey,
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
