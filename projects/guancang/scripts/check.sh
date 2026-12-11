#!/bin/bash
# Run from any directory. Build products stay outside the checkout.
set -euo pipefail
cd "$(dirname "$0")/../iOS"
mode=${1:-quick}
case "$mode" in
  quick|release) ;;
  ui) : "${SIMULATOR_ID:?请先用 xcrun simctl list devices available 查找测试模拟器的 UDID，并设置 SIMULATOR_ID}" ;;
  *) echo '用法：bash scripts/check.sh [quick|release|ui [测试方法名 ...]]' >&2; exit 2 ;;
esac
xcodebuild -version
python3 ../scripts/check-launch.py
output=$(mktemp -d "${TMPDIR:-/tmp}/guancang.XXXXXX")
trap 'rm -f "$output/verify"; rmdir "$output"' EXIT
xcrun --sdk macosx swiftc Ledger.swift Checks/Verify.swift -o "$output/verify"
"$output/verify"
args=(-project GuanCang.xcodeproj -scheme GuanCang)
case "$mode" in
  quick)
    xcodebuild "${args[@]}" -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO build-for-testing ;;
  release)
    xcodebuild "${args[@]}" -configuration Release -destination 'generic/platform=iOS' CODE_SIGNING_ALLOWED=NO build ;;
  ui)
    shift
    if [ "$#" = 0 ]; then set -- testThemeGallery testRecoveryHistory; fi
    for method in "$@"; do
      args+=("-only-testing:FlowTests/FlowTests/$method")
    done
    xcodebuild "${args[@]}" -destination "platform=iOS Simulator,id=$SIMULATOR_ID" -parallel-testing-enabled NO test ;;
esac
