// Group poster: the poster on a canvas. Draws the template, strokes and texts (optionally on a
// yellow note), and on phones takes the input: pen, text, move (a text, or the view), eraser.
// Two fingers / the wheel move and zoom the view everywhere. The poster is a fixed W × H area, so
// every screen shows the same. Port of deutschacademy src/lib/plakat/flaeche.js (03ee0271,
// 721faeea, da422281).
//
// The poster itself lives outside (protocol.js); this module only reads it and reports what the
// user did: onStrich(el), onText({ x, y } | { el }), onVerschoben(el), onWeg(id).
//
// Differences from upstream: strokes are drawn as smoothed round lines of even width (upstream
// uses the perfect-freehand package, which icanspeakit does not have); the poster's text is in
// Inter, the site's text face (upstream: Fredoka, which icanspeak keeps for the mascots).
import course from "virtual:icanspeak/app/course/plakat.js";
import { BREITEN, FARBEN, GROESSEN, H, W, ZETTEL, ausduennen, neueId } from "./protocol.js";

const r1 = (v) => Math.round(v * 10) / 10;
const TEXT_BREITE = 520; // a text wraps at this width (poster units)
const ZETTEL_RAND = 18;
const LINIE = "rgba(37, 99, 235, .55)";

// A canvas does not wait for a web font: until it is loaded the text would come out in the
// fallback, so every canvas draws again once it is there.
const SCHRIFT = '"Inter", "Segoe UI", system-ui, sans-serif';
const nachSchrift = new Set();
if (typeof document !== "undefined" && document.fonts?.load) {
  Promise.all([document.fonts.load('600 40px "Inter"'), document.fonts.load('700 40px "Inter"')])
    .then(() => { masse.clear(); nachSchrift.forEach((fn) => fn()); })
    .catch(() => {});
}

function strichPfad(ctx, p) {
  ctx.beginPath();
  ctx.moveTo(p[0], p[1]);
  if (p.length === 4) { ctx.lineTo(p[2], p[3]); return; }
  for (let i = 2; i + 3 < p.length; i += 2) {
    ctx.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2);
  }
  ctx.lineTo(p[p.length - 2], p[p.length - 1]);
}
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

/** The lines of a text after wrapping, and its box (poster units, top left at x, y). */
const masse = new Map();
function textMasse(ctx, el) {
  const key = `${el.g}|${el.z}|${el.text}`;
  const hit = masse.get(key);
  if (hit) return hit;
  const size = GROESSEN[el.g];
  ctx.save();
  ctx.font = `600 ${size}px ${SCHRIFT}`;
  const zeilen = [];
  for (const absatz of el.text.split("\n")) {
    let zeile = "";
    for (const wort of absatz.split(" ")) {
      const probe = zeile ? `${zeile} ${wort}` : wort;
      if (zeile && ctx.measureText(probe).width > TEXT_BREITE) { zeilen.push(zeile); zeile = wort; }
      else zeile = probe;
    }
    zeilen.push(zeile);
  }
  const breite = Math.max(...zeilen.map((z) => ctx.measureText(z).width), size * 0.5);
  ctx.restore();
  const hoehe = zeilen.length * size * 1.22;
  const rand = el.z ? ZETTEL_RAND : 4;
  const m = { zeilen, size, w: breite + 2 * rand, h: hoehe + 2 * rand, rand };
  if (masse.size > 2000) masse.clear();
  masse.set(key, m);
  return m;
}

function zeichneText(ctx, el) {
  const m = textMasse(ctx, el);
  if (el.z) {
    ctx.save();
    ctx.shadowColor = "rgba(15, 23, 42, .18)";
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = ZETTEL;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(el.x, el.y, m.w, m.h, 8); else ctx.rect(el.x, el.y, m.w, m.h);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = FARBEN[el.f] ?? FARBEN[0];
  ctx.font = `600 ${m.size}px ${SCHRIFT}`;
  ctx.textBaseline = "top";
  m.zeilen.forEach((z, i) => ctx.fillText(z, el.x + m.rand, el.y + m.rand + i * m.size * 1.22 + m.size * 0.08));
}

/** The template under everything: title and lines (the week's labels come from the course). */
function zeichneVorlage(ctx, meta) {
  const titel = meta.titel || "";
  ctx.save();
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#1f2a44";
  if (meta.vorlage === "mindmap") {
    ctx.strokeStyle = LINIE;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(W / 2, H / 2, 280, 140, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.font = `700 54px ${SCHRIFT}`;
    zeilenUmbruch(ctx, titel, 440).forEach((z, i, a) => ctx.fillText(z, W / 2, H / 2 + 18 + (i - (a.length - 1) / 2) * 60));
    ctx.restore();
    return;
  }
  if (titel) {
    ctx.font = `700 60px ${SCHRIFT}`;
    zeilenUmbruch(ctx, titel, W - 120).slice(0, 2).forEach((z, i) => ctx.fillText(z, 60, 105 + i * 64));
  }
  if (meta.vorlage === "woche") {
    const oben = 190, zeile = 172, links = 60, spalte = 300, rechts = W - 60;
    ctx.strokeStyle = LINIE;
    ctx.lineWidth = 3;
    ctx.font = `600 38px ${SCHRIFT}`;
    course.week.forEach((tag, i) => {
      const y = oben + (i + 1) * zeile;
      ctx.fillText(tag, links, y - 40, spalte - links - 12);
      ctx.beginPath(); ctx.moveTo(links, y); ctx.lineTo(rechts, y); ctx.stroke();
    });
    ctx.beginPath(); ctx.moveTo(spalte, oben + 20); ctx.lineTo(spalte, oben + course.week.length * zeile); ctx.stroke();
    ctx.fillText(course.weekNote, links, oben + course.week.length * zeile + 70);
  }
  ctx.restore();
}
function zeilenUmbruch(ctx, text, max) {
  const out = [];
  let zeile = "";
  for (const wort of String(text).split(" ")) {
    const probe = zeile ? `${zeile} ${wort}` : wort;
    if (zeile && ctx.measureText(probe).width > max) { out.push(zeile); zeile = wort; } else zeile = probe;
  }
  if (zeile) out.push(zeile);
  return out;
}

/** Draws the whole poster at poster scale (the context is already transformed). */
export function malePlakat(ctx, plakat, meta, extra = null) {
  zeichneVorlage(ctx, meta);
  for (const el of plakat.els.values()) {
    if (extra?.ausblenden === el.id) continue;
    zeichneEl(ctx, el);
  }
  if (extra?.el) zeichneEl(ctx, extra.el);
}
function zeichneEl(ctx, el) {
  if (el.t === "t") return zeichneText(ctx, el);
  const farbe = FARBEN[el.f] ?? FARBEN[0];
  const b = BREITEN[el.w] ?? BREITEN[0];
  if (el.p.length === 2) { ctx.fillStyle = farbe; ctx.beginPath(); ctx.arc(el.p[0], el.p[1], b / 2, 0, Math.PI * 2); ctx.fill(); return; }
  ctx.save();
  ctx.strokeStyle = farbe;
  ctx.lineWidth = b;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  strichPfad(ctx, el.p);
  ctx.stroke();
  ctx.restore();
}

/** The poster as a PNG data URL (full size). */
export function alsPng(plakat, meta, faktor = 1) {
  const c = document.createElement("canvas");
  c.width = W * faktor;
  c.height = H * faktor;
  const ctx = c.getContext("2d");
  ctx.scale(faktor, faktor);
  malePlakat(ctx, plakat, meta);
  return c.toDataURL("image/png");
}

/**
 * The canvas. opts: { canvas, plakat: () => plakat, meta: () => meta, bearbeiten: boolean,
 * still: no input (thumbnail), autor, onStrich, onText, onVerschoben, onWeg }.
 */
export function createFlaeche(opts) {
  const { canvas } = opts;
  const ctx = canvas.getContext("2d");
  let dpr = 1, w = 1, h = 1, raf = 0;
  let z = 1, vx = 0, vy = 0; // poster point (vx, vy) at the top left, z = px per unit
  let eingepasst = true; // the view follows the size of the canvas until the user moves it
  let werkzeug = opts.bearbeiten ? "stift" : "hand";
  let farbe = 0, breite = 0;
  let gesperrt = false;
  if (!opts.still) canvas.style.touchAction = "none";
  // still: a thumbnail – no input at all (the page scrolls over it)
  const on = (typ, fn, o) => { if (!opts.still) canvas.addEventListener(typ, fn, o); };

  const zuPlakat = (sx, sy) => [vx + sx / z, vy + sy / z];
  const lokal = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };

  function einpassen() {
    const rand = Math.min(24, w * 0.03);
    z = Math.max(0.05, Math.min((w - 2 * rand) / W, (h - 2 * rand) / H));
    vx = -(w / z - W) / 2;
    vy = -(h / z - H) / 2;
    eingepasst = true;
  }
  function groesse() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(3, window.devicePixelRatio || 1);
    w = Math.max(1, Math.round(r.width));
    h = Math.max(1, Math.round(r.height));
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    if (eingepasst) einpassen();
    male();
  }
  const neu = () => { if (!raf) raf = requestAnimationFrame(male); };
  function male() {
    raf = 0;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.setTransform(dpr * z, 0, 0, dpr * z, -vx * z * dpr, -vy * z * dpr);
    ctx.save();
    ctx.shadowColor = "rgba(15, 23, 42, .16)";
    ctx.shadowBlur = 24 / z;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
    malePlakat(ctx, opts.plakat(), opts.meta(), { el: strich ?? zug?.el, ausblenden: zug?.el.id });
    if (zug) {
      const m = textMasse(ctx, zug.el);
      ctx.strokeStyle = "#2563eb"; ctx.lineWidth = 2 / z; ctx.setLineDash([8 / z, 6 / z]);
      ctx.strokeRect(zug.el.x, zug.el.y, m.w, m.h);
      ctx.setLineDash([]);
    }
    ctx.restore();
  }
  function zoomen(f, sx = w / 2, sy = h / 2) {
    const minZ = Math.min(w / W, h / H) * 0.5;
    const nz = Math.max(minZ, Math.min(6, z * f));
    if (nz === z) return;
    const [px, py] = zuPlakat(sx, sy);
    z = nz; vx = px - sx / z; vy = py - sy / z;
    eingepasst = false;
    neu();
  }
  function verschieben(dx, dy) { vx -= dx / z; vy -= dy / z; eingepasst = false; neu(); }

  /** The top element under a poster point (texts by their box, strokes by distance). */
  function treffer(x, y, nurText = false) {
    const els = [...opts.plakat().els.values()];
    for (let i = els.length - 1; i >= 0; i--) {
      const el = els[i];
      if (el.t === "t") {
        const m = textMasse(ctx, el);
        if (x >= el.x - 6 && x <= el.x + m.w + 6 && y >= el.y - 6 && y <= el.y + m.h + 6) return el;
      } else if (!nurText && abstand(el.p, x, y) - (BREITEN[el.w] ?? 10) / 2 < 14 / z) return el;
    }
    return null;
  }

  // ── Input ───────────────────────────────────────────────────────────────────────────────
  const zeiger = new Map();
  let strich = null, radiert = false, schieben = null, pinch = null;
  let zug = null; // { el, dx, dy, bewegt } while a text is dragged
  let tipp = null; // text tool: where the finger went down

  on("pointerdown", (e) => {
    try { canvas.setPointerCapture(e.pointerId); } catch {}
    const p = lokal(e);
    zeiger.set(e.pointerId, p);
    e.preventDefault();
    if (zeiger.size === 2) {
      strich = null; zug = null; radiert = false; schieben = null; tipp = null;
      const [a, b] = [...zeiger.values()];
      pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2 };
      neu();
      return;
    }
    if (zeiger.size > 2) return;
    if (e.pointerType === "mouse" && e.button === 1) { schieben = { sx: p[0], sy: p[1] }; return; }
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const [x, y] = zuPlakat(...p);
    const darf = opts.bearbeiten && !gesperrt;
    if (darf && werkzeug === "stift") {
      strich = { id: neueId("s"), t: "s", f: farbe, w: breite, p: [r1(x), r1(y)], a: opts.autor };
      neu();
    } else if (darf && werkzeug === "radierer") {
      radiert = true; radiere(x, y);
    } else if (darf && werkzeug === "text") {
      tipp = { sx: p[0], sy: p[1], x, y };
    } else if (darf && werkzeug === "hand" && treffer(x, y, true)) {
      const el = treffer(x, y, true);
      zug = { el: { ...el }, dx: x - el.x, dy: y - el.y, bewegt: false };
      neu();
    } else schieben = { sx: p[0], sy: p[1] };
  });
  on("pointermove", (e) => {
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
    if (radiert) { radiere(...zuPlakat(...p)); return; }
    if (zug) {
      const [x, y] = zuPlakat(...p);
      zug.el.x = r1(Math.max(0, Math.min(W - 20, x - zug.dx)));
      zug.el.y = r1(Math.max(0, Math.min(H - 20, y - zug.dy)));
      zug.bewegt = true;
      neu();
      return;
    }
    if (tipp && Math.hypot(p[0] - tipp.sx, p[1] - tipp.sy) > 12) { schieben = { sx: p[0], sy: p[1] }; tipp = null; return; }
    if (!strich) return;
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    for (const ev of evs.length ? evs : [e]) {
      const [x, y] = zuPlakat(...lokal(ev));
      const n = strich.p.length;
      if (Math.hypot(x - strich.p[n - 2], y - strich.p[n - 1]) < 1.5 / z) continue;
      if (strich.p.length < 4000) strich.p.push(r1(x), r1(y));
    }
    neu();
  });
  const los = (e) => {
    if (!zeiger.has(e.pointerId)) return;
    zeiger.delete(e.pointerId);
    if (zeiger.size < 2) pinch = null;
    if (zeiger.size) return;
    if (strich) {
      const el = { ...strich, p: ausduennen(strich.p, Math.max(2, 2.5 / z)) };
      strich = null;
      if (e.type === "pointerup") opts.onStrich?.(el);
    }
    if (zug) {
      const { el, bewegt } = zug;
      zug = null;
      if (bewegt && e.type === "pointerup") opts.onVerschoben?.(el);
    }
    if (tipp && e.type === "pointerup") {
      const hit = treffer(tipp.x, tipp.y, true);
      opts.onText?.(hit ? { el: hit } : { x: r1(Math.max(0, Math.min(W - 60, tipp.x))), y: r1(Math.max(0, Math.min(H - 60, tipp.y - 20))) });
    }
    tipp = null; radiert = false; schieben = null;
    neu();
  };
  on("pointerup", los);
  on("pointercancel", los);
  on("contextmenu", (e) => e.preventDefault());
  on("wheel", (e) => {
    e.preventDefault();
    const [sx, sy] = lokal(e);
    const faktor = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? h : 1;
    if (e.ctrlKey || e.metaKey) zoomen(Math.exp(-e.deltaY * faktor * 0.0025), sx, sy);
    else verschieben(-e.deltaX * faktor, -e.deltaY * faktor);
  }, { passive: false });

  const geloescht = new Set();
  function radiere(x, y) {
    const el = treffer(x, y);
    if (!el || geloescht.has(el.id)) return;
    geloescht.add(el.id);
    setTimeout(() => geloescht.delete(el.id), 2000);
    opts.onWeg?.(el.id);
  }

  const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(groesse) : null;
  ro?.observe(canvas);
  nachSchrift.add(neu);
  groesse();

  return {
    neu,
    set werkzeug(x) { werkzeug = x; canvas.dataset.tool = x; }, get werkzeug() { return werkzeug; },
    set farbe(i) { farbe = i; }, get farbe() { return farbe; },
    set breite(i) { breite = i; }, get breite() { return breite; },
    set gesperrt(b) { gesperrt = b; strich = null; zug = null; neu(); },
    zoomen: (f) => zoomen(f),
    einpassen() { einpassen(); neu(); },
    redraw: groesse,
    destroy() { ro?.disconnect(); nachSchrift.delete(neu); cancelAnimationFrame(raf); },
  };
}
