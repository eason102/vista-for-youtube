# 發版流程

## 1. 改版本
- `ext/manifest.json` 的 `version`
- `xcode/.../project.xcproj` 兩個 target 的 `MARKETING_VERSION`(要和 manifest 一致,`tools/release.sh` 會檢查)

## 2. 測試
```sh
npm test && npm run test:layout
```

## 3. Safari 手動 checklist(無法自動化)
- [ ] 一般影片:劇院模式影片貼頂到底撐滿;離開劇院恢復原狀
- [ ] 直播:聊天室在右側上下撐滿;關聊天室 → 影片全寬;再開 → 並排
- [ ] 全螢幕進出正常;捲動頁面時頁首出現/隱藏
- [ ] 工具列圖示開設定;三個開關 + 畫質上限下拉即時生效
- [ ] 畫質:最高可用、上限 1080p、上限 720p 各試一支 4K 影片;Premium 帳號找有「1080p Premium」的影片
- [ ] 站內點下一支影片仍會自動切畫質;手動改畫質不會被蓋掉
- [ ] 英文系統語言下設定頁為英文

## 4. 新增 ext/ 檔案後重新轉換(只有新增檔案時需要)
```sh
xcrun safari-web-extension-converter ext --project-location xcode --app-name 'Vista for YouTube' \
  --bundle-identifier com.yichen.vista-for-youtube --macos-only --no-open --no-prompt --force
```
轉換會蓋掉專案設定,之後要補回:app bundle ID 改全小寫、MARKETING_VERSION、版權、
`LSApplicationCategoryType`、`ITSAppUsesNonExemptEncryption=NO`、部署目標 13.0、
移除 `ENABLE_OUTGOING_NETWORK_CONNECTIONS` / `ENABLE_USER_SELECTED_FILES`、`npm run icons`、
`cp ext/images/icon-256.png "xcode/Vista for YouTube/Vista for YouTube/Resources/Icon.png"`。

## 5. 上傳
```sh
TEAM=HMTAMRP37K tools/release.sh   # UPLOAD=0 只匯出 .pkg 不上傳
```
之後到 App Store Connect 選這個 build 送審(上架資料見 `docs/appstore.md`)。
