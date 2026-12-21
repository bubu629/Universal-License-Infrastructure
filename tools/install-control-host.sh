#!/usr/bin/env bash
set -euo pipefail

if [ -z "${MACHUB_AGENT_TOKEN:-}" ]; then
  echo "Usage: MACHUB_AGENT_TOKEN=mch_control_xxx [MACHUB_TAILSCALE_IP=100.x.x.x] bash tools/install-control-host.sh"
  exit 1
fi

NODE_BIN="$(command -v node)"
SCRIPT_PATH="$(cd "$(dirname "$0")" && pwd)/machub-control-agent.mjs"
API_BASE="${MACHUB_API_BASE:-https://machub.aiptv.io}"
TS_IP="${MACHUB_TAILSCALE_IP:-}"
PLIST_PATH="$HOME/Library/LaunchAgents/io.aiptv.machub.control.plist"
LOG_DIR="$HOME/Library/Logs"

mkdir -p "$HOME/Library/LaunchAgents" "$LOG_DIR"

cat <<PLIST > "$PLIST_PATH"
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>io.aiptv.machub.control</string>
  <key>ProgramArguments</key>
  <array>
    <string>${NODE_BIN}</string>
    <string>${SCRIPT_PATH}</string>
  </array>
  <key>EnvironmentVariables</key>
  <dict>
    <key>MACHUB_API_BASE</key>
    <string>${API_BASE}</string>
    <key>MACHUB_AGENT_TOKEN</key>
    <string>${MACHUB_AGENT_TOKEN}</string>
    <key>MACHUB_TAILSCALE_IP</key>
    <string>${TS_IP}</string>
    <key>MACHUB_POLL_MS</key>
    <string>30000</string>
  </dict>
  <key>RunAtLoad</key>
  <true/>
  <key>KeepAlive</key>
  <true/>
  <key>StandardOutPath</key>
  <string>${LOG_DIR}/machub-control.log</string>
  <key>StandardErrorPath</key>
  <string>${LOG_DIR}/machub-control.err.log</string>
</dict>
</plist>
PLIST

UID_NUM="$(id -u)"
launchctl bootout "gui/${UID_NUM}" "$PLIST_PATH" 2>/dev/null || true
launchctl bootstrap "gui/${UID_NUM}" "$PLIST_PATH"
echo "[OK] Installed & started io.aiptv.machub.control"
echo "Logs: tail -f ${LOG_DIR}/machub-control.log"
