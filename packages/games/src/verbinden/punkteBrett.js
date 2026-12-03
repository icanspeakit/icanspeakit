// Connect the dots: the board (port of deutschacademy src/lib/verbinden/punkteBrett.js). Dots
// with words on a square SVG; tap (or, with mouse and pen, drag from dot to dot, or press Enter
// on a focused dot) the words in the right order. A right step draws the line along the
// picture's outline and ticks softly; a wrong one shakes the dot and, only after the second
// miss on the same step, names the word that comes next. After the last word the outline
// closes, the picture fills with colour and its word appears (`bildWort(id)`, course language;
// upstream also played the lexicon's audio, which the icanspeak courses don't have for these
// pictures). Pure parts and the layout pass: punkte.js.
import { BILDER, bildVon, layoutFuer, segment, istRichtig, waehleBild } from "./punkte.js";

const SVGNS = "http://www.w3.org/2000/svg";
const sv = (tag, cls, attrs) => {
  const e = document.createElementNS(SVGNS, tag);
  if (cls) e.setAttribute("class", cls);
  for (const [k, v] of Object.entries(attrs ?? {})) e.setAttribute(k, v);
  return e;
};
const fill = (s, vars) => (vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : s);
const MAX_BREITE = 640;

let audioCtx = null;
/** A soft tick; silent where Web Audio is missing or blocked. */
function tick() {
  try {
    audioCtx ??= new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = "sine";
    o.frequency.value = 880;
    g.gain.setValueAtTime(0.0001, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.06, audioCtx.currentTime + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.12);
    o.connect(g).connect(audioCtx.destination);
    o.start();
    o.stop(audioCtx.currentTime + 0.13);
  } catch {}
}

/**
 * @param host  the board's element
 * @param set   an art "punkte" set
 * @param opts  { t, sage, onFertig({ wort, fehler, richtigErst }), bildWort(id), lang, schritt (the hint line element) }
 */
export function mountPunkte(host, set, opts = {}) {
  const t = opts.t ?? ((_k, en, vars) => fill(en, vars));
  const sage = opts.sage ?? (() => {});
  const bildWort = opts.bildWort ?? (() => "");
  const schrittZeile = (s) => {
    if (opts.schritt) opts.schritt.textContent = s;
  };
  const k = set.folge.length;
  const bild0 = bildVon(set.bild) ?? waehleBild(k, set.id);
  let n = 0; // dots connected so far
  let fehlerSchritt = 0;
  let fehlerGesamt = 0;
  let richtigErst = 0;
  let fertig = false;
  let lay = null;
  let drag = null;

  host.textContent = "";
  host.classList.add("vb-punkte");
  const svg = sv("svg", "vb-pt-svg", { role: "group", "aria-label": set.titel || "" });
  if (opts.lang) svg.setAttribute("lang", opts.lang);
  host.append(svg);
  const wort = document.createElement("div");
  wort.className = "vb-pt-wort";
  if (opts.lang) wort.lang = opts.lang;
  wort.hidden = true;
  host.append(wort);

  const breiteJetzt = () => Math.max(240, Math.min(MAX_BREITE, Math.floor(host.clientWidth || 360)));

  function zeichne() {
    lay = layoutFuer(set, BILDER, breiteJetzt(), bild0);
    svg.textContent = "";
    if (!lay) return;
    const { bild, idx, dots, boxes, schrift, masse: m } = lay;
    svg.setAttribute("viewBox", `0 0 ${m.breite} ${m.hoehe}`);
    svg.setAttribute("width", String(m.breite));
    svg.setAttribute("height", String(m.hoehe));
    const px = (p) => [m.rand + p[0] * m.scale, m.oy + p[1] * m.scale];
    const flaeche = sv("polygon", "vb-pt-bild", { points: bild.punkte.map((p) => px(p).map((v) => v.toFixed(1)).join(",")).join(" ") });
    flaeche.style.display = fertig ? "" : "none";
    svg.append(flaeche);
    // the lines of the steps made so far (+ the closing one when finished)
    const schritte = fertig ? k : Math.max(0, n - 1);
    for (let i = 0; i < schritte; i++) {
      const pts = segment(bild, idx, i).map(px);
      svg.append(sv("polyline", "vb-pt-linie", { points: pts.map((p) => p.map((v) => v.toFixed(1)).join(",")).join(" ") }));
    }
    const vorschau = sv("polyline", "vb-pt-linie vb-zieh", { points: "" });
    vorschau.style.display = "none";
    svg.append(vorschau);
    lay.vorschau = vorschau;
    // a thin leader from a dot to its label when the label had to move away
    dots.forEach((d, i) => {
      const b = boxes[i];
      const nx = Math.max(b.x, Math.min(d.x, b.x + b.w));
      const ny = Math.max(b.y, Math.min(d.y, b.y + b.h));
      if (Math.hypot(nx - d.x, ny - d.y) > 20) svg.append(sv("line", "vb-pt-leit", { x1: d.x.toFixed(1), y1: d.y.toFixed(1), x2: nx.toFixed(1), y2: ny.toFixed(1) }));
    });
    dots.forEach((d, i) => {
      const g = sv("g", `vb-pt${i < n || fertig ? " is-fertig" : ""}`, { tabindex: "0", role: "button", "aria-label": set.folge[i], "data-i": String(i) });
      g.append(sv("circle", "vb-pt-hit", { cx: d.x.toFixed(1), cy: d.y.toFixed(1), r: "22" }));
      g.append(sv("circle", "vb-pt-dot", { cx: d.x.toFixed(1), cy: d.y.toFixed(1), r: "8" }));
      const tx = sv("text", "", { x: boxes[i].ankerX.toFixed(1), y: (boxes[i].y + boxes[i].h * 0.74).toFixed(1), "text-anchor": "middle", "font-size": String(schrift) });
      tx.textContent = set.folge[i];
      g.append(tx);
      g.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          versuche(i);
        }
      });
      svg.append(g);
    });
    if (fehlerSchritt >= 2 && !fertig) markiereNaechsten();
  }

  /* ------------------------------------------------------------ moves ---- */
  const dotEl = (i) => svg.querySelector(`.vb-pt[data-i="${i}"]`);
  function markiereNaechsten() {
    svg.querySelectorAll(".vb-pt.is-naechster").forEach((e) => e.classList.remove("is-naechster"));
    dotEl(n)?.classList.add("is-naechster");
  }

  function versuche(i) {
    if (fertig) return;
    if (istRichtig(set.folge, n, i)) {
      if (fehlerSchritt === 0) richtigErst++;
      fehlerSchritt = 0;
      n++;
      schrittZeile("");
      tick();
      sage(t("vb.punkte.richtig", "{wort}: right.", { wort: set.folge[i] }));
      if (n === k) {
        fertig = true;
        zeichne();
        abschluss();
        return;
      }
      zeichne();
      return;
    }
    if (i < n) return; // a dot that is already connected: nothing happens
    fehlerSchritt++;
    fehlerGesamt++;
    const g = dotEl(i);
    if (g) {
      g.classList.remove("is-nein");
      void g.getBoundingClientRect();
      g.classList.add("is-nein");
    }
    if (fehlerSchritt >= 2) {
      markiereNaechsten();
      const s = t("vb.punkte.hinweis", "Next: {wort}", { wort: set.folge[n] });
      sage(s);
      schrittZeile(s);
    } else {
      const s = t("vb.punkte.nein", "That's not the next word. Try again.");
      sage(s);
      schrittZeile(s);
    }
  }

  function abschluss() {
    const bild = lay?.bild ?? bild0;
    const w = bildWort(bild.id);
    schrittZeile("");
    wort.hidden = !w;
    wort.textContent = w;
    sage(t("vb.punkte.fertig", "Done: {wort}", { wort: w }));
    opts.onFertig?.({ wort: w, fehler: fehlerGesamt, richtigErst });
  }

  /* ----------------------------------------------------------- pointer ---- */
  function aufBrett(e) {
    const r = svg.getBoundingClientRect();
    const sx = (lay?.masse.breite ?? r.width) / r.width;
    return { x: (e.clientX - r.left) * sx, y: (e.clientY - r.top) * sx };
  }
  /** The dot under a point: a label box first, else the nearest dot within 24 px. */
  function dotBei(p) {
    if (!lay) return null;
    for (let i = 0; i < lay.boxes.length; i++) {
      const b = lay.boxes[i];
      if (p.x >= b.x - 6 && p.x <= b.x + b.w + 6 && p.y >= b.y - 6 && p.y <= b.y + b.h + 6) return i;
    }
    let best = null;
    let bd = 24;
    lay.dots.forEach((d, i) => {
      const dd = Math.hypot(d.x - p.x, d.y - p.y);
      if (dd < bd) {
        bd = dd;
        best = i;
      }
    });
    return best;
  }

  function onDown(e) {
    if (fertig || e.button > 0) return;
    const p = aufBrett(e);
    drag = { id: e.pointerId, p0: p, von: dotBei(p), typ: e.pointerType, bewegt: false };
  }
  function onMove(e) {
    if (!drag || e.pointerId !== drag.id || drag.typ === "touch" || drag.von == null) return;
    const p = aufBrett(e);
    if (!drag.bewegt && Math.hypot(p.x - drag.p0.x, p.y - drag.p0.y) < 8) return;
    drag.bewegt = true;
    const v = lay.vorschau;
    const d = lay.dots[drag.von];
    v.setAttribute("points", `${d.x},${d.y} ${p.x},${p.y}`);
    v.style.display = "";
    try {
      svg.setPointerCapture(e.pointerId);
    } catch {}
  }
  function onUp(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    if (lay?.vorschau) lay.vorschau.style.display = "none";
    const p = aufBrett(e);
    const ziel = dotBei(p);
    if (d.bewegt && d.von != null && ziel != null && ziel !== d.von) {
      // a drag from dot to dot: from the end of the line (or from the first dot to start)
      if (n === 0 && d.von === 0) versuche(0);
      versuche(ziel);
    } else if (!d.bewegt && ziel != null) versuche(ziel);
  }
  svg.addEventListener("pointerdown", onDown);
  svg.addEventListener("pointermove", onMove);
  svg.addEventListener("pointerup", onUp);
  svg.addEventListener("pointercancel", () => {
    drag = null;
    if (lay?.vorschau) lay.vorschau.style.display = "none";
  });

  const ro = typeof ResizeObserver === "function" ? new ResizeObserver(() => zeichne()) : null;
  ro?.observe(host);
  document.fonts?.ready?.then(zeichne).catch(() => {});
  zeichne();

  return {
    destroy() {
      ro?.disconnect();
      host.textContent = "";
      host.classList.remove("vb-punkte");
    },
  };
}
