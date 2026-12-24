#!/bin/bash
# A foreground, loopback-only server. No development credentials or sample posts.
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="$HOME/.volta/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
umask 077
if ! node -e "require('node:sqlite')" >/dev/null 2>&1; then
  echo '需要带 node:sqlite 的 Node.js 22.13 或更新版本。'
  exit 1
fi
if ! command -v jpegtran >/dev/null; then
  echo '未找到 jpegtran。可发布文字短评，照片发布暂不可用。'
fi
unset ENJOY_COMMUNITY_ORIGIN ENJOY_LOCAL_MENU_TOOL
export PORT=${PORT:-8415}
if [[ ! "$PORT" =~ ^[1-9][0-9]{0,4}$ ]] || (( PORT>65535 )); then
  echo '请设置有效的本机端口。'
  exit 1
fi
url="http://127.0.0.1:$PORT/"
if [[ -z "${ENJOY_COMMUNITY_DB:-}" ]] && curl -fs --max-time 1 "$url" | grep -q 'name="enjoy-community"'; then
  echo "ENJOY 已在运行 $url"
  if [[ "${1:-}" != --no-open ]]; then open "$url"; fi
  exit 0
fi
work=$(mktemp -d "${TMPDIR:-/tmp}/enjoy-menu.XXXXXXXX")
cleanup() {
  if [[ -n "${service:-}" ]]; then kill -TERM "$service" 2>/dev/null || true; fi
  rm -f "$work/local-menu"
  rmdir "$work" 2>/dev/null || true
}
trap cleanup EXIT
trap 'exit 0' TERM INT HUP
if xcrun swiftc -parse-as-library MealCore/Sources/MealCore/MealCore.swift MenuVision.swift tools/local-menu.swift -o "$work/local-menu"; then
  export ENJOY_LOCAL_MENU_TOOL="$work/local-menu"
else
  echo '无法启动 Mac 菜单识别，仍可手动输入。'
fi
node tools/community-server.mjs &
service=$!
for i in {1..50}; do
  kill -0 "$service"
  if curl -fs --max-time 1 "$url" | grep -q 'name="enjoy-community"'; then
    kill -0 "$service"
    echo "ENJOY 已启动 $url  关闭此窗口将停止本机服务。"
    if [[ "${1:-}" != --no-open ]]; then open "$url"; fi
    break
  fi
  sleep 0.2
done
wait "$service"
service=""
