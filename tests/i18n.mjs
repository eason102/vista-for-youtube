// 語系檔一致性:每個語系 key 相同,options.html / options.js 用到的 key 都存在。用法: node tests/i18n.mjs
import { readFileSync, readdirSync } from 'node:fs';
const dir = new URL('../ext/_locales/', import.meta.url);
const locs = Object.fromEntries(readdirSync(dir).map(l => [l, JSON.parse(readFileSync(new URL(`${l}/messages.json`, dir)))]));
const used = new Set([
  ...readFileSync(new URL('../ext/options.html', import.meta.url), 'utf8').matchAll(/data-i18n="(\w+)"/g),
  ...readFileSync(new URL('../ext/options.js', import.meta.url), 'utf8').matchAll(/t\("(\w+)"\)/g),
  ...readFileSync(new URL('../ext/manifest.json', import.meta.url), 'utf8').matchAll(/__MSG_(\w+)__/g),
].map(m => m[1]));
let fail = 0;
for (const [l, m] of Object.entries(locs)) for (const k of used) if (!m[k]?.message) { fail++; console.log(`FAIL ${l} 缺 ${k}`); }
const keys = Object.values(locs).map(m => Object.keys(m).sort().join());
if (new Set(keys).size !== 1) { fail++; console.log('FAIL 各語系 key 不一致'); }
console.log(`${Object.keys(locs).join(',')}: ${used.size} keys used, ${fail ? fail + ' problems' : 'all ok'}`);
process.exit(fail ? 1 : 0);
