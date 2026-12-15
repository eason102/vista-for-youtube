// 畫質選擇邏輯單元測試(含 Premium 模擬資料)。用法: node tests/quality-unit.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

globalThis.__YTF_TEST__ = {};
globalThis.window = globalThis;
globalThis.document = { documentElement: { dataset: {} } };
(0, eval)(readFileSync(new URL('../ext/quality.js', import.meta.url), 'utf8'));
const { pick } = globalThis.__YTF_TEST__;

const q = (quality, label, extra = {}) => ({ quality, qualityLabel: label, isPlayable: true, ...extra });
const PREM = q('hd1080', '1080p Premium', { formatId: '721', paygatedQualityDetails: { paygatedIndicatorText: 'Premium' } });
const cases = [
  ['一般影片取最高', [q('hd2160', '2160p'), q('hd1080', '1080p'), q('hd720', '720p')], true, { quality: 'hd2160', formatId: undefined }],
  ['Premium 在最高檔、偏好開', [PREM, q('hd1080', '1080p'), q('hd720', '720p')], true, { quality: 'hd1080', formatId: '721' }],
  ['Premium 在最高檔、偏好關', [PREM, q('hd1080', '1080p'), q('hd720', '720p')], false, { quality: 'hd1080', formatId: undefined }],
  ['有 4K 時不為了 1080 Premium 降解析度', [q('hd2160', '2160p'), PREM, q('hd1080', '1080p')], true, { quality: 'hd2160', formatId: undefined }],
  ['Premium 不可播放(沒訂閱)時跳過', [{ ...PREM, isPlayable: false }, q('hd1080', '1080p')], true, { quality: 'hd1080', formatId: undefined }],
  ['只靠標籤判斷 Premium', [q('hd1080', '1080p Premium', { formatId: '356' }), q('hd1080', '1080p')], true, { quality: 'hd1080', formatId: '356' }],
  ['忽略 auto', [q('auto', '自動'), q('hd720', '720p')], true, { quality: 'hd720', formatId: undefined }],
  ['清單空', [], true, null],
];
let fail = 0;
for (const [name, data, prem, want] of cases) {
  const got = pick(data, prem);
  try { assert.deepEqual(got && { quality: got.quality, formatId: got.formatId }, want); console.log('PASS', name); }
  catch { fail++; console.log('FAIL', name, JSON.stringify(got)); }
}
console.log(`${cases.length - fail}/${cases.length} passed`);
process.exit(fail ? 1 : 0);
