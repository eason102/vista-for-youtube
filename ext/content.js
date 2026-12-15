(() => {
  // 所有依賴 YouTube DOM 的選擇器集中在這裡
  const SEL = {
    watch: "ytd-watch-flexy",
    masthead: "#masthead-container",
  };
  // 只監看 ytd-watch-flexy 本身的這幾個屬性(不監看整個子樹,
  // 否則 YouTube 每秒大量的屬性變動都要經過觀察者比對)
  const WATCH_ATTRS = ["theater", "fullscreen", "live-chat-present-and-expanded", "fixed-panels"];
  const root = document.documentElement;
  let observed = null;
  let mastheadH = "";
  let lastKey = "";

  const mo = new MutationObserver(() => sched());

  function attach() {
    const w = document.querySelector(SEL.watch);
    if (w === observed) return;
    mo.disconnect();
    observed = w;
    if (w) mo.observe(w, { attributes: true, attributeFilter: WATCH_ATTRS });
  }

  // class 只在狀態真的改變時才寫,避免無謂的整頁樣式失效
  function setClass(name, want) {
    if (root.classList.contains(name) !== want) root.classList.toggle(name, want);
  }

  // 設定:由 settings.js 讀取;畫質設定交給主世界的 quality.js(透過 <html data-ytf-quality>)
  let settings = { ...globalThis.YTF_SETTINGS.DEFAULTS };
  function applySettings(s) {
    settings = s;
    root.dataset.ytfQuality = !s.autoQuality ? "off" : s.preferPremium ? "premium" : "max";
    root.dataset.ytfQualityCap = String(Number(s.maxQuality) || 0);
    sched();
  }
  globalThis.YTF_SETTINGS.load().then(applySettings);
  globalThis.YTF_SETTINGS.onChange(applySettings);

  function update() {
    attach();
    const w = observed;
    const theater = settings.theaterFill && location.pathname === "/watch" && !!w &&
      w.hasAttribute("theater") && !w.hasAttribute("fullscreen");
    setClass("ytf-theater", theater);
    setClass("ytf-scrolled", theater && window.scrollY > 0);
    // 劇院/聊天室狀態切換時通知播放器重算一次尺寸(YouTube 不會因我們改 CSS 高度自己重算)
    const key = theater + "|" + (!!w && w.hasAttribute("live-chat-present-and-expanded"));
    if (key !== lastKey && (theater || lastKey)) requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
    lastKey = key;
    if (theater) {
      const m = document.querySelector(SEL.masthead);
      const h = m && m.offsetHeight ? m.offsetHeight + "px" : "";
      if (h && h !== mastheadH) { mastheadH = h; root.style.setProperty("--ytf-masthead-h", h); }
    }
  }

  let timer;
  function sched() { clearTimeout(timer); timer = setTimeout(update, 60); }

  // SPA 換頁時 ytd-watch-flexy 可能才出現或被換掉
  window.addEventListener("yt-navigate-finish", sched);
  document.addEventListener("yt-page-data-updated", sched);

  // 捲動:每幀最多處理一次
  let ticking = false;
  window.addEventListener("scroll", () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      setClass("ytf-scrolled", root.classList.contains("ytf-theater") && window.scrollY > 0);
    });
  }, { passive: true });

  update();
})();
