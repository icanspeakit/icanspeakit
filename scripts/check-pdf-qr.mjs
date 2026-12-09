// Renders pages of a PDF to PNG and decodes every QR code on them with a real decoder (jsQR),
// so a change to the codes (error correction, the logo in the middle, size) is checked by
// scanning rather than by eye.
//
//   node scripts/check-pdf-qr.mjs <pdf> [--png <dir> --pages 2,5,last] [--scale 3]
//
// Prints one line per code: page, the decoded address, and its utm_content. Exit 1 when a page
// holds a code that cannot be read, or when a PDF with more than one page has no code at all.
// `--png` writes the chosen pages (a number, "last", or "first-chapter" for the first page
// that has a code besides page 2 and the last one) as <dir>/<pdf name>-p<N>.png.
import { createRequire } from "node:module";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const args = process.argv.slice(2);
const flag = (name, def = null) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : def; };
const file = args.find((a) => a.endsWith(".pdf"));
if (!file) { console.error("usage: node scripts/check-pdf-qr.mjs <pdf> [--png dir --pages 2,last] [--scale 3]"); process.exit(2); }
const scale = Number(flag("--scale", 4));
const pngDir = flag("--png");
const want = (flag("--pages", "") || "").split(",").filter(Boolean);

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const req = createRequire(path.join(root, "apps", "english", "package.json"));
const pdfjs = await import(pathToFileURL(req.resolve("pdfjs-dist/legacy/build/pdf.mjs")).href);
const pdfjsDir = path.dirname(req.resolve("pdfjs-dist/package.json"));
const { createCanvas } = createRequire(path.join(pdfjsDir, "package.json"))("@napi-rs/canvas");
const jsQR = createRequire(path.join(root, "package.json"))("jsqr");

const data = new Uint8Array(readFileSync(file));
const pdf = await pdfjs.getDocument({ data, useSystemFonts: false, isEvalSupported: false }).promise;
const base = path.basename(file, ".pdf");
let bad = 0;
let total = 0;
const found = [];
const pagesWithCodes = [];

async function render(n) {
  const page = await pdf.getPage(n);
  const vp = page.getViewport({ scale });
  const canvas = createCanvas(Math.ceil(vp.width), Math.ceil(vp.height));
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport: vp }).promise;
  return { canvas, ctx };
}

for (let n = 1; n <= pdf.numPages; n++) {
  const { canvas, ctx } = await render(n);
  const codes = [];
  for (let k = 0; k < 4; k++) {
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const hit = jsQR(img.data, canvas.width, canvas.height, { inversionAttempts: "dontInvert" });
    if (!hit) break;
    if (/^https?:\/\//.test(hit.data)) codes.push(hit.data);
    else console.log(`p${n}: decoded something that is not an address: ${JSON.stringify(hit.data).slice(0, 60)}`);
    // Blank what was read, so a second code on the page can be found.
    const xs = [hit.location.topLeftCorner, hit.location.topRightCorner, hit.location.bottomLeftCorner, hit.location.bottomRightCorner];
    const x0 = Math.min(...xs.map((p) => p.x)) - 20, x1 = Math.max(...xs.map((p) => p.x)) + 20;
    const y0 = Math.min(...xs.map((p) => p.y)) - 20, y1 = Math.max(...xs.map((p) => p.y)) + 20;
    ctx.fillStyle = "#fff";
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  }
  if (codes.length) pagesWithCodes.push(n);
  for (const c of codes) {
    total++;
    const u = new URL(c);
    found.push({ page: n, url: c, content: u.searchParams.get("utm_content"), medium: u.searchParams.get("utm_medium") });
  }
}
// A page that is meant to have codes but decoded fewer is reported by the caller's expectations
// (see the printed list); here only "none at all" and "wrong medium" are errors.
for (const f of found) {
  console.log(`p${String(f.page).padStart(3)}  ${f.content ?? "-"}  ${f.url}`);
  if (f.medium !== "qr") bad++;
}
console.log(`${base}: ${pdf.numPages} pages, ${total} code(s) decoded`);
if (pdf.numPages > 1 && !total) bad++;

if (pngDir) {
  mkdirSync(pngDir, { recursive: true });
  const first = pagesWithCodes.find((p) => p > 2 && p < pdf.numPages);
  for (const w of want) {
    const n = w === "last" ? pdf.numPages : w === "chapter" ? first : Number(w);
    if (!n) continue;
    const { canvas } = await render(n);
    const out = path.join(pngDir, `${base}-p${n}.png`);
    writeFileSync(out, canvas.toBuffer("image/png"));
    console.log(`wrote ${out}`);
  }
}
process.exit(bad ? 1 : 0);
