// Hamstis Nussnacht: draws one frame on a Canvas 2D context. Night garden, top-down, the
// camera on Hamsti. Reads the simulation's pools directly and interpolates between the last
// two ticks (alpha), so the picture is smooth at any refresh rate.
//
// Performance (300 creatures + 200 shots on a mid phone): everything that has text or soft
// shapes is drawn once to an offscreen canvas and then only blitted – the word labels (one per
// word), the blob bodies (six hues), the shot glows, the garden tiles. No text is laid out
// during a frame except the HUD's few numbers, which live in the DOM anyway.
import { mascotImage, ready } from "virtual:icanspeak/app/lib/mascotImage.js";
import { orbitPos, TUNING } from "./sim.js";
import { areaAt } from "./wellen.js";
import games from "virtual:icanspeak/app/course/games.js";

// The four areas of the night (wellen.js AREA_AT): ground, night tint and creature family.
// The families are cute-spooky, never frightening: jelly slimes, little bats, swamp frogs,
// small ghosts. The word stays on the belly; the article colours stay for shots and labels.
export const AREAS = [
  { body: "slime", ground: "#12302c", dark: "rgba(8,30,30,0.5)", light: "rgba(40,80,60,0.25)", tuft: "rgba(90,150,110,0.45)", night: "4,10,24" },
  { body: "bat", ground: "#17251c", dark: "rgba(10,18,10,0.55)", light: "rgba(60,70,40,0.22)", tuft: "rgba(80,120,70,0.35)", night: "6,12,6" },
  { body: "frog", ground: "#132826", dark: "rgba(6,22,26,0.55)", light: "rgba(40,90,80,0.22)", tuft: "rgba(90,140,110,0.4)", night: "2,16,20" },
  { body: "ghost", ground: "#22213a", dark: "rgba(14,12,34,0.55)", light: "rgba(90,90,140,0.2)", tuft: "rgba(150,150,200,0.25)", night: "12,8,32" },
];
const GUN_COL = ["#a0703c", "#a0703c", "#3aa6a0", "#3a3f55"];

export const VIEW = 520; // world units across the screen's shorter side
const ARTS = games.nussnacht.arts; // the course's article buttons (src/course/games.js)
// The blob hues: from the word, never from its article (that would give the answer away).
const HUES = ["#f6c177", "#9ccfd8", "#c4a7e7", "#f2a7b8", "#a6da95", "#f5bde6"];

/** Article colours: the site's tokens, lifted toward white so they read on the night garden, one per
 *  article button: `nussnacht.colours` in src/course/games.js ([token, fallback, how far toward white];
 *  Spanish: --info el, --danger la, and los, las as paler shades of the same two, so a gender keeps
 *  its colour in the plural). */
export function articleColours(el) {
  const cs = getComputedStyle(el);
  const v = (n, f) => cs.getPropertyValue(n).trim() || f;
  return games.nussnacht.colours.map(([n, f, t]) => [v(n, f), t]).map(([c, t]) => ({ base: c, light: mix(c, "#ffffff", t) }));
}
function mix(a, b, t) {
  const p = (h) => {
    if (h.startsWith("rgb")) return h.match(/\d+/g).slice(0, 3).map(Number);
    h = h.replace("#", "");
    if (h.length === 3) h = h.split("").map((x) => x + x).join("");
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  };
  const A = p(a), B = p(b);
  return `rgb(${A.map((x, i) => Math.round(x + (B[i] - x) * t)).join(",")})`;
}

const hash = (s) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

export function createRenderer(canvas, { reduced = () => false } = {}) {
  const ctx = canvas.getContext("2d");
  let W = 0, H = 0, dpr = 1, k = 1; // k = pixels (CSS) per world unit
  let cols = articleColours(canvas);
  const font = getComputedStyle(canvas).getPropertyValue("--font-voice").trim() || "Fredoka, sans-serif";
  const hamsti = mascotImage("hamsti");
  const hamstiOops = mascotImage("hamsti", { expr: "oops" });

  // ---- caches (rebuilt on resize: they are drawn at the screen's scale) ----------------------
  let labels = new Map();
  let bodies = [];
  let glows = [];
  let artLabels = [];

  function makeCanvas(w, h) {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    return c;
  }

  function label(text, big) {
    const key = big ? `B|${text}` : text;
    let l = labels.get(key);
    if (l) return l;
    const px = (big ? 21 : 15) * k * dpr;
    const c = makeCanvas(1, 1);
    let g = c.getContext("2d");
    g.font = `700 ${px}px ${font}`;
    const w = g.measureText(text).width;
    const pad = px * 0.35;
    c.width = Math.ceil(w + pad * 2);
    c.height = Math.ceil(px * 1.5);
    g = c.getContext("2d");
    g.font = `700 ${px}px ${font}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineJoin = "round";
    g.lineWidth = px * 0.22;
    g.strokeStyle = "rgba(20,24,40,0.85)";
    g.strokeText(text, c.width / 2, c.height / 2);
    g.fillStyle = "#fff";
    g.fillText(text, c.width / 2, c.height / 2);
    l = { c, w: c.width / (k * dpr), h: c.height / (k * dpr) };
    labels.set(key, l);
    return l;
  }

  function makeArtLabels() {
    artLabels = ARTS.map((a, i) => {
      const out = {};
      for (const [name, size] of [["s", 15], ["m", 19], ["l", 26]]) {
        const px = size * k * dpr;
        const c = makeCanvas(px * 3, px * 1.5);
        const g = c.getContext("2d");
        g.font = `800 ${px}px ${font}`;
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.lineJoin = "round";
        g.lineWidth = px * 0.26;
        g.strokeStyle = "rgba(10,14,28,0.9)";
        g.strokeText(a, c.width / 2, c.height / 2);
        g.fillStyle = cols[i].light;
        g.fillText(a, c.width / 2, c.height / 2);
        out[name] = { c, w: c.width / (k * dpr), h: c.height / (k * dpr) };
      }
      return out;
    });
  }

  // Creature bodies: one family per area, six hues each, plus a white silhouette per family
  // for the hit flash. Drawn once at 96 px and stretched to fit the word.
  function eyes(g, S, y, size = 1, look = 0.01) {
    for (const ex of [0.36, 0.64]) {
      g.fillStyle = "#fff";
      g.beginPath();
      g.ellipse(S * ex, S * y, S * 0.075 * size, S * 0.09 * size, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#1a2230";
      g.beginPath();
      g.arc(S * ex + S * look, S * (y + 0.02), S * 0.042 * size, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#fff";
      g.beginPath();
      g.arc(S * ex + S * 0.022, S * (y - 0.005), S * 0.014 * size, 0, Math.PI * 2);
      g.fill();
    }
  }
  function soft(g, S, hue, cx, cy, r) {
    const grd = g.createRadialGradient(S * cx - S * 0.1, S * cy - S * 0.18, S * 0.05, S * cx, S * cy, S * r);
    grd.addColorStop(0, mix(hue, "#ffffff", 0.45));
    grd.addColorStop(0.7, hue);
    grd.addColorStop(1, mix(hue, "#1a2230", 0.35));
    return grd;
  }
  const OUTLINE = "rgba(26,34,48,0.75)";
  const BODY = {
    // jelly slime: the classic blob with a shine
    slime(g, S, hue) {
      g.fillStyle = soft(g, S, hue, 0.5, 0.54, 0.5);
      g.beginPath();
      g.ellipse(S / 2, S * 0.54, S * 0.46, S * 0.42, 0, 0, Math.PI * 2);
      g.fill();
      g.lineWidth = S * 0.035;
      g.strokeStyle = OUTLINE;
      g.stroke();
      g.fillStyle = "rgba(255,255,255,0.45)";
      g.beginPath();
      g.ellipse(S * 0.3, S * 0.28, S * 0.08, S * 0.04, -0.5, 0, Math.PI * 2);
      g.fill();
      eyes(g, S, 0.36);
    },
    // little bat: wings out to the sides, pointy ears, two tiny teeth
    bat(g, S, hue) {
      const wing = mix(hue, "#2a1f3d", 0.55);
      g.fillStyle = wing;
      g.strokeStyle = OUTLINE;
      g.lineWidth = S * 0.03;
      for (const sd of [-1, 1]) {
        g.beginPath();
        g.moveTo(S / 2 + sd * S * 0.2, S * 0.4);
        g.lineTo(S / 2 + sd * S * 0.49, S * 0.2);
        g.lineTo(S / 2 + sd * S * 0.44, S * 0.5);
        g.lineTo(S / 2 + sd * S * 0.38, S * 0.44);
        g.lineTo(S / 2 + sd * S * 0.32, S * 0.6);
        g.lineTo(S / 2 + sd * S * 0.2, S * 0.62);
        g.closePath();
        g.fill();
        g.stroke();
        // ear
        g.fillStyle = mix(hue, "#1a2230", 0.2);
        g.beginPath();
        g.moveTo(S / 2 + sd * S * 0.12, S * 0.22);
        g.lineTo(S / 2 + sd * S * 0.24, S * 0.06);
        g.lineTo(S / 2 + sd * S * 0.27, S * 0.26);
        g.closePath();
        g.fill();
        g.stroke();
        g.fillStyle = wing;
      }
      g.fillStyle = soft(g, S, hue, 0.5, 0.55, 0.36);
      g.beginPath();
      g.ellipse(S / 2, S * 0.56, S * 0.33, S * 0.38, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      eyes(g, S, 0.38, 0.95);
      g.fillStyle = "#fff";
      for (const tx of [0.45, 0.55]) {
        g.beginPath();
        g.moveTo(S * (tx - 0.025), S * 0.5);
        g.lineTo(S * (tx + 0.025), S * 0.5);
        g.lineTo(S * tx, S * 0.55);
        g.closePath();
        g.fill();
      }
    },
    // swamp frog: wide and flat, eyes on bumps, rosy cheeks, a big smile
    frog(g, S, hue) {
      const body = mix(hue, "#5fae6e", 0.45);
      g.strokeStyle = OUTLINE;
      g.lineWidth = S * 0.035;
      for (const ex of [0.33, 0.67]) {
        g.fillStyle = soft(g, S, body, ex, 0.3, 0.16);
        g.beginPath();
        g.arc(S * ex, S * 0.3, S * 0.14, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      }
      g.fillStyle = soft(g, S, body, 0.5, 0.6, 0.48);
      g.beginPath();
      g.ellipse(S / 2, S * 0.6, S * 0.47, S * 0.34, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      // cover the bump seams
      g.beginPath();
      g.ellipse(S / 2, S * 0.6, S * 0.45, S * 0.32, 0, 0, Math.PI * 2);
      g.fill();
      for (const ex of [0.33, 0.67]) {
        g.fillStyle = "#fff";
        g.beginPath();
        g.arc(S * ex, S * 0.29, S * 0.085, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "#1a2230";
        g.beginPath();
        g.arc(S * ex + S * 0.01, S * 0.3, S * 0.045, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = "rgba(255,140,150,0.45)";
      for (const ex of [0.18, 0.82]) {
        g.beginPath();
        g.ellipse(S * ex, S * 0.52, S * 0.06, S * 0.035, 0, 0, Math.PI * 2);
        g.fill();
      }
      g.strokeStyle = "rgba(26,34,48,0.6)";
      g.lineWidth = S * 0.025;
      g.beginPath();
      g.moveTo(S * 0.3, S * 0.46);
      g.quadraticCurveTo(S * 0.5, S * 0.54, S * 0.7, S * 0.46);
      g.stroke();
    },
    // small ghost: round top, wavy hem, pale and a little see-through, an "o" mouth
    ghost(g, S, hue) {
      const pale = mix(hue, "#ffffff", 0.62);
      g.globalAlpha = 0.93;
      g.fillStyle = soft(g, S, pale, 0.5, 0.5, 0.5);
      g.beginPath();
      g.moveTo(S * 0.06, S * 0.92);
      g.lineTo(S * 0.06, S * 0.5);
      g.bezierCurveTo(S * 0.06, S * 0.0, S * 0.94, S * 0.0, S * 0.94, S * 0.5);
      g.lineTo(S * 0.94, S * 0.92);
      for (let i = 0; i < 4; i++) {
        const x0 = S * (0.94 - i * 0.22);
        g.quadraticCurveTo(x0 - S * 0.055, S * 0.8, x0 - S * 0.11, S * 0.92);
        g.quadraticCurveTo(x0 - S * 0.165, S * 1.0, x0 - S * 0.22, S * 0.92);
      }
      g.closePath();
      g.fill();
      g.globalAlpha = 1;
      g.lineWidth = S * 0.03;
      g.strokeStyle = "rgba(26,34,48,0.55)";
      g.stroke();
      g.fillStyle = "#1a2230";
      for (const ex of [0.37, 0.63]) {
        g.beginPath();
        g.ellipse(S * ex, S * 0.36, S * 0.05, S * 0.075, 0, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = "#fff";
      for (const ex of [0.385, 0.645]) {
        g.beginPath();
        g.arc(S * ex, S * 0.33, S * 0.015, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = "rgba(26,34,48,0.7)";
      g.beginPath();
      g.ellipse(S / 2, S * 0.5, S * 0.03, S * 0.04, 0, 0, Math.PI * 2);
      g.fill();
    },
  };
  function makeBlobs() {
    const S = 96;
    bodies = AREAS.map((ar) => {
      const fam = HUES.map((hue) => {
        const c = makeCanvas(S, S);
        BODY[ar.body](c.getContext("2d"), S, hue);
        return c;
      });
      // the white silhouette for the hit flash: the first body, filled white
      const w = makeCanvas(S, S);
      const g = w.getContext("2d");
      g.drawImage(fam[0], 0, 0);
      g.globalCompositeOperation = "source-in";
      g.fillStyle = "#fff";
      g.fillRect(0, 0, S, S);
      fam.white = w;
      return fam;
    });
  }

  function makeGlows() {
    glows = cols.map((col) => {
      const S = 32;
      const c = makeCanvas(S, S);
      const g = c.getContext("2d");
      const grd = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
      grd.addColorStop(0, "#fff");
      grd.addColorStop(0.3, col.light);
      grd.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = grd;
      g.fillRect(0, 0, S, S);
      return c;
    });
    const S = 32;
    const c = makeCanvas(S, S);
    const g = c.getContext("2d");
    const grd = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    grd.addColorStop(0, "rgba(255,250,200,1)");
    grd.addColorStop(0.35, "rgba(250,220,120,0.6)");
    grd.addColorStop(1, "rgba(250,220,120,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, S, S);
    glows.firefly = c;
  }

  // The ground: one 512-unit tile per area (grass, then the area's own things), drawn from a
  // fixed seed so it looks the same every time, repeated under the camera. Built on first use.
  const TILE = 512;
  let tiles = [];
  const tileFor = (area) => tiles[area] || (tiles[area] = makeTile(area));
  function makeTile(area) {
    const ar = AREAS[area];
    const px = TILE * k * dpr;
    const c = makeCanvas(px, px);
    const g = c.getContext("2d");
    g.scale(k * dpr, k * dpr);
    g.fillStyle = ar.ground;
    g.fillRect(0, 0, TILE, TILE);
    // every shape is drawn nine times, shifted by a tile each way, so the edges meet seamlessly
    for (const [dx, dy] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      let s = 7 + area * 101;
      const r = () => ((s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 4294967296);
      g.save();
      g.translate(dx * TILE, dy * TILE);
      // softer, smaller patches than before: texture, not mud
      for (let i = 0; i < 22; i++) {
        g.fillStyle = r() < 0.5 ? ar.dark : ar.light;
        g.globalAlpha = 0.55;
        g.beginPath();
        g.ellipse(r() * TILE, r() * TILE, 18 + r() * 40, 12 + r() * 26, r() * 3, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;
      // grass tufts (fewer on the moon hill)
      g.strokeStyle = ar.tuft;
      g.lineWidth = 1.6;
      g.lineCap = "round";
      const tufts = [90, 50, 70, 25][area];
      for (let i = 0; i < tufts; i++) {
        const x = r() * TILE, y = r() * TILE;
        for (let b = -1; b <= 1; b++) {
          g.beginPath();
          g.moveTo(x + b * 2, y);
          g.lineTo(x + b * 4 + (r() - 0.5) * 2, y - 6 - r() * 5);
          g.stroke();
        }
      }
      DECOR[area](g, r);
      g.restore();
    }
    return c;
  }
  const dot = (g, x, y, rad, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill(); };
  const DECOR = [
    // garden: pebbles and little night flowers
    (g, r) => {
      for (let i = 0; i < 16; i++) {
        g.fillStyle = "rgba(160,170,180,0.22)";
        g.beginPath();
        g.ellipse(r() * TILE, r() * TILE, 3 + r() * 5, 2 + r() * 3, r() * 3, 0, Math.PI * 2);
        g.fill();
      }
      for (let i = 0; i < 18; i++) {
        const x = r() * TILE, y = r() * TILE;
        const col = ["rgba(240,230,255,0.55)", "rgba(250,220,140,0.5)", "rgba(200,170,255,0.5)"][i % 3];
        for (let q = 0; q < 5; q++) {
          const a = (q / 5) * Math.PI * 2;
          dot(g, x + Math.cos(a) * 2.6, y + Math.sin(a) * 2.6, 1.8, col);
        }
        dot(g, x, y, 1.4, "rgba(250,210,90,0.7)");
      }
    },
    // forest: roots, fallen leaves, glowing toadstools
    (g, r) => {
      g.strokeStyle = "rgba(70,50,30,0.55)";
      g.lineCap = "round";
      for (let i = 0; i < 6; i++) {
        let x = r() * TILE, y = r() * TILE;
        g.lineWidth = 3 + r() * 3;
        g.beginPath();
        g.moveTo(x, y);
        for (let j = 0; j < 4; j++) {
          const nx = x + (r() - 0.3) * 50, ny = y + (r() - 0.5) * 30;
          g.quadraticCurveTo(x + (r() - 0.5) * 30, y + (r() - 0.5) * 30, nx, ny);
          x = nx; y = ny;
        }
        g.stroke();
      }
      for (let i = 0; i < 40; i++) {
        g.fillStyle = ["rgba(170,100,40,0.45)", "rgba(140,120,40,0.4)", "rgba(120,60,30,0.45)"][i % 3];
        g.beginPath();
        g.ellipse(r() * TILE, r() * TILE, 3 + r() * 2.5, 1.6 + r(), r() * 3, 0, Math.PI * 2);
        g.fill();
      }
      for (let i = 0; i < 9; i++) {
        const x = r() * TILE, y = r() * TILE;
        g.fillStyle = "rgba(230,220,200,0.6)";
        g.fillRect(x - 1.5, y - 2, 3, 6);
        g.fillStyle = i % 3 ? "rgba(220,70,60,0.75)" : "rgba(240,170,60,0.75)";
        g.beginPath();
        g.ellipse(x, y - 2, 6, 4, 0, Math.PI, 0);
        g.fill();
        dot(g, x - 2, y - 4, 1, "rgba(255,255,255,0.8)");
        dot(g, x + 2.5, y - 3.5, 0.9, "rgba(255,255,255,0.8)");
      }
    },
    // swamp: dark puddles with a rim, lily pads, reeds
    (g, r) => {
      for (let i = 0; i < 7; i++) {
        const x = r() * TILE, y = r() * TILE, w = 26 + r() * 40, h = 14 + r() * 18;
        g.fillStyle = "rgba(4,20,28,0.75)";
        g.beginPath();
        g.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = "rgba(120,190,180,0.25)";
        g.lineWidth = 1.5;
        g.stroke();
        g.strokeStyle = "rgba(160,220,210,0.18)";
        g.beginPath();
        g.ellipse(x - w * 0.2, y - h * 0.2, w * 0.3, h * 0.15, 0, 0, Math.PI);
        g.stroke();
        for (let j = 0; j < 2; j++) {
          const lx = x + (r() - 0.5) * w, ly = y + (r() - 0.5) * h * 0.8;
          g.fillStyle = "rgba(90,160,90,0.7)";
          g.beginPath();
          g.moveTo(lx, ly);
          g.arc(lx, ly, 5 + r() * 3, 0.4, Math.PI * 2 - 0.1);
          g.closePath();
          g.fill();
        }
      }
      g.strokeStyle = "rgba(120,150,90,0.55)";
      g.lineWidth = 1.4;
      for (let i = 0; i < 12; i++) {
        const x = r() * TILE, y = r() * TILE;
        for (let b = 0; b < 3; b++) {
          g.beginPath();
          g.moveTo(x + b * 3, y);
          g.lineTo(x + b * 3 + (r() - 0.5) * 3, y - 12 - r() * 8);
          g.stroke();
        }
        g.fillStyle = "rgba(110,80,50,0.7)";
        g.fillRect(x + 2, y - 18, 2.5, 6);
      }
    },
    // moon hill: rocks with a moonlit edge, craters, star dust, blue crystals
    (g, r) => {
      for (let i = 0; i < 14; i++) {
        const x = r() * TILE, y = r() * TILE, w = 5 + r() * 10;
        g.fillStyle = "rgba(90,90,120,0.6)";
        g.beginPath();
        g.ellipse(x, y, w, w * 0.65, r(), 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "rgba(200,200,240,0.25)";
        g.beginPath();
        g.ellipse(x - w * 0.25, y - w * 0.2, w * 0.45, w * 0.25, r(), 0, Math.PI * 2);
        g.fill();
      }
      for (let i = 0; i < 6; i++) {
        const x = r() * TILE, y = r() * TILE, w = 14 + r() * 20;
        g.strokeStyle = "rgba(160,160,210,0.22)";
        g.lineWidth = 2;
        g.beginPath();
        g.ellipse(x, y, w, w * 0.6, 0, 0, Math.PI * 2);
        g.stroke();
        g.fillStyle = "rgba(10,8,26,0.35)";
        g.fill();
      }
      for (let i = 0; i < 60; i++) dot(g, r() * TILE, r() * TILE, 0.6 + r() * 0.8, "rgba(230,230,255,0.5)");
      for (let i = 0; i < 7; i++) {
        const x = r() * TILE, y = r() * TILE;
        g.fillStyle = "rgba(140,190,255,0.6)";
        g.beginPath();
        g.moveTo(x, y - 9); g.lineTo(x + 3, y); g.lineTo(x, y + 2); g.lineTo(x - 3, y);
        g.closePath();
        g.fill();
      }
    },
  ];

  // ---- render-side effects: sparks, pop-ups, rings (not part of the simulation) -------------
  const fx = [];
  for (let i = 0; i < 260; i++) fx.push({ on: false, kind: 0, x: 0, y: 0, vx: 0, vy: 0, t: 0, life: 1, col: "#fff", text: null, size: 1 });
  function addFx(kind, x, y, col, opts = {}) {
    for (const f of fx) {
      if (f.on) continue;
      f.on = true; f.kind = kind; f.x = x; f.y = y; f.t = 0;
      f.life = opts.life ?? 0.5; f.col = col; f.text = opts.text ?? null; f.size = opts.size ?? 1;
      f.vx = opts.vx ?? 0; f.vy = opts.vy ?? 0;
      return f;
    }
    return null;
  }
  /** Sparks: kind 0. Ring: kind 1. Text pop-up: kind 2 (text is a cached label). */
  function sparks(x, y, col, n = 6) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = 60 + Math.random() * 120;
      addFx(0, x, y, col, { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.3 + Math.random() * 0.2 });
    }
  }
  function ring(x, y, col, size, life = 0.5) { addFx(1, x, y, col, { size, life }); }
  function popup(x, y, text, col, life = 0.9, size = 1) { addFx(2, x, y, col, { text: label(text, size > 1), life, vy: -40, size }); }
  function popArt(x, y, art, size = "m", life = 0.9) { addFx(3, x, y, null, { text: artLabels[art][size], life, vy: -30 }); }

  // fireflies: drift in screen space around the camera, render only
  const flies = [];
  for (let i = 0; i < 26; i++) flies.push({ x: Math.random() * 1400 - 700, y: Math.random() * 1400 - 700, p: Math.random() * 6.28, s: 0.5 + Math.random() });

  function resize() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    k = Math.min(W, H) / VIEW;
    cols = articleColours(canvas);
    labels = new Map();
    makeArtLabels();
    makeBlobs();
    makeGlows();
    tiles = [];
  }

  // ---- the frame -----------------------------------------------------------------------------
  let time = 0;
  let shake = 0;
  // camera (render only): follows Hamsti smoothly and looks a little ahead of the walk
  let camX = 0, camY = 0, camOn = false;
  // recoil + muzzle flash of the last volley (render only)
  let recoil = 0, flashX = 1, flashY = 0, flashArt = 0, dustT = 0;
  // the area under the camera, and a 2.5 s crossfade from the last one
  let area = 0, prevArea = 0, fadeT = 1;
  function draw(S, alpha, dt) {
    time += dt;
    const red = reduced();
    const lerp = (a, b) => a + (b - a) * alpha;
    const hx = lerp(S.hpx, S.hx), hy = lerp(S.hpy, S.hy);
    const lead = red ? 0 : 0.22;
    const tx = hx + S.hvx * lead, ty = hy + S.hvy * lead;
    if (!camOn || Math.abs(tx - camX) + Math.abs(ty - camY) > 400) { camX = tx; camY = ty; camOn = true; }
    else {
      const f = red ? 1 : 1 - Math.exp(-dt * 7);
      camX += (tx - camX) * f; camY += (ty - camY) * f;
    }
    recoil = Math.max(0, recoil - dt * 9);
    const nowArea = areaAt(S.t);
    if (nowArea !== area) { prevArea = area; area = nowArea; fadeT = S.t < 1 ? 1 : 0; }
    fadeT = Math.min(1, fadeT + dt / 2.5);
    let sx = 0, sy = 0;
    if (shake > 0 && !red) {
      sx = (Math.random() - 0.5) * shake * 10;
      sy = (Math.random() - 0.5) * shake * 10;
    }
    shake = Math.max(0, shake - dt * 2.5);
    const ox = W / 2 - camX * k + sx, oy = H / 2 - camY * k + sy;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // garden tiles
    const tw = TILE * k;
    const startX = Math.floor((camX - W / 2 / k) / TILE) * TILE;
    const startY = Math.floor((camY - H / 2 / k) / TILE) * TILE;
    for (let x = startX; x < camX + W / 2 / k; x += TILE) {
      for (let y = startY; y < camY + H / 2 / k; y += TILE) {
        const X = Math.floor(ox + x * k), Y = Math.floor(oy + y * k), Wd = Math.ceil(tw) + 1;
        if (fadeT < 1) {
          ctx.drawImage(tileFor(prevArea), X, Y, Wd, Wd);
          ctx.globalAlpha = fadeT;
        }
        ctx.drawImage(tileFor(area), X, Y, Wd, Wd);
        ctx.globalAlpha = 1;
      }
    }

    ctx.setTransform(dpr * k, 0, 0, dpr * k, ox * dpr, oy * dpr);
    const vx0 = camX - W / 2 / k - 80, vx1 = camX + W / 2 / k + 80;
    const vy0 = camY - H / 2 / k - 80, vy1 = camY + H / 2 / k + 80;

    // lantern light on the ground
    const st = S.stats;
    const lr = st.lightR;
    const flick = red ? 1 : 1 + Math.sin(time * 7.3) * 0.02 + Math.sin(time * 13.1) * 0.015;
    const lg = ctx.createRadialGradient(hx, hy, 10, hx, hy, lr * 1.3 * flick);
    lg.addColorStop(0, "rgba(255,214,140,0.20)");
    lg.addColorStop(0.7, "rgba(255,200,120,0.07)");
    lg.addColorStop(1, "rgba(255,200,120,0)");
    ctx.fillStyle = lg;
    ctx.fillRect(hx - lr * 1.4, hy - lr * 1.4, lr * 2.8, lr * 2.8);

    // nuts (and the gun chests bosses drop)
    for (const n of S.nuts) {
      if (!n.alive) continue;
      const x = lerp(n.px, n.x), y = lerp(n.py, n.y);
      if (x < vx0 || x > vx1 || y < vy0 || y > vy1) continue;
      if (n.gun) drawChest(x, y);
      else drawNut(x, y, n.acorn, n.v);
    }

    // creatures
    const radar = S.up.radar;
    for (const c of S.cre) {
      if (!c.alive) continue;
      const x = lerp(c.px, c.x), y = lerp(c.py, c.y);
      if (x < vx0 - c.r || x > vx1 + c.r || y < vy0 - c.r || y > vy1 + c.r) continue;
      const boss = c.kind === 3;
      const lab = label(c.text, boss);
      const hopP = time * (boss ? 3.2 : 5.5) + c.hop * 6.28;
      const hop = red ? 0 : Math.abs(Math.sin(hopP));
      const squash = red ? 1 : 1 - (1 - hop) * 0.1;
      const punch = c.hitT > 0 && !red ? 1 + c.hitT * 1.3 : 1;
      const bh = c.r * 2 * squash * punch;
      const bw = Math.max(c.r * 2 * (2 - squash), lab.w + 6) * punch;
      const by = y - hop * c.r * 0.25;
      // shadow
      ctx.fillStyle = "rgba(0,0,0,0.28)";
      ctx.beginPath();
      ctx.ellipse(x, y + c.r * 0.85, bw * 0.4, c.r * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      // radar glow: in the article's colour, only for words the radar knows
      if (c.glow && c.glow <= radar) {
        ctx.globalAlpha = 0.55 + 0.25 * Math.sin(time * 4 + c.hop * 6);
        ctx.strokeStyle = cols[c.art].light;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(x, by, bw * 0.55, bh * 0.55, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      // the body of the area the creature was born in
      const fam = bodies[areaAt(c.born)];
      ctx.drawImage(fam[boss ? 1 : hash(c.text) % HUES.length], x - bw / 2, by - bh / 2, bw, bh);
      if (c.hitT > 0) {
        ctx.globalAlpha = Math.min(1, c.hitT * 6);
        ctx.drawImage(fam.white, x - bw / 2, by - bh / 2, bw, bh);
        ctx.globalAlpha = 1;
      }
      // angry brows
      if (c.angry > 0) {
        ctx.strokeStyle = "#1a2230";
        ctx.lineWidth = Math.max(1.5, c.r * 0.09);
        ctx.beginPath();
        ctx.moveTo(x - bw * 0.2, by - bh * 0.27);
        ctx.lineTo(x - bw * 0.07, by - bh * 0.2);
        ctx.moveTo(x + bw * 0.2, by - bh * 0.27);
        ctx.lineTo(x + bw * 0.07, by - bh * 0.2);
        ctx.stroke();
      }
      if (boss) {
        // a crown of leaves: bosses read as bosses on a phone
        ctx.fillStyle = "#f2a900";
        ctx.strokeStyle = "#1a2230";
        ctx.lineWidth = 2;
        ctx.beginPath();
        const cy = by - bh * 0.48, cw = c.r * 0.7;
        ctx.moveTo(x - cw, cy);
        ctx.lineTo(x - cw * 0.6, cy - c.r * 0.35);
        ctx.lineTo(x - cw * 0.2, cy - c.r * 0.08);
        ctx.lineTo(x, cy - c.r * 0.42);
        ctx.lineTo(x + cw * 0.2, cy - c.r * 0.08);
        ctx.lineTo(x + cw * 0.6, cy - c.r * 0.35);
        ctx.lineTo(x + cw, cy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // HP bar
        const f = Math.max(0, c.hp / c.maxHp);
        ctx.fillStyle = "rgba(10,14,28,0.7)";
        ctx.fillRect(x - c.r, by + bh * 0.55, c.r * 2, 5);
        ctx.fillStyle = "#f97316";
        ctx.fillRect(x - c.r, by + bh * 0.55, c.r * 2 * f, 5);
      }
      ctx.drawImage(lab.c, x - lab.w / 2, by + bh * 0.12 - lab.h / 2, lab.w, lab.h);
      // the article flashing on the word after a hit
      if (c.flashT > 0) {
        const a = artLabels[c.art][c.flashOk ? "s" : "m"];
        const fa = Math.min(1, c.flashT * 3);
        ctx.globalAlpha = fa;
        const up = (c.flashOk ? 0.7 : 0.9) - c.flashT;
        ctx.drawImage(a.c, x - a.w / 2, by - bh / 2 - a.h * 0.8 - up * 10, a.w, a.h);
        ctx.globalAlpha = 1;
      }
    }

    // orbiting acorns
    if (st.orbit > 0) {
      const tmp = [0, 0];
      const save = { hx: S.hx, hy: S.hy, orbX: S.orbX, orbY: S.orbY };
      for (let a = 0; a < st.orbit; a++) {
        orbitPos({ ...save, hx, hy }, a, st.orbit, tmp);
        drawNut(tmp[0], tmp[1], true, 1, 1.3);
      }
    }

    // shots: a short streak (one path per article) under a glowing head
    ctx.lineCap = "round";
    for (let a = 0; a < cols.length; a++) {
      ctx.beginPath();
      let any = false;
      for (const s of S.shots) {
        if (!s.alive || s.art !== a) continue;
        const x = lerp(s.px, s.x), y = lerp(s.py, s.y);
        if (x < vx0 || x > vx1 || y < vy0 || y > vy1) continue;
        ctx.moveTo(x - s.vx * 0.035, y - s.vy * 0.035);
        ctx.lineTo(x, y);
        any = true;
      }
      if (!any) continue;
      ctx.strokeStyle = cols[a].light;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 5 + S.gun * 1.5;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    const gs = 20 + S.gun * 5;
    for (const s of S.shots) {
      if (!s.alive) continue;
      const x = lerp(s.px, s.x), y = lerp(s.py, s.y);
      if (x < vx0 || x > vx1 || y < vy0 || y > vy1) continue;
      ctx.drawImage(glows[s.art], x - gs / 2, y - gs / 2, gs, gs);
    }

    // running dust at Hamsti's feet
    if (!red && (S.hvx || S.hvy)) {
      dustT -= dt;
      if (dustT <= 0) {
        dustT = 0.09;
        addFx(4, hx - Math.sign(S.hvx) * 8 + (Math.random() - 0.5) * 8, hy + 22, "rgba(200,190,160,0.5)", { life: 0.45, vy: -12, vx: -S.hvx * 0.08, size: 3 + Math.random() * 3 });
      }
    }

    // Hamsti, the ring in the current article's colour, the article written big; lifted while
    // he jumps, the gun in his paws
    const jp = S.jumpT > 0 ? S.jumpT / TUNING.JUMP : 0;
    const lift = jp > 0 ? 4 * jp * (1 - jp) * 34 : 0;
    drawHamsti(S, hx, hy, red, lift);
    drawGun(hx, hy - lift, S.gun);

    // muzzle flash toward the target
    if (recoil > 0.3 && !red) {
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = recoil;
      const fs = 34 * recoil;
      ctx.drawImage(glows[flashArt], hx + flashX * 26 - fs / 2, hy - lift + flashY * 26 - fs / 2, fs, fs);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    }

    // effects
    for (const f of fx) {
      if (!f.on) continue;
      f.t += dt;
      if (f.t >= f.life) { f.on = false; continue; }
      const p = f.t / f.life;
      f.x += f.vx * dt; f.y += f.vy * dt;
      if (f.kind === 0) {
        ctx.globalAlpha = 1 - p;
        ctx.fillStyle = f.col;
        const ss = 4.5 * (1 - p * 0.6);
        ctx.fillRect(f.x - ss / 2, f.y - ss / 2, ss, ss);
        f.vx *= 1 - dt * 3; f.vy *= 1 - dt * 3;
      } else if (f.kind === 4) {
        ctx.globalAlpha = 0.6 * (1 - p);
        ctx.fillStyle = f.col;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.size * (1 + p * 1.5), 0, Math.PI * 2);
        ctx.fill();
      } else if (f.kind === 1) {
        ctx.globalAlpha = red ? 0.5 * (1 - p) : 1 - p;
        ctx.strokeStyle = f.col;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(f.x, f.y, red ? f.size : f.size * (0.3 + 0.7 * p), 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.globalAlpha = p < 0.7 ? 1 : (1 - p) / 0.3;
        const l = f.text;
        const sc = f.kind === 2 && !red ? 1 + 0.25 * Math.max(0, 1 - p * 5) : 1;
        ctx.drawImage(l.c, f.x - (l.w * sc) / 2, f.y - (l.h * sc) / 2, l.w * sc, l.h * sc);
      }
      ctx.globalAlpha = 1;
    }

    // night: darker away from Hamsti's lantern
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const hxS = W / 2 + (hx - camX) * k + sx, hyS = H / 2 + (hy - camY) * k + sy;
    const R = Math.hypot(W, H) / 2;
    const night = ctx.createRadialGradient(hxS, hyS, lr * k * 0.9, hxS, hyS, R);
    night.addColorStop(0, `rgba(${AREAS[area].night},0)`);
    night.addColorStop(1, `rgba(${AREAS[area].night},0.58)`);
    ctx.fillStyle = night;
    ctx.fillRect(0, 0, W, H);

    // fireflies
    ctx.globalCompositeOperation = "lighter";
    for (const fl of flies) {
      const blink = red ? 0.6 : 0.35 + 0.65 * Math.max(0, Math.sin(time * fl.s * 1.7 + fl.p));
      let x = ((fl.x - camX * 0.6 + time * 8 * fl.s) % 1400 + 1400) % 1400 - 700;
      let y = ((fl.y - camY * 0.6 + Math.sin(time * 0.6 + fl.p) * 20) % 1400 + 1400) % 1400 - 700;
      x = W / 2 + x * k; y = H / 2 + y * k;
      if (x < -20 || y < -20 || x > W + 20 || y > H + 20) continue;
      ctx.globalAlpha = blink;
      const s = 10 * k;
      ctx.drawImage(glows.firefly, x - s, y - s, s * 2, s * 2);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";

    // bosses off screen: a small arrow at the edge
    for (const c of S.cre) {
      if (!c.alive || c.kind !== 3) continue;
      const x = W / 2 + (c.x - camX) * k, y = H / 2 + (c.y - camY) * k;
      if (x > 0 && x < W && y > 0 && y < H) continue;
      const m = 22;
      const ex = Math.max(m, Math.min(W - m, x)), ey = Math.max(m, Math.min(H - m, y));
      const a = Math.atan2(y - H / 2, x - W / 2);
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(a);
      ctx.fillStyle = "#f2a900";
      ctx.strokeStyle = "#1a2230";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(12, 0); ctx.lineTo(-8, -9); ctx.lineTo(-8, 9); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }

  function drawNut(x, y, acorn, v, scale = 1) {
    const s = (acorn ? 7 : 5 + Math.min(4, v)) * scale;
    ctx.fillStyle = acorn ? "#8bc34a" : "#c08a4a";
    ctx.strokeStyle = "#3b2414";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(x, y, s * 0.8, s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = acorn ? "#6d4c2f" : "#8a5a2b";
    ctx.beginPath();
    ctx.ellipse(x, y - s * 0.65, s * 0.85, s * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // The gun in Hamsti's paws, pointing where the last volley went. Tiers: slingshot, double
  // slingshot, nut blaster, nut cannon.
  function drawGun(x, y, tier) {
    ctx.save();
    ctx.translate(x + flashX * 18, y + 8 + flashY * 14);
    ctx.rotate(Math.atan2(flashY, flashX));
    ctx.scale(1.5, flashX < 0 ? -1.5 : 1.5);
    ctx.translate(-recoil * 4, 0);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.strokeStyle = "#1a2230";
    ctx.lineWidth = 1.6;
    const col = GUN_COL[tier];
    if (tier <= 1) {
      for (const off of tier ? [-5, 5] : [0]) {
        ctx.strokeStyle = col;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(-6, off); ctx.lineTo(2, off);
        ctx.moveTo(2, off); ctx.lineTo(9, off - 5);
        ctx.moveTo(2, off); ctx.lineTo(9, off + 5);
        ctx.stroke();
        ctx.strokeStyle = "#e9c46a";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(9, off - 5); ctx.lineTo(4 - recoil * 3, off); ctx.lineTo(9, off + 5);
        ctx.stroke();
      }
    } else {
      const len = tier === 2 ? 18 : 22, th = tier === 2 ? 7 : 10;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.roundRect(-6, -th / 2, len, th, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = tier === 2 ? "#f2a900" : "#e9c46a";
      ctx.fillRect(len * 0.35 - 6, -th / 2, 3, th);
      if (tier === 3) ctx.fillRect(len * 0.7 - 6, -th / 2, 3, th);
      // muzzle
      ctx.fillStyle = "#1a2230";
      ctx.fillRect(len - 7, -th / 2 - 1.5, 3, th + 3);
      // nut magazine
      ctx.fillStyle = "#c08a4a";
      ctx.beginPath();
      ctx.arc(-1, th / 2 + 3, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // A gun chest from a boss: a little treasure box that bobs and glows
  function drawChest(x, y) {
    const bob = Math.sin(time * 4) * 2;
    const gs = 50 + Math.sin(time * 6) * 6;
    ctx.globalCompositeOperation = "lighter";
    ctx.drawImage(glows.firefly, x - gs / 2, y - gs / 2 + bob, gs, gs);
    ctx.globalCompositeOperation = "source-over";
    ctx.save();
    ctx.translate(x, y + bob);
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = "#1a2230";
    ctx.fillStyle = "#8a5a2b";
    ctx.beginPath();
    ctx.roundRect(-11, -4, 22, 13, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#a8743a";
    ctx.beginPath();
    ctx.roundRect(-12, -11, 24, 8, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#f2a900";
    ctx.fillRect(-2.5, -6, 5, 7);
    ctx.strokeRect(-2.5, -6, 5, 7);
    ctx.restore();
  }

  function drawHamsti(S, x, y, red, lift = 0) {
    const col = cols[S.art];
    const moving = S.hvx !== 0 || S.hvy !== 0;
    const sp = Math.min(1, Math.sqrt(S.hvx * S.hvx + S.hvy * S.hvy) / 160);
    const bob = moving && !red ? Math.abs(Math.sin(time * 13)) * 4 * sp : 0;
    // shadow (stays on the ground and shrinks while Hamsti jumps)
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.beginPath();
    ctx.ellipse(x, y + 24, Math.max(8, 19 - bob - lift * 0.3), 6 - lift * 0.08, 0, 0, Math.PI * 2);
    ctx.fill();
    y -= lift;
    // ring
    ctx.strokeStyle = col.light;
    ctx.lineWidth = 3.5;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.arc(x, y, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    // the arrow on the ring: the way he shoots when aiming by hand
    if (S.faceX || S.faceY) {
      const fl = Math.hypot(S.faceX, S.faceY) || 1;
      const fx = S.faceX / fl, fy = S.faceY / fl;
      const tipX = x + fx * 50, tipY = y + fy * 50;
      ctx.fillStyle = col.light;
      ctx.strokeStyle = "#1a2230";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(x + fx * 36 - fy * 9, y + fy * 36 + fx * 9);
      ctx.lineTo(x + fx * 40, y + fy * 40);
      ctx.lineTo(x + fx * 36 + fy * 9, y + fy * 36 - fx * 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // body
    const hurt = S.iframes > 0;
    const img = hurt ? hamstiOops : hamsti;
    if (ready(img)) {
      const s = 62;
      const blink = hurt && !red && Math.floor(time * 16) % 2 === 0;
      ctx.globalAlpha = blink ? 0.45 : 1;
      ctx.save();
      ctx.translate(x - (red ? 0 : flashX * recoil * 4), y - bob - (red ? 0 : flashY * recoil * 4));
      if (S.hvx < 0) ctx.scale(-1, 1);
      if (!red) {
        // lean into the walk, waddle a little, squash on each volley
        ctx.rotate(Math.abs(S.hvx) / 165 * 0.12 + (moving ? Math.sin(time * 13) * 0.08 * sp : 0));
        const sq = recoil * 0.08;
        ctx.scale(1 + sq, 1 - sq);
      }
      ctx.drawImage(img, -s / 2, -s / 2 - 4, s, s);
      ctx.restore();
      ctx.globalAlpha = 1;
    } else {
      ctx.fillStyle = "#e8a65d";
      ctx.beginPath();
      ctx.arc(x, y, 18, 0, Math.PI * 2);
      ctx.fill();
    }
    // the article, big
    const a = artLabels[S.art].l;
    ctx.drawImage(a.c, x - a.w / 2, y - 34 - a.h * 0.95, a.w, a.h);
    // HP bar under Hamsti
    const f = Math.max(0, S.hp / S.stats.maxHp);
    ctx.fillStyle = "rgba(10,14,28,0.75)";
    ctx.fillRect(x - 24, y + 31, 48, 6);
    ctx.fillStyle = f > 0.5 ? "#4ade80" : f > 0.25 ? "#facc15" : "#f87171";
    ctx.fillRect(x - 24, y + 31, 48 * f, 6);
  }

  return {
    resize,
    draw,
    sparks,
    ring,
    popup,
    popArt,
    shake: (n) => { shake = Math.max(shake, n); },
    /** A volley left Hamsti toward (dx, dy): recoil and muzzle flash. */
    fire(dx, dy, art) {
      const l = Math.sqrt(dx * dx + dy * dy) || 1;
      flashX = dx / l; flashY = dy / l; flashArt = art; recoil = 1;
    },
    colours: () => cols,
    worldToScreen: (S, x, y) => (camOn ? [W / 2 + (x - camX) * k, H / 2 + (y - camY) * k] : [W / 2 + (x - S.hx) * k, H / 2 + (y - S.hy) * k]),
    clearLabels: () => { labels = new Map(); makeArtLabels(); },
    get scale() { return k; },
  };
}

