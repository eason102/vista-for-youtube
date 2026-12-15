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
# 封存先 ad-hoc 簽(不需要本機開發憑證),匯出時 Xcode 以雲端管理的 Apple Distribution 憑證重簽、
# 自動註冊 Bundle ID 與描述檔。
xcodebuild -scheme "Vista for YouTube" -configuration Release -destination "generic/platform=macOS" \
  DEVELOPMENT_TEAM="$TEAM" CODE_SIGN_STYLE=Manual CODE_SIGN_IDENTITY="-" \
  -archivePath "../../$OUT/Vista.xcarchive" archive | tail -3
EXPORT_PLIST="../../$OUT/ExportOptions.plist"
cp ../../tools/ExportOptions.plist "$EXPORT_PLIST"
/usr/libexec/PlistBuddy -c "Add :teamID string $TEAM" "$EXPORT_PLIST"
[[ "${UPLOAD:-1}" == 1 ]] || /usr/libexec/PlistBuddy -c "Set :destination export" "$EXPORT_PLIST"
xcodebuild -exportArchive -archivePath "../../$OUT/Vista.xcarchive" -exportOptionsPlist "$EXPORT_PLIST" \
  -exportPath "../../$OUT" -allowProvisioningUpdates | tail -3
echo "已上傳 $V,到 App Store Connect › TestFlight 等處理完成後送審。"
