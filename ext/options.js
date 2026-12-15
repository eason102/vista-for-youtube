(async () => {
  const S = globalThis.YTF_SETTINGS;
  const checks = ["theaterFill", "autoQuality", "preferPremium"];
  const $ = id => document.getElementById(id);
  const status = $("status");
  const api = globalThis.browser ?? globalThis.chrome;
  const t = k => api.i18n.getMessage(k) || k;
  document.documentElement.lang = api.i18n.getUILanguage();
  for (const n of document.querySelectorAll("[data-i18n]")) n.textContent = t(n.dataset.i18n);

  for (const [v, label] of S.QUALITY_CAPS) $("maxQuality").add(new Option(label ?? t("capBest"), String(v)));

  function render(s) {
    for (const id of checks) $(id).checked = !!s[id];
    $("maxQuality").value = String(Number(s.maxQuality) || 0);
    for (const [row, input] of [["premiumRow", "preferPremium"], ["capRow", "maxQuality"]]) {
      $(input).disabled = !s.autoQuality;
      $(row).classList.toggle("disabled", !s.autoQuality);
    }
  }
  async function save(patch) {
    await S.save(patch);
    render(await S.load());
    status.textContent = t("saved");
  }

  render(await S.load());
  for (const id of checks) $(id).addEventListener("change", () => save({ [id]: $(id).checked }));
  $("maxQuality").addEventListener("change", () => save({ maxQuality: Number($("maxQuality").value) }));
})();
