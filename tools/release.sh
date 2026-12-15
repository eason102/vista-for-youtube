#!/bin/zsh
# 封存並上傳到 App Store Connect。前提:Xcode › Settings › Accounts 已登入開發者帳號。
# 用法: TEAM=XXXXXXXXXX tools/release.sh
set -euo pipefail
cd "$(dirname "$0")/.."
: "${TEAM:?請設定 TEAM=你的 Team ID(developer.apple.com › Membership)}"
V=$(node -p "require('./ext/manifest.json').version")
grep -q "\"MARKETING_VERSION\": \"$V\"" "xcode/Vista for YouTube/Vista for YouTube.xcodeproj/project.xcproj" \
  || { echo "manifest 版本 $V 與 Xcode MARKETING_VERSION 不一致"; exit 1; }
node tests/quality-unit.mjs >/dev/null && node tests/i18n.mjs >/dev/null
OUT="build/release-$V"; rm -rf "$OUT"; mkdir -p "$OUT"
cd "xcode/Vista for YouTube"
xcodebuild -scheme "Vista for YouTube" -configuration Release -destination "generic/platform=macOS" \
  DEVELOPMENT_TEAM="$TEAM" -allowProvisioningUpdates -archivePath "../../$OUT/Vista.xcarchive" archive | tail -3
xcodebuild -exportArchive -archivePath "../../$OUT/Vista.xcarchive" -exportOptionsPlist ../../tools/ExportOptions.plist \
  -exportPath "../../$OUT" DEVELOPMENT_TEAM="$TEAM" -allowProvisioningUpdates | tail -3
echo "已上傳 $V,到 App Store Connect › TestFlight 等處理完成後送審。"
