(() => {
  // 所有依賴 YouTube DOM 的選擇器集中在這裡
  const SEL = {
    app: "ytd-app",
    watch: "ytd-watch-flexy",
    masthead: "#masthead-container",
  };
  const WATCH_ATTRS = ["theater", "fullscreen", "live-chat-present-and-expanded", "fixed-panels"];
  const root = document.documentElement;
  let lastKey = "";

  function update() {
    const w = document.querySelector(SEL.watch);
    const theater = location.pathname === "/watch" && !!w &&
      w.hasAttribute("theater") && !w.hasAttribute("fullscreen");
    root.classList.toggle("ytf-theater", theater);
    root.classList.toggle("ytf-scrolled", theater && window.scrollY > 0);
    const m = document.querySelector(SEL.masthead);
    if (m && m.offsetHeight) root.style.setProperty("--ytf-masthead-h", m.offsetHeight + "px");

    // 版面狀態真的變了才通知播放器重算尺寸(避免 resize → update → resize 迴圈)
    const key = [theater, w && w.hasAttribute("live-chat-present-and-expanded"), innerWidth, innerHeight].join("|");
    if (theater && key !== lastKey) requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
    lastKey = key;
  }

  let timer;
  const sched = () => { clearTimeout(timer); timer = setTimeout(update, 60); };

  function observe() {
    new MutationObserver(sched).observe(document.querySelector(SEL.app) || document.body, {
      subtree: true, attributes: true, attributeFilter: WATCH_ATTRS,
    });
  }

  window.addEventListener("yt-navigate-finish", sched);
  // 只有實際視窗尺寸改變才會讓 key 不同,自己發的 resize 不會再觸發重算
  window.addEventListener("resize", sched);
  window.addEventListener("scroll", () => {
    root.classList.toggle("ytf-scrolled", root.classList.contains("ytf-theater") && window.scrollY > 0);
  }, { passive: true });

  if (document.querySelector(SEL.app)) observe();
  else document.addEventListener("DOMContentLoaded", observe);
  update();
})();
