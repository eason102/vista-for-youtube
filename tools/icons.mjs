// 由 SVG 產生所有圖示:擴充 icons、工具列 icons、macOS App Icon。用法: node tools/icons.mjs
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';

// 主圖:靛紫漸層底(刻意避開 YouTube 紅,免得像商標) + 白色寬螢幕框(四角往外撐 = 滿版)+ 播放三角
const svg = (pad = 0) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#7b6cff"/><stop offset="1" stop-color="#2a1f8f"/>
    </linearGradient>
    <linearGradient id="hl" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <g transform="translate(${pad} ${pad}) scale(${(1024 - 2 * pad) / 1024})">
    <rect width="1024" height="1024" rx="228" fill="url(#bg)"/>
    <rect width="1024" height="1024" rx="228" fill="url(#hl)"/>
    <g fill="none" stroke="#fff" stroke-width="64" stroke-linecap="round" stroke-linejoin="round">
      <path d="M200 380 V292 H312"/><path d="M712 292 H824 V380"/>
      <path d="M824 644 V732 H712"/><path d="M312 732 H200 V644"/>
    </g>
    <path d="M438 400 L438 624 L630 512 Z" fill="#fff" stroke="#fff" stroke-width="36" stroke-linejoin="round"/>
  </g>
</svg>`;

const browser = await chromium.launch();
const page = await browser.newPage();
async function render(file, size, s) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0;background:transparent">${s.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`);
  await page.screenshot({ path: file, omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
}

mkdirSync('ext/images', { recursive: true });
for (const s of [48, 64, 96, 128, 256, 512]) await render(`ext/images/icon-${s}.png`, s, svg());
for (const s of [16, 19, 32, 38]) await render(`ext/images/toolbar-${s}.png`, s, svg());

// macOS App Icon:依 Apple 版型,圖形留 100/1024 外框
const APPICON = process.argv[2];
if (APPICON) {
  const images = [];
  for (const pt of [16, 32, 128, 256, 512]) for (const sc of [1, 2]) {
    const px = pt * sc, name = `icon_${pt}x${pt}${sc === 2 ? '@2x' : ''}.png`;
    await render(`${APPICON}/${name}`, px, svg(100));
    images.push({ idiom: 'mac', scale: `${sc}x`, size: `${pt}x${pt}`, filename: name });
  }
  writeFileSync(`${APPICON}/Contents.json`, JSON.stringify({ images, info: { author: 'xcode', version: 1 } }, null, 2));
}
await render('docs/icon.png', 512, svg(40));
await browser.close();
console.log('icons done');
