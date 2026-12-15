// 主世界腳本:自動切到「不超過上限」的最高畫質(可選優先 Premium 強化位元率)。
// 設定來自 content.js 寫在 <html> 的 data-ytf-quality("premium" | "max" | "off")
// 與 data-ytf-quality-cap(高度數字,0 = 不設限)。
(() => {
  // 若瀏覽器不支援 world:"MAIN",這支會跑在隔離世界(看不到播放器方法),改用 <script src> 注入主世界
  const ext = globalThis.browser?.runtime?.id ? globalThis.browser : globalThis.chrome?.runtime?.id ? globalThis.chrome : null;
  if (ext) {
    if (document.documentElement.dataset.ytfQualityInjected) return;
    document.documentElement.dataset.ytfQualityInjected = "1";
    const s = document.createElement("script");
    s.src = ext.runtime.getURL("quality.js");
    s.onload = () => s.remove();
    (document.head || document.documentElement).appendChild(s);
    return;
  }
  if (window.__ytfQualityLoaded) return;
  window.__ytfQualityLoaded = true;

  const RANK = { highres: 4320, hd2880: 2880, hd2160: 2160, hd1440: 1440, hd1080: 1080, hd720: 720, large: 480, medium: 360, small: 240, tiny: 144 };
  const isPremium = q => !!q.paygatedQualityDetails || /premium/i.test(q.qualityLabel || "");

  // 純函式:從 getAvailableQualityData() 的結果選出目標 { quality, formatId, label }
  // cap:畫質上限(高度,例如 1080);0 或未給 = 不設限。影片所有畫質都高於上限時取最低的那檔。
  function pick(data, preferPremium, cap = 0) {
    const playable = (data || []).filter(q => q.isPlayable !== false && RANK[q.quality]);
    if (!playable.length) return null;
    const under = cap > 0 ? playable.filter(q => RANK[q.quality] <= cap) : playable;
    const top = under.length ? Math.max(...under.map(q => RANK[q.quality])) : Math.min(...playable.map(q => RANK[q.quality]));
    const best = playable.filter(q => RANK[q.quality] === top);
    const prem = preferPremium && best.find(isPremium);
    const chosen = prem || best.find(q => !isPremium(q)) || best[0];
    return { quality: chosen.quality, formatId: prem ? chosen.formatId : undefined, label: chosen.qualityLabel };
  }
  if (globalThis.__YTF_TEST__) { globalThis.__YTF_TEST__.pick = pick; return; }

  const mode = () => document.documentElement.dataset.ytfQuality || "off";
  const cap = () => Number(document.documentElement.dataset.ytfQualityCap) || 0;
  const player = () => document.querySelector("#movie_player");
  let appliedFor = "";   // 每支影片 × 設定只套用一次,之後使用者手動改畫質不會被蓋掉
  let tries = 0, timer;

  function apply() {
    clearTimeout(timer);
    const m = mode();
    const p = player();
    if (m === "off" || !p || typeof p.getAvailableQualityData !== "function") return;
    const vid = (p.getVideoData && p.getVideoData().video_id) || location.href;
    const c = cap();
    const key = vid + "|" + m + "|" + c;
    if (key === appliedFor) return;
    const target = pick(p.getAvailableQualityData(), m === "premium", c);
    if (!target) {                       // 播放器還沒拿到畫質清單,稍後重試
      if (tries++ < 20) timer = setTimeout(apply, 500);
      return;
    }
    tries = 0;
    try {
      p.setPlaybackQualityRange(target.quality, target.quality, target.formatId);
      appliedFor = key;
      document.documentElement.dataset.ytfQualityApplied = target.label || target.quality;
    } catch (e) { /* 播放器 API 改版時不影響其他功能 */ }
  }
  const kick = () => { tries = 0; clearTimeout(timer); timer = setTimeout(apply, 300); };

  window.addEventListener("yt-player-updated", kick, true);
  window.addEventListener("yt-navigate-finish", kick, true);
  document.addEventListener("loadedmetadata", kick, true);   // 影片換源(含直播)時
  new MutationObserver(() => { appliedFor = ""; kick(); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ["data-ytf-quality", "data-ytf-quality-cap"] });
  kick();
})();
