// Draw and guess, free mode (port of deutschacademy src/lib/zeichnenRaten/leinwand.js): the
// teacher draws on the projector, no phones, an endless canvas. Same pens as the shared board
// (brett.js: perfect-freehand, four colours, two widths), but nothing goes over the network, so
// there is no 4:3 frame and no stroke limit: draw anywhere, move the view, zoom in and out.
//
// Moving the view: the hand tool, the middle mouse button, holding Space, two fingers, or the
// scroll wheel / trackpad. Zoom: Ctrl + wheel or a trackpad pinch (at the pointer), two-finger
// pinch, the + / − buttons, keys + − 0. Nothing is stored (in memory only, as the page says).
//
// API like brett.js where the toolbar uses it (farbe, breite, werkzeug, rueckgaengig,
// alleLoeschen) plus zoomen(f), ansichtZurueck(), allesZeigen(), zoom, onAnsicht(fn).
import { FARBEN, BREITEN, outline, fillOutline } from "./brett.js";

const ZOOM_MIN = 0.1, ZOOM_MAX = 8;
const r1 = (v) => Math.round(v * 10) / 10;

function abstand(p, x, y) {
  if (p.length === 2) return Math.hypot(x - p[0], y - p[1]);
  let best = Infinity;
  for (let i = 0; i + 3 < p.length; i += 2) {
    const ax = p[i], ay = p[i + 1], dx = p[i + 2] - ax, dy = p[i + 3] - ay;
    const l2 = dx * dx + dy * dy;
    const t = l2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0;
    best = Math.min(best, Math.hypot(x - (ax + t * dx), y - (ay + t * dy)));
  }
  return best;
}

export function createLeinwand({ canvas }) {
  const ctx = canvas.getContext("2d");
  let striche = []; // { f, w, p: [x, y, …] } in world units
  let farbe = 0, breite = 0, werkzeug = "stift";
  // The view: world point (vx, vy) sits at the top left, z = screen pixels per world unit.
  let vx = 0, vy = 0, z = 1;
  let dpr = 1, w = 1, h = 1, raf = 0;
  let leertaste = false;
  const hoerer = new Set();
  canvas.style.touchAction = "none";
  canvas.tabIndex = 0;

  const zuWelt = (sx, sy) => [vx + sx / z, vy + sy / z];
  const lokal = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };

  function groesse() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(3, window.devicePixelRatio || 1);
    w = Math.max(1, Math.round(r.width));
    h = Math.max(1, Math.round(r.height));
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    male();
  }
  const neu = () => { if (!raf) raf = requestAnimationFrame(male); };
  function male() {
    raf = 0;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    // Dots every 50 world units (coarser when zoomed out), so a move of the view is visible.
    let schritt = 50;
    while (schritt * z < 18) schritt *= 2;
    while (schritt * z > 90) schritt /= 2;
    ctx.fillStyle = "rgba(86, 97, 115, .28)";
    const r = Math.max(1, Math.min(1.8, z));
    for (let gx = Math.floor(vx / schritt) * schritt; gx < vx + w / z; gx += schritt) {
      for (let gy = Math.floor(vy / schritt) * schritt; gy < vy + h / z; gy += schritt) {
        ctx.fillRect((gx - vx) * z - r / 2, (gy - vy) * z - r / 2, r, r);
      }
    }
    ctx.setTransform(dpr * z, 0, 0, dpr * z, -vx * z * dpr, -vy * z * dpr);
    for (const s of striche) {
      ctx.fillStyle = FARBEN[s.f] ?? FARBEN[0];
      if (s.p.length === 2) { ctx.beginPath(); ctx.arc(s.p[0], s.p[1], BREITEN[s.w] / 2, 0, Math.PI * 2); ctx.fill(); }
      else fillOutline(ctx, outline(s.p, BREITEN[s.w] ?? BREITEN[0]));
    }
    hoerer.forEach((fn) => fn({ zoom: z }));
  }

  /** Zoom by factor f around the screen point (sx, sy) – the point under it stays put. */
  function zoomen(f, sx = w / 2, sy = h / 2) {
    const nz = Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, z * f));
    if (nz === z) return;
    const [wx, wy] = zuWelt(sx, sy);
    z = nz;
    vx = wx - sx / z;
    vy = wy - sy / z;
    neu();
  }
  function verschieben(dx, dy) { vx -= dx / z; vy -= dy / z; neu(); }

  // ── Input ───────────────────────────────────────────────────────────────────────────────
  const zeiger = new Map(); // pointerId → [sx, sy]
  let strich = null; // the stroke being drawn
  let radiert = false;
  let schieben = null; // { sx, sy } while moving the view with one pointer
  let pinch = null; // { d, mx, my } with two fingers

  const radieren = (sx, sy) => {
    const [x, y] = zuWelt(sx, sy);
    let i = -1;
    for (let k = striche.length - 1; k >= 0; k--) {
      const s = striche[k];
      if (abstand(s.p, x, y) - (BREITEN[s.w] ?? 10) / 2 < 14 / z) { i = k; break; }
    }
    if (i >= 0) { striche.splice(i, 1); neu(); }
  };
  const handModus = () => werkzeug === "hand" || leertaste;
  const cursor = () => { canvas.dataset.tool = handModus() ? "hand" : werkzeug; };

  canvas.addEventListener("pointerdown", (e) => {
    canvas.focus({ preventScroll: true });
    try { canvas.setPointerCapture(e.pointerId); } catch {}
    const p = lokal(e);
    zeiger.set(e.pointerId, p);
    e.preventDefault();
    if (zeiger.size === 2) {
      // second finger: no stroke, pinch and move instead
      if (strich) { striche.pop(); strich = null; neu(); }
      radiert = false; schieben = null;
      const [a, b] = [...zeiger.values()];
      pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2 };
      return;
    }
    if (zeiger.size > 2) return;
    if (e.button === 1 || handModus()) { schieben = { sx: p[0], sy: p[1] }; canvas.dataset.greift = "1"; return; }
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (werkzeug === "radierer") { radiert = true; radieren(...p); return; }
    const [x, y] = zuWelt(...p);
    strich = { f: farbe, w: breite, p: [r1(x), r1(y)], last: [x, y] };
    striche.push(strich);
    neu();
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!zeiger.has(e.pointerId)) return;
    e.preventDefault();
    const p = lokal(e);
    zeiger.set(e.pointerId, p);
    if (pinch && zeiger.size >= 2) {
      const [a, b] = [...zeiger.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      verschieben(mx - pinch.mx, my - pinch.my);
      if (pinch.d > 0) zoomen(d / pinch.d, mx, my);
      pinch = { d, mx, my };
      return;
    }
    if (schieben) { verschieben(p[0] - schieben.sx, p[1] - schieben.sy); schieben = { sx: p[0], sy: p[1] }; return; }
    if (radiert) { radieren(...p); return; }
    if (!strich) return;
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    const min = 2 / z; // about 2 screen pixels between kept points, at any zoom
    for (const ev of evs.length ? evs : [e]) {
      const [x, y] = zuWelt(...lokal(ev));
      if (Math.hypot(x - strich.last[0], y - strich.last[1]) < min) continue;
      strich.p.push(r1(x), r1(y));
      strich.last = [x, y];
    }
    neu();
  });
  const los = (e) => {
    zeiger.delete(e.pointerId);
    if (zeiger.size < 2) pinch = null;
    if (zeiger.size === 0) {
      if (strich) delete strich.last;
      strich = null; radiert = false; schieben = null;
      delete canvas.dataset.greift;
    }
  };
  canvas.addEventListener("pointerup", los);
  canvas.addEventListener("pointercancel", los);
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  // Wheel: Ctrl/⌘ or a trackpad pinch = zoom at the pointer, otherwise move the view.
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    const [sx, sy] = lokal(e);
    const faktor = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? h : 1;
    if (e.ctrlKey || e.metaKey) zoomen(Math.exp(-e.deltaY * faktor * 0.0025), sx, sy);
    else verschieben(-e.deltaX * faktor, -e.deltaY * faktor);
  }, { passive: false });
  // Keys while the canvas has the focus (or nothing else does): Space = hand, + − 0 = zoom.
  const tippt = (t) => t instanceof Element && t.closest("input, textarea, select, [contenteditable]");
  const unten = (e) => {
    if (tippt(e.target)) return;
    if (e.target !== canvas && e.target !== document.body && !canvas.closest(":fullscreen")?.contains(e.target)) return;
    if (e.code === "Space") { if (!leertaste) { leertaste = true; cursor(); } e.preventDefault(); return; }
    if (e.key === "+" || e.key === "=") { zoomen(1.25); e.preventDefault(); }
    else if (e.key === "-") { zoomen(0.8); e.preventDefault(); }
    else if (e.key === "0") { api.ansichtZurueck(); e.preventDefault(); }
  };
  const oben = (e) => { if (e.code === "Space" && leertaste) { leertaste = false; cursor(); } };
  addEventListener("keydown", unten);
  addEventListener("keyup", oben);

  const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(groesse) : null;
  ro?.observe(canvas);

  const api = {
    canvas,
    set farbe(i) { farbe = i; }, get farbe() { return farbe; },
    set breite(i) { breite = i; }, get breite() { return breite; },
    set werkzeug(x) { werkzeug = x; cursor(); }, get werkzeug() { return werkzeug; },
    get zoom() { return z; },
    get leer() { return !striche.length; },
    rueckgaengig() { if (!striche.length) return false; striche.pop(); neu(); return true; },
    alleLoeschen() { if (!striche.length) return false; striche = []; neu(); return true; },
    zoomen: (f) => zoomen(f),
    /** 100 %, the start of the canvas at the top left. */
    ansichtZurueck() { z = 1; vx = 0; vy = 0; neu(); },
    /** The whole drawing in view (with a margin); 100 % when there is none. */
    allesZeigen() {
      if (!striche.length) return api.ansichtZurueck();
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const s of striche) for (let i = 0; i + 1 < s.p.length; i += 2) {
        x0 = Math.min(x0, s.p[i]); x1 = Math.max(x1, s.p[i]); y0 = Math.min(y0, s.p[i + 1]); y1 = Math.max(y1, s.p[i + 1]);
      }
      const rand = 60;
      z = Math.max(ZOOM_MIN, Math.min(2, Math.min(w / (x1 - x0 + 2 * rand), h / (y1 - y0 + 2 * rand))));
      vx = (x0 + x1) / 2 - w / 2 / z;
      vy = (y0 + y1) / 2 - h / 2 / z;
      neu();
    },
    onAnsicht(fn) { hoerer.add(fn); fn({ zoom: z }); },
    redraw: groesse,
    destroy() { ro?.disconnect(); removeEventListener("keydown", unten); removeEventListener("keyup", oben); cancelAnimationFrame(raf); },
  };
  cursor();
  groesse();
  return api;
}
