// Quaki springt: draws one room of the tower on a canvas. The room (360 × 640, 9:16) is scaled
// to fit the stage and centred; what is left of the stage on the sides shows the level's sky.
// The camera shows the room Quaki is in and slides to the next one in 0.25 s (reduced motion:
// it jumps there). Nothing here changes the run.

import { P } from "./physics.js";
import { mascotSvg } from "virtual:icanspeak/app/lib/mascots.js";
import { drawBackdrop } from "./art.js";

export const THEMES = [
  { sky: ["#bfe8ff", "#eaf7ff"], stone: "#c98d5b", stoneDark: "#9a6440", wood: "#b7793f", far: "#9cc9b3" }, // A1 Marktplatz
  { sky: ["#a9d8f5", "#f4f1e6"], stone: "#8f9aa8", stoneDark: "#5f6b7a", wood: "#a0663a", far: "#a8b4c4" }, // A2 Bahnhof
  { sky: ["#f9d9a7", "#fdf3e1"], stone: "#d6b27c", stoneDark: "#a8834f", wood: "#8f5a2e", far: "#e3c08c" }, // B1 Rathaus
  { sky: ["#c7c2ef", "#f1eefc"], stone: "#a6705a", stoneDark: "#76493a", wood: "#7a4b2a", far: "#b8aee0" }, // B2 Universität
  { sky: ["#1f3b73", "#f6a96b"], stone: "#6d6f86", stoneDark: "#474861", wood: "#6b4426", far: "#3b4c80" }, // C1 Bibliothek, Dach
];

const PAD_GREEN = "#3fa34d";
const PAD_DARK = "#24733a";

/** Quaki as images, one per pose, rasterised from the mascot drawing. */
const svgImg = (name, expr) => {
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(mascotSvg({ name, expr, size: 200, label: "" }).replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" '))}`;
  return img;
};

function quakiImages() {
  const poses = { stand: "happy", charge: "thinking", jump: "celebrate", splat: "oops" };
  const out = {};
  for (const [k, expr] of Object.entries(poses)) {
    const img = new Image();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(mascotSvg({ name: "quaki", expr, size: 200, label: "" }).replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" '))}`;
    out[k] = img;
  }
  return out;
}

export function createRenderer(canvas, { reduced = () => false } = {}) {
  const ctx = canvas.getContext("2d");
  const imgs = quakiImages();
  let w = 0, h = 0, dpr = 1;
  let camY = null;
  let fade = 0;
  let shake = 0;
  const parts = []; // dust and splashes, world coordinates
  const crew = ["bruno", "regi", "hamsti"].map((n) => svgImg(n, "celebrate"));

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const r = canvas.getBoundingClientRect();
    w = Math.max(1, r.width);
    h = Math.max(1, r.height);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }

  /** Scale and offset of the room on the stage. */
  function view() {
    const s = Math.min(w / P.ROOM_W, h / P.ROOM_H);
    return { s, ox: (w - P.ROOM_W * s) / 2, oy: (h - P.ROOM_H * s) / 2 };
  }

  function wrap(text, maxW, font) {
    ctx.font = font;
    const words = text.split(" ");
    const lines = [];
    let line = "";
    for (const word of words) {
      const t = line ? `${line} ${word}` : word;
      if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = word; }
      else line = t;
    }
    if (line) lines.push(line);
    return lines;
  }

  function roundRect(x, y, ww, hh, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + ww, y, x + ww, y + hh, r);
    ctx.arcTo(x + ww, y + hh, x, y + hh, r);
    ctx.arcTo(x, y + hh, x, y, r);
    ctx.arcTo(x, y, x + ww, y, r);
    ctx.closePath();
  }

  function drawTiles(world, room, theme) {
    const top = room.y / P.TILE;
    for (let r = top - 1; r < top + P.ROWS + 1; r++) {
      if (r < 0 || r >= world.R) continue;
      const row = world.grid[r];
      for (let c = 0; c < P.COLS; c++) {
        const ch = row[c];
        const x = c * P.TILE, y = r * P.TILE;
        if (ch === "#") {
          ctx.fillStyle = theme.stone;
          ctx.fillRect(x, y, P.TILE, P.TILE);
          ctx.fillStyle = theme.stoneDark;
          // brick joints
          ctx.fillRect(x, y + P.TILE - 2, P.TILE, 2);
          ctx.fillRect(x + ((r % 2) ? 4 : 14), y, 2, P.TILE - 2);
          const above = r > 0 ? world.grid[r - 1][c] : ".";
          if (above !== "#" && above !== "/" && above !== "\\") {
            ctx.fillStyle = "rgba(255,255,255,.35)";
            ctx.fillRect(x, y, P.TILE, 3);
          }
        } else if (ch === "=") {
          ctx.fillStyle = theme.wood;
          ctx.fillRect(x, y, P.TILE, P.TILE - 6);
          ctx.fillStyle = "rgba(0,0,0,.18)";
          ctx.fillRect(x, y + P.TILE - 8, P.TILE, 2);
          ctx.fillRect(x + P.TILE - 1, y, 1, P.TILE - 6);
          ctx.fillStyle = "rgba(255,255,255,.3)";
          ctx.fillRect(x, y, P.TILE, 2);
        } else if (ch === "/" || ch === "\\") {
          ctx.fillStyle = "#c0504d";
          ctx.beginPath();
          if (ch === "/") { ctx.moveTo(x, y + P.TILE); ctx.lineTo(x + P.TILE, y); ctx.lineTo(x + P.TILE, y + P.TILE); }
          else { ctx.moveTo(x, y); ctx.lineTo(x + P.TILE, y + P.TILE); ctx.lineTo(x, y + P.TILE); }
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = "#8f3532";
          ctx.lineWidth = 2;
          ctx.beginPath();
          if (ch === "/") { ctx.moveTo(x, y + P.TILE); ctx.lineTo(x + P.TILE, y); }
          else { ctx.moveTo(x, y); ctx.lineTo(x + P.TILE, y + P.TILE); }
          ctx.stroke();
        }
      }
    }
  }

  /** A plank of wood (moving and crumbling platforms). */
  function plank(x, y, ww, theme, { cracked = false } = {}) {
    ctx.fillStyle = theme.wood;
    roundRect(x, y, ww, P.TILE - 6, 4);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.35)";
    ctx.fillRect(x + 2, y, ww - 4, 2);
    ctx.fillStyle = "rgba(0,0,0,.2)";
    ctx.fillRect(x + 2, y + P.TILE - 9, ww - 4, 2);
    if (cracked) {
      ctx.strokeStyle = "rgba(40,20,10,.55)";
      ctx.lineWidth = 1.2;
      for (let cx = x + 7; cx < x + ww - 4; cx += 13) {
        ctx.beginPath();
        ctx.moveTo(cx, y + 1); ctx.lineTo(cx + 3, y + 6); ctx.lineTo(cx - 1, y + 10); ctx.lineTo(cx + 2, y + P.TILE - 7);
        ctx.stroke();
      }
    }
  }

  /** Moving platforms, with a faint rail showing where they go. */
  function drawMovers(world, run, near) {
    world.movers.forEach((m, i) => {
      if (!near(m.room)) return;
      const a = run.sim.moverAt(i);
      const theme = THEMES[world.rooms[m.room].level] ?? THEMES[0];
      ctx.strokeStyle = "rgba(26,34,48,.18)";
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      if (m.kind === "x") { ctx.moveTo(m.x0 - m.amp + 4, m.y0 + 7); ctx.lineTo(m.x0 + m.w + m.amp - 4, m.y0 + 7); }
      else { ctx.moveTo(m.x0 + m.w / 2, m.y0 - m.amp); ctx.lineTo(m.x0 + m.w / 2, m.y0 + m.amp + P.TILE); }
      ctx.stroke();
      ctx.setLineDash([]);
      plank(a.x, a.y, m.w, theme);
      // little arrows on the plank
      ctx.fillStyle = "rgba(255,255,255,.7)";
      ctx.font = "700 9px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(m.kind === "x" ? "◀ ▶" : "▲▼", a.x + m.w / 2, a.y + 7);
    });
  }

  /** Crumbling platforms: cracked, they shake before they fall, then show as a ghost outline. */
  function drawCrumbles(world, run, near, time) {
    world.crumbles.forEach((k, i) => {
      if (!near(k.room)) return;
      const st = run.sim.crumbleState(i);
      const x = k.c0 * P.TILE, y = k.r * P.TILE, ww = (k.c1 - k.c0 + 1) * P.TILE;
      const theme = THEMES[world.rooms[k.room].level] ?? THEMES[0];
      if (st === -1) {
        ctx.strokeStyle = "rgba(26,34,48,.22)";
        ctx.setLineDash([3, 4]);
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x + 1, y + 1, ww - 2, P.TILE - 8);
        ctx.setLineDash([]);
        return;
      }
      const wob = st > 0 && !reduced() ? Math.sin(time * 60) * 2 * (0.3 + st) : 0;
      plank(x + wob, y + st * 3, ww, theme, { cracked: true });
    });
  }

  /** Pretzels, spring feathers, soap bubbles: they bob a little until taken. */
  function drawItems(world, run, near, time) {
    world.items.forEach((it, i) => {
      if (!near(it.room) || run.sim.itemTaken(i)) return;
      const bob = reduced() ? 0 : Math.sin(time * 3 + i) * 2;
      const x = it.x, y = it.y + bob;
      ctx.save();
      ctx.translate(x, y);
      if (it.kind === "brezel") {
        ctx.strokeStyle = "#a0521d";
        ctx.lineWidth = 3.4;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(-6, 6); ctx.bezierCurveTo(-12, -2, -6, -9, 0, -2); ctx.bezierCurveTo(6, -9, 12, -2, 6, 6);
        ctx.moveTo(-6, 6); ctx.lineTo(4, -1);
        ctx.moveTo(6, 6); ctx.lineTo(-4, -1);
        ctx.stroke();
        ctx.fillStyle = "#fff";
        for (const [dx, dy] of [[-7, 0], [7, 0], [0, 3]]) ctx.fillRect(dx, dy, 1.4, 1.4);
      } else if (it.kind === "feder") {
        // glow, then a feather
        ctx.fillStyle = "rgba(250,204,21,.28)";
        ctx.beginPath(); ctx.arc(0, 0, 12 + Math.sin(time * 5) * 1.5, 0, Math.PI * 2); ctx.fill();
        ctx.rotate(-0.6);
        ctx.fillStyle = "#38bdf8";
        ctx.beginPath(); ctx.ellipse(0, -1, 4, 10, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#0c4a6e"; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(0, 11); ctx.lineTo(0, -10); ctx.stroke();
      } else {
        drawBubble(0, 0, 10, time);
      }
      ctx.restore();
    });
  }

  function drawBubble(x, y, r, time) {
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    g.addColorStop(0, "rgba(255,255,255,.85)");
    g.addColorStop(0.5, "rgba(186,230,253,.25)");
    g.addColorStop(1, "rgba(244,114,182,.45)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r + Math.sin(time * 4) * 0.6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,.8)";
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  /** Flies: a dark body, flapping wings. */
  function drawFlies(world, run, near, time) {
    world.flies.forEach((f, i) => {
      if (!near(f.room)) return;
      const p = run.sim.flyAt(i);
      if (!p) return;
      const flap = reduced() ? 0.5 : (Math.sin(time * 50 + i) + 1) / 2;
      ctx.fillStyle = "rgba(255,255,255,.75)";
      ctx.beginPath(); ctx.ellipse(p.x - 4, p.y - 4 - flap * 2, 4, 2.5 + flap * 1.5, -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(p.x + 4, p.y - 4 - flap * 2, 4, 2.5 + flap * 1.5, 0.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#1f2937";
      ctx.beginPath(); ctx.ellipse(p.x, p.y, 5, 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ef4444";
      ctx.beginPath(); ctx.arc(p.x + 3, p.y - 1, 1.4, 0, Math.PI * 2); ctx.fill();
    });
  }

  /** The room's bird: first a blinking warning at the side it comes from, then the bird. */
  function drawBird(run, room, time) {
    const b = run.sim.birdAt();
    if (!b) return;
    if (b.warn) {
      if (Math.floor(b.u / 10) % 2 && !reduced()) return;
      const x = b.x > 0 ? P.ROOM_W - 16 : 16;
      ctx.fillStyle = "#dc2626";
      ctx.beginPath(); ctx.arc(x, b.y, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = "800 15px Fredoka, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("!", x, b.y + 1);
      return;
    }
    ctx.save();
    let y = b.y;
    let rot = 0;
    if (b.hit === 2) {
      // bonked: it tumbles down out of the room
      const k = (b.u - P.BIRD_WARN) / 120;
      y += k * k * 80;
      rot = k * 8;
    }
    ctx.translate(b.x, y);
    ctx.rotate(rot);
    ctx.scale(b.dir, 1); // drawn facing right
    const flap = reduced() ? 0 : Math.sin(time * 22);
    // body
    ctx.fillStyle = "#475569";
    ctx.beginPath(); ctx.ellipse(0, 0, 13, 8, 0, 0, Math.PI * 2); ctx.fill();
    // wing
    ctx.fillStyle = "#334155";
    ctx.beginPath(); ctx.moveTo(-4, -2); ctx.lineTo(4, -2); ctx.lineTo(-2, -12 * flap - 2); ctx.closePath(); ctx.fill();
    // tail
    ctx.beginPath(); ctx.moveTo(-11, -2); ctx.lineTo(-19, -6); ctx.lineTo(-18, 3); ctx.closePath(); ctx.fill();
    // head, angry eye, beak
    ctx.fillStyle = "#475569";
    ctx.beginPath(); ctx.arc(11, -4, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(13, -5, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#111827";
    ctx.beginPath(); ctx.arc(13.6, -5, 1.1, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#111827"; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(10, -9); ctx.lineTo(15.5, -7.5); ctx.stroke();
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath(); ctx.moveTo(16, -5); ctx.lineTo(23, -3); ctx.lineTo(16, -1); ctx.closePath(); ctx.fill();
    if (b.hit === 2) {
      ctx.fillStyle = "#fde047";
      ctx.font = "700 10px system-ui, sans-serif";
      ctx.fillText("✦", 4, -16);
    }
    ctx.restore();
  }

  function drawTongue(run) {
    const t = run.sim.tongue();
    if (!t || t.len < 1) return;
    ctx.strokeStyle = "#f472b6";
    ctx.lineWidth = 3.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(t.x, t.y);
    ctx.lineTo(t.x + t.dir * t.len, t.y);
    ctx.stroke();
    ctx.fillStyle = "#db2777";
    ctx.beginPath(); ctx.arc(t.x + t.dir * t.len, t.y, 4, 0, Math.PI * 2); ctx.fill();
  }

  /** C1 gusts: streaks blowing across the room. */
  function drawWind(run, room, time) {
    const dir = run.sim.wind();
    if (!dir) return;
    ctx.strokeStyle = "rgba(255,255,255,.55)";
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 14; i++) {
      const y = room.y + ((i * 97) % P.ROOM_H);
      const len = 24 + (i % 4) * 10;
      const x = (((time * 420 + i * 131) % (P.ROOM_W + 120)) - 60);
      const xx = dir > 0 ? x : P.ROOM_W - x;
      ctx.beginPath(); ctx.moveTo(xx, y); ctx.lineTo(xx - dir * len, y); ctx.stroke();
    }
  }

  function drawFlags(world, run) {
    world.flags.forEach((f, i) => {
      const on = run.mode === "sanft";
      const got = run.s.flag >= i;
      ctx.globalAlpha = on ? 1 : 0.35;
      ctx.fillStyle = "#475569";
      ctx.fillRect(f.x - 1, f.y - 34, 2, 34);
      ctx.fillStyle = got ? "#16a34a" : "#f2a900";
      ctx.beginPath();
      ctx.moveTo(f.x + 1, f.y - 34);
      ctx.lineTo(f.x + 18, f.y - 28);
      ctx.lineTo(f.x + 1, f.y - 22);
      ctx.fill();
      ctx.globalAlpha = 1;
    });
    const g = world.goal;
    if (g) {
      ctx.fillStyle = "#f2a900";
      ctx.beginPath();
      const cx = g.x + P.TILE / 2, cy = g.y + P.TILE / 2;
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const rr = i % 2 ? 5 : 11;
        ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
      }
      ctx.fill();
    }
  }

  function drawPads(world, run, time) {
    world.pads.forEach((p, i) => {
      const st = run.sim.padState(i);
      const x0 = p.c0 * P.TILE, x1 = (p.c1 + 1) * P.TILE, cx = (x0 + x1) / 2;
      let y = p.y + 6;
      const plan = run.plan.get(p.room);
      const text = plan ? plan.slots[p.slot] : "";
      if (st === -1) {
        // under water: rings where it was
        ctx.strokeStyle = "rgba(37,99,235,.35)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(cx, y + 4, (x1 - x0) / 2 + Math.sin(time * 3) * 3, 5, 0, 0, Math.PI * 2);
        ctx.stroke();
        return;
      }
      const wob = st > 0 ? Math.sin(time * 40) * 2 * st : 0;
      y += st * 8;
      ctx.fillStyle = PAD_DARK;
      ctx.beginPath();
      ctx.ellipse(cx + wob, y + 3, (x1 - x0) / 2, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PAD_GREEN;
      ctx.beginPath();
      ctx.ellipse(cx + wob, y, (x1 - x0) / 2, 7, 0, 0.25, Math.PI * 2 - 0.25);
      ctx.lineTo(cx + wob, y);
      ctx.fill();
      if (!text) return;
      // the answer on a little card above the pad
      const font = "700 12px Fredoka, system-ui, sans-serif";
      ctx.font = font;
      const tw = ctx.measureText(text).width;
      const bw = Math.max(x1 - x0, tw + 12);
      const bx = Math.max(2, Math.min(P.ROOM_W - bw - 2, cx - bw / 2));
      ctx.fillStyle = "rgba(255,255,255,.95)";
      roundRect(bx + wob, y - 30, bw, 20, 6);
      ctx.fill();
      ctx.strokeStyle = PAD_DARK;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = "#1a2230";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, bx + bw / 2 + wob, y - 20);
    });
  }

  // Vine gates over the pads (physics v2): a hedge across the room until the right pad is
  // stood on, then it pulls back to the walls.
  const gateOpenedAt = new Map(); // gate index → time it was first seen open
  function drawGates(world, run, time) {
    (world.gates ?? []).forEach((g, i) => {
      const open = run.sim.gateOpen(i);
      if (open && !gateOpenedAt.has(i)) gateOpenedAt.set(i, time);
      if (!open) gateOpenedAt.delete(i);
      const k = open ? Math.min(1, (time - gateOpenedAt.get(i)) / 0.6) : 0; // 0 closed … 1 gone
      if (k >= 1) return;
      const half = (P.ROOM_W / 2) * (1 - k);
      const y = g.y + 4;
      ctx.save();
      ctx.globalAlpha = 1 - k * 0.6;
      for (const [x0, w] of [[0, half], [P.ROOM_W - half, half]]) {
        ctx.fillStyle = "#166534";
        roundRect(x0, y, w, 12, 6);
        ctx.fill();
        // leaves along the vine
        ctx.fillStyle = "#22c55e";
        for (let x = x0 + 8; x < x0 + w - 4; x += 14) {
          const sway = Math.sin(time * 2 + x / 30) * 1.5;
          ctx.beginPath();
          const ly = Math.floor(x / 14) % 2 ? y + 2 : y + 10;
          ctx.ellipse(x, ly + sway, 5, 3, 0.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    });
  }

  function drawSigns(world, run) {
    for (const sg of world.signs) {
      const plan = run.plan.get(sg.room);
      if (!plan) continue;
      const st = run.answers.get(sg.room);
      const reveal = st?.revealed;
      const bw = 168;
      const left = sg.x + P.TILE / 2 < P.ROOM_W / 2;
      const bx = left ? Math.max(2, sg.x - 6) : Math.min(P.ROOM_W - bw - 2, sg.x + P.TILE + 6 - bw);
      const font = "600 11.5px Fredoka, system-ui, sans-serif";
      const q = reveal ? plan.q.q.replace("___", plan.q.a[0]) : plan.q.q;
      const lines = wrap(q, bw - 14, font);
      // Sanft, after a wrong pad: the rule under the question, in green.
      const rule = reveal ? wrap(plan.q.r, bw - 14, "500 10px Fredoka, system-ui, sans-serif") : [];
      const bh = 12 + lines.length * 14 + rule.length * 12 + (rule.length ? 3 : 0);
      const by = sg.y + P.TILE - 22 - bh;
      // post
      ctx.fillStyle = "#7a4b2a";
      ctx.fillRect(sg.x + P.TILE / 2 - 2, by + bh, 4, sg.y + P.TILE - (by + bh));
      ctx.fillStyle = reveal ? "#ecfdf5" : "#fffbeb";
      roundRect(bx, by, bw, bh, 6);
      ctx.fill();
      ctx.strokeStyle = reveal ? "#16a34a" : "#7a4b2a";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = "#1a2230";
      ctx.font = font;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      lines.forEach((l, i) => ctx.fillText(l, bx + 7, by + 7 + i * 14));
      if (rule.length) {
        ctx.fillStyle = "#15803d";
        ctx.font = "500 10px Fredoka, system-ui, sans-serif";
        rule.forEach((l, i) => ctx.fillText(l, bx + 7, by + 10 + lines.length * 14 + i * 12));
      }
    }
  }

  function drawQuaki(run, time, { ghost = false, sim = run.sim } = {}) {
    const s = sim.s;
    const cx = s.x + P.W / 2, by = s.y + P.H;
    let sx = 1, sy = 1, pose = "stand";
    if (s.mode === "air") {
      pose = s.vy > 300 && s.y - s.apexY > P.QUAAK_AT ? "splat" : "jump";
      const v = Math.min(1, Math.abs(s.vy) / 900);
      sy = 1 + 0.18 * v;
      sx = 1 - 0.12 * v;
    } else if (run.splatUntil && s.tick < run.splatUntil && !ghost) {
      pose = "splat";
      sy = 0.75;
      sx = 1.25;
    } else if (s.mode === "ground" && Math.abs(s.vx) > 20) {
      // walking: a little waddle
      const w = Math.sin(s.tick / 4);
      sy = 1 + 0.07 * w;
      sx = 1 - 0.05 * w;
    }
    const img = imgs[pose];
    const size = 40;
    ctx.save();
    ctx.translate(cx, by + 2);
    ctx.scale((s.face < 0 ? -1 : 1) * sx, sy);
    if (ghost) ctx.globalAlpha = 0.35;
    // just kicked: he blinks while no bird can kick him again
    else if (s.hurt > 0 && Math.floor(s.hurt / 6) % 2) ctx.globalAlpha = 0.45;
    if (img.complete && img.naturalWidth) ctx.drawImage(img, -size / 2, -size + 2, size, size);
    else {
      ctx.fillStyle = "#4ade80";
      ctx.beginPath();
      ctx.ellipse(0, -11, 12, 11, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    if (!ghost && s.bubble) drawBubble(cx, by - 13, 19, run.s.tick / 120);
  }

  /** No blind jumps: what stands in the lowest rows of the room above shows as tabs on the top edge. */
  function drawPreview(world, room) {
    const top = room.y / P.TILE;
    if (top <= 0) return;
    ctx.fillStyle = "rgba(26,34,48,.28)";
    for (let r = top - 6; r < top; r++) {
      if (r < 0) continue;
      const k = top - r; // 1 = right above
      for (let c = 0; c < P.COLS; c++) {
        const ch = world.grid[r][c];
        if (ch === "#" || ch === "=" || ch === "a" || ch === "b" || ch === "c") {
          ctx.globalAlpha = 1 - k * 0.12;
          ctx.fillRect(c * P.TILE + 1, room.y, P.TILE - 2, 3 + (6 - k));
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  /** Bruno, Regi and Hamsti wait on the roof and cheer. */
  function drawCrew(world, time) {
    const g = world.goal;
    if (!g) return;
    crew.forEach((img, i) => {
      if (!img.complete || !img.naturalWidth) return;
      const x = g.x - 50 + i * 40 + (i > 0 ? 20 : 0);
      const hop = reduced() ? 0 : Math.abs(Math.sin(time * 4 + i)) * 4;
      ctx.drawImage(img, x, g.y + P.TILE - 36 - hop, 36, 36);
    });
  }

  function drawParts(dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.t += dt;
      if (p.t > p.life) { parts.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 300 * dt;
      ctx.globalAlpha = 1 - p.t / p.life;
      ctx.fillStyle = p.c;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * (1 + p.t), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /** Effects from the run's events (cosmetic). */
  function fx(type, { x, y, drop = 0, text = "" } = {}) {
    if (type === "land") {
      const big = drop >= 256;
      const n = big ? 16 : drop > 40 ? 6 : 0;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI;
        const sp = (big ? 120 : 60) * (0.5 + Math.random());
        parts.push({ x, y, vx: Math.cos(a) * sp * (i % 2 ? 1 : -1), vy: -Math.sin(a) * sp * 0.5, r: big ? 4 : 2.5, t: 0, life: 0.5, c: "rgba(160,140,110,.8)" });
      }
      if (big) shake = Math.min(1, drop / 1200 + 0.3);
    } else if (type === "sink") {
      for (let i = 0; i < 10; i++) parts.push({ x: x + (Math.random() - 0.5) * 40, y, vx: (Math.random() - 0.5) * 40, vy: -80 - Math.random() * 80, r: 3, t: 0, life: 0.6, c: "rgba(96,165,250,.8)" });
    } else if (type === "jump") {
      for (let i = 0; i < 4; i++) parts.push({ x, y, vx: (Math.random() - 0.5) * 60, vy: -20, r: 2, t: 0, life: 0.3, c: "rgba(255,255,255,.8)" });
    } else if (type === "sparkle" || type === "pop" || type === "feathers") {
      const c = type === "sparkle" ? "rgba(250,204,21,.95)" : type === "pop" ? "rgba(186,230,253,.9)" : "rgba(71,85,105,.85)";
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        parts.push({ x, y, vx: Math.cos(a) * 90, vy: Math.sin(a) * 90 - 40, r: type === "feathers" ? 2.6 : 2, t: 0, life: 0.45, c });
      }
    }
    if (type === "text") pops.push({ x, y, text, t: 0 });
  }

  /** "+1", "Blase!" and the like, floating up from where it happened. */
  const pops = [];
  function drawPops(dt) {
    ctx.font = "800 13px Fredoka, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let i = pops.length - 1; i >= 0; i--) {
      const p = pops[i];
      p.t += dt;
      if (p.t > 0.9) { pops.splice(i, 1); continue; }
      ctx.globalAlpha = 1 - p.t / 0.9;
      ctx.lineWidth = 3;
      ctx.strokeStyle = "rgba(26,34,48,.7)";
      ctx.strokeText(p.text, p.x, p.y - p.t * 30);
      ctx.fillStyle = "#fde047";
      ctx.fillText(p.text, p.x, p.y - p.t * 30);
    }
    ctx.globalAlpha = 1;
  }

  function render(world, run, { time = 0, dt = 0.016, ghost = null, grid = false } = {}) {
    const v = view();
    const theme = THEMES[run.level()] ?? THEMES[0];
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const ri = Math.max(0, Math.min(world.rooms.length - 1, run.sim.room()));
    const room = world.rooms[ri];
    const target = room.y;
    if (camY === null || reduced()) {
      if (camY !== null && camY !== target) fade = 1;
      camY = target;
    } else camY += (target - camY) * Math.min(1, dt * 14);
    if (Math.abs(camY - target) < 0.5) camY = target;

    // backdrop: the level's place, sinking as he climbs the level
    const lvRooms = world.rooms.filter((r) => r.level === room.level);
    const lvBottom = lvRooms[0].y + P.ROOM_H;
    const progress = Math.max(0, Math.min(1, (lvBottom - (camY + P.ROOM_H)) / (lvRooms.length * P.ROOM_H)));
    drawBackdrop(ctx, { w, h, level: room.level, progress, time, reduced: reduced() });

    let sx = 0, sy = 0;
    if (shake > 0 && !reduced()) {
      sx = (Math.random() - 0.5) * shake * 10;
      sy = (Math.random() - 0.5) * shake * 10;
      shake = Math.max(0, shake - dt * 3);
    } else shake = 0;

    ctx.save();
    ctx.translate(v.ox + sx, v.oy + sy);
    ctx.scale(v.s, v.s);
    // the tower's shaft: a light veil so platforms read against the town
    ctx.fillStyle = "rgba(255,255,255,.22)";
    ctx.fillRect(0, 0, P.ROOM_W, P.ROOM_H);
    ctx.beginPath();
    ctx.rect(-40, 0, P.ROOM_W + 80, P.ROOM_H);
    ctx.clip();
    ctx.translate(0, -camY);
    // rooms above/below while the camera slides
    const show = [room, world.rooms[ri + 1], world.rooms[ri - 1]].filter(Boolean);
    for (const r of show) drawTiles(world, r, THEMES[r.level] ?? theme);
    const near = (g) => g >= ri - 1 && g <= ri + 1;
    drawPreview(world, room);
    drawWind(run, room, time);
    drawMovers(world, run, near);
    drawCrumbles(world, run, near, time);
    drawFlags(world, run);
    drawSigns(world, run);
    drawPads(world, run, time);
    drawGates(world, run, time);
    drawItems(world, run, near, time);
    drawFlies(world, run, near, time);
    drawCrew(world, time);
    if (ghost) drawQuaki(run, time, { ghost: true, sim: ghost });
    drawTongue(run);
    drawQuaki(run, time);
    drawBird(run, room, time);
    drawParts(dt);
    drawPops(dt);
    if (grid) {
      ctx.strokeStyle = "rgba(0,0,0,.12)";
      ctx.lineWidth = 0.5;
      for (let c = 0; c <= P.COLS; c++) { ctx.beginPath(); ctx.moveTo(c * P.TILE, room.y); ctx.lineTo(c * P.TILE, room.y + P.ROOM_H); ctx.stroke(); }
      for (let r = 0; r <= P.ROWS; r++) { ctx.beginPath(); ctx.moveTo(0, room.y + r * P.TILE); ctx.lineTo(P.ROOM_W, room.y + r * P.TILE); ctx.stroke(); }
    }
    ctx.restore();
    // tower walls left and right of the room
    ctx.fillStyle = "rgba(26,34,48,.12)";
    ctx.fillRect(v.ox - 6, 0, 6, h);
    ctx.fillRect(v.ox + P.ROOM_W * v.s, 0, 6, h);
    if (fade > 0) {
      ctx.fillStyle = `rgba(255,255,255,${fade * 0.6})`;
      ctx.fillRect(0, 0, w, h);
      fade = Math.max(0, fade - dt * 4);
    }
  }

  return { resize, render, view, fx, reset() { camY = null; parts.length = 0; pops.length = 0; shake = 0; gateOpenedAt.clear(); } };
}
