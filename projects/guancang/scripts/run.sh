#!/bin/bash
# Build and launch the app without changing the developer's global Xcode selection.
set -euo pipefail
cd "$(dirname "$0")/../iOS"
xcodebuild -version >&2
id=${SIMULATOR_ID:-}
if [ -z "$id" ]; then
  id=$(xcrun simctl list devices available -j | python3 -c '
import json, sys
choices = []
for runtime, devices in json.load(sys.stdin)["devices"].items():
    if ".iOS-" not in runtime:
        continue
    version = tuple(map(int, runtime.split(".iOS-")[-1].split("-")[:2]))
    if version < (17,):
        continue
    for device in devices:
        if "iPhone" in device.get("deviceTypeIdentifier", device["name"]):
            choices.append((device["state"] == "Booted", version, device["udid"]))
if not choices:
    sys.exit("未找到可用 iPhone 模拟器。请运行 xcodebuild -downloadPlatform iOS，并检查 xcrun simctl list devices available")
print(max(choices)[2])
')
fi
if [ "${1:-}" = "--print-device" ]; then echo "$id"; exit 0; fi
echo "SIMULATOR_ID=$id"
xcrun simctl bootstatus "$id" -b
dd=${GUANCANG_DERIVED_DATA:-"$HOME/Library/Developer/Xcode/DerivedData/GuanCang-$(printf %s "$PWD" | shasum | cut -c1-12)"}
xcodebuild -project GuanCang.xcodeproj -scheme GuanCang -configuration Debug \
  -destination "platform=iOS Simulator,id=$id" -derivedDataPath "$dd" build
xcrun simctl install "$id" "$dd/Build/Products/Debug-iphonesimulator/GuanCang.app"
xcrun simctl launch --terminate-running-process "$id" studio.wukong.guancang.demo "$@"
