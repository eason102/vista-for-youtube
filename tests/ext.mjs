// 以「真的載入擴充」的方式在 Chromium 跑:設定頁、設定即時生效、自動最高畫質、劇院滿版開關。
// 用法: node tests/ext.mjs [vodUrl]
import { chromium } from 'playwright';
import { mkdtempSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const VOD = process.argv[2] || 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
const EXT = path.resolve(new URL('../ext', import.meta.url).pathname);
const dir = mkdtempSync(path.join(process.env.TMPDIR || tmpdir(), 'ytf-'));
mkdirSync('tests/out', { recursive: true });
const results = [];
const check = (name, ok, detail) => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail ?? '')}`); };

const ctx = await chromium.launchPersistentContext(dir, {
  channel: 'chromium', headless: true, viewport: { width: 1440, height: 860 }, locale: 'zh-TW',
  args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`],
});
try {
  const page = await ctx.newPage();
  await page.goto(VOD, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#movie_player', { timeout: 30000 });
  await page.waitForTimeout(9000);

  const state = () => page.evaluate(() => {
    const p = document.querySelector('#movie_player');
    return { mode: document.documentElement.dataset.ytfQuality, cap: document.documentElement.dataset.ytfQualityCap, applied: document.documentElement.dataset.ytfQualityApplied,
      quality: p.getPlaybackQuality?.(), levels: p.getAvailableQualityLevels?.(),
      theaterCls: document.documentElement.classList.contains('ytf-theater') };
  });
  let s = await state();
  check('預設設定寫入頁面(premium)', s.mode === 'premium', s.mode);
  check('自動切到最高畫質', s.levels && s.quality === s.levels[0] && !!s.applied, s);

  // 找擴充 id:content script 注入的 quality.js 在 MAIN world,沒有 id;改從 chrome://extensions 的 shadow DOM 讀
  const ep = await ctx.newPage();
  await ep.goto('chrome://extensions');
  const id = await ep.evaluate(() => document.querySelector('extensions-manager').shadowRoot
    .querySelector('extensions-item-list').shadowRoot.querySelector('extensions-item')?.id);
  check('擴充已載入', !!id, id);

  // 設定頁:關掉自動畫質 → Premium 選項變灰;頁面 data-ytf-quality 即時變 off
  await ep.goto(`chrome-extension://${id}/options.html`);
  await ep.screenshot({ path: 'tests/out/options.png' });
  const init = await ep.evaluate(() => ['theaterFill', 'autoQuality', 'preferPremium'].map(i => document.getElementById(i).checked));
  check('設定頁預設全開', init.every(Boolean), init);
  await ep.click('#autoQuality'); await page.waitForTimeout(800);
  check('關自動畫質 → Premium 選項停用', await ep.evaluate(() => document.getElementById('preferPremium').disabled));
  s = await state();
  check('關自動畫質 → 頁面即時 off', s.mode === 'off', s.mode);
  await ep.click('#autoQuality'); await page.waitForTimeout(800);
  await ep.click('#preferPremium'); await page.waitForTimeout(800);
  s = await state();
  check('只開自動畫質 → 頁面 max', s.mode === 'max', s.mode);
  await ep.click('#preferPremium');

  // 畫質上限下拉選單:選 720p → 頁面即時降到 720p;改回最高可用 → 回到最高
  const opts = await ep.evaluate(() => [...document.querySelectorAll('#maxQuality option')].map(o => o.textContent));
  check('下拉選單選項', (opts[0] === '最高可用' || opts[0] === 'Best available') && opts.includes('720p') && opts.length === 8, opts);
  await ep.selectOption('#maxQuality', '720'); await page.waitForTimeout(2500);
  s = await state();
  check('上限 720p → 即時切到 720p', s.cap === '720' && s.quality === 'hd720', { cap: s.cap, quality: s.quality });
  await ep.click('#autoQuality');
  check('關自動畫質 → 下拉選單停用', await ep.evaluate(() => document.getElementById('maxQuality').disabled));
  await ep.click('#autoQuality');
  await ep.selectOption('#maxQuality', '0'); await page.waitForTimeout(2500);
  s = await state();
  check('改回最高可用 → 回到最高', s.cap === '0' && s.quality === s.levels[0], { cap: s.cap, quality: s.quality });
  await ep.selectOption('#maxQuality', '1080'); await ep.reload();
  check('上限設定重開後保留', await ep.evaluate(() => document.getElementById('maxQuality').value) === '1080');
  await ep.selectOption('#maxQuality', '0');

  // 劇院滿版開關
  await page.evaluate(() => document.querySelector('.ytp-size-button').click()); await page.waitForTimeout(2500);
  s = await state(); check('劇院模式 → 套用滿版', s.theaterCls);
  const h1 = await page.evaluate(() => document.querySelector('#player-full-bleed-container').getBoundingClientRect().height);
  await ep.click('#theaterFill'); await page.waitForTimeout(1500);
  s = await state();
  const h2 = await page.evaluate(() => document.querySelector('#player-full-bleed-container').getBoundingClientRect().height);
  check('關滿版 → 恢復 YouTube 原版面', !s.theaterCls && h2 < h1, { h1, h2 });
  await ep.click('#theaterFill'); await page.waitForTimeout(1500);
  s = await state(); check('再開滿版 → 即時套用', s.theaterCls);

  // 設定持久化:重新整理後仍保留
  await ep.click('#preferPremium');
  await ep.reload();
  const after = await ep.evaluate(() => document.getElementById('preferPremium').checked);
  check('設定重新開啟後保留', after === false, after);
  await ep.click('#preferPremium');

  // SPA 換影片(點推薦影片,不重新載入頁面)也會自動切畫質
  await page.evaluate(() => document.querySelector('.ytp-size-button').click());
  const before = await page.evaluate(() => document.querySelector('#movie_player').getVideoData().video_id);
  await page.evaluate(() => {
    const a = [...document.querySelectorAll('#secondary a[href^="/watch?v="]')].find(x => !x.href.includes('list=') && x.offsetParent);
    a.click();
  });
  await page.waitForFunction(b => document.querySelector('#movie_player').getVideoData().video_id !== b, before, { timeout: 20000 });
  await page.waitForTimeout(9000);
  s = await state();
  const vid = await page.evaluate(() => document.querySelector('#movie_player').getVideoData().video_id);
  check('SPA 換影片也切最高畫質', s.levels?.length && s.quality === s.levels.filter(l => l !== 'auto')[0], { before, vid, quality: s.quality, top: s.levels?.[0] });
} finally {
  await ctx.close();
  rmSync(dir, { recursive: true, force: true });
}
const fail = results.filter(r => !r).length;
console.log(`\n${results.length - fail}/${results.length} passed`);
process.exit(fail ? 1 : 0);
