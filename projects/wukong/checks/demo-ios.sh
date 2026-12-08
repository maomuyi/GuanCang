#!/bin/bash
# Install a separate simulator app. Never replace the regular app or share its URL scheme.
set -euo pipefail
cd "$(dirname "$0")/.."
device=${1:-booted}
curl -fsS http://127.0.0.1:18420/ >/dev/null || { echo '请先启动 18420 演示服务'; exit 1; }
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cp -R iOS/{App,Tests,Info.plist,Wukong.xcodeproj} "$work/"
cd "$work"
sed -i '' -e 's|>local.wukong.Wukong<|>local.wukong.Wukong.demo<|g' -e 's|>悟空造物<|>悟空造物演示<|g' Wukong.xcodeproj/project.pbxproj
/usr/libexec/PlistBuddy -c 'Delete :CFBundleURLTypes' Info.plist
xcodebuild -quiet -project Wukong.xcodeproj -scheme Wukong -configuration Debug -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' -derivedDataPath "$work/build" build
xcrun simctl install "$device" "$work/build/Build/Products/Debug-iphonesimulator/Wukong.app"
xcrun simctl launch "$device" local.wukong.Wukong.demo
