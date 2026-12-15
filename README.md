# YT Theater Fill

Safari 擴充:
- **劇院模式滿版**:影片撐滿整個視窗;直播時聊天室貼右側、上下撐滿。
- **自動最高畫質**:開影片(含站內換影片)自動切到最高解析度;可選優先 Premium 強化位元率(需 YouTube Premium,最高檔有 Premium 版本時才用,不會為了它降解析度)。每支影片只套用一次,手動改畫質不會被蓋掉。
- **設定**:點工具列圖示,或 Safari 設定 → 擴充功能 → 偏好設定。即時套用,不用重新整理。

- `ext/`:擴充本體。`content.js`+`theater.css` 版面;`quality.js`(主世界)畫質;`settings.js` 設定預設值;`options.html/js` 設定頁。YouTube 選擇器集中在 `content.js` 的 `SEL` 與 `theater.css` 開頭註解。
- `xcode/`:converter 產生的 Safari App 專案,引用 `ext/`。只改檔案內容直接重建;**新增檔案**要重跑 converter(`--force`),並把 app 的 bundle ID 改回全小寫 `com.yichen.yt-theater-fill`。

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

## 其他測試
- `npm run test:unit`:畫質選擇邏輯(含 Premium 模擬資料)
- `npm run test:ext`:Chromium 真的載入擴充,測設定頁、即時生效、自動畫質、SPA 換影片
- `npm run test:perf` / `npm run test:jank`:有無擴充的效能比較

## Safari 手動 checklist
- [ ] 工具列圖示開設定頁,三個開關可切換,關「自動最高畫質」時 Premium 選項變灰
- [ ] 開影片後齒輪 → 畫質顯示最高解析度(Premium 帳號:有「1080p Premium」時選它)
- [ ] 直播按 T:影片貼頂、聊天室右側滿高、中間無縫
- [ ] 聊天室標頭「關閉」→ 影片滿寬;播放器「聊天室」按鈕 → 恢復並排
- [ ] 往下捲:頂欄出現、聊天室不被蓋住;捲回頂端頂欄收起
- [ ] 一般影片劇院滿版;再按 T 回預設版面正常
- [ ] 全螢幕(F)進出正常
- [ ] 首頁點進影片、推薦影片切換(SPA 換頁)後仍生效
- [ ] 縮放視窗大小後影片重新貼合
