// Sharing a game's result: the same helpers for every game. Port of deutschacademy
// src/lib/spielTeilen.js (port-satzregen-polish), in the icanspeak brand (brand/kit/BRAND.md:
// navy ink, the soft brand colours as glows, Fraunces + Inter; no wordmark is typed, the
// picture names the site only by its address). Every text comes in from the game (i18n).
//
//   tagesSeed(spielId)  → { datum: "YYYY-MM-DD", seed }  the same run for everyone that day
//                         (date in UTC, seed = uint32 hash of spielId + datum)
//   teilBild({ spiel, mascot, titel, zahl, zeile, frage, url }) → Promise<Blob>
//                         a 1080×1920 PNG: mascot, game name, one huge number, one line,
//                         the challenge line ("Can you beat that?"), the game's address
//   teileLauf({ text, bild, url }) → "geteilt" | "kopiert" | "abgebrochen"
//                         the share sheet with the picture where the phone can, else text only,
//                         else the text to the clipboard and the picture as a download
//   clipModus()         → true with ?clip=1: hides site chrome and centres a 9:16 stage
//                         (CSS: html.da-clip, below), for recording Reels in OBS

/** FNV-1a: a uint32 from a string, the same on every device. */
function hash32(str) {
  let h = 0x811c9dc5;
  for (const c of String(str)) {
    h ^= c.codePointAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** Today's date in UTC, as YYYY-MM-DD (the learners live in every time zone). */
export function tagesDatum(d = new Date()) {
  return d.toISOString().slice(0, 10);
}

export function tagesSeed(spielId, d = new Date()) {
  const datum = tagesDatum(d);
  return { datum, seed: hash32(`${spielId}${datum}`) };
}

/* ---------------------------------------------------------------- picture ---- */
const W = 1080;
const H = 1920;
const NAVY = "#172A6E";
const BODY = "#38427A";
const MUTED = "#566173";

async function svgImage(svg, size) {
  const sized = svg.replace(/width="\d+" height="\d+"/, `width="${size}" height="${size}"`);
  // As an image (not inline in HTML) an SVG needs its namespace.
  const withNs = sized.includes("xmlns=") ? sized : sized.replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" ');
  const url = URL.createObjectURL(new Blob([withNs], { type: "image/svg+xml" }));
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return img;
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

/** Splits `text` into lines that fit `max` px at the context's current font. */
function wrap(ctx, text, max) {
  const words = String(text ?? "").split(/\s+/).filter(Boolean);
  const lines = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width > max && line) {
      lines.push(line);
      line = w;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/** The size at which `text` fits `max` px, from `start` down. */
function fit(ctx, text, family, weight, start, max) {
  let size = start;
  for (; size > 40; size -= 8) {
    ctx.font = `${weight} ${size}px ${family}`;
    if (ctx.measureText(text).width <= max) break;
  }
  return size;
}

export async function teilBild({ spiel, mascot = null, titel = "", zahl = "", zeile = "", frage = "", url = "" } = {}) {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  const display = '"Fraunces", Georgia, serif';
  const body = '"Inter", "Segoe UI", Arial, sans-serif';
  try {
    await Promise.all([document.fonts.load(`600 120px Fraunces`), document.fonts.load(`600 40px Inter`)]);
  } catch {}

  // White page with a soft sun glow at the top and a soft sky one at the bottom.
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);
  const glow = (x, y, r, c) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, c);
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  };
  glow(W / 2, 420, 640, "rgba(255,226,154,.7)"); // #FFE29A
  glow(W / 2, H - 200, 700, "rgba(191,227,255,.7)"); // #BFE3FF

  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";

  const img = mascot ? await svgImage(mascot, 560).catch(() => null) : null;
  if (img) ctx.drawImage(img, (W - 560) / 2, 150, 560, 560);

  ctx.fillStyle = NAVY;
  const nameSize = fit(ctx, spiel, display, 600, 92, W - 140);
  ctx.font = `600 ${nameSize}px ${display}`;
  ctx.fillText(spiel, W / 2, 840);

  if (titel) {
    ctx.fillStyle = MUTED;
    ctx.font = `600 48px ${body}`;
    wrap(ctx, titel, W - 160).slice(0, 2).forEach((l, i) => ctx.fillText(l, W / 2, 930 + i * 60));
  }

  ctx.fillStyle = NAVY;
  const zSize = fit(ctx, String(zahl), display, 600, 300, W - 120);
  ctx.font = `600 ${zSize}px ${display}`;
  ctx.fillText(String(zahl), W / 2, 1300);

  if (zeile) {
    ctx.fillStyle = BODY;
    ctx.font = `600 54px ${body}`;
    wrap(ctx, zeile, W - 140).slice(0, 3).forEach((l, i) => ctx.fillText(l, W / 2, 1420 + i * 68));
  }

  if (frage) {
    ctx.fillStyle = NAVY;
    const fSize = fit(ctx, frage, display, 600, 64, W - 120);
    ctx.font = `600 ${fSize}px ${display}`;
    ctx.fillText(frage, W / 2, 1690);
  }
  ctx.fillStyle = MUTED;
  ctx.font = `600 40px ${body}`;
  ctx.fillText(String(url).replace(/^https?:\/\//, ""), W / 2, 1790);

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob"))), "image/png"));
}

/* ---------------------------------------------------------------- sharing ---- */
export async function teileLauf({ text = "", bild = null, url = "" } = {}) {
  const full = url && !text.includes(url) ? `${text}\n${url}` : text;
  const file = bild ? new File([bild], "icanspeak-result.png", { type: "image/png" }) : null;
  try {
    if (file && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], text: full });
      return "geteilt";
    }
    if (navigator.share) {
      await navigator.share({ text: full });
      return "geteilt";
    }
  } catch (err) {
    if (err?.name === "AbortError") return "abgebrochen";
  }
  try {
    await navigator.clipboard.writeText(full);
  } catch {}
  try {
    if (bild) {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(bild);
      a.download = "icanspeak-result.png";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
  } catch {}
  return "kopiert";
}

/* ------------------------------------------------------------------- clip ---- */
let clipStyled = false;
export function clipModus() {
  let on = false;
  try {
    on = new URLSearchParams(location.search).get("clip") === "1";
  } catch {}
  if (on && !clipStyled) {
    clipStyled = true;
    document.documentElement.classList.add("da-clip");
    const style = document.createElement("style");
    style.textContent = `
      html.da-clip body { background: #ffffff; }
      html.da-clip header, html.da-clip footer, html.da-clip nav, html.da-clip .site-nav, html.da-clip [data-site-nav],
      html.da-clip .da-banner, html.da-clip [data-consent], html.da-clip astro-dev-toolbar { display: none !important; }
      html.da-clip [data-clip-stage] { width: min(100vw, calc(100vh * 9 / 16)); max-width: none; min-height: 100vh; margin: 0 auto; font-size: 125%; }`;
    document.head.append(style);
  }
  return on;
}
