// 產生 App Store 截圖 2880x1800(1440x900 @2x),載入真的擴充。用法: node tools/screenshots.mjs [liveUrl] [vodUrl]
// 注意:畫面含第三方影片,上架前自行挑選無版權疑慮的影片。
import { chromium } from 'playwright';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
const [LIVE = 'https://www.youtube.com/watch?v=yeYC0mbSIOo', VOD = 'https://www.youtube.com/watch?v=aqz-KE-bpKQ'] = process.argv.slice(2);
const EXT = path.resolve('ext'), dir = mkdtempSync(path.join(process.env.TMPDIR || '/tmp', 'shots-'));
mkdirSync('docs/screenshots', { recursive: true });
const ctx = await chromium.launchPersistentContext(dir, { channel: 'chromium', headless: true, viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2,
  userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/160.0.0.0 Safari/537.36',
  args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`] });
const page = await ctx.newPage();
async function shot(url, name) {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#movie_player'); await page.waitForTimeout(6000);
  const t = await page.evaluate(() => document.querySelector('ytd-watch-flexy').hasAttribute('theater'));
  if (!t) await page.evaluate(() => document.querySelector('.ytp-size-button').click());
  await page.waitForTimeout(4000);
  await page.mouse.move(10, 450); await page.waitForTimeout(3500);  // 讓控制列自動隱藏
  await page.screenshot({ path: `docs/screenshots/${name}.png` });
  console.log('saved', name);
}
await shot(LIVE, '1-live-theater');
await shot(VOD, '2-video-theater');
// 設定頁
const ep = await ctx.newPage(); await ep.goto('chrome://extensions');
const id = await ep.evaluate(() => document.querySelector('extensions-manager').shadowRoot.querySelector('extensions-item-list').shadowRoot.querySelector('extensions-item').id);
await ep.setViewportSize({ width: 380, height: 330 }); await ep.goto(`chrome-extension://${id}/options.html`); await ep.waitForTimeout(500);
await ep.screenshot({ path: 'docs/screenshots/settings-popup.png' });
await ctx.close(); rmSync(dir, { recursive: true, force: true });
