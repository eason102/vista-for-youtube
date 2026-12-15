// 效能比較:同一直播 + 劇院模式,無擴充 vs 有擴充,各錄一段時間比較 CDP 指標
// 用法: node tests/perf.mjs [liveUrl] [秒數]
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';

const LIVE = process.argv[2] || 'https://www.youtube.com/watch?v=yeYC0mbSIOo';
const SECS = Number(process.argv[3] || 30);
const css = readFileSync(new URL('../ext/theater.css', import.meta.url), 'utf8');
const STUB = 'globalThis.YTF_SETTINGS={DEFAULTS:{theaterFill:true,autoQuality:false,preferPremium:false},load:async()=>globalThis.YTF_SETTINGS.DEFAULTS,onChange(){}};';
const js = STUB + readFileSync(new URL('../ext/content.js', import.meta.url), 'utf8');
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/160.0.0.0 Safari/537.36';

// 在頁面載入前就掛上計數器:resize 事件數、MutationObserver 回呼數、rAF 幀數
const INSTRUMENT = () => {
  window.__perf = { resize: 0, moCallbacks: 0, frames: 0, longTasks: 0, longTaskMs: 0 };
  addEventListener('resize', () => window.__perf.resize++, true);
  const MO = window.MutationObserver;
  window.MutationObserver = class extends MO {
    constructor(cb) { super((...a) => { if (window.__ytfMO === this) window.__perf.moCallbacks++; return cb(...a); }); }
  };
  try {
    new PerformanceObserver(l => { for (const e of l.getEntries()) { window.__perf.longTasks++; window.__perf.longTaskMs += e.duration; } })
      .observe({ type: 'longtask', buffered: true });
  } catch {}
  const tick = () => { window.__perf.frames++; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
};

async function run(withExt) {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 }, locale: 'zh-TW', userAgent: UA });
  await page.addInitScript(INSTRUMENT);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');
  await page.goto(LIVE, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('ytd-watch-flexy #movie_player', { timeout: 30000 });
  if (withExt) {
    await page.addStyleTag({ content: css });
    // 標記擴充自己的 MutationObserver,方便只計它的回呼
    await page.evaluate(src => {
      const MO = window.MutationObserver;
      window.MutationObserver = class extends MO { constructor(cb) { super(cb); window.__ytfMO = this; } };
      (0, eval)(src);
      window.MutationObserver = MO;
    }, js);
  }
  await page.waitForTimeout(5000);
  await page.evaluate(() => document.querySelector('.ytp-size-button').click());
  await page.waitForTimeout(5000); // 等版面穩定再開始錄

  const get = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m => [m.name, m.value]));
  const p0 = await page.evaluate(() => ({ ...window.__perf }));
  const m0 = await get();
  await page.waitForTimeout(SECS * 1000);
  const m1 = await get();
  const p1 = await page.evaluate(() => ({ ...window.__perf }));
  const theater = await page.evaluate(() => document.querySelector('ytd-watch-flexy').hasAttribute('theater'));
  await browser.close();

  const d = k => m1[k] - m0[k];
  return {
    mode: withExt ? 'with-ext' : 'baseline', theater,
    'script ms/s': +(d('ScriptDuration') * 1000 / SECS).toFixed(1),
    'layout ms/s': +(d('LayoutDuration') * 1000 / SECS).toFixed(1),
    'style ms/s': +(d('RecalcStyleDuration') * 1000 / SECS).toFixed(1),
    'task ms/s': +(d('TaskDuration') * 1000 / SECS).toFixed(1),
    'layouts/s': +(d('LayoutCount') / SECS).toFixed(2),
    'styleRecalcs/s': +(d('RecalcStyleCount') / SECS).toFixed(2),
    'resize events': p1.resize - p0.resize,
    'ext MO callbacks': p1.moCallbacks - p0.moCallbacks,
    'longtasks': p1.longTasks - p0.longTasks,
    'fps': +((p1.frames - p0.frames) / SECS).toFixed(1),
  };
}

const rows = [];
for (const withExt of [false, true, false, true]) rows.push(await run(withExt));
console.table(rows);
