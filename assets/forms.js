/* One-page forms (Business, Drivers): validate, then open WhatsApp with a filled-in message */
window.simpleForm = function (id, titleKey) {
  const f = document.getElementById(id);
  f.addEventListener("submit", e => {
    e.preventDefault();
    let ok = true;
    f.querySelectorAll("[required]").forEach(el => {
      const empty = !el.value.trim();
      el.style.borderColor = empty ? "#B00020" : "";
      if (empty) ok = false;
    });
    const err = f.querySelector(".error-msg");
    err.textContent = ok ? "" : t("common.required");
    if (!ok) { f.querySelector('[style*="B00020"]').focus(); return; }

    const L = [`*${t(titleKey)} · 7 Hills Movers*`];
    // walk the form in order: text fields, choice groups and flags
    f.querySelectorAll("[data-label], [data-group], [data-flag]").forEach(el => {
      if (el.dataset.group) {
        const picked = [...el.querySelectorAll("input:checked")].map(i => i.closest(".choice").querySelector("b").textContent);
        if (picked.length) L.push(`${t(el.dataset.group).replace(/\?$/, "")}: ${picked.join(", ")}`);
      } else if (el.dataset.flag) {
        L.push(`${t(el.dataset.flag)}: ${el.checked ? t("common.yes") : t("common.no")}`);
      } else if (el.value.trim()) {
        L.push(`${t(el.dataset.label).replace(/ \(.*\)$/, "").replace(/\?$/, "")}: ${el.value.trim()}`);
      }
    });
    openWhatsApp(L.join("\n"));
  });
};
