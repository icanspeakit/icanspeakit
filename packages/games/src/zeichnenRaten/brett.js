// Draw and guess: the shared drawing board (port of deutschacademy src/lib/zeichnenRaten/brett.js).
// One module that both draws (input from the drawer's finger or mouse) and replays (strokes that
// come in from the channel). The board is a fixed 4:3 area of 1000 × 750 units, so every screen
// shows the same picture; the canvas only scales it. The pen look comes from perfect-freehand:
// only thinned points travel over the channel, every screen computes the outline itself.
// No text, no shapes, no image upload: the drawer can only make strokes.
import { getStroke } from "perfect-freehand";
import {
  BOARD_H, BOARD_W, BATCH_POINTS, SEND_MS, MIN_DIST, leeresBild, leeren, makeId, rueckgaengig, strichAnwenden, strichEntfernen, thin,
} from "./protocol.js";

/** Four pen colours (navy page ink, blue, red, green; drawing colours, not the logo) and two widths in board units. */
export const FARBEN = ["#172a6e", "#2563eb", "#dc2626", "#16a34a"];
/** UI keys and English names of the colours (aria labels). */
export const FARBEN_NAMEN = [["zr.color.0", "Navy"], ["zr.color.1", "Blue"], ["zr.color.2", "Red"], ["zr.color.3", "Green"]];
export const BREITEN = [10, 24];

const strichId = () => "s" + makeId().replace(/[^A-Za-z0-9]/g, "").slice(0, 10);

export function outline(points, size) {
  const pairs = [];
  for (let i = 0; i + 1 < points.length; i += 2) pairs.push([points[i], points[i + 1]]);
  return getStroke(pairs, { size, thinning: 0.45, smoothing: 0.6, streamline: 0.45, simulatePressure: true, last: true });
}

export function fillOutline(ctx, pts) {
  if (!pts.length) return;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[(i + 1) % pts.length];
    ctx.quadraticCurveTo(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
  }
  ctx.closePath();
  ctx.fill();
}

/** Distance from a point to a stroke (its polyline), in board units. */
export function abstandZuStrich(p, x, y) {
  if (p.length < 2) return Infinity;
  if (p.length === 2) return Math.hypot(x - p[0], y - p[1]);
  let best = Infinity;
  for (let i = 0; i + 3 < p.length; i += 2) {
    const ax = p[i], ay = p[i + 1], bx = p[i + 2], by = p[i + 3];
    const dx = bx - ax, dy = by - ay;
    const len2 = dx * dx + dy * dy;
    const t = len2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len2)) : 0;
    best = Math.min(best, Math.hypot(x - (ax + t * dx), y - (ay + t * dy)));
  }
  return best;
}

/**
 * createBrett({ canvas, zeichnen: boolean, senden(event, payload) })
 *  - receiving: `strich(m)`, `weg(id)`, `undo()`, `leeren()`, `setBild(bild)`, `bild`;
 *  - drawing (only if zeichnen): tools `farbe`, `breite`, `werkzeug` ("stift" | "radierer"),
 *    `rueckgaengig()`, `alleLoeschen()`; each change goes out through `senden`.
 */
export function createBrett({ canvas, zeichnen = false, senden = () => {}, onChange = () => {} }) {
  const ctx = canvas.getContext("2d");
  let bild = leeresBild();
  let farbe = 0, breite = 0, werkzeug = "stift";
  let dpr = 1, scale = 1;
  let raf = 0;
  let aktiv = null; // { id, last: [x,y]|null, batch: [], timer }
  canvas.style.touchAction = "none";

  function groesse() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(3, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(r.width));
    const h = Math.round(w * BOARD_H / BOARD_W);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.height = h + "px";
    scale = w / BOARD_W;
    redraw();
  }
  function paint() {
    raf = 0;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
    for (const s of bild.striche) {
      ctx.fillStyle = FARBEN[s.f] ?? FARBEN[0];
      if (s.p.length === 2) { // a dot
        ctx.beginPath();
        ctx.arc(s.p[0], s.p[1], BREITEN[s.w] / 2, 0, Math.PI * 2);
        ctx.fill();
      } else fillOutline(ctx, outline(s.p, BREITEN[s.w] ?? BREITEN[0]));
    }
  }
  function redraw() { if (!raf) raf = requestAnimationFrame(paint); }

  const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(groesse) : null;
  ro?.observe(canvas);
  addEventListener("orientationchange", groesse);

  // ── Receiving ──────────────────────────────────────────────────────────────────────────
  const api = {
    get bild() { return bild; },
    setBild(b) { bild = b; redraw(); onChange(bild); },
    strich(m) { if (strichAnwenden(bild, m)) { redraw(); onChange(bild); } },
    weg(id) { if (strichEntfernen(bild, id)) { redraw(); onChange(bild); } },
    undo() { if (rueckgaengig(bild)) { redraw(); onChange(bild); } },
    leeren() { if (leeren(bild)) { redraw(); onChange(bild); } },
    redraw: groesse,
    destroy() { ro?.disconnect(); removeEventListener("orientationchange", groesse); cancelAnimationFrame(raf); },
    set farbe(i) { farbe = i; }, get farbe() { return farbe; },
    set breite(i) { breite = i; }, get breite() { return breite; },
    set werkzeug(w) { werkzeug = w; canvas.dataset.tool = w; }, get werkzeug() { return werkzeug; },
    /** Own actions: apply here and send. */
    rueckgaengig() { if (!zeichnen || !bild.striche.length) return false; rueckgaengig(bild); senden("undo", {}); redraw(); onChange(bild); return true; },
    alleLoeschen() { if (!zeichnen || !bild.striche.length) return false; leeren(bild); senden("leeren", {}); redraw(); onChange(bild); return true; },
  };

  // ── Drawing ────────────────────────────────────────────────────────────────────────────
  if (zeichnen) {
    const toBoard = (e) => {
      const r = canvas.getBoundingClientRect();
      return [Math.max(0, Math.min(BOARD_W, ((e.clientX - r.left) / r.width) * BOARD_W)), Math.max(0, Math.min(BOARD_H, ((e.clientY - r.top) / r.height) * BOARD_H))];
    };
    const flush = (ende) => {
      if (!aktiv) return;
      clearTimeout(aktiv.timer);
      aktiv.timer = 0;
      while (aktiv.batch.length || ende) {
        const p = aktiv.batch.splice(0, BATCH_POINTS);
        const last = !aktiv.batch.length;
        senden("striche", { s: aktiv.id, f: farbe, w: breite, p, e: ende && last });
        if (last) break;
      }
    };
    const radieren = (x, y) => {
      let treffer = null, best = 22;
      for (const s of bild.striche) {
        const d = abstandZuStrich(s.p, x, y) - (BREITEN[s.w] ?? 7) / 2;
        if (d < best) { best = d; treffer = s.s; }
      }
      if (treffer && strichEntfernen(bild, treffer)) { senden("weg", { s: treffer }); redraw(); onChange(bild); }
    };
    canvas.addEventListener("pointerdown", (e) => {
      if (aktiv || (e.pointerType === "mouse" && e.button !== 0)) return;
      e.preventDefault();
      try { canvas.setPointerCapture(e.pointerId); } catch {}
      const [x, y] = toBoard(e);
      if (werkzeug === "radierer") { aktiv = { radierer: true, pid: e.pointerId }; radieren(x, y); return; }
      const id = strichId();
      aktiv = { id, pid: e.pointerId, last: [Math.round(x), Math.round(y)], batch: [Math.round(x), Math.round(y)], timer: 0 };
      strichAnwenden(bild, { s: id, f: farbe, w: breite, p: [Math.round(x), Math.round(y)], e: false });
      redraw();
      aktiv.timer = setTimeout(() => flush(false), SEND_MS);
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!aktiv || e.pointerId !== aktiv.pid) return;
      e.preventDefault();
      // coalesced events give the points between frames (a fast stroke stays round)
      const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
      for (const ev of evs.length ? evs : [e]) {
        const [x, y] = toBoard(ev);
        if (aktiv.radierer) { radieren(x, y); continue; }
        const neu = thin([Math.round(x), Math.round(y)], aktiv.last, MIN_DIST);
        if (!neu.length) continue;
        aktiv.last = [neu[0], neu[1]];
        aktiv.batch.push(...neu);
        strichAnwenden(bild, { s: aktiv.id, f: farbe, w: breite, p: neu, e: false });
      }
      redraw();
      if (!aktiv.radierer && !aktiv.timer) aktiv.timer = setTimeout(() => flush(false), SEND_MS);
    });
    const ende = (e) => {
      if (!aktiv || e.pointerId !== aktiv.pid) return;
      if (!aktiv.radierer) {
        const st = bild.striche.find((x) => x.s === aktiv.id);
        if (st) st.e = true;
        flush(true);
        onChange(bild);
      }
      aktiv = null;
    };
    canvas.addEventListener("pointerup", ende);
    canvas.addEventListener("pointercancel", ende);
    // no page scroll, pull-to-refresh or context menu while drawing
    canvas.addEventListener("touchstart", (e) => e.preventDefault(), { passive: false });
    canvas.addEventListener("touchmove", (e) => e.preventDefault(), { passive: false });
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  groesse();
  return api;
}
