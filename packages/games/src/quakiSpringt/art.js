// Quaki springt: the painted backdrop behind the tower. Our own look: flat shapes in the brand
// palette, one place per level (A1 Marktplatz, A2 Bahnhof, B1 Rathaus, B2 Universität, C1
// Bibliothek at sunset). Two skyline layers sink as Quaki climbs the level (parallax), clouds
// drift (not with reduced motion). Shapes come from a fixed hash, so the town looks the same on
// every visit. Cosmetic only: nothing here touches the run.

const hash = (n) => {
  let x = (n * 2654435761) >>> 0;
  x ^= x >>> 16;
  x = Math.imul(x, 0x45d9f3b) >>> 0;
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
};

export const PLACES = [
  { sky: ["#9fdcff", "#e9f8ff"], far: "#a9d3c0", mid: "#7fb59c", roof: "#d0643f", accent: "#f2a900", sun: "#fff3b0" }, // Marktplatz
  { sky: ["#8fcaf0", "#f1f4ea"], far: "#b3bfd0", mid: "#8a99b0", roof: "#6b7a90", accent: "#e35d4f", sun: "#fff6c8" }, // Bahnhof
  { sky: ["#f6c98c", "#fdf1dc"], far: "#e0bf8f", mid: "#c49a63", roof: "#8f5a2e", accent: "#0d9488", sun: "#fff0c0" }, // Rathaus
  { sky: ["#b9b2ec", "#f2effc"], far: "#c4b8e6", mid: "#9a8acb", roof: "#7a4b6a", accent: "#f2a900", sun: "#fff4d6" }, // Universität
  { sky: ["#25356f", "#f39a62"], far: "#5a4f86", mid: "#3a3566", roof: "#2b2750", accent: "#ffd27a", sun: "#ffcf7a" }, // Bibliothek, Abend
];

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** One building of the level's kind, standing on (x, base). */
function building(ctx, level, x, base, bw, bh, k, pl, windows) {
  ctx.fillRect(x, base - bh, bw, bh + 400);
  if (level === 0 || level === 2) {
    // gabled roof
    ctx.beginPath();
    ctx.moveTo(x - 3, base - bh);
    ctx.lineTo(x + bw / 2, base - bh - bw * 0.55);
    ctx.lineTo(x + bw + 3, base - bh);
    ctx.fill();
  } else if (level === 1) {
    // flat roof, chimney
    if (hash(k * 7) > 0.5) ctx.fillRect(x + bw * 0.7, base - bh - 10, 6, 10);
  } else if (level === 3) {
    // pediment
    ctx.beginPath();
    ctx.moveTo(x - 4, base - bh);
    ctx.lineTo(x + bw / 2, base - bh - 14);
    ctx.lineTo(x + bw + 4, base - bh);
    ctx.fill();
  } else {
    // little domes and spires
    if (hash(k * 5) > 0.6) { ctx.beginPath(); ctx.arc(x + bw / 2, base - bh, bw * 0.35, Math.PI, 0); ctx.fill(); }
    else { ctx.beginPath(); ctx.moveTo(x + bw * 0.3, base - bh); ctx.lineTo(x + bw / 2, base - bh - 22); ctx.lineTo(x + bw * 0.7, base - bh); ctx.fill(); }
  }
  if (windows) {
    const prev = ctx.fillStyle;
    ctx.fillStyle = windows;
    for (let wy = base - bh + 8; wy < base - 6; wy += 14) {
      for (let wx = x + 5; wx < x + bw - 8; wx += 11) if (hash(k * 31 + wx * 3 + wy) > 0.35) ctx.fillRect(wx, wy, 5, 7);
    }
    ctx.fillStyle = prev;
  }
}

/** The landmark of the level, big, on the mid layer. */
function landmark(ctx, level, x, base, pl) {
  ctx.save();
  if (level === 0) {
    // church with spire + market stalls
    ctx.fillRect(x, base - 90, 46, 400);
    ctx.beginPath(); ctx.moveTo(x - 2, base - 90); ctx.lineTo(x + 23, base - 170); ctx.lineTo(x + 48, base - 90); ctx.fill();
    ctx.fillStyle = pl.accent;
    ctx.beginPath(); ctx.arc(x + 23, base - 70, 7, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i % 2 ? "#ffffff" : pl.roof;
      ctx.beginPath(); ctx.moveTo(x + 60 + i * 26, base - 22); ctx.lineTo(x + 72 + i * 26, base - 34); ctx.lineTo(x + 84 + i * 26, base - 22); ctx.fill();
    }
  } else if (level === 1) {
    // station hall with an arched roof and a clock
    ctx.fillRect(x, base - 60, 150, 400);
    ctx.beginPath(); ctx.moveTo(x, base - 60); ctx.quadraticCurveTo(x + 75, base - 120, x + 150, base - 60); ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(x + 75, base - 78, 10, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#1a2230"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x + 75, base - 78); ctx.lineTo(x + 75, base - 85); ctx.moveTo(x + 75, base - 78); ctx.lineTo(x + 80, base - 78); ctx.stroke();
  } else if (level === 2) {
    // town hall with a clock tower
    ctx.fillRect(x, base - 70, 120, 400);
    ctx.fillRect(x + 48, base - 150, 24, 90);
    ctx.beginPath(); ctx.moveTo(x + 44, base - 150); ctx.lineTo(x + 60, base - 180); ctx.lineTo(x + 76, base - 150); ctx.fill();
    ctx.fillStyle = pl.accent;
    ctx.beginPath(); ctx.arc(x + 60, base - 128, 7, 0, Math.PI * 2); ctx.fill();
  } else if (level === 3) {
    // university: columns under a pediment
    ctx.fillRect(x, base - 20, 160, 400);
    ctx.beginPath(); ctx.moveTo(x - 6, base - 90); ctx.lineTo(x + 80, base - 128); ctx.lineTo(x + 166, base - 90); ctx.fill();
    ctx.fillRect(x - 4, base - 96, 168, 10);
    for (let i = 0; i < 6; i++) ctx.fillRect(x + 8 + i * 28, base - 86, 10, 66);
  } else {
    // library dome
    ctx.fillRect(x, base - 60, 130, 400);
    ctx.beginPath(); ctx.arc(x + 65, base - 60, 46, Math.PI, 0); ctx.fill();
    ctx.fillRect(x + 61, base - 124, 8, 20);
    ctx.fillStyle = pl.accent;
    for (let i = 0; i < 5; i++) ctx.fillRect(x + 10 + i * 24, base - 44, 10, 18);
  }
  ctx.restore();
}

/**
 * The whole backdrop in screen pixels.
 * progress: 0 at the level's start, 1 at its top. The skyline sinks as he climbs.
 */
export function drawBackdrop(ctx, { w, h, level, progress, time, reduced }) {
  const pl = PLACES[level] ?? PLACES[0];
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, pl.sky[0]);
  sky.addColorStop(1, pl.sky[1]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  // sun (or the evening sun on C1), low and big
  ctx.fillStyle = pl.sun;
  ctx.globalAlpha = 0.8;
  ctx.beginPath();
  ctx.arc(w * 0.78, h * (level === 4 ? 0.62 : 0.16) + progress * h * 0.1, Math.min(w, h) * 0.07, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  if (level === 4) {
    // first stars
    ctx.fillStyle = "rgba(255,255,255,.8)";
    for (let i = 0; i < 40; i++) ctx.fillRect(hash(i * 3) * w, hash(i * 7 + 1) * h * 0.45, 1.6, 1.6);
  }
  // clouds
  const drift = reduced ? 0 : time * 6;
  ctx.fillStyle = level === 4 ? "rgba(255,210,170,.35)" : "rgba(255,255,255,.75)";
  for (let i = 0; i < 5; i++) {
    const cx = ((hash(i * 11) * (w + 300) + drift * (0.5 + hash(i) * 0.6)) % (w + 300)) - 150;
    const cy = h * (0.08 + hash(i * 13) * 0.35) + progress * h * 0.15;
    const s = 0.6 + hash(i * 17) * 0.8;
    for (const [dx, dy, r] of [[0, 0, 22], [24, -8, 26], [50, 0, 20], [24, 6, 22]]) {
      ctx.beginPath();
      ctx.arc(cx + dx * s, cy + dy * s, r * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // far skyline: sinks slowly as he climbs
  // On C1 the town stays in view: from the roof Quaki looks down over Lindenau.
  const sink = level === 4 ? 0.12 : 1;
  const farBase = h * 0.72 + progress * h * 0.45 * sink;
  ctx.fillStyle = pl.far;
  for (let x = -20, k = 0; x < w + 20; k++) {
    const bw = 26 + hash(k + level * 100) * 34;
    const bh = 30 + hash(k * 3 + level * 100) * 60;
    building(ctx, level, x, farBase, bw, bh, k, pl, null);
    x += bw + 4;
  }
  // mid layer with the landmark, sinks faster
  const midBase = h * 0.86 + progress * h * 0.9 * sink;
  ctx.fillStyle = pl.mid;
  for (let x = -30, k = 0; x < w + 30; k++) {
    const bw = 34 + hash(k * 5 + level * 977) * 40;
    const bh = 24 + hash(k * 9 + level * 977) * 46;
    building(ctx, level, x, midBase, bw, bh, k + 500, pl, level === 4 ? "rgba(255,210,122,.75)" : "rgba(255,255,255,.35)");
    x += bw + 6;
  }
  ctx.fillStyle = pl.mid;
  landmark(ctx, level, w * 0.12, midBase, pl);
  if (w > 700) landmark(ctx, level, w * 0.78, midBase + 10, pl);
}
