// Connect: the grammar topic picker (port of deutschacademy src/lib/verbinden/themenWahl.js). A button that shows the current grammar topic and opens a panel
// with the topics of the chosen level (grouped when the topics carry a `gruppe`) with their
// icons. Replaces the native <select>, whose open list was one long flat OS dropdown.
//   const wahl = mountThemenWahl(box, { t });
//   wahl.setze({ themen, niveau, aktuell, alleBild, onWahl })   re-draw; aktuell "" = all topics
// A search field on top filters by name, subtitle and group (umlaut and accent insensitive).
// Keyboard: Enter/Space/ArrowDown on the button opens; in the search field ArrowDown goes to the
// results, Enter picks the first hit; arrows, Home/End move, Enter picks, Esc clears the search
// or closes (focus back on the button), Tab closes. Opens and closes with a short fade/slide.
// Phones (<= 640px): a bottom sheet (search not focused on open, so no keyboard pops up).

const fill = (s, vars) => (vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : s);
const el = (tag, cls, attrs) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  for (const [k, v] of Object.entries(attrs ?? {})) e.setAttribute(k, v);
  return e;
};
const bild = (src) => {
  const s = el("span", "vb-pick-ico", { "aria-hidden": "true" });
  if (src) s.append(el("img", "", { src, alt: "", width: "24", height: "24", loading: "lazy" }));
  return s;
};
/** Lower case, accents off, ß to ss: "Pretérito" finds "preterito". */
const falte = (x) => String(x ?? "").toLowerCase().replace(/ß/g, "ss").normalize("NFD").replace(/[̀-ͯ]/g, "");
const AUS_MS = 170; // closing animation (keep in step with verbinden-wahl.css)
let zaehler = 0;

export function mountThemenWahl(box, opts = {}) {
  const t = opts.t ?? ((_k, en, vars) => fill(en, vars));
  const id = `vb-pick-${++zaehler}`;
  box.textContent = "";
  const btn = el("button", "vb-pick-btn", { type: "button", "aria-haspopup": "listbox", "aria-expanded": "false", "aria-controls": `${id}-panel` });
  const panel = el("div", "vb-pick-panel", { id: `${id}-panel`, role: "group", "aria-label": t("vb.thema", "Grammar topic"), hidden: "" });
  const dim = el("div", "vb-pick-dim", { hidden: "" });
  const liste = el("div", "vb-pick-liste", { role: "listbox", "aria-label": t("vb.thema", "Grammar topic") });
  const suche = el("input", "vb-pick-suche", { type: "search", autocomplete: "off", spellcheck: "false", "aria-label": t("vb.thema.suche", "Search topics"), placeholder: t("vb.thema.suche", "Search topics") });
  box.append(btn, dim, panel);

  let st = { themen: [], niveau: "", aktuell: "", alleBild: "", onWahl: () => {} };
  let offen = false;
  let zuTimer = 0;
  let nr = 0;
  const ohneBewegung = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  const titelVon = (x) => x.name.split(":")[0].trim();
  const subVon = (x) => (x.name.includes(":") ? x.name.slice(x.name.indexOf(":") + 1).trim() : "");
  const optionen = () => [...liste.querySelectorAll('[role="option"]')];
  const alleTitel = () => t("vb.thema.alle", "All topics of this level");
  const alleSub = () => t("vb.thema.alleSub", "{n} topics mixed", { n: st.themen.length });

  function zeichneBtn() {
    btn.textContent = "";
    const x = st.themen.find((y) => y.id === st.aktuell);
    const txt = el("span", "vb-pick-txt");
    const a = el("strong", "", { dir: "auto" });
    const b = el("small", "", { dir: "auto" });
    a.textContent = x ? titelVon(x) : alleTitel();
    b.textContent = x ? subVon(x) || x.niveau : alleSub();
    txt.append(a, b);
    btn.append(bild(x ? x.bild : st.alleBild), txt, el("span", "vb-pick-pfeil", { "aria-hidden": "true" }));
  }

  function option(x, ist) {
    const o = el("button", `vb-pick-opt${x ? "" : " vb-pick-opt--alle"}`, { type: "button", role: "option", tabindex: "-1", "aria-selected": String(ist), "data-id": x ? x.id : "" });
    const txt = el("span", "vb-pick-txt");
    const a = el("strong", "", { dir: "auto" });
    a.textContent = x ? titelVon(x) : alleTitel();
    txt.append(a);
    const sub = x ? subVon(x) : alleSub();
    if (sub) {
      const b = el("small", "", { dir: "auto" });
      b.textContent = sub;
      txt.append(b);
    }
    o.append(bild(x ? x.bild : st.alleBild), txt);
    if (ist) o.append(el("span", "vb-pick-haken", { "aria-hidden": "true" }));
    o.style.setProperty("--i", String(Math.min(nr++, 9)));
    o.addEventListener("click", () => waehle(x ? x.id : ""));
    return o;
  }

  // head: title + close (phones only, by CSS) and the search field; list below it scrolls
  const kopf = el("div", "vb-pick-kopf");
  const kopfTitel = el("strong");
  kopfTitel.textContent = t("vb.thema", "Grammar topic");
  const zu = el("button", "vb-pick-zu", { type: "button", "aria-label": t("vb.thema.zu", "Close") });
  zu.textContent = "✕";
  zu.addEventListener("click", () => schliesse(true));
  kopf.append(kopfTitel, zu);
  const sw = el("div", "vb-pick-sw");
  sw.append(suche);
  const head = el("div", "vb-pick-head");
  head.append(kopf, sw);
  panel.append(head, liste);

  function zeichneListe() {
    liste.textContent = "";
    nr = 0;
    const q = falte(suche.value).trim();
    if (!q) liste.append(option(null, st.aktuell === ""));
    const gruppen = new Map();
    for (const x of st.themen) {
      if (q && !falte(`${x.name} ${x.gruppe || ""}`).includes(q)) continue;
      const g = x.gruppe || "";
      if (!gruppen.has(g)) gruppen.set(g, []);
      gruppen.get(g).push(x);
    }
    const ordnung = [...gruppen.keys()].sort((a, b) => (a === "" ? 1 : b === "" ? -1 : 0));
    // the icanspeak courses hand in topics without groups: then the list has no group heads
    const ohneKoepfe = ordnung.length === 1 && ordnung[0] === "";
    for (const g of ordnung) {
      const name = g || t("vb.thema.weitere", "More topics");
      const sec = el("div", "vb-pick-gruppe", { role: "group", "aria-label": name });
      const h = el("p", "vb-pick-gkopf", { "aria-hidden": "true" });
      h.textContent = name;
      if (!ohneKoepfe) sec.append(h);
      for (const x of gruppen.get(g)) sec.append(option(x, x.id === st.aktuell));
      liste.append(sec);
    }
    if (!gruppen.size) {
      const leer = el("p", "vb-pick-leer", { role: "status" });
      leer.textContent = t("vb.thema.leer", "No topic found");
      liste.append(leer);
    }
  }

  function waehle(v) {
    schliesse(true);
    if (v !== st.aktuell) st.onWahl(v);
  }

  const aussen = (e) => {
    if (!box.contains(e.target) || e.target === dim) schliesse(false);
  };
  function oeffne() {
    if (offen) return;
    clearTimeout(zuTimer);
    offen = true;
    suche.value = "";
    zeichneListe();
    panel.hidden = false;
    dim.hidden = false;
    void panel.offsetWidth; // commit the closed state first, so the transition runs
    box.classList.add("is-offen", "is-neu");
    setTimeout(() => box.classList.remove("is-neu"), 700);
    btn.setAttribute("aria-expanded", "true");
    document.documentElement.classList.add("vb-pick-sperre");
    const cur = optionen().find((o) => o.getAttribute("aria-selected") === "true") ?? optionen()[0];
    cur?.scrollIntoView({ block: "center" });
    const handy = matchMedia("(max-width: 640px)").matches || matchMedia("(pointer: coarse)").matches;
    (handy ? cur : suche)?.focus({ preventScroll: true });
    document.addEventListener("pointerdown", aussen, true);
  }
  function schliesse(fokus) {
    if (!offen) return;
    offen = false;
    box.classList.remove("is-offen");
    btn.setAttribute("aria-expanded", "false");
    document.documentElement.classList.remove("vb-pick-sperre");
    document.removeEventListener("pointerdown", aussen, true);
    const fertig = () => {
      if (offen) return;
      panel.hidden = true;
      dim.hidden = true;
    };
    if (ohneBewegung()) fertig();
    else zuTimer = setTimeout(fertig, AUS_MS + 30);
    if (fokus) btn.focus();
  }

  btn.addEventListener("click", () => (offen ? schliesse(true) : oeffne()));
  btn.addEventListener("keydown", (e) => {
    if (!offen && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      e.preventDefault();
      oeffne();
    }
  });
  dim.addEventListener("click", () => schliesse(true));
  suche.addEventListener("input", zeichneListe);
  panel.addEventListener("keydown", (e) => {
    const os = optionen();
    const i = os.indexOf(document.activeElement);
    const imFeld = document.activeElement === suche;
    const geh = (n) => {
      e.preventDefault();
      os[n]?.focus();
    };
    if (e.key === "Escape") {
      e.preventDefault();
      if (imFeld && suche.value) {
        suche.value = "";
        zeichneListe();
      } else schliesse(true);
    } else if (e.key === "Tab") schliesse(false);
    else if (imFeld && e.key === "Enter") {
      e.preventDefault();
      if (suche.value.trim()) os[0]?.click();
    } else if (imFeld && e.key === "ArrowDown") geh(0);
    else if (e.key === "ArrowDown") geh(Math.min(i + 1, os.length - 1));
    else if (e.key === "ArrowUp") {
      if (i <= 0) {
        e.preventDefault();
        suche.focus();
      } else geh(i - 1);
    } else if (!imFeld && e.key === "Home") geh(0);
    else if (!imFeld && e.key === "End") geh(os.length - 1);
  });

  return {
    setze(neu) {
      st = { ...st, ...neu };
      schliesse(false);
      zeichneBtn();
    },
    destroy() {
      schliesse(false);
      box.textContent = "";
    },
  };
}
