// Connect: the line engine (port of deutschacademy src/lib/verbinden/linien.js). Two lists of
// cards and an SVG layer over them; the student draws a line from a card to a card on the other
// side. Pointer Events only (mouse, touch and pen in one path), no canvas and no library.
//
//   const brett = mountBrett(host, set, { t, sage, onChange, lang });
//   brett.linien()                   [{ l, r }]
//   brett.setzeLinien([...])         replace all lines (a saved state)
//   brett.markiere(checkPaareErgebnis)   right lines turn green and lock, wrong ones turn red
//   brett.markiereOffen({ links, rechts })  light the cards that still need a line
//   brett.zeigeLoesung(fehlend)      draw the missing lines in a neutral colour, then lock
//   brett.sperre(true)               no more editing
//   brett.neu(set)                   a new round on the same board
//   brett.destroy()
//
// Ways to connect, all ending in the same `verbinde(l, r)`:
//   - DRAG from a card (touch: from its dot, so the page can still scroll beside the dots)
//     to a card on the other side; the line follows the finger as a soft curve and snaps to the
//     card under it; let go anywhere else and it disappears.
//   - TAP, then TAP: first card is marked, the second connects (small phones, motor difficulties).
//   - KEYBOARD: Tab to a card, Enter marks it, arrow keys move to the other side, Enter
//     connects, Escape lets go, Delete takes the card's line away.
//
// A card has at most one line. A connected card dragged again gets a new line (the old one goes);
// tapping a line or its ✕ takes it away. Lines are stored as card ids and drawn from the dots'
// positions, so they are redrawn whenever the layout moves (resize, rotation, zoom, fonts, the
// mobile address bar). `data-layout` is "spalten" (two columns, phones and most cases) or
// "reihen" (two rows, wide screens with a few short cards, like cut-outs on a table).
// Card text is course language: `lang` (the course code) goes on every card.
import { setMarked } from "@icanspeak/learn/markedText.js";

const SVGNS = "http://www.w3.org/2000/svg";
const SCHWELLE = 7; // px of movement before a press becomes a drag
const DEMO_KEY = "isk-vb-demo"; // how often this browser has seen the intro demo
const DEMO_MAX = 3; // it plays on the first three visits only

/* ------------------------------------------------------------- geometry ---- */

/** "reihen" only on a wide board with few, short cards; the real layout is checked again after
 *  rendering (the rows must not wrap). */
export function layoutWahl({ breite, anzahl, laengsterText }) {
  return breite >= 720 && anzahl <= 7 && laengsterText <= 22 ? "reihen" : "spalten";
}

/** A soft S-curve from a to b. `achse` "x": the tangents leave sideways (columns);
 *  "y": they leave up/down (rows). Control offset: about 45 % of the span, at least 36 px. */
export function kurvenPfad(a, b, achse = "x") {
  const d = achse === "x" ? b.x - a.x : b.y - a.y;
  const sign = d < 0 ? -1 : 1;
  const off = Math.max(36, Math.abs(d) * 0.45) * sign;
  const c1 = achse === "x" ? { x: a.x + off, y: a.y } : { x: a.x, y: a.y + off };
  const c2 = achse === "x" ? { x: b.x - off, y: b.y } : { x: b.x, y: b.y - off };
  const f = (n) => Math.round(n * 10) / 10;
  return `M${f(a.x)},${f(a.y)} C${f(c1.x)},${f(c1.y)} ${f(c2.x)},${f(c2.y)} ${f(b.x)},${f(b.y)}`;
}

/** The middle of the curve (the handles are symmetric, so it is the middle of the two ends). */
export const mitte = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

/* ----------------------------------------------------------------- board ---- */

const el = (tag, cls, attrs) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  for (const [k, v] of Object.entries(attrs ?? {})) e.setAttribute(k, v);
  return e;
};
const sv = (tag, cls, attrs) => {
  const e = document.createElementNS(SVGNS, tag);
  if (cls) e.setAttribute("class", cls);
  for (const [k, v] of Object.entries(attrs ?? {})) e.setAttribute(k, v);
  return e;
};
const fill = (s, vars) => (vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : s);

export function mountBrett(host, startSet, opts = {}) {
  const t = opts.t ?? ((_k, en, vars) => fill(en, vars));
  const sage = opts.sage ?? (() => {});
  let set = startSet;
  /** left id → right id */
  let linien = new Map();
  /** left id → "ok" | "falsch" | "loesung" */
  let status = new Map();
  let gesperrt = false;
  let auswahl = null; // { id }
  let ziehen = null; // { von, pointerId, x0, y0, bewegt, ziel }
  let layout = "spalten";
  let rafId = 0;
  let klickWeg = false;
  const karten = new Map(); // id → { btn, punkt, seite, card }

  host.textContent = "";
  host.classList.add("vb-brett");
  const svg = sv("svg", "vb-svg", { "aria-hidden": "true", focusable: "false" });
  const gLinien = sv("g", "vb-linien");
  const gVorschau = sv("g", "vb-vorschau");
  const gDemo = sv("g", "vb-demo-g");
  svg.append(gLinien, gVorschau, gDemo);
  const listeL = el("ul", "vb-liste vb-liste--l", { role: "list", "data-seite": "l" });
  const listeR = el("ul", "vb-liste vb-liste--r", { role: "list", "data-seite": "r" });
  host.append(listeL, listeR, svg);

  /* ------------------------------------------------------------ render ---- */
  function baueKarten() {
    karten.clear();
    listeL.textContent = "";
    listeR.textContent = "";
    for (const [seite, cards] of [["l", set.links], ["r", set.rechts]]) {
      for (const c of cards) {
        const li = el("li", "vb-zelle");
        const btn = el("button", "vb-karte", { type: "button", "data-id": c.id, "data-seite": seite, "aria-pressed": "false" });
        const inhalt = el("span", "vb-inhalt", { dir: "ltr", ...(opts.lang ? { lang: opts.lang } : {}) });
        const w = el("span", "vb-text");
        setMarked(w, c.text);
        inhalt.append(w);
        const punkt = el("span", "vb-punkt", { "aria-hidden": "true" });
        punkt.append(el("i"));
        btn.append(inhalt, punkt);
        li.append(btn);
        (seite === "l" ? listeL : listeR).append(li);
        karten.set(c.id, { btn, punkt, seite, card: c });
      }
    }
  }

  const kartenText = (id) => (karten.get(id)?.card.text ?? "").replace(/<\/?u>/g, "");

  function beschrifte() {
    const nachRechts = new Map();
    for (const [l, r] of linien) (nachRechts.get(r) ?? nachRechts.set(r, []).get(r)).push(l);
    for (const [id, k] of karten) {
      const mit = k.seite === "l" ? (linien.has(id) ? [kartenText(linien.get(id))] : []) : (nachRechts.get(id) ?? []).map(kartenText);
      let label = kartenText(id);
      if (mit.length) label += `. ${t("vb.live.mit", "Connected to {karte}", { karte: mit.join(", ") })}`;
      const st = k.seite === "l" ? status.get(id) : null;
      if (st === "ok") label += `. ${t("vb.live.richtig", "Right")}`;
      if (st === "falsch") label += `. ${t("vb.live.falsch", "Wrong")}`;
      k.btn.setAttribute("aria-label", label);
      k.btn.setAttribute("aria-pressed", auswahl?.id === id ? "true" : "false");
      k.btn.classList.toggle("is-gewaehlt", auswahl?.id === id);
      k.btn.classList.toggle("is-verbunden", k.seite === "l" ? linien.has(id) : nachRechts.has(id));
      k.btn.classList.toggle("is-ok", k.seite === "l" ? st === "ok" : (nachRechts.get(id) ?? []).some((l) => status.get(l) === "ok"));
      k.btn.classList.toggle("is-falsch", k.seite === "l" && st === "falsch");
    }
  }

  /* ------------------------------------------------------------ layout ---- */
  function layoutBestimmen() {
    const texte = [...set.links, ...set.rechts].map((c) => c.text.replace(/<\/?u>/g, ""));
    const wahl = layoutWahl({
      breite: host.clientWidth,
      anzahl: Math.max(set.links.length, set.rechts.length),
      laengsterText: Math.max(0, ...texte.map((s) => s.length)),
    });
    host.dataset.layout = wahl;
    if (wahl === "reihen") {
      // the rows must not wrap: every card of a row sits at the same height
      const flach = (liste) => new Set([...liste.children].map((li) => Math.round(li.getBoundingClientRect().top))).size <= 1;
      if (!flach(listeL) || !flach(listeR)) host.dataset.layout = "spalten";
    }
    layout = host.dataset.layout;
  }

  /* ------------------------------------------------------------- lines ---- */
  const rel = (r0, rect) => ({ x: rect.left - r0.left + rect.width / 2, y: rect.top - r0.top + rect.height / 2 });
  const punktPos = (id) => {
    const k = karten.get(id);
    if (!k) return null;
    return rel(host.getBoundingClientRect(), k.punkt.getBoundingClientRect());
  };
  const achse = () => (layout === "reihen" ? "y" : "x");

  function zeichne() {
    rafId = 0;
    gLinien.textContent = "";
    for (const [l, r] of linien) {
      const a = punktPos(l);
      const b = punktPos(r);
      if (!a || !b) continue;
      const st = status.get(l) ?? "";
      const g = sv("g", `vb-linie${st ? ` is-${st}` : ""}`, { "data-l": l, "data-r": r });
      const d = kurvenPfad(a, b, achse());
      const hit = sv("path", "vb-hit", { d });
      const sicht = sv("path", "vb-sicht", { d });
      g.append(hit, sicht);
      const m = mitte(a, b);
      const zeichen = st === "ok" ? "✓" : st === "falsch" ? "✗" : st === "loesung" ? "" : "✕";
      if (zeichen) {
        const marke = sv("g", "vb-marke", { transform: `translate(${m.x.toFixed(1)} ${m.y.toFixed(1)})` });
        marke.append(sv("circle", "", { r: "11" }));
        const tx = sv("text", "", { "text-anchor": "middle", "dominant-baseline": "central" });
        tx.textContent = zeichen;
        marke.append(tx);
        g.append(marke);
      }
      if (!status.has(l) && !gesperrt) {
        g.classList.add("is-edit");
        g.setAttribute("tabindex", "-1");
        const weg = (e) => {
          e.stopPropagation();
          entferne(l);
        };
        hit.addEventListener("click", weg);
        g.querySelector(".vb-marke")?.addEventListener("click", weg);
      }
      gLinien.append(g);
    }
  }
  const planeZeichnen = () => {
    if (!rafId) rafId = requestAnimationFrame(zeichne);
  };
  const neuLayout = () => {
    demoStopp();
    layoutBestimmen();
    planeZeichnen();
  };

  /* ------------------------------------------------------------ editing ---- */
  const aenderung = () => {
    demoStopp();
    beschrifte();
    zeichne();
    opts.onChange?.(liste());
  };
  const liste = () => [...linien].map(([l, r]) => ({ l, r }));
  const seiteVon = (id) => karten.get(id)?.seite;

  function schuettel(id) {
    const b = karten.get(id)?.btn;
    if (!b) return;
    b.classList.remove("is-nein");
    void b.offsetWidth;
    b.classList.add("is-nein");
  }

  /** Connects a left and a right card. Returns false when the board refuses (locked cards). */
  function verbinde(a, b) {
    const [l, r] = seiteVon(a) === "l" ? [a, b] : [b, a];
    if (seiteVon(l) !== "l" || seiteVon(r) !== "r" || gesperrt) return false;
    if (status.get(l) === "ok" || status.get(l) === "loesung") {
      schuettel(l);
      return false;
    }
    if (!set.mehrfach) {
      for (const [l2, r2] of linien) {
        if (r2 !== r || l2 === l) continue;
        if (status.get(l2) === "ok") {
          schuettel(r);
          return false; // that right card already belongs to a right line
        }
        linien.delete(l2);
        status.delete(l2);
      }
    }
    linien.set(l, r);
    status.delete(l);
    auswahl = null;
    sage(t("vb.live.verbunden", "{a} connected to {b}.", { a: kartenText(l), b: kartenText(r) }));
    aenderung();
    return true;
  }

  function entferne(l) {
    if (gesperrt || !linien.has(l) || status.get(l) === "ok" || status.get(l) === "loesung") return;
    linien.delete(l);
    status.delete(l);
    sage(t("vb.live.entfernt", "Line from {a} removed.", { a: kartenText(l) }));
    aenderung();
  }

  /* -------------------------------------------------------------- drag ---- */
  const imKasten = (k, x, y, pad) => {
    const r = k.btn.getBoundingClientRect();
    return x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad;
  };
  function zielUnter(von, x, y) {
    const andere = seiteVon(von) === "l" ? "r" : "l";
    let best = null;
    let bestD = Infinity;
    for (const [id, k] of karten) {
      if (k.seite !== andere || !imKasten(k, x, y, 10)) continue;
      const r = k.btn.getBoundingClientRect();
      const d = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2));
      if (d < bestD) {
        best = id;
        bestD = d;
      }
    }
    return best;
  }

  function zeichneVorschau(x, y) {
    const r0 = host.getBoundingClientRect();
    const a = punktPos(ziehen.von);
    const ende = ziehen.ziel ? punktPos(ziehen.ziel) : { x: x - r0.left, y: y - r0.top };
    gVorschau.textContent = "";
    const [p, q] = seiteVon(ziehen.von) === "l" ? [a, ende] : [ende, a];
    gVorschau.append(sv("path", `vb-sicht vb-zieh${ziehen.ziel ? " is-ziel" : ""}`, { d: kurvenPfad(p, q, achse()) }));
  }

  function ziehEnde(abbruch) {
    if (!ziehen) return;
    const z = ziehen;
    ziehen = null;
    gVorschau.textContent = "";
    host.classList.remove("is-ziehen");
    for (const k of karten.values()) k.btn.classList.remove("is-ziel", "is-quelle");
    try {
      z.btn.releasePointerCapture(z.pointerId);
    } catch {}
    if (z.bewegt) {
      klickWeg = true;
      setTimeout(() => (klickWeg = false), 0);
      if (!abbruch && z.ziel) verbinde(z.von, z.ziel);
    }
  }

  function onDown(e) {
    if (gesperrt || e.button > 0) return;
    const btn = e.target.closest?.(".vb-karte");
    if (!btn || !host.contains(btn)) return;
    const von = btn.dataset.id;
    const amPunkt = !!e.target.closest(".vb-punkt");
    // touch: only the dot starts a drag, so a swipe over the card body still scrolls the page
    if (e.pointerType === "touch" && !amPunkt) return;
    if (status.get(von) === "ok" || status.get(von) === "loesung") return;
    ziehen = { von, btn, pointerId: e.pointerId, x0: e.clientX, y0: e.clientY, bewegt: false, ziel: null };
    try {
      btn.setPointerCapture(e.pointerId);
    } catch {}
  }
  function onMove(e) {
    if (!ziehen || e.pointerId !== ziehen.pointerId) return;
    if (!ziehen.bewegt) {
      if (Math.hypot(e.clientX - ziehen.x0, e.clientY - ziehen.y0) < SCHWELLE) return;
      ziehen.bewegt = true;
      host.classList.add("is-ziehen");
      karten.get(ziehen.von)?.btn.classList.add("is-quelle");
      auswahl = null;
      beschrifte();
    }
    e.preventDefault();
    const ziel = zielUnter(ziehen.von, e.clientX, e.clientY);
    if (ziel !== ziehen.ziel) {
      if (ziehen.ziel) karten.get(ziehen.ziel)?.btn.classList.remove("is-ziel");
      ziehen.ziel = ziel;
      if (ziel) karten.get(ziel)?.btn.classList.add("is-ziel");
    }
    zeichneVorschau(e.clientX, e.clientY);
  }
  const onUp = (e) => ziehen && e.pointerId === ziehen.pointerId && ziehEnde(false);
  const onCancel = (e) => ziehen && e.pointerId === ziehen.pointerId && ziehEnde(true);

  /* --------------------------------------------------------- tap, keys ---- */
  function onClick(e) {
    const btn = e.target.closest?.(".vb-karte");
    if (!btn || !host.contains(btn) || klickWeg || gesperrt) return;
    const id = btn.dataset.id;
    if (status.get(id) === "ok" || status.get(id) === "loesung") return;
    waehle(id);
  }

  function waehle(id) {
    if (auswahl && auswahl.id === id) {
      auswahl = null;
      beschrifte();
      return;
    }
    if (auswahl && seiteVon(auswahl.id) !== seiteVon(id)) {
      verbinde(auswahl.id, id);
      return;
    }
    auswahl = { id };
    beschrifte();
    sage(t("vb.live.gewaehlt", "{karte} selected. Now choose a card on the other side.", { karte: kartenText(id) }));
  }

  /** Arrow keys: along the list, or across to the other list (which way is "across" depends on
   *  the layout and, in RTL, on which side the lists stand). */
  function bewege(id, taste) {
    const k = karten.get(id);
    const eigene = [...karten.values()].filter((x) => x.seite === k.seite);
    const andere = [...karten.values()].filter((x) => x.seite !== k.seite);
    const i = eigene.indexOf(k);
    const mid = (liste) => {
      const r = liste[0].btn.getBoundingClientRect();
      const r2 = liste[liste.length - 1].btn.getBoundingClientRect();
      return { x: (r.left + r2.right) / 2, y: (r.top + r2.bottom) / 2 };
    };
    const kr = k.btn.getBoundingClientRect();
    const me = { x: kr.left + kr.width / 2, y: kr.top + kr.height / 2 };
    const du = andere.length ? mid(andere) : me;
    let ziel = null;
    if (layout === "reihen") {
      const quer = du.y > me.y ? "ArrowDown" : "ArrowUp";
      const rtl = getComputedStyle(host).direction === "rtl";
      const vor = rtl ? "ArrowLeft" : "ArrowRight";
      if (taste === quer) ziel = andere[Math.min(i, andere.length - 1)];
      else if (taste === vor) ziel = eigene[i + 1];
      else if (taste === (rtl ? "ArrowRight" : "ArrowLeft")) ziel = eigene[i - 1];
    } else {
      const quer = du.x > me.x ? "ArrowRight" : "ArrowLeft";
      if (taste === quer) ziel = andere[Math.min(i, andere.length - 1)];
      else if (taste === "ArrowDown") ziel = eigene[i + 1];
      else if (taste === "ArrowUp") ziel = eigene[i - 1];
    }
    ziel?.btn.focus();
  }

  function onKey(e) {
    const btn = e.target.closest?.(".vb-karte");
    if (!btn) return;
    const id = btn.dataset.id;
    if (e.key.startsWith("Arrow")) {
      e.preventDefault();
      bewege(id, e.key);
    } else if (e.key === "Escape" && auswahl) {
      auswahl = null;
      beschrifte();
    } else if ((e.key === "Delete" || e.key === "Backspace") && !gesperrt) {
      e.preventDefault();
      const l = seiteVon(id) === "l" ? id : [...linien].find(([, r]) => r === id)?.[0];
      if (l) entferne(l);
    }
  }

  host.addEventListener("pointerdown", onDown);
  host.addEventListener("pointermove", onMove);
  host.addEventListener("pointerup", onUp);
  host.addEventListener("pointercancel", onCancel);
  host.addEventListener("lostpointercapture", onCancel);
  host.addEventListener("click", onClick);
  host.addEventListener("keydown", onKey);
  host.addEventListener("dragstart", (e) => e.preventDefault());

  const ro = typeof ResizeObserver === "function" ? new ResizeObserver(neuLayout) : null;
  ro?.observe(host);
  window.addEventListener("resize", neuLayout);
  window.addEventListener("orientationchange", neuLayout);
  window.visualViewport?.addEventListener("resize", planeZeichnen);
  window.addEventListener("scroll", planeZeichnen, { passive: true, capture: true });
  document.fonts?.ready?.then(neuLayout).catch(() => {});

  /* ------------------------------------------------------- intro demo ---- */
  // Once, when the board is first (mostly) in view: one real pair draws itself, turns green
  // ("this is what right looks like"), fades away. It lives in its own SVG group, never touches
  // `linien`/`status`, so nothing is solved, counted or tracked. Any touch of the board, a
  // change of layout or a new round cancels it at once. Not with reduced motion; after three
  // visits (localStorage, optional) not at all; once per board and per page view.
  let demoZeit = [];
  let demoAktiv = false;
  let demoVorbei = false;
  let demoWarte = 0;
  let demoIo = null;
  function demoStopp() {
    if (demoVorbei) clearTimeout(demoWarte);
    if (!demoAktiv && !demoZeit.length) return;
    demoZeit.forEach(clearTimeout);
    demoZeit = [];
    demoAktiv = false;
    gDemo.textContent = "";
    for (const k of karten.values()) k.punkt.firstElementChild?.classList.remove("vb-demo-puls");
  }
  const demoNachher = (ms, fn) => demoZeit.push(setTimeout(fn, ms));
  const demoErlaubt = () => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
    try {
      return Number(localStorage.getItem(DEMO_KEY) || 0) < DEMO_MAX;
    } catch {
      return true;
    }
  };
  function demoSpiele() {
    if (demoVorbei || demoAktiv || gesperrt || linien.size || ziehen || auswahl) return;
    const vh = window.innerHeight;
    const sichtbar = (id) => {
      const r = karten.get(id)?.punkt.getBoundingClientRect();
      return !!r && r.top > 60 && r.bottom < vh - 20;
    };
    const paar = (set.paare ?? []).find((x) => sichtbar(x.l) && sichtbar(x.r));
    if (!paar) return;
    const a = punktPos(paar.l);
    const b = punktPos(paar.r);
    if (!a || !b) return;
    demoVorbei = true;
    try {
      localStorage.setItem(DEMO_KEY, String(Number(localStorage.getItem(DEMO_KEY) || 0) + 1));
    } catch {}
    demoAktiv = true;
    const pfad = sv("path", "vb-demo", { d: kurvenPfad(a, b, achse()) });
    gDemo.append(pfad);
    const len = pfad.getTotalLength();
    pfad.style.strokeDasharray = String(len);
    pfad.style.strokeDashoffset = String(len);
    pfad.getBoundingClientRect(); // commit the start state before the transition
    pfad.style.transition = "stroke-dashoffset .7s cubic-bezier(.45,.05,.3,1)";
    pfad.style.strokeDashoffset = "0";
    demoNachher(720, () => {
      pfad.style.strokeDasharray = "none";
      pfad.classList.add("is-richtig");
      for (const id of [paar.l, paar.r]) karten.get(id)?.punkt.firstElementChild?.classList.add("vb-demo-puls");
    });
    demoNachher(1900, () => pfad.classList.add("is-weg"));
    demoNachher(2450, demoStopp);
  }
  if (typeof IntersectionObserver === "function" && demoErlaubt() && !opts.ohneDemo) {
    demoIo = new IntersectionObserver(
      (eintraege) => {
        const e = eintraege[eintraege.length - 1];
        const vh = window.innerHeight;
        const genug = e.isIntersecting && (e.intersectionRatio >= 0.6 || e.intersectionRect.height >= vh * 0.6);
        clearTimeout(demoWarte);
        if (genug && !demoVorbei && !demoAktiv) {
          // let the round's entrance animation settle, then look again
          demoWarte = setTimeout(() => {
            if (!demoVorbei && host.getBoundingClientRect().height && host.offsetParent !== null) {
              const r = host.getBoundingClientRect();
              if (Math.min(r.bottom, vh) - Math.max(r.top, 0) >= Math.min(r.height * 0.6, vh * 0.6)) demoSpiele();
            }
          }, 450);
        }
      },
      { threshold: [0, 0.3, 0.6, 0.8, 1] },
    );
    demoIo.observe(host);
    // the learner touches the board: the demo is over, and does not come back
    for (const ev of ["pointerdown", "keydown", "touchstart"]) host.addEventListener(ev, () => { demoStopp(); demoVorbei = true; }, { capture: true, passive: true });
  }

  baueKarten();
  layoutBestimmen();
  beschrifte();
  zeichne();

  /* --------------------------------------------------------------- API ---- */
  return {
    linien: liste,
    set: () => set,
    setzeLinien(arr) {
      linien = new Map();
      status = new Map();
      for (const x of arr ?? []) if (seiteVon(x.l) === "l" && seiteVon(x.r) === "r") linien.set(x.l, x.r);
      aenderung();
    },
    markiere(erg) {
      status = new Map();
      for (const x of erg.linien) status.set(x.l, x.ok ? "ok" : "falsch");
      auswahl = null;
      aenderung();
    },
    markiereOffen(offen) {
      for (const [id, k] of karten) k.btn.classList.toggle("is-offen", offen.links.includes(id) || offen.rechts.includes(id));
    },
    loescheOffenMarken() {
      for (const k of karten.values()) k.btn.classList.remove("is-offen");
    },
    zeigeLoesung(fehlend) {
      for (const x of fehlend) {
        linien.set(x.l, x.r);
        status.set(x.l, "loesung");
      }
      gesperrt = true;
      auswahl = null;
      aenderung();
    },
    sperre(an) {
      gesperrt = !!an;
      planeZeichnen();
      aenderung();
    },
    neu(naechstesSet) {
      demoStopp();
      set = naechstesSet;
      linien = new Map();
      status = new Map();
      auswahl = null;
      gesperrt = false;
      ziehen = null;
      baueKarten();
      layoutBestimmen();
      beschrifte();
      zeichne();
      opts.onChange?.([]);
    },
    redraw: neuLayout,
    fokus() {
      karten.values().next().value?.btn.focus();
    },
    destroy() {
      demoStopp();
      demoIo?.disconnect();
      ro?.disconnect();
      window.removeEventListener("resize", neuLayout);
      window.removeEventListener("orientationchange", neuLayout);
      window.visualViewport?.removeEventListener("resize", planeZeichnen);
      window.removeEventListener("scroll", planeZeichnen, { capture: true });
      host.textContent = "";
    },
  };
}
