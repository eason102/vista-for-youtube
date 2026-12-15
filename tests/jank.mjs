// 互動掉幀比較(可選引擎):靜止播放、上下捲動、切換劇院,統計 rAF 幀間隔
// 用法: node tests/jank.mjs [webkit|chromium] [liveUrl]
import { chromium, webkit } from 'playwright';
import { readFileSync } from 'node:fs';

const ENGINE = process.argv[2] || 'webkit';
const LIVE = process.argv[3] || 'https://www.youtube.com/watch?v=yeYC0mbSIOo';
const css = readFileSync(new URL('../ext/theater.css', import.meta.url), 'utf8');
const STUB = 'globalThis.YTF_SETTINGS={DEFAULTS:{theaterFill:true,autoQuality:false,preferPremium:false},load:async()=>globalThis.YTF_SETTINGS.DEFAULTS,onChange(){}};';
const js = STUB + readFileSync(new URL('../ext/content.js', import.meta.url), 'utf8');
const UA = ENGINE === 'webkit'
  ? 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Safari/605.1.15'
  : 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/160.0.0.0 Safari/537.36';

const REC = () => {
  window.__rec = { on: false, gaps: [], last: 0, resize: 0, updates: 0 };
  addEventListener('resize', () => { if (window.__rec.on) window.__rec.resize++; }, true);
  const tick = t => { const r = window.__rec; if (r.on && r.last) r.gaps.push(t - r.last); r.last = t; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
};
const start = p => p.evaluate(() => { Object.assign(window.__rec, { on: true, gaps: [], last: 0, resize: 0 }); });
const stop = p => p.evaluate(() => {
  const r = window.__rec; r.on = false;
  const g = r.gaps.slice().sort((a, b) => a - b); const n = g.length || 1;
  return { frames: g.length, p50: +(g[Math.floor(n * .5)] || 0).toFixed(1), p95: +(g[Math.floor(n * .95)] || 0).toFixed(1),
    max: +(g[n - 1] || 0).toFixed(0), over50ms: g.filter(x => x > 50).length, resize: r.resize };
});

async function run(withExt) {
  const browser = await (ENGINE === 'webkit' ? webkit : chromium).launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 }, locale: 'zh-TW', userAgent: UA });
  await page.addInitScript(REC);
  await page.goto(LIVE, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('ytd-watch-flexy #movie_player', { timeout: 45000 });
  if (withExt) { await page.addStyleTag({ content: css }); await page.evaluate(src => (0, eval)(src), js); }
  await page.waitForTimeout(6000);
  const out = { mode: withExt ? 'ext' : 'base' };

  await start(page);
  await page.evaluate(() => document.querySelector('.ytp-size-button').click());
  await page.waitForTimeout(4000);
  out.enterTheater = await stop(page);

  await start(page); await page.waitForTimeout(10000); out.idle = await stop(page);

  await start(page);
  for (let i = 0; i < 6; i++) { await page.mouse.move(700, 500); await page.mouse.wheel(0, 300); await page.waitForTimeout(400); await page.mouse.wheel(0, -300); await page.waitForTimeout(400); }
  out.scrollTop = await stop(page);   // 在頂端附近來回捲(頂欄顯示/收起切換)

  await start(page);
  for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, 600); await page.waitForTimeout(300); }
  for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, -600); await page.waitForTimeout(300); }
  out.scrollDeep = await stop(page);

  out.theater = await page.evaluate(() => document.querySelector('ytd-watch-flexy').hasAttribute('theater'));
  await browser.close();
  return out;
}

const res = [];
for (const e of [false, true, false, true]) res.push(await run(e));
const flat = [];
for (const r of res) for (const k of ['enterTheater', 'idle', 'scrollTop', 'scrollDeep']) flat.push({ mode: r.mode, theater: r.theater, phase: k, ...r[k] });
console.log(`engine=${ENGINE}`);
console.table(flat);
