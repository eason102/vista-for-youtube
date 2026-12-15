// 真實 YouTube 版面測試:注入 ext/ 的 CSS 與 JS(等同 content script),量測各情境的元素座標。
// 用法: node tests/layout.mjs [liveUrl] [vodUrl]
import { chromium } from 'playwright';
import { readFileSync, mkdirSync } from 'node:fs';

const LIVE = process.argv[2] || 'https://www.youtube.com/watch?v=yeYC0mbSIOo';
const VOD = process.argv[3] || 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
const css = readFileSync(new URL('../ext/theater.css', import.meta.url), 'utf8');
const STUB = 'globalThis.YTF_SETTINGS={DEFAULTS:{theaterFill:true,autoQuality:false,preferPremium:false},load:async()=>globalThis.YTF_SETTINGS.DEFAULTS,onChange(){}};';
const js = STUB + readFileSync(new URL('../ext/content.js', import.meta.url), 'utf8');
mkdirSync('tests/out', { recursive: true });

const results = [];
const check = (name, ok, detail) => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(detail)}`); };
const near = (a, b, tol = 2) => Math.abs(a - b) <= tol;

const measure = page => page.evaluate(() => {
  const r = s => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect();
    return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), r: Math.round(b.right) }; };
  const w = document.querySelector('ytd-watch-flexy');
  return { vw: innerWidth, vh: innerHeight, theater: !!w?.hasAttribute('theater'),
    chatOpen: !!w?.hasAttribute('live-chat-present-and-expanded'),
    cls: document.documentElement.className,
    masthead: r('#masthead-container'), pfb: r('#player-full-bleed-container'),
    player: r('#movie_player'), video: r('#movie_player video'), chat: r('ytd-live-chat-frame#chat') };
});

async function open(browser, url, vp) {
  const page = await browser.newPage({ viewport: vp, locale: 'zh-TW', userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/160.0.0.0 Safari/537.36' });
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('ytd-watch-flexy #movie_player', { timeout: 30000 });
  await page.addStyleTag({ content: css });
  await page.evaluate(src => (0, eval)(src), js);
  await page.waitForTimeout(5000);
  return page;
}
async function setTheater(page, on) {
  const cur = await page.evaluate(() => document.querySelector('ytd-watch-flexy').hasAttribute('theater'));
  if (cur !== on) await page.evaluate(() => document.querySelector('.ytp-size-button').click());
  await page.waitForTimeout(2500);
}
// 影片畫面要「塞滿」播放器其中一邊,且不超出
function videoFits(m) {
  const v = m.video, p = m.player;
  if (!v || !p) return false;
  const inside = v.x >= p.x - 2 && v.y >= p.y - 2 && v.r <= p.r + 2 && v.y + v.h <= p.y + p.h + 2;
  return inside && (near(v.w, p.w) || near(v.h, p.h));
}

const browser = await chromium.launch();
for (const vp of [{ width: 1440, height: 860 }, { width: 1920, height: 1080 }, { width: 1024, height: 700 }]) {
  const tag = `${vp.width}x${vp.height}`;

  // 1. 直播 + 劇院 + 聊天室
  let page = await open(browser, LIVE, vp);
  await setTheater(page, false);
  let m = await measure(page);
  check(`[${tag}] 預設模式不受影響`, !m.cls.includes('ytf-theater') && m.masthead.y === 0, { cls: m.cls, masthead: m.masthead });
  await setTheater(page, true);
  m = await measure(page);
  await page.screenshot({ path: `tests/out/${tag}-live-theater.png` });
  check(`[${tag}] 直播劇院:頂欄收起`, m.masthead.y + m.masthead.h <= 0, m.masthead);
  check(`[${tag}] 直播劇院:播放器貼頂且滿高`, m.pfb.y === 0 && near(m.pfb.h, m.vh), m.pfb);
  if (m.chatOpen) {
    check(`[${tag}] 直播劇院:聊天室貼頂滿高`, m.chat.y === 0 && near(m.chat.h, m.vh), m.chat);
    check(`[${tag}] 直播劇院:播放器右緣 = 聊天室左緣`, near(m.pfb.r, m.chat.x), { pfbRight: m.pfb.r, chatX: m.chat.x });
    check(`[${tag}] 直播劇院:聊天室貼右緣`, near(m.chat.r, m.vw), m.chat);
  } else check(`[${tag}] 直播有聊天室`, false, 'live-chat-present-and-expanded 不存在');
  check(`[${tag}] 直播劇院:影片塞滿播放器`, videoFits(m), { video: m.video, player: m.player });

  // 2. 往下捲:頂欄出現,聊天室讓位
  await page.mouse.wheel(0, 400); await page.waitForTimeout(800);
  m = await measure(page);
  check(`[${tag}] 捲動後頂欄出現`, m.masthead.y === 0, m.masthead);
  if (m.chatOpen) check(`[${tag}] 捲動後聊天室不被頂欄蓋住`, m.chat.y >= m.masthead.h - 1, { chat: m.chat, mh: m.masthead.h });
  await page.mouse.wheel(0, -2000); await page.waitForTimeout(800);

  // 3. 隱藏聊天室 → 影片滿寬
  // 劇院模式的「關閉」在聊天室 iframe 標頭(#close-button)
  const chatFrame = page.frames().find(fr => fr.url().includes('live_chat'));
  const hid = chatFrame ? await chatFrame.click('#close-button button, #close-button', { timeout: 5000 }).then(() => true, () => false) : false;
  await page.waitForTimeout(2500);
  m = await measure(page);
  await page.screenshot({ path: `tests/out/${tag}-live-chat-hidden.png` });
  check(`[${tag}] 隱藏聊天室後播放器滿寬滿高`, hid && !m.chatOpen && near(m.pfb.w, m.vw) && near(m.pfb.h, m.vh) && m.pfb.y === 0,
    { clicked: hid, chatOpen: m.chatOpen, pfb: m.pfb });
  check(`[${tag}] 隱藏聊天室後影片塞滿`, videoFits(m), { video: m.video, player: m.player });

  // 3b. 重新顯示聊天室 → 回到並排
  // 劇院模式關掉聊天室後,重新開啟的入口在播放器的快速按鈕「聊天室」
  const reshow = await page.evaluate(() => {
    const b = document.querySelector('yt-player-quick-action-buttons toggle-button-view-model button[aria-label="聊天室"]')
      || document.querySelector('ytd-live-chat-frame#chat #show-hide-button button');
    if (b) { b.click(); return true; } return false;
  });
  await page.waitForTimeout(3000);
  m = await measure(page);
  await page.screenshot({ path: `tests/out/${tag}-live-chat-reshown.png` });
  check(`[${tag}] 重新顯示聊天室後並排、貼頂滿高`,
    reshow && m.chatOpen && m.chat && m.chat.y === 0 && near(m.chat.h, m.vh) && near(m.pfb.r, m.chat.x) && near(m.pfb.h, m.vh),
    { clicked: reshow, chatOpen: m.chatOpen, pfb: m.pfb, chat: m.chat });

  // 4. 關掉劇院 → 還原
  await setTheater(page, false);
  m = await measure(page);
  check(`[${tag}] 離開劇院還原頂欄`, !m.cls.includes('ytf-theater') && m.masthead.y === 0, { cls: m.cls });
  await page.close();

  // 5. 一般影片劇院
  page = await open(browser, VOD, vp);
  await setTheater(page, true);
  m = await measure(page);
  await page.screenshot({ path: `tests/out/${tag}-vod-theater.png` });
  check(`[${tag}] 一般影片劇院:播放器滿版`, m.pfb.y === 0 && near(m.pfb.h, m.vh) && near(m.pfb.w, m.vw), m.pfb);
  check(`[${tag}] 一般影片劇院:影片塞滿`, videoFits(m), { video: m.video, player: m.player });
  await setTheater(page, false);
  await page.close();
}
await browser.close();
const fail = results.filter(r => !r.ok).length;
console.log(`\n${results.length - fail}/${results.length} passed`);
process.exit(fail ? 1 : 0);
