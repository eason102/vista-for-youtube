// 探查真實 YouTube 直播頁的版面 DOM(不載入擴充)
import { chromium } from 'playwright';
const url = process.argv[2] || 'https://www.youtube.com/watch?v=yeYC0mbSIOo';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 860 }, locale: 'zh-TW' });
await page.goto(url, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('ytd-watch-flexy', { timeout: 30000 });
await page.waitForTimeout(6000);
const probe = () => {
  const w = document.querySelector('ytd-watch-flexy');
  const r = s => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect();
    return [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height), getComputedStyle(e).position]; };
  const c = document.querySelector('ytd-live-chat-frame#chat');
  const path = e => { const p = []; while (e && p.length < 7) { p.push(e.id || e.tagName.toLowerCase()); e = e.parentElement; } return p.join(' < '); };
  return { vp: [innerWidth, innerHeight],
    attrs: w ? [...w.attributes].map(a => a.name).filter(n => !/^(class|style|role|video-id)$/.test(n)) : null,
    masthead: r('#masthead-container'), fullbleed: r('#full-bleed-container'), playerFB: r('#player-full-bleed-container'),
    panelsFB: r('#panels-full-bleed-container'), chat: r('ytd-live-chat-frame#chat'),
    chatAttrs: c ? [...c.attributes].map(a => a.name) : null, chatPath: path(c),
    player: r('#movie_player'), video: r('video'), secondary: r('#secondary'), columns: r('#columns') };
};
console.log('DEFAULT', JSON.stringify(await page.evaluate(probe)));
await page.screenshot({ path: 'tests/out-default.png' });
await page.click('.ytp-size-button').catch(() => {});
await page.waitForTimeout(3000);
console.log('THEATER', JSON.stringify(await page.evaluate(probe)));
await page.screenshot({ path: 'tests/out-theater.png' });
await browser.close();
