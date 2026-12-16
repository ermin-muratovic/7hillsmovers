/* AI photo quote (demo). Object detection runs in the visitor's browser with
   TensorFlow.js COCO-SSD. Detected objects are mapped to moving items with a
   typical volume and weight, and a price range is calculated. All numbers are
   indicative and easy to tune in CATALOG and PRICING below. */
(function () {
  // volume in m³, weight in kg. coco = COCO-SSD class names that map to this item
  const CATALOG = [
    { id: "sofa",    pt: "Sofá",                 en: "Sofa",               v: 1.2,  w: 60,  coco: ["couch"] },
    { id: "bed",     pt: "Cama de casal",         en: "Double bed",         v: 1.4,  w: 70,  coco: ["bed"] },
    { id: "mattress",pt: "Colchão",               en: "Mattress",           v: 0.5,  w: 25,  coco: [] },
    { id: "table",   pt: "Mesa",                  en: "Table",              v: 0.6,  w: 40,  coco: ["dining table"] },
    { id: "chair",   pt: "Cadeira",               en: "Chair",              v: 0.2,  w: 6,   coco: ["chair", "bench"] },
    { id: "fridge",  pt: "Frigorífico",           en: "Fridge",             v: 0.9,  w: 75,  coco: ["refrigerator"] },
    { id: "washer",  pt: "Máquina de lavar",      en: "Washing machine",    v: 0.4,  w: 70,  coco: [] },
    { id: "oven",    pt: "Fogão / forno",         en: "Cooker / oven",      v: 0.35, w: 40,  coco: ["oven"] },
    { id: "micro",   pt: "Micro-ondas",           en: "Microwave",          v: 0.08, w: 12,  coco: ["microwave"] },
    { id: "tv",      pt: "Televisão",             en: "TV",                 v: 0.2,  w: 15,  coco: ["tv"] },
    { id: "wardrobe",pt: "Roupeiro / armário",    en: "Wardrobe",           v: 1.6,  w: 80,  coco: [] },
    { id: "desk",    pt: "Secretária",            en: "Desk",               v: 0.6,  w: 35,  coco: [] },
    { id: "shelf",   pt: "Estante",               en: "Bookcase",           v: 0.5,  w: 30,  coco: [] },
    { id: "box",     pt: "Caixa",                 en: "Box",                v: 0.08, w: 12,  coco: ["suitcase", "backpack", "handbag"] },
    { id: "plant",   pt: "Planta grande",         en: "Large plant",        v: 0.15, w: 10,  coco: ["potted plant"] },
    { id: "bike",    pt: "Bicicleta",             en: "Bicycle",            v: 0.5,  w: 15,  coco: ["bicycle"] },
    { id: "moto",    pt: "Mota / scooter",        en: "Motorbike / scooter",v: 1.5,  w: 180, coco: ["motorcycle"] },
    { id: "sink",    pt: "Lava-loiça / móvel",    en: "Sink unit",          v: 0.4,  w: 30,  coco: ["sink"] },
    { id: "toilet",  pt: "Sanita",                en: "Toilet",             v: 0.2,  w: 25,  coco: ["toilet"] }
  ];
  const PRICING = {
    van: { m3: 14, kg: 1200 },              // Sprinter Maxi L3H2
    route: { city: { base: 45, m3: 18 }, area: { base: 65, m3: 22 }, long: { base: 110, m3: 55 } },
    help: { none: 0, driver: 15, two: 45 },
    floor: 6,                               // per floor without lift, per started m³
    range: [0.9, 1.15]
  };
  const MIN_SCORE = 0.45;
  const byId = Object.fromEntries(CATALOG.map(c => [c.id, c]));
  const cocoMap = {};
  CATALOG.forEach(c => c.coco.forEach(k => { cocoMap[k] = c.id; }));

  let model = null, loading = null;
  const photos = [];        // {img, canvas, detections}
  let items = {};           // id -> {qty, ai}

  const $ = s => document.querySelector(s);
  const name = id => byId[id][getLang()] || byId[id].pt;

  function loadModel() {
    if (model) return Promise.resolve(model);
    if (loading) return loading;
    if (!window.cocoSsd || !window.tf) return Promise.reject(new Error("no-lib"));
    loading = cocoSsd.load({ base: "lite_mobilenet_v2" }).then(m => (model = m));
    return loading;
  }

  function setStatus(html, err) {
    const s = $("#q-status"); s.innerHTML = html; s.classList.toggle("err", !!err);
  }

  function addFiles(files) {
    [...files].filter(f => f.type.startsWith("image/")).slice(0, 8 - photos.length).forEach(file => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const scale = Math.min(1, 900 / Math.max(img.width, img.height));
        canvas.width = Math.round(img.width * scale); canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        photos.push({ img, canvas, detections: null });
        renderThumbs();
        $("#q-analyze").disabled = false;
      };
      img.src = URL.createObjectURL(file);
    });
  }

  function renderThumbs() {
    const box = $("#q-thumbs"); box.innerHTML = "";
    photos.forEach((p, k) => {
      const d = document.createElement("div"); d.className = "thumb";
      d.appendChild(p.canvas);
      const x = document.createElement("button"); x.type = "button"; x.textContent = "×"; x.setAttribute("aria-label", "remove");
      x.onclick = () => { photos.splice(k, 1); renderThumbs(); $("#q-analyze").disabled = !photos.length; };
      d.appendChild(x); box.appendChild(d);
    });
  }

  function drawBoxes(p) {
    const ctx = p.canvas.getContext("2d");
    ctx.drawImage(p.img, 0, 0, p.canvas.width, p.canvas.height);
    const s = p.canvas.width / p.img.width;
    ctx.lineWidth = Math.max(2, p.canvas.width / 180);
    const fs = Math.round(Math.max(12, p.canvas.width / 30));
    ctx.font = `600 ${fs}px Inter, sans-serif`;
    (p.detections || []).forEach(d => {
      const [x, y, w, h] = d.bbox.map(v => v * s);
      ctx.strokeStyle = "#fff"; ctx.strokeRect(x, y, w, h);
      ctx.strokeStyle = "#000"; ctx.strokeRect(x + ctx.lineWidth, y + ctx.lineWidth, w - 2 * ctx.lineWidth, h - 2 * ctx.lineWidth);
      const label = name(d.item);
      const tw = ctx.measureText(label).width + 12, th = fs + 10;
      ctx.fillStyle = "#000"; ctx.fillRect(x, Math.max(0, y - th), tw, th);
      ctx.fillStyle = "#fff"; ctx.fillText(label, x + 6, Math.max(0, y - th) + th - 7);
    });
  }

  // the model sometimes returns two boxes for one object: keep the best one
  function overlap(a, b) {
    const [ax, ay, aw, ah] = a.bbox, [bx, by, bw, bh] = b.bbox;
    const iw = Math.max(0, Math.min(ax + aw, bx + bw) - Math.max(ax, bx));
    const ih = Math.max(0, Math.min(ay + ah, by + bh) - Math.max(ay, by));
    const inter = iw * ih, small = Math.min(aw * ah, bw * bh);
    return small ? inter / small : 0;
  }
  function dedupe(list) {
    const kept = [];
    list.sort((a, b) => b.score - a.score).forEach(d => {
      if (!kept.some(k => k.item === d.item && overlap(k, d) > 0.5)) kept.push(d);
    });
    return kept;
  }

  async function analyze() {
    if (!photos.length) return;
    $("#q-analyze").disabled = true;
    setStatus('<span class="spinner"></span>' + t("q.loading"));
    try {
      await loadModel();
      setStatus('<span class="spinner"></span>' + t("q.scanning"));
      // reset AI items, keep manual ones
      Object.keys(items).forEach(id => { if (items[id].ai) { items[id].qty -= items[id].ai; items[id].ai = 0; if (items[id].qty <= 0) delete items[id]; } });
      let found = 0;
      for (const p of photos) {
        const preds = await model.detect(p.img, 20, MIN_SCORE);
        p.detections = dedupe(preds.filter(d => cocoMap[d.class]).map(d => ({ ...d, item: cocoMap[d.class] })));
        p.detections.forEach(d => {
          const it = items[d.item] || (items[d.item] = { qty: 0, ai: 0 });
          it.qty++; it.ai++; found++;
        });
        drawBoxes(p);
      }
      setStatus(found ? t("q.found", { n: found }) : t("q.none"), !found);
    } catch (e) {
      console.warn("AI unavailable:", e);
      setStatus(t("q.fail"), true);
    }
    $("#q-analyze").disabled = false;
    $("#q-items-wrap").hidden = false;
    render();
  }

  function calc() {
    let v = 0, w = 0;
    Object.entries(items).forEach(([id, it]) => { v += byId[id].v * it.qty; w += byId[id].w * it.qty; });
    const route = $("#q-route").value, help = $("#q-help").value, floors = +$("#q-floors").value || 0;
    const r = PRICING.route[route];
    let price = r.base + v * r.m3 + PRICING.help[help] + floors * PRICING.floor * Math.max(1, Math.ceil(v));
    const round5 = n => Math.round(n / 5) * 5;
    return { v, w, lo: round5(price * PRICING.range[0]), hi: round5(price * PRICING.range[1]),
      fill: Math.min(100, Math.round(Math.max(v / PRICING.van.m3, w / PRICING.van.kg) * 100)) };
  }

  function render() {
    const list = $("#q-items"); list.innerHTML = "";
    Object.entries(items).forEach(([id, it]) => {
      const row = document.createElement("div"); row.className = "item";
      row.innerHTML = `<span class="name">${name(id)}${it.ai ? '<span class="ai">' + t("q.ai") + '</span>' : ""}</span>
        <span class="qty"><button type="button" data-d="-1" aria-label="-">−</button><span>${it.qty}</span><button type="button" data-d="1" aria-label="+">+</button></span>`;
      row.querySelectorAll("button").forEach(b => b.onclick = () => {
        it.qty += +b.dataset.d; if (it.qty <= 0) delete items[id]; else if (it.ai > it.qty) it.ai = it.qty; render();
      });
      list.appendChild(row);
    });
    // add-item select
    const sel = $("#q-add");
    sel.innerHTML = `<option value="">${t("q.add")}</option>` + CATALOG.map(c => `<option value="${c.id}">${name(c.id)}</option>`).join("");
    // result
    const res = $("#q-result");
    if (!Object.keys(items).length) { res.hidden = true; $("#q-empty").hidden = false; return; }
    $("#q-empty").hidden = true; res.hidden = false;
    const c = calc();
    $("#q-price").textContent = `€${c.lo} – €${c.hi}`;
    $("#q-meta").innerHTML = `<span>${t("q.volume", { v: c.v.toFixed(1) })}</span><span>${t("q.weight", { w: Math.round(c.w) })}</span><span>${t("q.fill", { p: c.fill })}</span>`;
    $("#q-bar").style.width = Math.max(4, c.fill) + "%";
  }

  function book() {
    const c = calc();
    const lines = [t("q.wa.intro"), ""];
    lines.push(t("q.wa.items") + ":");
    Object.entries(items).forEach(([id, it]) => lines.push(`- ${it.qty}× ${name(id)}`));
    lines.push("");
    lines.push(`${t("q.wa.route")}: ${$("#q-route").selectedOptions[0].text}`);
    lines.push(`${t("q.wa.help")}: ${$("#q-help").selectedOptions[0].text}`);
    lines.push(`${t("q.wa.floors")}: ${$("#q-floors").value || 0}`);
    lines.push(`${t("q.wa.est")}: €${c.lo}–€${c.hi} (~${c.v.toFixed(1)} m³, ~${Math.round(c.w)} kg)`);
    if (photos.length) { lines.push(""); lines.push(t("q.wa.photos", { n: photos.length })); }
    openWhatsApp(lines.join("\n"));
  }

  document.addEventListener("DOMContentLoaded", () => {
    if (!$("#quote")) return;
    const drop = $("#q-drop"), input = $("#q-file");
    drop.addEventListener("click", () => input.click());
    drop.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); input.click(); } });
    input.addEventListener("change", () => { addFiles(input.files); input.value = ""; });
    ["dragenter", "dragover"].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add("over"); }));
    ["dragleave", "drop"].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove("over"); }));
    drop.addEventListener("drop", e => addFiles(e.dataTransfer.files));
    $("#q-analyze").addEventListener("click", analyze);
    $("#q-addbtn").addEventListener("click", () => {
      const id = $("#q-add").value; if (!id) return;
      (items[id] || (items[id] = { qty: 0, ai: 0 })).qty++;
      $("#q-items-wrap").hidden = false; render();
    });
    ["#q-route", "#q-help", "#q-floors"].forEach(s => $(s).addEventListener("input", render));
    $("#q-book").addEventListener("click", book);
    $("#q-manual").addEventListener("click", e => { e.preventDefault(); $("#q-items-wrap").hidden = false; render(); });
    document.addEventListener("langchange", () => { render(); photos.forEach(p => p.detections && drawBoxes(p)); });
    render();
    // warm up the model in the background so the first analysis is quicker
    setTimeout(() => loadModel().catch(() => {}), 1500);
  });

  window.__quote = { CATALOG, PRICING, items, calc };
})();
