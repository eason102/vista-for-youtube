// 設定的唯一定義:預設值與讀寫。content script 與設定頁共用。
globalThis.YTF_SETTINGS = (() => {
  const api = globalThis.browser ?? globalThis.chrome;
  const DEFAULTS = {
    theaterFill: true,     // 劇院模式滿版
    autoQuality: true,     // 開影片自動切最高畫質
    preferPremium: true,   // 有 Premium 強化位元率時優先使用
    maxQuality: 0,         // 畫質上限(高度);0 = 最高可用
  };
  const QUALITY_CAPS = [
    [0, null], [4320, "4320p (8K)"], [2160, "2160p (4K)"], [1440, "1440p (2K)"],
    [1080, "1080p"], [720, "720p"], [480, "480p"], [360, "360p"],
  ];
  const load = async () => ({ ...DEFAULTS, ...(await api.storage.local.get(DEFAULTS)) });
  const save = patch => api.storage.local.set(patch);
  const onChange = cb => api.storage.onChanged.addListener((changes, area) => {
    if (area === "local") load().then(cb);
  });
  return { DEFAULTS, QUALITY_CAPS, load, save, onChange };
})();
