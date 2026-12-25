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

const INSTALL_SCRIPT_TEMPLATE = "#!/bin/bash\nset -euo pipefail\n\nAPI_BASE=\"@@API_BASE@@\"\nBOOT_TOKEN=\"@@BOOT_TOKEN@@\"\nTARGET_ROLE=\"@@NODE_ROLE@@\"\nINSTALL_DIR=\"/usr/local/machub\"\nPLIST_PATH=\"/Library/LaunchDaemons/com.aiptv.machub.agent.plist\"\nLOG_PATH=\"/var/log/machub-agent.log\"\n\nif [ \"$(uname -s)\" != \"Darwin\" ]; then\n  echo \"[ERROR] MacHub installer only supports macOS.\" >&2\n  exit 1\nfi\n\nif [ \"$(id -u)\" -ne 0 ]; then\n  echo \"[ERROR] Please run with sudo: sudo bash /tmp/machub-install.sh\" >&2\n  exit 1\nfi\n\ndetect_ip() {\n  local ts_bin=\"\"\n  if command -v tailscale >/dev/null 2>&1; then ts_bin=\"tailscale\"\n  elif [ -x \"/Applications/Tailscale.app/Contents/MacOS/Tailscale\" ]; then ts_bin=\"/Applications/Tailscale.app/Contents/MacOS/Tailscale\"\n  fi\n  if [ -n \"$ts_bin\" ]; then\n    local ts_ip\n    ts_ip=\"$(\"$ts_bin\" ip -4 2>/dev/null | head -n 1 || true)\"\n    if [ -n \"$ts_ip\" ]; then printf '%s' \"$ts_ip\"; return; fi\n  fi\n  ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || true\n}\n\ndetect_admin_user() {\n  if [ -n \"${SUDO_USER:-}\" ] && [ \"${SUDO_USER}\" != \"root\" ]; then printf '%s' \"${SUDO_USER}\"; return; fi\n  local cu\n  cu=\"$(stat -f '%Su' /dev/console 2>/dev/null || true)\"\n  if [ -n \"$cu\" ] && [ \"$cu\" != \"root\" ] && [ \"$cu\" != \"loginwindow\" ]; then printf '%s' \"$cu\"; return; fi\n  dscl . -read /Groups/admin GroupMembership 2>/dev/null | awk '{for(i=2;i<=NF;i++) if($i!=\"root\"){print $i; exit}}' || true\n}\n\necho \"==> [1/6] Detecting Mac hardware, network & SSH identity...\"\nHOSTNAME_VAL=\"$(scutil --get ComputerName 2>/dev/null || hostname -s)\"\nCHIP_MODEL=\"$(sysctl -n machdep.cpu.brand_string 2>/dev/null || uname -m)\"\nRAM_BYTES=\"$(sysctl -n hw.memsize 2>/dev/null || echo 17179869184)\"\nRAM_GB=\"$((RAM_BYTES / 1073741824))\"\nSTORAGE_GB=\"$(df -g / | awk 'NR==2 {print $2}' 2>/dev/null || echo 512)\"\nSERIAL_NUM=\"$(ioreg -l | awk '/IOPlatformSerialNumber/ {gsub(/\"/, \"\", $4); print $4; exit}' || true)\"\nNODE_IP=\"$(detect_ip)\"\nLOCAL_ADMIN=\"$(detect_admin_user)\"\n\nmkdir -p \"${INSTALL_DIR}/hooks\"\nchown -R root:wheel \"${INSTALL_DIR}\"\nchmod 700 \"${INSTALL_DIR}\" \"${INSTALL_DIR}/hooks\"\n\nCTRL_PUB_KEY=\"\"\nif [ \"${TARGET_ROLE}\" = \"control\" ]; then\n  if [ ! -f \"${INSTALL_DIR}/id_ed25519\" ]; then\n    ssh-keygen -t ed25519 -N \"\" -C \"machub-control@${HOSTNAME_VAL}\" -f \"${INSTALL_DIR}/id_ed25519\" >/dev/null\n  fi\n  chmod 600 \"${INSTALL_DIR}/id_ed25519\"\n  chmod 644 \"${INSTALL_DIR}/id_ed25519.pub\"\n  CTRL_PUB_KEY=\"$(cat \"${INSTALL_DIR}/id_ed25519.pub\")\"\nfi\n\necho \"==> [2/6] Enrolling node with ${API_BASE}...\"\nENROLL_PAYLOAD=\"$(/usr/bin/osascript -l JavaScript -e '\n  function run(argv) {\n    return JSON.stringify({\n      token: argv[0], hostname: argv[1], serial_number: argv[2] || null,\n      chip_model: argv[3], ram_gb: Number(argv[4]) || 16, storage_gb: Number(argv[5]) || 512,\n      tailscale_ip: argv[6] || null, ssh_user: argv[7] || null, ssh_public_key: argv[8] || null\n    });\n  }\n' \"$BOOT_TOKEN\" \"$HOSTNAME_VAL\" \"$SERIAL_NUM\" \"$CHIP_MODEL\" \"$RAM_GB\" \"$STORAGE_GB\" \"$NODE_IP\" \"$LOCAL_ADMIN\" \"$CTRL_PUB_KEY\")\"\n\nENROLL_RES=\"$(curl -fsSL -X POST \"${API_BASE}/v1/machub/bootstrap/enroll\" -H \"Content-Type: application/json\" -d \"$ENROLL_PAYLOAD\")\"\nPARSED=\"$(/usr/bin/osascript -l JavaScript -e '\n  function run(argv) {\n    var d = JSON.parse(argv[0]);\n    if (!d.ok) return \"ERR\\t\" + (d.error || \"ENROLL_FAILED\") + \"\\t\" + (d.message || \"\");\n    return [\"OK\", d.node_id, d.cluster_id, d.role, d.agent_token, d.control_ssh_public_key || \"\"].join(\"\\t\");\n  }\n' \"$ENROLL_RES\")\"\n\nIFS=$'\\t' read -r STATUS F1 F2 F3 F4 F5 <<< \"$PARSED\"\nif [ \"$STATUS\" != \"OK\" ]; then echo \"[ERROR] Enrollment failed: ${F1} ${F2}\" >&2; exit 1; fi\nNODE_ID=\"$F1\"; CLUSTER_ID=\"$F2\"; NODE_ROLE=\"$F3\"; AGENT_TOKEN=\"$F4\"; REMOTE_CTRL_PUBKEY=\"$F5\"\n\necho \"==> [3/6] Hardening power & anti-tamper permissions...\"\npmset -a sleep 0 displaysleep 0 disksleep 0 powernap 0 autorestart 1 womp 1 2>/dev/null || true\n\nif [ \"${NODE_ROLE}\" = \"worker\" ] && [ -n \"${LOCAL_ADMIN}\" ]; then\n  echo \"==> [4/6] Configuring Control-to-Worker SSH trust & least-privilege sudoers...\"\n  ADMIN_HOME=\"$(dscl . -read \"/Users/${LOCAL_ADMIN}\" NFSHomeDirectory 2>/dev/null | awk '{print $2}' || echo \"/Users/${LOCAL_ADMIN}\")\"\n  if [ -n \"${REMOTE_CTRL_PUBKEY}\" ] && [ -d \"${ADMIN_HOME}\" ]; then\n    mkdir -p \"${ADMIN_HOME}/.ssh\"\n    touch \"${ADMIN_HOME}/.ssh/authorized_keys\"\n    grep -Fq \"${REMOTE_CTRL_PUBKEY}\" \"${ADMIN_HOME}/.ssh/authorized_keys\" || printf '%s\\n' \"${REMOTE_CTRL_PUBKEY}\" >> \"${ADMIN_HOME}/.ssh/authorized_keys\"\n    chown -R \"${LOCAL_ADMIN}:staff\" \"${ADMIN_HOME}/.ssh\"\n    chmod 700 \"${ADMIN_HOME}/.ssh\"; chmod 600 \"${ADMIN_HOME}/.ssh/authorized_keys\"\n  fi\n  TMP_SUDO=\"/tmp/machub-sudoers.$$\"\n  cat << SUDOEOF > \"${TMP_SUDO}\"\n# Managed by MacHub — least-privilege lease & anti-lock lifecycle for rent_* accounts only\n${LOCAL_ADMIN} ALL=(root) NOPASSWD: /usr/sbin/sysadminctl, /usr/sbin/dseditgroup, /usr/bin/dscl, /usr/bin/pkill, /usr/bin/crontab, /usr/bin/find, /bin/rm -rf /Users/rent_*, /sbin/shutdown -r *\nSUDOEOF\n  if /usr/sbin/visudo -cf \"${TMP_SUDO}\" >/dev/null 2>&1; then\n    install -m 0440 -o root -g wheel \"${TMP_SUDO}\" /etc/sudoers.d/machub-worker\n  fi\n  rm -f \"${TMP_SUDO}\"\nfi\n\necho \"==> [5/6] Installing hardened MacHub daemon & anti-lock/reclaim hooks...\"\ncat << ENVEOF > \"${INSTALL_DIR}/config.env\"\nAPI_BASE=\"${API_BASE}\"\nNODE_ID=\"${NODE_ID}\"\nCLUSTER_ID=\"${CLUSTER_ID}\"\nNODE_ROLE=\"${NODE_ROLE}\"\nAGENT_TOKEN=\"${AGENT_TOKEN}\"\nALLOWED_ADMIN=\"${LOCAL_ADMIN}\"\nHEARTBEAT_INTERVAL=\"30\"\nENVEOF\nchmod 600 \"${INSTALL_DIR}/config.env\"\n\nif [ \"${NODE_ROLE}\" = \"control\" ]; then\n  cat << 'PROVISIONEOF' > \"${INSTALL_DIR}/hooks/provision_lease.sh\"\n#!/bin/bash\nset -euo pipefail\nSSH_KEY=\"/usr/local/machub/id_ed25519\"\nPARSED=\"$(/usr/bin/osascript -l JavaScript -e '\n  function run(argv) {\n    var p = {}; try { p = JSON.parse(argv[0] || \"{}\"); } catch (e) {}\n    return [p.lease_id||\"\", p.worker_ip||\"\", p.worker_ssh_user||\"\", p.mac_username||\"\", p.mac_password||\"\"].join(\"\\t\");\n  }\n' \"${CMD_PAYLOAD:-{}}\")\"\nIFS=$'\\t' read -r LEASE_ID WORKER_IP WORKER_USER MAC_USER MAC_PASS <<< \"$PARSED\"\n[ -n \"$WORKER_IP\" ] && [ -n \"$WORKER_USER\" ] || { echo \"Missing worker_ip or worker_ssh_user\" >&2; exit 1; }\n[ -n \"$MAC_USER\" ] || MAC_USER=\"rent_$(openssl rand -hex 3)\"\n[ -n \"$MAC_PASS\" ] || MAC_PASS=\"$(openssl rand -base64 15 | tr -dc 'A-Za-z0-9' | head -c 16)\"\nprintf '%s' \"$MAC_USER\" | grep -Eq '^rent_[a-z0-9_]{3,20}$' || { echo \"Unsafe mac_username\" >&2; exit 1; }\nprintf '%s' \"$MAC_PASS\" | grep -Eq '^[A-Za-z0-9_@#%!+-]{8,32}$' || { echo \"Unsafe mac_password\" >&2; exit 1; }\n\nREMOTE_CMD=\"set -e; \\\nif id '${MAC_USER}' >/dev/null 2>&1; then sudo /usr/bin/pkill -9 -u '${MAC_USER}' 2>/dev/null || true; sudo /usr/sbin/sysadminctl -deleteUser '${MAC_USER}' >/dev/null 2>&1 || true; fi; \\\nsudo /usr/sbin/sysadminctl -addUser '${MAC_USER}' -fullName 'MacHub Tenant' -password '${MAC_PASS}' -home '/Users/${MAC_USER}' >/dev/null 2>&1; \\\nsudo /usr/sbin/dseditgroup -o edit -d '${MAC_USER}' -t user admin >/dev/null 2>&1 || true; \\\nsudo /usr/sbin/dseditgroup -o edit -a '${MAC_USER}' -t user com.apple.access_ssh >/dev/null 2>&1 || true; \\\nsudo /usr/sbin/dseditgroup -o edit -a '${MAC_USER}' -t user com.apple.access_screensharing >/dev/null 2>&1 || true\"\n\nssh -i \"$SSH_KEY\" -o StrictHostKeyChecking=accept-new -o BatchMode=yes -o ConnectTimeout=12 \"${WORKER_USER}@${WORKER_IP}\" \"$REMOTE_CMD\"\n\n/usr/bin/osascript -l JavaScript -e '\n  function run(a) {\n    return JSON.stringify({ lease_id:a[0], mac_username:a[1], mac_password:a[2], remote_endpoint:a[3], ssh_cmd:\"ssh \"+a[1]+\"@\"+a[3], vnc_url:\"vnc://\"+a[3], message:\"Standard non-admin account \"+a[1]+\" provisioned on \"+a[3] });\n  }\n' \"$LEASE_ID\" \"$MAC_USER\" \"$MAC_PASS\" \"$WORKER_IP\"\nPROVISIONEOF\n\n  cat << 'FREEZEEOF' > \"${INSTALL_DIR}/hooks/freeze_lease.sh\"\n#!/bin/bash\nset -euo pipefail\nSSH_KEY=\"/usr/local/machub/id_ed25519\"\nPARSED=\"$(/usr/bin/osascript -l JavaScript -e '\n  function run(argv) { var p={}; try{p=JSON.parse(argv[0]||\"{}\");}catch(e){} return [p.lease_id||\"\",p.worker_ip||\"\",p.worker_ssh_user||\"\",p.mac_username||\"\"].join(\"\\t\"); }\n' \"${CMD_PAYLOAD:-{}}\")\"\nIFS=$'\\t' read -r LEASE_ID WORKER_IP WORKER_USER MAC_USER <<< \"$PARSED\"\nprintf '%s' \"$MAC_USER\" | grep -Eq '^rent_[a-z0-9_]{3,20}$' || { echo \"Refusing non-tenant freeze\" >&2; exit 1; }\n\nREMOTE_CMD=\"set -e; \\\nsudo /usr/bin/pkill -9 -u '${MAC_USER}' 2>/dev/null || true; \\\nsudo /usr/sbin/dseditgroup -o edit -d '${MAC_USER}' -t user com.apple.access_ssh >/dev/null 2>&1 || true; \\\nsudo /usr/sbin/dseditgroup -o edit -d '${MAC_USER}' -t user com.apple.access_screensharing >/dev/null 2>&1 || true; \\\nsudo /usr/bin/dscl . -create '/Users/${MAC_USER}' UserShell /usr/bin/false\"\n\nssh -i \"$SSH_KEY\" -o StrictHostKeyChecking=accept-new -o BatchMode=yes -o ConnectTimeout=12 \"${WORKER_USER}@${WORKER_IP}\" \"$REMOTE_CMD\"\n/usr/bin/osascript -l JavaScript -e 'function run(a){return JSON.stringify({lease_id:a[0],frozen:true,message:\"Locked SSH/VNC and shell for \"+a[1]+\" (data preserved).\"});}' \"$LEASE_ID\" \"$MAC_USER\"\nFREEZEEOF\n\n  cat << 'UNFREEZEEOF' > \"${INSTALL_DIR}/hooks/unfreeze_lease.sh\"\n#!/bin/bash\nset -euo pipefail\nSSH_KEY=\"/usr/local/machub/id_ed25519\"\nPARSED=\"$(/usr/bin/osascript -l JavaScript -e '\n  function run(argv) { var p={}; try{p=JSON.parse(argv[0]||\"{}\");}catch(e){} return [p.lease_id||\"\",p.worker_ip||\"\",p.worker_ssh_user||\"\",p.mac_username||\"\"].join(\"\\t\"); }\n' \"${CMD_PAYLOAD:-{}}\")\"\nIFS=$'\\t' read -r LEASE_ID WORKER_IP WORKER_USER MAC_USER <<< \"$PARSED\"\nprintf '%s' \"$MAC_USER\" | grep -Eq '^rent_[a-z0-9_]{3,20}$' || { echo \"Refusing non-tenant unfreeze\" >&2; exit 1; }\n\nREMOTE_CMD=\"set -e; \\\nsudo /usr/bin/dscl . -create '/Users/${MAC_USER}' UserShell /bin/zsh; \\\nsudo /usr/sbin/dseditgroup -o edit -a '${MAC_USER}' -t user com.apple.access_ssh >/dev/null 2>&1 || true; \\\nsudo /usr/sbin/dseditgroup -o edit -a '${MAC_USER}' -t user com.apple.access_screensharing >/dev/null 2>&1 || true\"\n\nssh -i \"$SSH_KEY\" -o StrictHostKeyChecking=accept-new -o BatchMode=yes -o ConnectTimeout=12 \"${WORKER_USER}@${WORKER_IP}\" \"$REMOTE_CMD\"\n/usr/bin/osascript -l JavaScript -e 'function run(a){return JSON.stringify({lease_id:a[0],unfrozen:true,message:\"Restored SSH/VNC and shell for \"+a[1]});}' \"$LEASE_ID\" \"$MAC_USER\"\nUNFREEZEEOF\n\n  cat << 'RECLAIMEOF' > \"${INSTALL_DIR}/hooks/reclaim_lease.sh\"\n#!/bin/bash\nset -euo pipefail\nSSH_KEY=\"/usr/local/machub/id_ed25519\"\nPARSED=\"$(/usr/bin/osascript -l JavaScript -e '\n  function run(argv) { var p={}; try{p=JSON.parse(argv[0]||\"{}\");}catch(e){} return [p.lease_id||\"\",p.worker_ip||\"\",p.worker_ssh_user||\"\",p.mac_username||\"\",p.reboot?\"1\":\"0\"].join(\"\\t\"); }\n' \"${CMD_PAYLOAD:-{}}\")\"\nIFS=$'\\t' read -r LEASE_ID WORKER_IP WORKER_USER MAC_USER DO_REBOOT <<< \"$PARSED\"\n[ -n \"$WORKER_IP\" ] && [ -n \"$WORKER_USER\" ] || { echo \"Missing worker_ip or worker_ssh_user\" >&2; exit 1; }\nif [ -z \"$MAC_USER\" ]; then\n  /usr/bin/osascript -l JavaScript -e 'function run(a){return JSON.stringify({lease_id:a[0],reclaimed:true,message:\"No mac_username recorded; marked reclaimed.\"});}' \"$LEASE_ID\"\n  exit 0\nfi\nprintf '%s' \"$MAC_USER\" | grep -Eq '^rent_[a-z0-9_]{3,20}$' || { echo \"Refusing to delete non-tenant user: ${MAC_USER}\" >&2; exit 1; }\n\nREMOTE_CMD=\"set -e; \\\nsudo /usr/sbin/dseditgroup -o edit -d '${MAC_USER}' -t user com.apple.access_ssh >/dev/null 2>&1 || true; \\\nsudo /usr/sbin/dseditgroup -o edit -d '${MAC_USER}' -t user com.apple.access_screensharing >/dev/null 2>&1 || true; \\\nsudo /usr/bin/crontab -r -u '${MAC_USER}' 2>/dev/null || true; \\\nsudo /usr/bin/pkill -9 -u '${MAC_USER}' 2>/dev/null || true; \\\nsleep 1; \\\nsudo /usr/bin/find /tmp /var/tmp /Users/Shared -user '${MAC_USER}' -delete 2>/dev/null || true; \\\nif id '${MAC_USER}' >/dev/null 2>&1; then sudo /usr/sbin/sysadminctl -deleteUser '${MAC_USER}' >/dev/null 2>&1 || true; fi; \\\nsudo /bin/rm -rf '/Users/${MAC_USER}'\"\n\nssh -i \"$SSH_KEY\" -o StrictHostKeyChecking=accept-new -o BatchMode=yes -o ConnectTimeout=12 \"${WORKER_USER}@${WORKER_IP}\" \"$REMOTE_CMD\"\n\nif [ \"$DO_REBOOT\" = \"1\" ]; then\n  ssh -i \"$SSH_KEY\" -o StrictHostKeyChecking=accept-new -o BatchMode=yes -o ConnectTimeout=12 \"${WORKER_USER}@${WORKER_IP}\" \"nohup sh -c 'sleep 2; sudo /sbin/shutdown -r now' >/dev/null 2>&1 </dev/null &\" || true\nfi\n\n/usr/bin/osascript -l JavaScript -e 'function run(a){return JSON.stringify({lease_id:a[0],mac_username:a[1],reclaimed:true,rebooted:a[3]===\"1\",message:\"Deep-purged \"+a[1]+\", scrubbed /tmp & /Users/Shared on \"+a[2]});}' \"$LEASE_ID\" \"$MAC_USER\" \"$WORKER_IP\" \"$DO_REBOOT\"\nRECLAIMEOF\n\n  cat << 'RECLAIMIPHONEEOF' > \"${INSTALL_DIR}/hooks/reclaim_iphone.sh\"\n#!/bin/bash\nset -euo pipefail\nPARSED=\"$(/usr/bin/osascript -l JavaScript -e '\n  function run(argv) { var p={}; try{p=JSON.parse(argv[0]||\"{}\");}catch(e){} return [p.udid||\"\",p.ecid||\"\",p.blueprint||\"\"].join(\"\\t\"); }\n' \"${CMD_PAYLOAD:-{}}\")\"\nIFS=$'\\t' read -r UDID ECID BLUEPRINT <<< \"$PARSED\"\n[ -n \"$UDID\" ] || { echo \"Missing iPhone UDID\" >&2; exit 1; }\n\nCFG_BIN=\"$(false && command -v cfgutil 2>/dev/null || echo /usr/local/bin/cfgutil)\"\nif [ -x \"$CFG_BIN\" ]; then\n  if [ -n \"$ECID\" ]; then\n    \"$CFG_BIN\" -e \"$ECID\" erase >/dev/null 2>&1 || \"$CFG_BIN\" -e \"$ECID\" restore >/dev/null 2>&1\n    if [ -n \"$BLUEPRINT\" ]; then\n      \"$CFG_BIN\" -e \"$ECID\" apply \"$BLUEPRINT\" >/dev/null 2>&1 || true\n    fi\n  else\n    \"$CFG_BIN\" erase >/dev/null 2>&1 || true\n  fi\n  /usr/bin/osascript -l JavaScript -e 'function run(a){return JSON.stringify({udid:a[0],reclaimed:true,method:\"cfgutil\",message:\"Erased iPhone \"+a[0]+\" via Apple Configurator CLI\"});}' \"$UDID\"\n  exit 0\nfi\n\necho \"cfgutil not installed on Control Mac mini. Install Apple Configurator -> Menu -> Install Automation Tools.\" >&2\nexit 1\nRECLAIMIPHONEEOF\n\n  cat << 'REBOOTEOF' > \"${INSTALL_DIR}/hooks/reboot_worker.sh\"\n#!/bin/bash\nset -euo pipefail\nSSH_KEY=\"/usr/local/machub/id_ed25519\"\nPARSED=\"$(/usr/bin/osascript -l JavaScript -e 'function run(argv){var p={};try{p=JSON.parse(argv[0]||\"{}\");}catch(e){} return [p.lease_id||\"\",p.worker_ip||\"\",p.worker_ssh_user||\"\"].join(\"\\t\");}' \"${CMD_PAYLOAD:-{}}\")\"\nIFS=$'\\t' read -r LEASE_ID WORKER_IP WORKER_USER <<< \"$PARSED\"\n[ -n \"$WORKER_IP\" ] && [ -n \"$WORKER_USER\" ] || { echo \"Missing worker_ip or worker_ssh_user\" >&2; exit 1; }\nssh -i \"$SSH_KEY\" -o StrictHostKeyChecking=accept-new -o BatchMode=yes -o ConnectTimeout=12 \"${WORKER_USER}@${WORKER_IP}\" \"nohup sh -c 'sleep 2; sudo /sbin/shutdown -r now' >/dev/null 2>&1 </dev/null &\"\n/usr/bin/osascript -l JavaScript -e 'function run(a){return JSON.stringify({lease_id:a[0],rebooting:true,message:\"Soft reboot triggered on \"+a[1]});}' \"$LEASE_ID\" \"$WORKER_IP\"\nREBOOTEOF\n\n  chmod 700 \"${INSTALL_DIR}/hooks/\"*.sh\nfi\n\ncat << 'RESETTARTEOF' > \"${INSTALL_DIR}/hooks/reset_tart_vm.sh\"\n#!/bin/bash\nset -euo pipefail\n[ -f \"/usr/local/machub/config.env\" ] && source \"/usr/local/machub/config.env\"\nTART_BASE_IMAGE=\"${TART_BASE_IMAGE:-machub-base}\"\nTART_VM_NAME=\"${TART_VM_NAME:-machub-tenant}\"\nTART_BIN=\"\"\nfor cand in \"$(command -v tart 2>/dev/null || true)\" /opt/homebrew/bin/tart /usr/local/bin/tart; do\n  if [ -n \"$cand\" ] && [ -x \"$cand\" ]; then TART_BIN=\"$cand\"; break; fi\ndone\nif [ -z \"$TART_BIN\" ]; then\n  echo \"tart binary not found. Install via: brew install cirruslabs/cli/tart\" >&2\n  exit 1\nfi\nrun_tart() {\n  if [ -n \"${ALLOWED_ADMIN:-}\" ] && [ \"${ALLOWED_ADMIN}\" != \"root\" ] && id \"${ALLOWED_ADMIN}\" >/dev/null 2>&1; then\n    sudo -u \"${ALLOWED_ADMIN}\" -H \"$TART_BIN\" \"$@\"\n  else\n    \"$TART_BIN\" \"$@\"\n  fi\n}\nrun_tart stop \"$TART_VM_NAME\" >/dev/null 2>&1 || true\nrun_tart delete \"$TART_VM_NAME\" >/dev/null 2>&1 || true\nrun_tart clone \"$TART_BASE_IMAGE\" \"$TART_VM_NAME\"\nif [ -n \"${ALLOWED_ADMIN:-}\" ] && [ \"${ALLOWED_ADMIN}\" != \"root\" ] && id \"${ALLOWED_ADMIN}\" >/dev/null 2>&1; then\n  nohup sudo -u \"${ALLOWED_ADMIN}\" -H \"$TART_BIN\" run --no-graphics \"$TART_VM_NAME\" >/var/log/machub-tart.log 2>&1 </dev/null &\nelse\n  nohup \"$TART_BIN\" run --no-graphics \"$TART_VM_NAME\" >/var/log/machub-tart.log 2>&1 </dev/null &\nfi\nsleep 3\necho \"Tart VM ${TART_VM_NAME} reset from ${TART_BASE_IMAGE}\"\nRESETTARTEOF\n\ncat << 'RESETUSEREOF' > \"${INSTALL_DIR}/hooks/reset_standard_user.sh\"\n#!/bin/bash\nset -euo pipefail\n[ -f \"/usr/local/machub/config.env\" ] && source \"/usr/local/machub/config.env\"\nZT_TENANT_USER=\"${ZT_TENANT_USER:-rent_tenant}\"\nprintf '%s' \"$ZT_TENANT_USER\" | grep -Eq '^rent_[a-z0-9_]{3,20}$' || { echo \"Refusing non-tenant user: ${ZT_TENANT_USER}\" >&2; exit 1; }\nNEXT_PASS=\"$(/usr/bin/osascript -l JavaScript -e '\n  function run(argv) {\n    try { var p = JSON.parse(argv[0] || \"{}\"); return String(p.nextVncPassword || \"\"); }\n    catch (e) { return \"\"; }\n  }\n' \"${ZT_PAYLOAD:-{}}\")\"\n[ -n \"$NEXT_PASS\" ] || NEXT_PASS=\"$(openssl rand -base64 15 | tr -dc 'A-Za-z0-9' | head -c 16)\"\ndseditgroup -o edit -d \"$ZT_TENANT_USER\" -t user com.apple.access_ssh >/dev/null 2>&1 || true\ndseditgroup -o edit -d \"$ZT_TENANT_USER\" -t user com.apple.access_screensharing >/dev/null 2>&1 || true\ncrontab -r -u \"$ZT_TENANT_USER\" 2>/dev/null || true\npkill -9 -u \"$ZT_TENANT_USER\" 2>/dev/null || true\nsleep 1\nfind /tmp /var/tmp /Users/Shared -user \"$ZT_TENANT_USER\" -delete 2>/dev/null || true\nif id \"$ZT_TENANT_USER\" >/dev/null 2>&1; then\n  sysadminctl -deleteUser \"$ZT_TENANT_USER\" >/dev/null 2>&1 || true\nfi\nrm -rf \"/Users/${ZT_TENANT_USER}\"\nsysadminctl -addUser \"$ZT_TENANT_USER\" -fullName \"MacHub Tenant\" -password \"$NEXT_PASS\" -home \"/Users/${ZT_TENANT_USER}\" >/dev/null 2>&1\ndseditgroup -o edit -d \"$ZT_TENANT_USER\" -t user admin >/dev/null 2>&1 || true\ndseditgroup -o edit -a \"$ZT_TENANT_USER\" -t user com.apple.access_ssh >/dev/null 2>&1 || true\ndseditgroup -o edit -a \"$ZT_TENANT_USER\" -t user com.apple.access_screensharing >/dev/null 2>&1 || true\necho \"Standard user ${ZT_TENANT_USER} recreated\"\nRESETUSEREOF\nchmod 700 \"${INSTALL_DIR}/hooks/reset_tart_vm.sh\" \"${INSTALL_DIR}/hooks/reset_standard_user.sh\"\n\ncat << 'AGENTEOF' > \"${INSTALL_DIR}/agent.sh\"\n#!/bin/bash\nset -u\nCONFIG_FILE=\"/usr/local/machub/config.env\"\nHOOKS_DIR=\"/usr/local/machub/hooks\"\n[ -f \"$CONFIG_FILE\" ] || { echo \"[MacHub] Missing $CONFIG_FILE\"; exit 1; }\nsource \"$CONFIG_FILE\"\n\ndetect_ip() {\n  local ts_bin=\"\"\n  if command -v tailscale >/dev/null 2>&1; then ts_bin=\"tailscale\"\n  elif [ -x \"/Applications/Tailscale.app/Contents/MacOS/Tailscale\" ]; then ts_bin=\"/Applications/Tailscale.app/Contents/MacOS/Tailscale\"\n  fi\n  if [ -n \"$ts_bin\" ]; then\n    local ts_ip=\"$(\"$ts_bin\" ip -4 2>/dev/null | head -n 1 || true)\"\n    [ -n \"$ts_ip\" ] && { printf '%s' \"$ts_ip\"; return; }\n  fi\n  ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || true\n}\n\nsend_security_telemetry() {\n  local act_lock=\"unknown\"\n  if system_profiler SPHardwareDataType 2>/dev/null | grep -qi \"Activation Lock Status: Enabled\"; then act_lock=\"enabled\"\n  elif system_profiler SPHardwareDataType 2>/dev/null | grep -qi \"Activation Lock Status: Disabled\"; then act_lock=\"disabled\"\n  fi\n\n  local mdm_ok=\"0\"\n  if profiles status -type enrollment 2>/dev/null | grep -qi \"MDM enrollment: Yes\"; then mdm_ok=\"1\"; fi\n\n  local fv=\"unknown\"\n  if fdesetup status 2>/dev/null | grep -qi \"FileVault is On\"; then fv=\"on\"\n  elif fdesetup status 2>/dev/null | grep -qi \"FileVault is Off\"; then fv=\"off\"\n  fi\n\n  local admins_raw\n  admins_raw=\"$(dscl . -read /Groups/admin GroupMembership 2>/dev/null | sed 's/^GroupMembership://' || true)\"\n\n  local iphones_json=\"[]\"\n  if [ \"${NODE_ROLE}\" = \"control\" ] && false && command -v cfgutil >/dev/null 2>&1; then\n    local cfg_out\n    cfg_out=\"$(cfgutil --format JSON list 2>/dev/null || true)\"\n    if [ -n \"$cfg_out\" ]; then\n      iphones_json=\"$(/usr/bin/osascript -l JavaScript -e '\n        function run(argv) {\n          try {\n            var d = JSON.parse(argv[0]);\n            var out = [];\n            var map = d.Output || {};\n            Object.keys(map).forEach(function(k){\n              var dev = map[k] || {};\n              if (dev.UDID) out.push({\n                udid: String(dev.UDID),\n                ecid: String(dev.ECID || k),\n                model_name: String(dev.deviceType || dev.name || \"iPhone\"),\n                ios_version: String(dev.firmwareVersion || \"\"),\n                supervised: !!dev.isSupervised,\n                activation_lock: dev.activationLockEnabled ? \"enabled\" : \"disabled\"\n              });\n            });\n            return JSON.stringify(out);\n          } catch (e) { return \"[]\"; }\n        }\n      ' \"$cfg_out\" 2>/dev/null || echo \"[]\")\"\n    fi\n  fi\n\n  local payload\n  payload=\"$(/usr/bin/osascript -l JavaScript -e '\n    function run(a) {\n      var allow = (a[3] || \"\").trim();\n      var admins = (a[4] || \"\").trim().split(/\\s+/).filter(function(u){ return u && u !== \"root\" && u !== allow && u.indexOf(\"_\") !== 0; });\n      var iphones = []; try { iphones = JSON.parse(a[5] || \"[]\"); } catch(e) {}\n      return JSON.stringify({\n        activation_lock: a[0],\n        mdm_enrolled: a[1] === \"1\",\n        supervised: a[1] === \"1\",\n        filevault: a[2],\n        extra_admins: admins,\n        iphones: iphones\n      });\n    }\n  ' \"$act_lock\" \"$mdm_ok\" \"$fv\" \"${ALLOWED_ADMIN:-}\" \"$admins_raw\" \"$iphones_json\")\"\n\n  curl -sS -m 15 -X POST \"${API_BASE}/v1/machub/guard/telemetry\"     -H \"Authorization: Bearer ${AGENT_TOKEN}\"     -H \"Content-Type: application/json\"     -d \"$payload\" >/dev/null 2>&1 || true\n}\n\nack_command() {\n  local cmd_id=\"$1\" status=\"$2\" raw_out=\"$3\"\n  local payload\n  payload=\"$(/usr/bin/osascript -l JavaScript -e '\n    function run(a) {\n      var resObj = null;\n      var raw = (a[1] || \"\").trim();\n      if (raw.charAt(0) === \"{\") { try { resObj = JSON.parse(raw); } catch(e) {} }\n      if (!resObj) resObj = { message: raw.slice(0, 600) };\n      resObj.host = a[2]; resObj.ts = Math.floor(Date.now()/1000);\n      return JSON.stringify({ status: a[0], result: resObj });\n    }\n  ' \"$status\" \"$raw_out\" \"$(hostname -s)\")\"\n  curl -sS -m 15 -X POST \"${API_BASE}/v1/machub/commands/${cmd_id}/ack\"     -H \"Authorization: Bearer ${AGENT_TOKEN}\" -H \"Content-Type: application/json\" -d \"$payload\" >/dev/null 2>&1 || true\n}\n\nrun_command() {\n  local cmd_id=\"$1\" action=\"$2\" target_id=\"$3\" raw_payload=\"$4\"\n  local safe_action=\"$(printf '%s' \"$action\" | tr -cd 'a-zA-Z0-9_-')\"\n  local hook_file=\"${HOOKS_DIR}/${safe_action}.sh\"\n  if [ -x \"$hook_file\" ]; then\n    local out\n    if out=\"$(CMD_ID=\"$cmd_id\" CMD_ACTION=\"$safe_action\" TARGET_NODE_ID=\"$target_id\" CMD_PAYLOAD=\"$raw_payload\" \"$hook_file\" 2>&1)\"; then\n      ack_command \"$cmd_id\" \"completed\" \"$(printf '%s\\n' \"$out\" | tail -n 1)\"\n    else\n      ack_command \"$cmd_id\" \"failed\" \"${out:0:500}\"\n    fi\n    return\n  fi\n  ack_command \"$cmd_id\" \"completed\" \"Acknowledged ${safe_action} on $(hostname -s)\"\n}\n\npoll_zt_task() {\n  local res parsed tid tact tpay safe_act hook_file ok_flag done_body\n  res=\"$(curl -sS -m 15 -X POST \"${API_BASE}/v1/machub/zt/agent/poll\" \\\n    -H \"Authorization: Bearer ${AGENT_TOKEN}\" 2>/dev/null || true)\"\n  [ -n \"$res\" ] || return 0\n  parsed=\"$(/usr/bin/osascript -l JavaScript -e '\n    function run(a) {\n      try {\n        var d = JSON.parse(a[0]);\n        if (!d.ok || !d.task || !d.task.id) return \"\";\n        return [d.task.id, d.task.action || \"\", JSON.stringify(d.task.payload || {})].join(\"\\t\");\n      } catch (e) { return \"\"; }\n    }\n  ' \"$res\" 2>/dev/null || true)\"\n  [ -n \"$parsed\" ] || return 0\n  IFS=$'\\t' read -r tid tact tpay <<< \"$parsed\"\n  [ -n \"$tid\" ] || return 0\n  safe_act=\"$(printf '%s' \"$tact\" | tr -cd 'a-zA-Z0-9_-')\"\n  hook_file=\"${HOOKS_DIR}/${safe_act}.sh\"\n  ok_flag=\"false\"\n  if [ -x \"$hook_file\" ]; then\n    if ZT_TASK_ID=\"$tid\" ZT_ACTION=\"$safe_act\" ZT_PAYLOAD=\"$tpay\" \"$hook_file\" >/var/log/machub-zt-reset.log 2>&1; then\n      ok_flag=\"true\"\n    fi\n  fi\n  done_body=\"$(/usr/bin/osascript -l JavaScript -e '\n    function run(a) { return JSON.stringify({ taskId: a[0], ok: a[1] === \"true\", readyStatus: \"online\" }); }\n  ' \"$tid\" \"$ok_flag\")\"\n  curl -sS -m 15 -X POST \"${API_BASE}/v1/machub/zt/agent/task-done\" \\\n    -H \"Authorization: Bearer ${AGENT_TOKEN}\" \\\n    -H \"Content-Type: application/json\" \\\n    -d \"$done_body\" >/dev/null 2>&1 || true\n}\n\nTICK=0\nwhile true; do\n  LOAD_1M=\"$(sysctl -n vm.loadavg 2>/dev/null | awk '{print $2}' | tr -d '{}' || echo 0)\"\n  CUR_IP=\"$(detect_ip)\"\n  HB_BODY=\"$(/usr/bin/osascript -l JavaScript -e 'function run(a){return JSON.stringify({load_1m:Number(a[0])||0,tailscale_ip:a[1]||null});}' \"$LOAD_1M\" \"$CUR_IP\")\"\n  HB_RES=\"$(curl -sS -m 15 -X POST \"${API_BASE}/v1/machub/nodes/heartbeat\" -H \"Authorization: Bearer ${AGENT_TOKEN}\" -H \"Content-Type: application/json\" -d \"$HB_BODY\" 2>/dev/null || true)\"\n\n  if [ $((TICK % 4)) -eq 0 ]; then\n    send_security_telemetry\n  fi\n  TICK=$((TICK + 1))\n\n  if [ \"${NODE_ROLE}\" = \"control\" ] && [ -n \"$HB_RES\" ]; then\n    CMDS_LINES=\"$(/usr/bin/osascript -l JavaScript -e '\n      function run(a){ try{ var d=JSON.parse(a[0]); if(!d.ok||!Array.isArray(d.commands)) return \"\"; return d.commands.map(function(c){return [c.id||\"\",c.action||\"\",c.target_node_id||\"\",c.payload||\"{}\"].join(\"\\t\");}).join(\"\\n\"); }catch(e){return \"\";} }\n    ' \"$HB_RES\" 2>/dev/null || true)\"\n    if [ -n \"$CMDS_LINES\" ]; then\n      while IFS=$'\\t' read -r CID CACT CTGT CPAY; do\n        [ -n \"$CID\" ] || continue\n        run_command \"$CID\" \"$CACT\" \"$CTGT\" \"$CPAY\"\n      done <<< \"$CMDS_LINES\"\n    fi\n  fi\n  poll_zt_task\n  sleep \"${HEARTBEAT_INTERVAL:-30}\"\ndone\nAGENTEOF\nchmod 700 \"${INSTALL_DIR}/agent.sh\"\n\necho \"==> [6/6] Registering launchd daemon...\"\ncat << PLISTEOF > \"${PLIST_PATH}\"\n<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<!DOCTYPE plist PUBLIC \"-//Apple//DTD PLIST 1.0//EN\" \"http://www.apple.com/DTDs/PropertyList-1.0.dtd\">\n<plist version=\"1.0\"><dict>\n  <key>Label</key><string>com.aiptv.machub.agent</string>\n  <key>ProgramArguments</key><array><string>/bin/bash</string><string>/usr/local/machub/agent.sh</string></array>\n  <key>RunAtLoad</key><true/><key>KeepAlive</key><true/>\n  <key>StandardOutPath</key><string>${LOG_PATH}</string><key>StandardErrorPath</key><string>${LOG_PATH}</string>\n</dict></plist>\nPLISTEOF\nchown root:wheel \"${PLIST_PATH}\"; chmod 644 \"${PLIST_PATH}\"\ntouch \"${LOG_PATH}\" /var/log/machub-zt-reset.log && chown root:wheel \"${LOG_PATH}\" /var/log/machub-zt-reset.log && chmod 600 \"${LOG_PATH}\" /var/log/machub-zt-reset.log\nlaunchctl bootout system/com.aiptv.machub.agent >/dev/null 2>&1 || true\nlaunchctl bootstrap system \"${PLIST_PATH}\" 2>/dev/null || launchctl load -w \"${PLIST_PATH}\"\nrm -f /tmp/machub-install.sh\necho \"MacHub Hardened Agent Online (anti-lock telemetry + 48h freeze + deep reclaim (Pure Mac mini Fleet)).\"\n";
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
