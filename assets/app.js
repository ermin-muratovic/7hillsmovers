/* Shared: config, language switch, header/footer, WhatsApp helper, stepper */
window.SITE = {
  whatsapp: "351913089195",          // WhatsApp number, digits only (country code first)
  phoneDisplay: "+351 913 089 195"
};

(function () {
  const WA_ICON = '<svg class="wa" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.47 14.38c-.3-.15-1.75-.86-2.02-.96-.27-.1-.47-.15-.67.15-.2.3-.77.96-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.25-.46-2.38-1.47-.88-.79-1.47-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.6-.92-2.2-.24-.58-.49-.5-.67-.5h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.7.63.71.23 1.36.2 1.87.12.57-.08 1.75-.72 2-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35zM12.05 21.8h-.01a9.8 9.8 0 0 1-5-1.37l-.36-.21-3.72.98 1-3.63-.24-.37a9.8 9.8 0 0 1-1.5-5.23c0-5.42 4.41-9.83 9.84-9.83 2.63 0 5.1 1.03 6.95 2.88a9.77 9.77 0 0 1 2.88 6.96c0 5.42-4.41 9.83-9.84 9.83zm8.37-18.2A11.76 11.76 0 0 0 12.05.13C5.5.13.17 5.46.17 12c0 2.1.55 4.14 1.59 5.94L.07 24l6.2-1.63a11.82 11.82 0 0 0 5.77 1.47h.01c6.55 0 11.88-5.33 11.88-11.88 0-3.17-1.24-6.16-3.48-8.4z"/></svg>';
  const LOGO = '<img src="assets/logo/logo-96.png" alt="" width="40" height="40">';
  window.WA_ICON = WA_ICON;

  // ---------- language ----------
  let lang = "pt";
  try { lang = localStorage.getItem("7hm-lang") || (navigator.language || "pt").slice(0, 2); } catch (e) {}
  if (!window.I18N[lang]) lang = "pt";

  window.t = function (key, vars) {
    let s = (window.I18N[lang] && window.I18N[lang][key]) || window.I18N.pt[key] || key;
    if (vars) Object.keys(vars).forEach(k => { s = s.replace("{" + k + "}", vars[k]); });
    return s;
  };
  window.getLang = () => lang;

  function applyLang() {
    document.documentElement.lang = lang;
    document.querySelectorAll("[data-i18n]").forEach(el => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll("[data-i18n-ph]").forEach(el => { el.placeholder = t(el.dataset.i18nPh); });
    document.querySelectorAll(".lang button").forEach(b => b.classList.toggle("on", b.dataset.lang === lang));
    document.dispatchEvent(new CustomEvent("langchange"));
  }
  window.setLang = function (l) {
    lang = l;
    try { localStorage.setItem("7hm-lang", l); } catch (e) {}
    applyLang();
  };

  // ---------- WhatsApp ----------
  window.openWhatsApp = function (text) {
    const url = "https://wa.me/" + SITE.whatsapp + "?text=" + encodeURIComponent(text);
    window.open(url, "_blank", "noopener");
  };

  // ---------- header / footer ----------
  function header(active) {
    const link = (href, key, id) => `<a href="${href}" class="${active === id ? "on" : ""}" data-i18n="${key}"></a>`;
    return `<div class="wrap">
      <a class="brand" href="index.html">${LOGO}<span>7 Hills Movers</span></a>
      <nav class="nav" id="nav">
        ${link("index.html", "nav.home", "home")}
        ${link("transporte.html", "nav.transport", "transport")}
        ${link("montagem-moveis-lisboa.html", "nav.assembly", "assembly")}
        ${link("empresas.html", "nav.business", "business")}
        ${link("motoristas.html", "nav.drivers", "drivers")}
        <div class="lang" role="group" aria-label="Language">
          <button type="button" data-lang="pt">PT</button><button type="button" data-lang="en">EN</button>
        </div>
      </nav>
      <button class="menu-btn" type="button" aria-controls="nav" data-i18n="nav.menu"></button>
    </div>`;
  }
  function footer() {
    return `<div class="wrap">
      <div style="display:flex;gap:18px;align-items:center"><img src="assets/logo/logo.png" alt="7 Hills Movers" width="110" height="110" style="width:110px;height:110px"><div><strong style="color:var(--ink);font-family:var(--display)">7 Hills Movers</strong><br><span data-i18n="foot.city"></span>
        <div class="demo-note" data-i18n="foot.demo"></div></div></div>
      <div>WhatsApp: <a href="https://wa.me/${SITE.whatsapp}" target="_blank" rel="noopener">${SITE.phoneDisplay}</a><br>© ${new Date().getFullYear()} 7 Hills Movers</div>
    </div>`;
  }

  document.addEventListener("DOMContentLoaded", () => {
    const top = document.querySelector("header.top");
    if (top) top.innerHTML = header(document.body.dataset.page);
    const foot = document.querySelector("footer");
    if (foot) foot.innerHTML = footer();
    const fab = document.createElement("a");
    fab.className = "fab"; fab.href = "https://wa.me/" + SITE.whatsapp; fab.target = "_blank"; fab.rel = "noopener";
    fab.setAttribute("aria-label", "WhatsApp"); fab.style.color = "#fff"; fab.innerHTML = WA_ICON;
    document.body.appendChild(fab);
    document.querySelectorAll("[data-wa-icon]").forEach(el => el.insertAdjacentHTML("afterbegin", WA_ICON));

    document.addEventListener("click", e => {
      const b = e.target.closest(".lang button");
      if (b) setLang(b.dataset.lang);
      if (e.target.closest(".menu-btn")) document.getElementById("nav").classList.toggle("open");
      const w = e.target.closest("[data-wa-direct]");
      if (w) { e.preventDefault(); openWhatsApp(t("wa.hello")); }
    });
    applyLang();
  });

  // ---------- stepper (multi-step forms) ----------
  window.Stepper = function (form, onReview) {
    const steps = [...form.querySelectorAll(".step")];
    const marks = [...document.querySelectorAll(".steps li")];
    let i = 0;
    function show(n) {
      i = n;
      steps.forEach((s, k) => s.classList.toggle("on", k === i));
      marks.forEach((m, k) => { m.classList.toggle("on", k === i); m.classList.toggle("done", k < i); });
      if (i === steps.length - 1 && onReview) onReview();
      window.scrollTo({ top: form.getBoundingClientRect().top + window.scrollY - 110, behavior: "smooth" });
    }
    function valid(step) {
      let ok = true;
      step.querySelectorAll("[required]").forEach(el => {
        if (el.type === "radio") {
          if (!form.querySelector(`input[name="${el.name}"]:checked`)) ok = false;
        } else if (!el.value.trim()) { ok = false; el.style.borderColor = "#B00020"; }
        else el.style.borderColor = "";
      });
      const msg = step.querySelector(".error-msg");
      if (msg) msg.textContent = ok ? "" : t("common.required");
      return ok;
    }
    form.addEventListener("click", e => {
      if (e.target.closest("[data-next]")) { e.preventDefault(); if (valid(steps[i])) show(Math.min(i + 1, steps.length - 1)); }
      if (e.target.closest("[data-back]")) { e.preventDefault(); show(Math.max(i - 1, 0)); }
    });
    show(0);
    return { show, valid, current: () => steps[i] };
  };

  // read a form field value with label in the current language
  window.val = (form, name) => {
    const els = form.querySelectorAll(`[name="${name}"]`);
    if (!els.length) return "";
    if (els[0].type === "radio") { const c = form.querySelector(`[name="${name}"]:checked`); return c ? c.closest(".choice").querySelector("b").textContent : ""; }
    if (els[0].type === "checkbox") return [...els].filter(e => e.checked).map(e => e.closest("label").textContent.trim()).join(", ");
    return els[0].value.trim();
  };
})();
