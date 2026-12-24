#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
device=${1:-$(xcrun simctl list devices booted -j | python3 -c 'import json,sys; print(next((d["udid"] for group in json.load(sys.stdin)["devices"].values() for d in group if d["name"].startswith("iPhone")),""))')}
if [[ -z "$device" ]]; then echo '请先启动 iPhone 模拟器，或传入模拟器 UDID。';exit 1;fi
if (( $# > 0 )); then shift; fi
xcrun simctl bootstatus "$device" -b
build="${TMPDIR:-/tmp}/Enjoy-iOS"
xcodebuild -quiet -scheme ENJOY -configuration Debug -destination "platform=iOS Simulator,id=$device" -derivedDataPath "$build" build
xcrun simctl install "$device" "$build/Build/Products/Debug-iphonesimulator/ENJOY.app"
xcrun simctl launch --terminate-running-process "$device" studio.wukong.enjoy.local "$@"
developer=$(xcode-select -p)
if [[ -d "$developer/../Applications/DeviceHub.app" ]]; then
  open "$developer/../Applications/DeviceHub.app"
else
  open -a "$developer/Applications/Simulator.app" --args -CurrentDeviceUDID "$device"
fi
