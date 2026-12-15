#!/bin/bash
# Start a private, foreground session for the existing Debug simulator build.
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="$HOME/.volta/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
device=${1:-$(xcrun simctl list devices booted -j | python3 -c 'import json,sys;print(next((d["udid"] for group in json.load(sys.stdin)["devices"].values() for d in group if d["name"].startswith("iPhone")),""))')}
[[ -n "$device" ]] || { echo "请先启动 iPhone 模拟器"; exit 1; }
session="$HOME/.config/enjoy/session"
if ! curl -s --max-time 1 http://127.0.0.1:8436/ >/dev/null; then
  node tools/modelstudio.mjs &
  service=$!
  trap 'kill "$service" 2>/dev/null || true' EXIT
  for i in {1..60}; do
    kill -0 "$service"
    if curl -s --max-time 1 http://127.0.0.1:8436/ >/dev/null; then break; fi
    sleep 0.25
  done
fi
export SIMCTL_CHILD_ENJOY_LOCAL_SESSION="$(cat "$session")"
xcrun simctl launch --terminate-running-process "$device" studio.wukong.enjoy.local
unset SIMCTL_CHILD_ENJOY_LOCAL_SESSION
if [[ -n "${service:-}" ]]; then
  echo 'ENJOY 百炼调试已启动，关闭此窗口将停止本地服务。'
  wait "$service"
fi
