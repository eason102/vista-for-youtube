# YT Theater Fill

Safari 擴充:YouTube 劇院模式下影片撐滿整個視窗;直播時聊天室貼右側、上下撐滿。

- `ext/`:擴充本體(manifest、content.js、theater.css)。YouTube 選擇器集中在 `content.js` 的 `SEL` 與 `theater.css` 開頭註解。
- `xcode/`:converter 產生的 Safari App 專案,直接引用 `ext/`,改 `ext/` 後重建即可。

## 建置安裝(ad-hoc 簽名)
```sh
cd "xcode/YT Theater Fill"
xcodebuild -scheme "YT Theater Fill" -configuration Debug CODE_SIGN_IDENTITY="-" CODE_SIGNING_REQUIRED=YES DEVELOPMENT_TEAM="" build
cp -R ~/Library/Developer/Xcode/DerivedData/YT_Theater_Fill-*/Build/Products/Debug/"YT Theater Fill.app" ~/Applications/
open ~/Applications/"YT Theater Fill.app"
```
Safari:開發 → 允許未簽名的擴充功能;設定 → 擴充功能 → 勾選並允許 youtube.com。

## 自動測試(真實 YouTube,Chromium)
`npm run test:layout [直播網址] [一般影片網址]`:3 種視窗尺寸 × 15 項,截圖在 `tests/out/`。
涵蓋:預設模式不受影響、直播劇院(頂欄收起/播放器與聊天室貼頂滿高/無縫接合)、捲動後頂欄出現且聊天室讓位、關閉與重開聊天室、離開劇院還原、一般影片劇院滿版。
YouTube 改版時先跑 `npm run probe` 看實際 DOM。

## Safari 手動 checklist
- [ ] 直播按 T:影片貼頂、聊天室右側滿高、中間無縫
- [ ] 聊天室標頭「關閉」→ 影片滿寬;播放器「聊天室」按鈕 → 恢復並排
- [ ] 往下捲:頂欄出現、聊天室不被蓋住;捲回頂端頂欄收起
- [ ] 一般影片劇院滿版;再按 T 回預設版面正常
- [ ] 全螢幕(F)進出正常
- [ ] 首頁點進影片、推薦影片切換(SPA 換頁)後仍生效
- [ ] 縮放視窗大小後影片重新貼合
