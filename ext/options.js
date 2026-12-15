(async () => {
  const S = globalThis.YTF_SETTINGS;
  const ids = Object.keys(S.DEFAULTS);
  const el = Object.fromEntries(ids.map(id => [id, document.getElementById(id)]));
  const status = document.getElementById("status");

  function render(s) {
    for (const id of ids) el[id].checked = !!s[id];
    el.preferPremium.disabled = !s.autoQuality;
    document.getElementById("premiumRow").classList.toggle("disabled", !s.autoQuality);
  }

  render(await S.load());
  for (const id of ids) {
    el[id].addEventListener("change", async () => {
      await S.save({ [id]: el[id].checked });
      render(await S.load());
      status.textContent = "已儲存,YouTube 分頁即時套用";
    });
  }
})();
