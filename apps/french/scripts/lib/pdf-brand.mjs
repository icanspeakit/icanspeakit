// The brand's look for generated PDFs, as reusable primitives.
//
// scripts/generate-fakten-pdf.mjs grew these inline and they were good; a second and third
// generator wanting the same cover, the same teal rule under a heading and the same striped
// table made copying them the wrong move. That script is left alone — it works, and a
// refactor of a shipping generator buys nothing here — but everything written after it
// builds on this file, so the downloads look like one set rather than three.
//
// pdfkit's built-in Helvetica is WinAnsi-encoded, which covers ä ö ü ß € — the whole set the
// German content needs. No font files to ship, no licence to check.
import PDFDocument from "pdfkit";
import QRCode from "qrcode";
import { createWriteStream, mkdirSync, existsSync, readFileSync, writeFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { COURSE, ONLINE } from "./pdf-copy.mjs";
import { shortFor } from "../../../../scripts/lib/short-links.mjs";

const FONT_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "fonts");

// The icanspeak brand (brand/kit/BRAND.md, 2026-11-10): navy is the ink of headings and
// accents, the four brand colours are fills only (never text on white), soft sun yellow
// tints the cover band and the pills. The names are historical (the course started teal);
// every generator imports them, so the whole set changes colour here.
export const TEAL = "#172A6E"; // accent: rules, bullets, bars (brand navy)
export const TEAL_DARK = "#172A6E"; // headings, pill text (brand navy)
export const TEAL_SOFT = "#FFE29A"; // cover band, pills, callouts (brand sun, soft)
export const INK = "#1f2547"; // body text: the brand's body navy, darkened for print
export const MUTED = "#566173";
export const BORDER = "#e3e6ee";
export const SURFACE = "#f6f7fb";
// The four brand fills, for the generators that want a colour per level or group.
export const BRAND_FILLS = { sun: "#FFC21A", sky: "#6FD6FF", coral: "#FF6F5E", green: "#4CD98B" };
export const BRAND_SOFT = { sun: "#FFE29A", sky: "#BFE3FF", coral: "#FFC4B8", green: "#BDEFD2" };
export const MARGIN = 56;

/* The "practise online" block at the foot of a page (createDoc's `online`): a QR code in the
   bottom right corner and one line with the same address beside it. The code keeps 6 mm from
   the paper's edges, so home printers do not clip it; its quiet zone reaches higher than the
   usual bottom margin, which is why such a document gets a deeper one. The running head and
   the text under it move up by almost as much, so the books do not grow. */
const MM = 72 / 25.4;
const QR_SIZE = 20 * MM; // the code itself, without its quiet zone: at least 20 mm
const QR_MARGIN_BOTTOM = 86; // text area ends 12 mm above the footer's divider line (H - 52)
const QR_RULE_Y = 52; // the divider line above the footer, from the bottom edge
const QR_FOOT_Y = 40; // the footer text's top, from the bottom edge
const QR_TOP_GIVEN = 17; // what the old, shallower footer gave back at the top (73 - MARGIN)
const LOGO_SHARE = 0.2; // the mark's white tile: at most a fifth of the code's width
const BOX_PAD = 9;

/** The page of the course a PDF leads to: `short` is printed, `href` is encoded and linked.
    `medium` is "qr" for the code and "pdflink" for a tap in a PDF viewer; `content` names the
    placement in the PDF (footer / page2 / end / chapter-<slug>), as utm_content. */
export function onlineUrl(pagePath, campaign, medium, content = null) {
  const to = pagePath || ONLINE.fallbackPath;
  // Printed and encoded: the short address icanspeak.it/u/<slug> (data/short-links.json), which the
  // hub redirects (301, tags carried over) to the full page.
  const { short, url: shortUrl } = shortFor(new URL(COURSE.siteUrl).pathname + to);
  const url = new URL(shortUrl);
  url.searchParams.set("utm_source", "pdf");
  url.searchParams.set("utm_medium", medium);
  url.searchParams.set("utm_campaign", campaign);
  if (content) url.searchParams.set("utm_content", content);
  return { short, href: url.href };
}

/* The site's mark (brand/kit/logos/icanspeak-mark.svg), the file's own paths placed as
   vectors: four coloured offsets and the near-black i on top. Not redrawn, only scaled. */
const MARK_D = "M-128,836 A128,128 0 0 0 128,836 L158,158 A158,158 0 0 0 -158,158 Z M-178,1262 a178,178 0 1 0 356,0 a178,178 0 1 0 -356,0 Z";
const MARK_LAYERS = [["#4CD98B", -120, 120], ["#6FD6FF", -60, 60], ["#FFC21A", 60, -60], ["#FF6F5E", 120, -120], ["#111015", 0, 0]];
const MARK_RATIO = 656 / 1740; // width / height of the mark's viewBox

/** Draws the mark centred on (cx, cy), `h` points high. */
function drawMark(doc, cx, cy, h) {
  const s = h / 1740;
  doc.save();
  doc.translate(cx - (656 * s) / 2, cy - h / 2).scale(s).translate(328, 1590).scale(1, -1);
  for (const [fill, tx, ty] of MARK_LAYERS) {
    doc.save().translate(tx, ty).path(MARK_D).fill(fill);
    doc.restore();
  }
  doc.restore();
}

/** How many modules a code for this address has per side (for sizing a box before drawing). */
const qrModules = (text) => QRCode.create(text, { errorCorrectionLevel: "H" }).modules.size;
/** The width of a code with its four-module quiet zone, for a symbol of `size` points. */
const qrTile = (text, size) => (size * (qrModules(text) + 8)) / qrModules(text);

/* A QR code as vector squares, black on white, with the four-module quiet zone, error
   correction H, and the site's mark on a white rounded square in the middle (at most a fifth
   of the code's width). Each address is written into the file once, as a form that its pages
   place: drawing the squares anew on every page made the grammar books more than half as
   large again. */
function qrPainter(doc) {
  const forms = new Map();
  return (text, x, y, size) => {
    if (!forms.has(text)) {
      const { modules } = QRCode.create(text, { errorCorrectionLevel: "H" });
      const n = modules.size;
      const ops = [`1 g -4 -4 ${n + 8} ${n + 8} re f 0 g`];
      for (let row = 0; row < n; row++) {
        for (let col = 0; col < n; col++) {
          if (!modules.get(row, col)) continue;
          // One rectangle per run of dark modules, so no hairlines show between neighbours.
          let end = col + 1;
          while (end < n && modules.get(row, end)) end++;
          ops.push(`${col} ${row} ${end - col} 1 re`);
          col = end - 1;
        }
      }
      ops.push("f");
      const ref = doc.ref({ Type: "XObject", Subtype: "Form", BBox: [-4, -4, n + 4, n + 4], Resources: {} });
      ref.end(Buffer.from(ops.join("\n")));
      forms.set(text, { ref, name: `Qr${forms.size + 1}`, n });
    }
    const { ref, name, n } = forms.get(text);
    doc.page.xobjects[name] = ref;
    doc.save();
    doc.transform(size / n, 0, 0, size / n, x, y);
    doc.addContent(`/${name} Do`);
    doc.restore();
    // The mark's tile: white, rounded, padded; the dark modules around it stay on white.
    const tile = size * LOGO_SHARE;
    const cx = x + size / 2;
    const cy = y + size / 2;
    doc.roundedRect(cx - tile / 2, cy - tile / 2, tile, tile, tile * 0.22).fill("#ffffff");
    drawMark(doc, cx, cy, tile * 0.78);
  };
}

/* pdfkit's built-in fonts are WinAnsi-encoded, and a code point outside that repertoire does
   not fail loudly — it draws as whatever byte happens to land there. The site's German is
   fine (ä ö ü ß € „ “ – — … all exist), but the arrows the grammar flows are built from do
   not, and "haben/sein → Position 2" printed as "haben/sein !' Position 2" before this map
   existed. Everything that cannot be drawn is either replaced with something that can or
   dropped, and sanitising happens at draw time so no caller can forget. */
const CHAR_MAP = new Map(Object.entries({
  "→": ">", "⇒": ">", "➡": ">", "➔": ">", "➜": ">",
  "←": "<", "⇐": "<",
  "↔": "<>", "⇔": "<>",
  "↑": "^", "↓": "v",
  "✓": "+", "✔": "+", "✗": "-", "✘": "-", "✖": "-",
  "▲": "", "▼": "", "▶": "", "◀": "",
  "−": "-", "≠": "!=", "≈": "~", "≤": "<=", "≥": ">=",
  " ": " ", " ": " ", " ": " ", "​": "",
}));

/* The embedded font (NotoSansDA, see scripts/fonts/README.md) has the arrows and signs the
   grammar explanations are written with — "du kommst → Komm!", "ich ≠ meine Eltern" — so in
   unicode mode only the few it still lacks are swapped for their nearest relative. */
const UNICODE_MAP = new Map(Object.entries({
  "➡": "→", "➔": "→", "➜": "→", "⇐": "←", "⇔": "↔",
  "✔": "✓", "✗": "×", "✘": "×", "✖": "×",
  "▲": "", "▼": "", "◀": "",
}));

// The signs the merged Devanagari face lacks, as text (createDoc, script "Deva").
const DEVA_MAP = { "≠": "!=", "≈": "~", "≤": "<=", "≥": ">=", "✓": "+", "✔": "+", "✗": "x", "✘": "x", "✖": "x", "×": "x", "⇒": "→", "⇐": "←", "⇔": "↔", "➡": "→", "➔": "→", "➜": "→", "↑": "^", "↓": "v" };

// Latin-1 minus the C1 control block, plus the printable characters WinAnsi puts in 0x80–0x9F.
const WIN_ANSI_EXTRAS = new Set(
  "€‚ƒ„…†‡ˆ‰Š‹ŒŽ" +
  "‘’“”•–—˜™š›œžŸ"
);

/** Makes a string safe to draw with a built-in pdfkit font. */
export function safe(text) {
  let out = "";
  for (const ch of String(text ?? "")) {
    if (CHAR_MAP.has(ch)) { out += CHAR_MAP.get(ch); continue; }
    const cp = ch.codePointAt(0);
    if (ch === "\n" || ch === "\t" || (cp >= 0x20 && cp <= 0x7e) || (cp >= 0xa0 && cp <= 0xff) || WIN_ANSI_EXTRAS.has(ch)) {
      out += ch;
    }
    // anything else is dropped rather than drawn as a stray byte
  }
  return out;
}

/** `<strong>fett</strong>` -> `fett`. The content is authored as HTML for the web; a PDF
    wants the words. Entities are decoded, block-ish tags become spaces so words do not
    run together, everything else is dropped. */
export function plain(html) {
  if (!html) return "";
  return String(html)
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/(p|div|li|tr)>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Document properties (File → Properties in any PDF reader). Every download names its author
 * and carries the rights notice, so a copy passed around without our cover still says whose
 * it is. Exported for the German Fakten PDFs, which open their own PDFDocument.
 */
export const PDF_COPYRIGHT =
  "© 2018–2026 Edgar Kretschmann (icanspeak French), icanspeak.it/francais. Free to print and share for learning and teaching; no resale, no republishing on other platforms, no AI training.";
export function pdfInfo(title) {
  return {
    Title: String(title ?? "icanspeak French").replace(/^(DEUTSCHACADEMY|ICANSPEAK FRENCH) · /, "icanspeak French · "),
    Author: "icanspeak French (Edgar Kretschmann)",
    Subject: PDF_COPYRIGHT,
    Keywords: "icanspeak French, icanspeak.it/francais, learn French, French grammar, apprendre le français, free PDF",
    Creator: "icanspeak French — icanspeak.it/francais",
  };
}

/**
 * Opens a document and returns it together with the helpers. Everything draws at the
 * current `doc.y` and leaves `doc.x` back at the margin, so callers can mix helpers and
 * raw pdfkit freely.
 *
 * @param {object} opts
 * @param {string} opts.outPath   where to write
 * @param {string} opts.runningHead  small caps line at the top of every page but the cover
 * @param {{campaign: string, path?: string}} [opts.online]  the "practise online" block on
 *   every page, the cover included: `campaign` names the PDF in the utm tags, `path` is the
 *   course page it leads to (none: the placement test). setOnline() changes the page for
 *   the pages added after it.
 */
export function createDoc({ outPath, runningHead, unicode = false, footer = null, footerText = null, title = null, script = null, online = null }) {
  mkdirSync(path.dirname(outPath), { recursive: true });
  const doc = new PDFDocument({
    size: "A4",
    ...(online
      ? { margins: { top: MARGIN, left: MARGIN, right: MARGIN, bottom: QR_MARGIN_BOTTOM } }
      : { margin: MARGIN }),
    bufferPages: true,
    info: pdfInfo(title ?? runningHead),
  });

  // The translated editions carry Arabic, Cyrillic and Turkish ğ ş ı — none of which the
  // built-in WinAnsi fonts can draw. They embed Noto instead (scripts/fonts/README.md);
  // the German-only PDFs stay on Helvetica, and on safe(), exactly as before.
  let F = { regular: "Helvetica", bold: "Helvetica-Bold", italic: "Helvetica-Oblique" };
  let S = safe;
  if (unicode) {
    doc.registerFont("Noto", path.join(FONT_DIR, "NotoSansDA-Regular.ttf"));
    doc.registerFont("Noto-Bold", path.join(FONT_DIR, "NotoSansDA-Bold.ttf"));
    doc.registerFont("Noto-Arabic", path.join(FONT_DIR, "NotoSansArabic-Regular.ttf"));
    F = { regular: "Noto", bold: "Noto-Bold", italic: "Noto" };
    S = (text) => [...String(text ?? "")].map((ch) => (UNICODE_MAP.has(ch) ? UNICODE_MAP.get(ch) : ch)).join("");
    /* Hindi: Noto Sans Devanagari with the Latin of Noto Sans merged in
       (NotoSansDevanagariDA, scripts/fonts/README.md), so German and Hindi share one face and
       fontkit shapes the conjuncts. It has → ← ↔ but not the rarer signs, which become their
       plain-text relatives. */
    if (script === "Deva") {
      doc.registerFont("Noto", path.join(FONT_DIR, "NotoSansDevanagariDA-Regular.ttf"));
      doc.registerFont("Noto-Bold", path.join(FONT_DIR, "NotoSansDevanagariDA-Bold.ttf"));
      const fit = (t) => String(t ?? "").replace(/[≠≈≤≥✓✔✗✘✖×⇒⇐⇔▶◀▲▼➡➔➜↑↓]/g, (c) => DEVA_MAP[c] ?? "");
      const base = S;
      S = (text) => fit(base(text));
    }
  }

  /* Right-to-left text is placed by hand, from the right edge leftwards. Handing pdfkit
     a whole Arabic line lost the spaces between words ("الاسم الأول" printed as one run):
     its line wrapper and fontkit's RTL reordering disagree about which end of a word a
     trailing space belongs to. So fontkit only ever gets one same-script piece at a time
     and does the job it does well — joining and ordering the letters inside it.

     Noto Sans Arabic has Arabic and nothing else: no Latin letters, and not even ( ) / —.
     Every word is therefore cut into script segments, and only the Arabic ones are drawn
     in the Arabic face; digits, punctuation and German go in the Latin one. */
  const ARABIC = /[\u0600-\u06FF]/;
  const LATIN = /[A-Za-z0-9\u00C0-\u024F]/;
  // In right-to-left text an opening bracket stands on the right and has to face left.
  const MIRROR = { "(": ")", ")": "(", "[": "]", "]": "[", "«": "»", "»": "«", "<": ">", ">": "<" };
  // A word is Arabic by its letters, not its punctuation: "Bäume" followed by an Arabic
  // comma is a German word, and must stay in its German phrase. Such a word is split in
  // two and the comma carries TIGHT — no space before it — so it lands on the Arabic side
  // of the German run, which is where bidi puts it.
  const ARABIC_LETTER = /[\u0620-\u064A\u066E-\u06D3\u06FA-\u06FF]/;
  const TIGHT = "\u0001";
  const bare = (tok) => tok.replace(TIGHT, "");
  function tokenize(text) {
    const out = [];
    for (const w of String(text ?? "").split(/\s+/).filter(Boolean)) {
      const m = !ARABIC_LETTER.test(w) && w.match(/^(.*[^\u060C\u061B\u061F])([\u060C\u061B\u061F]+)$/);
      if (m) out.push(m[1], TIGHT + m[2]);
      else out.push(w);
    }
    return out;
  }
  const segments = (word) => bare(word).match(/[\u0600-\u06FF]+|[^\u0600-\u06FF]+/g) ?? [];
  const segFont = (seg) => (ARABIC.test(seg) ? "Noto-Arabic" : F.regular);
  const segWidth = (seg, size) => doc.font(segFont(seg)).fontSize(size).widthOfString(seg);
  const wordWidth = (word, size) => segments(word).reduce((n, seg) => n + segWidth(seg, size), 0);
  function rtlWidth(words, size) {
    const space = doc.font(F.regular).fontSize(size).widthOfString(" ");
    return words.reduce((n, w, i) => n + wordWidth(w, size) + (i > 0 && !w.startsWith(TIGHT) ? space : 0), 0);
  }
  // pdfkit places text by the top of the line box, and Noto Sans Arabic's ascender is
  // taller than Noto Sans's — so each piece is nudged onto the Latin face's baseline, the
  // one the German in the neighbouring cells sits on.
  const ascender = (name) => doc.font(name)._font.ascender;
  const drawSeg = (seg, x, y, size) => {
    const font = segFont(seg);
    doc.font(font).fontSize(size).text(seg, x, y + ((ascender(F.regular) - ascender(font)) * size) / 1000, { lineBreak: false });
  };
  /** One word of a right-to-left run: its segments go right to left, brackets mirrored. */
  function drawRtlWord(word, right, y, size) {
    let x = right;
    for (let seg of segments(word)) {
      if (!ARABIC.test(seg) && !LATIN.test(seg)) seg = [...seg].reverse().map((c) => MIRROR[c] ?? c).join("");
      x -= segWidth(seg, size);
      drawSeg(seg, x, y, size);
    }
  }
  /* A German phrase inside an Arabic sentence ("… مثل der hohe Baum …") must still read
     left to right, so a line is cut into runs: consecutive Latin words form one run whose
     words go left to right, and the runs themselves are placed right to left. A token with
     neither script (a dash, a lone bracket) joins the run before it. */
  function rtlRuns(words) {
    const runs = [];
    for (const word of words) {
      const kind = ARABIC_LETTER.test(word) || word.startsWith(TIGHT) ? "rtl" : LATIN.test(word) ? "ltr" : runs.at(-1)?.kind ?? "rtl";
      if (runs.at(-1)?.kind === kind) runs.at(-1).words.push(word);
      else runs.push({ kind, words: [word] });
    }
    return runs;
  }
  function rtlDraw(words, right, y, size) {
    const space = doc.font(F.regular).fontSize(size).widthOfString(" ");
    let x = right;
    let first = true;
    for (const run of rtlRuns(words)) {
      // The gap before a run belongs to its first word: none at the line start, none before TIGHT.
      if (!first && !run.words[0].startsWith(TIGHT)) x -= space;
      first = false;
      if (run.kind === "ltr") {
        const width = rtlWidth(run.words, size);
        let lx = x - width;
        run.words.forEach((word, i) => {
          if (i > 0 && !word.startsWith(TIGHT)) lx += space;
          for (const seg of segments(word)) { drawSeg(seg, lx, y, size); lx += segWidth(seg, size); }
        });
        x -= width;
      } else {
        run.words.forEach((word, i) => {
          if (i > 0 && !word.startsWith(TIGHT)) x -= space;
          drawRtlWord(word, x, y, size);
          x -= wordWidth(word, size);
        });
      }
    }
  }
  /** Greedy wrap of RTL text into lines of words, in reading order. */
  function rtlWrap(text, width, size) {
    const lines = [];
    let line = [];
    for (const word of tokenize(text)) {
      const next = [...line, word];
      // A TIGHT token never starts a line: it is punctuation belonging to the word before.
      if (line.length && rtlWidth(next, size) > width && !word.startsWith(TIGHT)) { lines.push(line); line = [word]; }
      else line = next;
    }
    if (line.length) lines.push(line);
    return lines;
  }
  // pdfkit embeds a Buffer image anew on every doc.image(); opened once, it is embedded once
  // and every later placement points at the same object.
  const opened = new Map();
  const pic = (buf) => {
    if (!opened.has(buf)) opened.set(buf, doc.openImage(buf));
    return opened.get(buf);
  };

  const stream = createWriteStream(outPath);
  doc.pipe(stream);

  // Drawn on 'pageAdded' rather than per section, so it also lands on pages a table
  // created while it was breaking across a page boundary.
  // The online block's deeper bottom margin is given back at the top, to the point.
  const headY = online ? 19 : 28;
  const ruleY = online ? 32 : 44;
  const contentTop = 60 - (online ? QR_TOP_GIVEN : 0); // where the text starts
  const drawQr = qrPainter(doc);
  let pageCount = 0;

  /* Where the codes go (Edgar + UX review): up to 8 pages one code at the end; more than 8 one
     more after the cover and contents; 40 pages or more also a small one on each chapter's first
     page. The page count is only known at the end, so the plan comes from the last run's count
     (public/downloads/manifest.json) and finish() says so when the count crossed a limit. */
  const manifestFile = path.join(path.dirname(outPath), "manifest.json");
  const lastPages = existsSync(manifestFile) ? JSON.parse(readFileSync(manifestFile, "utf8"))[path.basename(outPath)]?.pages ?? 0 : 0;
  const plan = { pages: lastPages, early: !!online && lastPages > 8, chapterQr: !!online && lastPages >= 40 };
  // Where the text ended on each page, noted whenever a page is left: a box can then be set
  // into the first page that has room. Contents pages are drawn last, so setPageEnd() fixes them.
  const pageEnd = [];
  const addPage = doc.addPage.bind(doc);
  doc.addPage = (...args) => {
    pageEnd[doc.bufferedPageRange().count - 1] = doc.y;
    return addPage(...args);
  };
  const setPageEnd = (index, y) => { pageEnd[index] = y; };
  // Switching to an earlier page (the contents are drawn last) must not lose where the text
  // on the last page ended: it is noted on the way out and restored on the way back.
  const switchToPage = doc.switchToPage.bind(doc);
  doc.switchToPage = (n) => {
    const here = doc.bufferedPageRange().start + doc.bufferedPageRange().count - 1;
    const wasLast = doc.page === doc._pageBuffer[here];
    if (wasLast) pageEnd[here] = doc.y;
    const out = switchToPage(n);
    if (n === here && pageEnd[here] != null) doc.y = pageEnd[here];
    return out;
  };
  // Which course page each page leads to (by its index); unlisted pages use `online.path`.
  const onlinePaths = [];
  let currentPath = online?.path;
  const setOnline = (pagePath) => { currentPath = pagePath ?? online?.path; };
  doc.on("pageAdded", () => {
    onlinePaths[doc.bufferedPageRange().count - 1] = currentPath;
    pageCount += 1;
    if (pageCount === 1) return;
    doc.fillColor(MUTED).font(F.regular).fontSize(8)
      .text(S(runningHead), MARGIN, headY, { characterSpacing: 0.6 });
    doc.moveTo(MARGIN, ruleY).lineTo(doc.page.width - MARGIN, ruleY)
      .strokeColor(BORDER).lineWidth(0.75).stroke();
    doc.x = MARGIN;
    doc.y = contentTop;
  });

  const contentWidth = () => doc.page.width - doc.page.margins.right - MARGIN;
  const contentBottom = () => doc.page.height - doc.page.margins.bottom;

  function ensureSpace(height) {
    if (doc.y + height > contentBottom()) doc.addPage();
  }

  /* `rtl`: the meta lines and the footer are in a right-to-left language (a translated
     edition's cover is written in the reader's language), so they are wrapped and drawn
     by rtlWrap/rtlDraw with the bullet on the right. */
  function cover({ eyebrow, title, subtitle, subtitleTranslated, subtitleRtl, meta = [], footer, rtl = false, art = null, logo = null }) {
    // With a mascot on the band, the band's text keeps clear of it.
    const bandW = contentWidth() - (art ? 150 : 0);
    doc.rect(0, 0, doc.page.width, 210).fill(TEAL_SOFT);
    if (art) doc.image(pic(art), doc.page.width - MARGIN - 140, 50, { width: 140 });
    // The wordmark as the brand ships it (a PNG of brand/kit/logos): placed, never redrawn.
    if (logo) doc.image(pic(logo), MARGIN, 24, { height: 26 });
    doc.fillColor(TEAL_DARK).font(F.bold).fontSize(9)
      .text(S(eyebrow), MARGIN, 64, { characterSpacing: 1.2, width: bandW });
    doc.fillColor(INK).font(F.bold).fontSize(30)
      .text(S(title), MARGIN, 88, { width: bandW, lineGap: 2 });
    if (subtitle) {
      doc.fillColor(MUTED).font(F.regular).fontSize(11)
        .text(S(subtitle), MARGIN, doc.y + 8, { width: bandW, lineGap: 3 });
    }
    // The same line in the reader's language, for a translated edition. One line, short
    // enough never to wrap, so an RTL line can be drawn whole and right-aligned.
    if (subtitleTranslated) {
      doc.fillColor(TEAL_DARK);
      if (subtitleRtl) rtlDraw(tokenize(subtitleTranslated), MARGIN + bandW, doc.y + 6, 11.5);
      else doc.font(F.regular).fontSize(11.5).text(subtitleTranslated, MARGIN, doc.y + 6, { width: bandW, lineBreak: false });
    }
    doc.y = 250;
    const w = contentWidth();
    if (rtl) {
      const lh = doc.font("Noto-Arabic").fontSize(10.5).currentLineHeight(true) + 2;
      for (const line of meta) {
        const lines = rtlWrap(S(line), w - 14, 10.5);
        const y = doc.y;
        doc.fillColor(TEAL).font(F.bold).fontSize(10).text("•", MARGIN + w - 7, y, { width: 10, lineBreak: false });
        doc.fillColor(INK);
        lines.forEach((l, i) => rtlDraw(l, MARGIN + w - 14, y + i * lh, 10.5));
        doc.y = y + lines.length * lh + 6;
      }
      if (footer) {
        const flh = doc.font("Noto-Arabic").fontSize(8.5).currentLineHeight(true) + 2;
        const lines = rtlWrap(S(footer), w, 8.5);
        doc.fillColor(MUTED);
        lines.forEach((l, i) => rtlDraw(l, MARGIN + w, contentBottom() - 60 + i * flh, 8.5));
      }
      doc.x = MARGIN;
      return;
    }
    for (const line of meta) {
      doc.fillColor(TEAL).font(F.bold).fontSize(10)
        .text("•", MARGIN, doc.y, { width: 12, continued: false });
      doc.fillColor(INK).font(F.regular).fontSize(10.5)
        .text(S(line), MARGIN + 12, doc.y - 12, { width: w - 12, lineGap: 2 });
      doc.x = MARGIN;
      doc.moveDown(0.4);
    }
    if (footer) {
      doc.fillColor(MUTED).font(F.regular).fontSize(8.5)
        .text(S(footer), MARGIN, contentBottom() - 60, { width: w, lineGap: 2 });
    }
    doc.x = MARGIN;
  }

  /** A chapter opener: big, with the level in a pill, and it always starts a page. */
  function chapter(title, badge) {
    doc.addPage();
    const w = contentWidth();
    if (badge) {
      badge = S(badge);
      const bw = doc.widthOfString(badge, { size: 9 }) + 16;
      doc.roundedRect(MARGIN, doc.y, bw, 16, 8).fill(TEAL_SOFT);
      doc.fillColor(TEAL_DARK).font(F.bold).fontSize(9)
        .text(badge, MARGIN + 8, doc.y + 4.5, { width: bw });
      doc.x = MARGIN;
      doc.y += 24;
    }
    doc.fillColor(INK).font(F.bold).fontSize(19)
      .text(S(title), MARGIN, doc.y, { width: w, lineGap: 1 });
    doc.x = MARGIN;
    doc.moveDown(0.35);
    doc.moveTo(MARGIN, doc.y).lineTo(doc.page.width - doc.page.margins.right, doc.y)
      .strokeColor(TEAL).lineWidth(1.5).stroke();
    doc.moveDown(0.7);
    doc.x = MARGIN;
  }

  /** Like chapter(), but it only breaks the page when the heading would be stranded at the
      bottom. A Grammatik topic deserves its own page; a 25-word Lernset does not, and
      forcing one turned a 650-word list into 85 mostly-white pages. */
  function section(title, badge) {
    ensureSpace(150);
    const w = contentWidth();
    doc.moveDown(0.8);
    if (badge) {
      badge = S(badge);
      const bw = doc.widthOfString(badge, { size: 8.5 }) + 14;
      doc.roundedRect(MARGIN, doc.y, bw, 15, 7.5).fill(TEAL_SOFT);
      doc.fillColor(TEAL_DARK).font(F.bold).fontSize(8.5)
        .text(badge, MARGIN + 7, doc.y + 4, { width: bw });
      doc.x = MARGIN;
      doc.y += 20;
    }
    doc.fillColor(INK).font(F.bold).fontSize(14)
      .text(S(title), MARGIN, doc.y, { width: w });
    doc.x = MARGIN;
    doc.moveDown(0.3);
    doc.moveTo(MARGIN, doc.y).lineTo(MARGIN + w, doc.y).strokeColor(TEAL).lineWidth(1).stroke();
    doc.moveDown(0.5);
    doc.x = MARGIN;
  }

  /** A section heading. `keep`: the height of what must follow on the same page — the
      first rows of a table, a hint — so a heading is never left alone at a page foot.
      `icon`: a PNG drawn instead of the teal bar. */
  function h2(text, opts = {}) {
    ensureSpace(42 + (opts.keep ?? 30));
    doc.moveDown(0.7);
    const y = doc.y;
    const ix = opts.icon ? 23 : 12;
    if (opts.icon) doc.image(pic(opts.icon), MARGIN, y - 1.5, { width: 16 });
    else doc.rect(MARGIN, y + 2, 3, 13).fill(TEAL);
    doc.fillColor(TEAL_DARK).font(F.bold).fontSize(12)
      .text(S(text), MARGIN + ix, y, { width: contentWidth() - ix });
    doc.x = MARGIN;
    doc.moveDown(0.45);
  }

  /** The height paragraph() would take for this text. */
  function paragraphHeight(text, opts = {}) {
    if (!text) return 0;
    doc.font(opts.bold ? F.bold : F.regular).fontSize(opts.size || 10.25);
    return doc.heightOfString(S(text), { width: contentWidth(), lineGap: opts.lineGap ?? 2 }) + (opts.paragraphGap ?? 5);
  }

  /** Breaks the page early when a block of text would leave a single line behind at the foot
      of this page or at the top of the next: at least two lines stay on each side. */
  function keepLines(text, width, size, lineGap, font) {
    doc.font(font).fontSize(size);
    const lh = doc.currentLineHeight(true) + lineGap;
    const total = Math.max(1, Math.round((doc.heightOfString(text, { width, lineGap }) + lineGap) / lh));
    const fit = Math.floor((contentBottom() - doc.y + lineGap) / lh);
    if (total <= fit) return;
    if (fit < 2 || (total - fit < 2 && total <= 6)) doc.addPage();
  }

  function paragraph(text, opts = {}) {
    if (!text) return;
    keepLines(S(text), contentWidth(), opts.size || 10.25, opts.lineGap ?? 2, opts.bold ? F.bold : opts.italic ? F.italic : F.regular);
    ensureSpace(16);
    doc.fillColor(opts.color || INK)
      .font(opts.bold ? F.bold : opts.italic ? F.italic : F.regular)
      .fontSize(opts.size || 10.25)
      .text(S(text), MARGIN, doc.y, {
        width: contentWidth(),
        lineGap: opts.lineGap ?? 2,
        paragraphGap: opts.paragraphGap ?? 5,
      });
    doc.x = MARGIN;
  }

  function bullet(text, opts = {}) {
    const bw = 12;
    keepLines(S(text), contentWidth() - bw, opts.size || 10.25, 2, F.regular);
    ensureSpace(16);
    const y = doc.y;
    doc.fillColor(opts.markerColor || TEAL).font(F.bold).fontSize(10.25)
      .text(opts.marker ?? "•", MARGIN, y, { width: bw });
    doc.fillColor(opts.color || INK).font(F.regular).fontSize(opts.size || 10.25)
      .text(S(text), MARGIN + bw, y, { width: contentWidth() - bw, lineGap: 2 });
    doc.x = MARGIN;
    doc.moveDown(0.3);
  }

  /** A tinted box — for the one sentence a page should be read around. */
  function callout(text, opts = {}) {
    text = S(text);
    const w = contentWidth();
    const inner = w - 24;
    doc.font(opts.bold ? F.bold : F.regular).fontSize(opts.size || 10.25);
    const h = doc.heightOfString(text, { width: inner, lineGap: 2 }) + 20;
    ensureSpace(h + 8);
    const y = doc.y;
    doc.roundedRect(MARGIN, y, w, h, 6).fill(opts.fill || SURFACE);
    doc.rect(MARGIN, y, 3, h).fill(opts.accent || TEAL);
    doc.fillColor(opts.color || INK)
      .font(opts.bold ? F.bold : F.regular)
      .fontSize(opts.size || 10.25)
      .text(S(text), MARGIN + 14, y + 10, { width: inner, lineGap: 2 });
    doc.x = MARGIN;
    doc.y = y + h + 8;
  }

  /** The learner's-language version of the block just drawn: smaller, muted, indented,
      with a teal rule on its leading edge — so the German above it still leads. */
  function translation(text, opts = {}) {
    if (!text) return;
    const size = opts.size ?? 9.25;
    const indent = opts.indent ?? 12;
    const w = contentWidth() - indent - 10;
    doc.fillColor(MUTED);
    if (opts.rtl) {
      const lines = rtlWrap(S(text), w, size);
      // One line height for the block, from the taller Arabic face: measuring while drawing
      // picked up whichever face the previous segment had left set.
      const lh = doc.font("Noto-Arabic").fontSize(size).currentLineHeight(true) + 1.5;
      const h = lines.length * lh;
      ensureSpace(h + 6);
      const y = doc.y;
      const right = MARGIN + indent + 10 + w;
      doc.rect(right + 6, y, 1.5, h).fill(TEAL);
      doc.fillColor(MUTED);
      lines.forEach((line, i) => rtlDraw(line, right, y + i * lh, size));
      doc.y = y + h + 5;
    } else {
      doc.font(F.regular).fontSize(size);
      const h = doc.heightOfString(S(text), { width: w, lineGap: 1.5 });
      ensureSpace(h + 6);
      const y = doc.y;
      doc.rect(MARGIN + indent, y, 1.5, h).fill(TEAL);
      doc.fillColor(MUTED).font(F.regular).fontSize(size)
        .text(S(text), MARGIN + indent + 10, y, { width: w, lineGap: 1.5 });
      doc.y = y + h + 5;
    }
    doc.x = MARGIN;
  }

  /**
   * Bordered, striped table that repeats its header after a page break.
   * @param {string[]} head
   * @param {string[][]} rows
   */
  function tableGeometry(head, opts) {
    // Wide reference tables (te-ka-nicht-mo-lo is seven columns) need smaller type or every
    // cell wraps to one word per line.
    const fontSize = opts.fontSize ?? (head.length > 5 ? 7.5 : head.length > 3 ? 8.25 : 9);
    const pad = opts.rowPadding ?? 6;
    const w = contentWidth();
    const widths = opts.widths ?? head.map(() => w / head.length);
    const rtl = new Set(opts.rtl ?? []);
    // The first column draws bold, so it is MEASURED bold: Helvetica-Bold is wider than
    // Helvetica, and measuring "der Nachname, die Nachnamen" in the regular face sized the
    // row for one line while the bold draw took two.
    const cellFont = (i) => (rtl.has(i) ? "Noto-Arabic" : i === 0 && opts.boldFirst !== false ? F.bold : F.regular);
    const lineGap = 1.5;
    /* Right-to-left cells are wrapped here rather than by pdfkit — see rtlDraw(). */
    const rtlLines = (text, width) => rtlWrap(text, width, fontSize);
    const cellHeight = (cell, i) => {
      doc.font(cellFont(i)).fontSize(fontSize);
      const width = widths[i] - 14;
      if (!rtl.has(i)) return doc.heightOfString(S(cell), { width, lineGap });
      return rtlLines(cell, width).length * (doc.font("Noto-Arabic").fontSize(fontSize).currentLineHeight(true) + lineGap);
    };
    const rowHeight = (row) => Math.max(opts.minRowHeight ?? 0, ...row.map(cellHeight)) + pad * 2;
    // A header label that wraps ("links von nicht") makes the header taller, not clipped.
    // `rtlHead`: labels in a right-to-left language, wrapped and drawn like an RTL cell.
    const rtlHead = new Set(opts.rtlHead ?? []);
    const rtlHeadLh = () => doc.font("Noto-Arabic").fontSize(fontSize - 0.5).currentLineHeight(true) + 1;
    const labelH = Math.max(...head.map((label, i) => {
      if (rtlHead.has(i)) return rtlWrap(S(label), widths[i] - 14, fontSize - 0.5).length * rtlHeadLh();
      doc.font(F.bold).fontSize(fontSize - 0.5);
      return doc.heightOfString(S(label), { width: widths[i] - 14, characterSpacing: 0.4 });
    }));
    const headH = Math.max(opts.headerHeight ?? 20, labelH + 11);
    return { fontSize, pad, headH, w, widths, rtl, rtlHead, rtlHeadLh, cellFont, lineGap, rtlLines, rowHeight };
  }

  /** Header plus the first `n` rows: what a heading above the table has to keep with it. */
  function tableHeight(head, rows, opts = {}, n = 3) {
    const g = tableGeometry(head, opts);
    return g.headH + rows.slice(0, n).reduce((h, r) => h + g.rowHeight(r), 0);
  }

  function table(head, rows, opts = {}) {
    // `squeeze`: a tighter row padding to fall back on when that keeps the whole table on
    // this page — a worksheet's last three rows alone on a new page help nobody.
    if (opts.squeeze != null) {
      const fits = (o) => doc.y + tableHeight(head, rows, o, rows.length) <= contentBottom();
      const tight = { ...opts, rowPadding: opts.squeeze, squeeze: null };
      if (!fits(opts) && fits(tight)) opts = tight;
    }
    const { fontSize, pad, headH, w, widths, rtl, rtlHead, rtlHeadLh, cellFont, lineGap, rtlLines, rowHeight } = tableGeometry(head, opts);

    const drawHead = () => {
      const y = doc.y;
      doc.rect(MARGIN, y, w, headH).fill(TEAL_SOFT);
      let x = MARGIN;
      doc.fillColor(TEAL_DARK).font(F.bold).fontSize(fontSize - 0.5);
      head.forEach((label, i) => {
        if (rtlHead.has(i)) {
          rtlWrap(S(label), widths[i] - 14, fontSize - 0.5).forEach((line, li) => {
            doc.fillColor(TEAL_DARK);
            rtlDraw(line, x + widths[i] - 7, y + 6 + li * rtlHeadLh(), fontSize - 0.5);
          });
          x += widths[i];
          return;
        }
        doc.fillColor(TEAL_DARK).font(F.bold).fontSize(fontSize - 0.5);
        doc.text(S(label), x + 7, y + 6, {
          width: widths[i] - 14,
          characterSpacing: 0.4,
          align: opts.rtl?.includes(i) ? "right" : "left",
        });
        x += widths[i];
      });
      doc.y = y + headH;
    };

    // Never a header with no row under it: the header and the first rows move together, and
    // a short table does not split at all.
    ensureSpace(tableHeight(head, rows, opts, rows.length <= 4 ? rows.length : 2));
    drawHead();

    const heights = rows.map(rowHeight);
    rows.forEach((row, ri) => {
      const h = heights[ri];
      // No widows: when the last three rows would not all fit here, they go over together,
      // rather than one row alone under a repeated header on an otherwise empty page.
      const rest = heights.slice(ri).reduce((a, b) => a + b, 0);
      const widow = ri > 0 && rows.length - ri === 3 && doc.y + rest > contentBottom();

      if (doc.y + h > contentBottom() || widow) {
        doc.addPage();
        drawHead();
      }

      const y = doc.y;
      if (ri % 2 === 1) doc.rect(MARGIN, y, w, h).fill(SURFACE);
      let x = MARGIN;
      row.forEach((cell, i) => {
        doc.fillColor(i === 0 || opts.inkCols?.includes(i) ? INK : MUTED)
          .font(cellFont(i))
          .fontSize(fontSize);
        const width = widths[i] - 14;
        if (rtl.has(i)) {
          let ly = y + pad;
          for (const line of rtlLines(cell, width)) {
            rtlDraw(line, x + 7 + width, ly, fontSize);
            ly += doc.font("Noto-Arabic").fontSize(fontSize).currentLineHeight(true) + lineGap;
          }
        } else if (cell === "" && opts.writeCols?.includes(i)) {
          // A worksheet's answer cell: a line to write on.
          doc.moveTo(x + 7, y + h - pad).lineTo(x + widths[i] - 7, y + h - pad)
            .strokeColor("#b8c0cc").lineWidth(0.6).dash(1.5, { space: 2 }).stroke().undash();
        } else {
          doc.text(S(cell), x + 7, y + pad, { width, lineGap });
        }
        x += widths[i];
      });
      doc.moveTo(MARGIN, y + h).lineTo(MARGIN + w, y + h)
        .strokeColor(BORDER).lineWidth(0.5).stroke();
      doc.y = y + h;
      doc.x = MARGIN;
    });

    doc.moveDown(0.6);
    doc.x = MARGIN;
  }

  /** A box with a mascot beside it: for the one hint a learner should not miss.
      `tone: "online"` is the teal box that sends the reader to the site, with a QR code as
      `art` and `link` over the whole box, so a tap in a PDF viewer opens the page too. */
  function tip(text, { art, artW: artSize = 50, title, translation: tr, rtl = false, tone = "hint", link = null, qr = null } = {}) {
    const w = contentWidth();
    // `qr`: the address to encode; the code stands where the picture would, on its white tile.
    const qrW = qr ? qrTile(qr, QR_SIZE) : 0;
    const artW = qr ? qrW : art ? artSize : 0;
    const inner = w - artW - 30;
    const titleH = title ? doc.font(F.bold).fontSize(10.5).heightOfString(S(title), { width: inner }) + 3 : 0;
    const textH = doc.font(F.regular).fontSize(10).heightOfString(S(text), { width: inner, lineGap: 2 });
    let trLines = null;
    let trH = 0;
    const trLh = () => doc.font("Noto-Arabic").fontSize(9).currentLineHeight(true) + 1.5;
    if (tr) {
      if (rtl) {
        trLines = rtlWrap(S(tr), inner, 9);
        trH = trLines.length * trLh() + 5;
      } else {
        trH = doc.font(F.regular).fontSize(9).heightOfString(S(tr), { width: inner, lineGap: 1.5 }) + 5;
      }
    }
    const h = Math.max(artW + 12, titleH + textH + trH + 22);
    ensureSpace(h + 12);
    const y = doc.y + 2;
    const online = tone === "online";
    doc.roundedRect(MARGIN, y, w, h, 8).fill(online ? TEAL_SOFT : "#fffbeb");
    doc.roundedRect(MARGIN, y, w, h, 8).strokeColor(online ? TEAL : "#fcd34d").lineWidth(0.8).stroke();
    if (link) doc.link(MARGIN, y, w, h, link);
    if (qr) { const q = (qrW - QR_SIZE) / 2; drawQr(qr, MARGIN + 8 + q, y + (h - qrW) / 2 + q, QR_SIZE); }
    else if (art) doc.image(pic(art), MARGIN + 8, y + (h - artW) / 2, { width: artW });
    const tx = MARGIN + artW + 18;
    let ty = y + 11;
    if (title) {
      doc.fillColor(online ? TEAL_DARK : "#92400e").font(F.bold).fontSize(10.5).text(S(title), tx, ty, { width: inner });
      ty += titleH;
    }
    doc.fillColor(INK).font(F.regular).fontSize(10).text(S(text), tx, ty, { width: inner, lineGap: 2 });
    ty += textH + 5;
    if (tr) {
      doc.fillColor(MUTED);
      if (rtl) {
        const lh = trLh();
        doc.fillColor(MUTED);
        trLines.forEach((l, i) => rtlDraw(l, tx + inner, ty + i * lh, 9));
      } else {
        doc.font(F.regular).fontSize(9).text(S(tr), tx, ty, { width: inner, lineGap: 1.5 });
      }
    }
    doc.x = MARGIN;
    doc.y = y + h + 10;
  }

  /**
   * Horizontal bars, one per item: `{ label, value, color, note }`. The value is printed at
   * the end of its bar, so the chart needs no axis.
   */
  function barChart(items, { labelWidth = 60, noteWidth = 150, barH = 11, gap = 4, format = String } = {}) {
    const w = contentWidth();
    const max = Math.max(...items.map((i) => i.value));
    const trackW = w - labelWidth - noteWidth - 50;
    const h = items.length * (barH + gap);
    ensureSpace(h + 10);
    let y = doc.y + 4;
    for (const it of items) {
      doc.fillColor(INK).font(F.bold).fontSize(9).text(S(it.label), MARGIN, y + 1, { width: labelWidth - 8, align: "right", lineBreak: false });
      const bw = Math.max(2, (it.value / max) * trackW);
      doc.roundedRect(MARGIN + labelWidth, y, bw, barH, 2.5).fill(it.color || TEAL);
      doc.fillColor(MUTED).font(F.regular).fontSize(7.5).text(format(it.value), MARGIN + labelWidth + bw + 5, y + 2, { width: 60, lineBreak: false });
      if (it.note) doc.fillColor(it.noteColor || it.color || MUTED).font(F.regular).fontSize(8).text(S(it.note), MARGIN + w - noteWidth, y + 1.5, { width: noteWidth, lineBreak: false });
      y += barH + gap;
    }
    doc.x = MARGIN;
    doc.y = y + 6;
  }

  /** The number paginate() will print on the page being drawn (the cover is 1). */
  const pageNumber = () => doc.bufferedPageRange().count;

  /** Height of the callout box (it grows with the code: a longer address makes a denser code). */
  const boxHeight = (pagePath, placement) => {
    const text = onlineUrl(pagePath, online.campaign, "qr", placement).href;
    return qrTile(text, QR_SIZE) + 2 * BOX_PAD;
  };

  /** The callout that sends the reader to the course page: a tinted box with the call to action,
      the code (at least 20 mm, white quiet zone, mark in the middle) and the short address as a
      link next to it. Drawn with its top at `y` on the page switched to; returns the bottom. */
  function qrBoxAt(y, placement, pagePath) {
    const w = contentWidth();
    const tap = onlineUrl(pagePath, online.campaign, "pdflink", placement);
    const qrText = onlineUrl(pagePath, online.campaign, "qr", placement).href;
    const tile = qrTile(qrText, QR_SIZE);
    const h = tile + 2 * BOX_PAD;
    doc.roundedRect(MARGIN, y, w, h, 8).fill(TEAL_SOFT);
    doc.roundedRect(MARGIN, y, w, h, 8).strokeColor(TEAL).lineWidth(0.8).stroke();
    doc.link(MARGIN, y, w, h, tap.href);
    // The code on its own white tile; the painter's quiet zone reaches (tile - size) / 2 beyond it.
    const q = (tile - QR_SIZE) / 2;
    drawQr(qrText, MARGIN + BOX_PAD + q, y + BOX_PAD + q, QR_SIZE);
    const tx = MARGIN + BOX_PAD + tile + 14;
    const tw = MARGIN + w - tx - 12;
    doc.fillColor(TEAL_DARK).font(F.bold).fontSize(12.5);
    const titleH = doc.heightOfString(S(ONLINE.cta), { width: tw });
    doc.font(F.regular).fontSize(9.5);
    const subH = doc.heightOfString(S(ONLINE.sub), { width: tw, lineGap: 1.5 });
    const addrSize = 10.5;
    const total = titleH + 4 + subH + 8 + addrSize + 4;
    let ty = y + (h - total) / 2;
    doc.fillColor(TEAL_DARK).font(F.bold).fontSize(12.5).text(S(ONLINE.cta), tx, ty, { width: tw });
    ty += titleH + 4;
    doc.fillColor(INK).font(F.regular).fontSize(9.5).text(S(ONLINE.sub), tx, ty, { width: tw, lineGap: 1.5 });
    ty += subH + 8;
    // The address printed short (no tags); a tap on it carries them.
    let size = addrSize;
    doc.font(F.bold);
    while (size > 6.5 && doc.fontSize(size).widthOfString(S(tap.short)) > tw) size -= 0.25;
    doc.fillColor(TEAL_DARK).font(F.bold).fontSize(size)
      .text(S(tap.short), tx, ty, { width: tw, lineBreak: false, link: tap.href, underline: true });
    doc.x = MARGIN;
    return y + h;
  }

  /** The box at the current position of the last page (the end of the document). */
  function qrBox(placement, pagePath = online.path) {
    ensureSpace(boxHeight(pagePath, placement) + 14);
    const y = doc.y + 8;
    const bottom = qrBoxAt(y, placement, pagePath);
    doc.x = MARGIN;
    doc.y = bottom + 8;
  }

  /** Sets the "page 2" box into the first page after the cover (and contents) with room under
      its text; the last page is left to the end box. Returns the page index, or -1. */
  function placeEarlyBox() {
    const total = doc.bufferedPageRange().count;
    for (let i = 1; i < total - 1; i++) {
      const y = (pageEnd[i] ?? contentTop) + 12;
      if (y + boxHeight(online.path, "page2") > contentBottom()) continue;
      doc.switchToPage(i);
      qrBoxAt(y, "page2", onlinePaths[i] ?? online.path);
      doc.switchToPage(total - 1);
      return i;
    }
    return -1;
  }

  /** The footer: one small line of clickable text, "icanspeak.it/english/<topic> · 3 / 80", under
      a thin divider. No code on the page: the codes are the callout boxes. */
  function onlineFooter(pagePath, label) {
    const tap = onlineUrl(pagePath, online.campaign, "pdflink", "footer");
    doc.moveTo(MARGIN, doc.page.height - QR_RULE_Y).lineTo(doc.page.width - MARGIN, doc.page.height - QR_RULE_Y)
      .strokeColor(BORDER).lineWidth(0.75).stroke();
    const line = S(label ? `${tap.short} · ${label}` : tap.short);
    const ty = doc.page.height - QR_FOOT_Y;
    doc.font(F.regular).fontSize(8);
    const w = doc.widthOfString(line);
    doc.fillColor(MUTED).text(line, MARGIN, ty, { lineBreak: false });
    doc.link(MARGIN, ty - 2, w, 13, tap.href);
  }

  /** Page numbers, written at the end because they need the final page count. */
  function paginate({ skipFirst = true } = {}) {
    const range = doc.bufferedPageRange();
    const right = doc.page.width - MARGIN;
    for (let i = range.start; i < range.start + range.count; i++) {
      const numbered = !(skipFirst && i === range.start);
      if (!numbered && !online) continue;
      doc.switchToPage(i);
      // The number sits below the bottom margin, and pdfkit treats text there as overflow:
      // it adds a new page for it — one per numbered page, each blank but for the running
      // head, which doubled every book (the A1–B2 edition was 85 pages and 84 empty ones).
      // So the margin is lifted while the number is written, and lineBreak is off.
      const bottom = doc.page.margins.bottom;
      doc.page.margins.bottom = 0;
      if (online && !footer) {
        onlineFooter(i in onlinePaths ? onlinePaths[i] : online.path, numbered ? `${i - range.start + 1} / ${range.count}` : "");
        doc.page.margins.bottom = bottom;
        continue;
      }
      if (numbered) {
        // Brand line on the left of every numbered page: a page copied out of the book on its
        // own still says where it came from. A book can draw its own (`footer` in createDoc).
        // Beside the online block the address is already printed, so only the rights stay.
        if (footer) footer(i - range.start, range.count);
        else doc.fillColor(MUTED).font(F.regular).fontSize(8).text(
          S(footerText ?? (online ? `© ${COURSE.name}` : "icanspeak.it/francais · © icanspeak French")),
          MARGIN,
          doc.page.height - 38,
          { width: right - MARGIN - 70, align: "left", lineBreak: false }
        );
        doc.fillColor(MUTED).font(F.regular).fontSize(8).text(
          `${i - range.start + 1} / ${range.count}`,
          MARGIN,
          doc.page.height - 38,
          { width: right - MARGIN, align: "right", lineBreak: false }
        );
      }
      doc.page.margins.bottom = bottom;
    }
  }

  /**
   * Resolves once the file is actually on disk, and records its size and page count in
   * public/downloads/manifest.json on the way out.
   *
   * The Wissensdatenbank page wants to say "PDF · 31 Seiten · 41 KB" before anyone clicks.
   * Size it could stat for itself; the page count it cannot, short of parsing the PDF. Here
   * it is free — pdfkit has just counted the pages — so it gets written down rather than
   * guessed at or hand-maintained in the catalogue.
   */
  function finish() {
    if (online) {
      // The end box sits under the last text (a page of its own when there is no room), the
      // page-2 box on the first page with room; then the page count is final.
      doc.switchToPage(doc.bufferedPageRange().count - 1);
      qrBox("end");
      if (plan.early && placeEarlyBox() < 0) console.warn(`  no room for the page-2 box in ${path.basename(outPath)}`);
    }
    const pages = doc.bufferedPageRange().count;
    if (online && lastPages && (pages > 8) !== plan.early || (online && lastPages && (pages >= 40) !== plan.chapterQr)) {
      console.warn(`  RERUN ${path.basename(outPath)}: ${lastPages} -> ${pages} pages crosses a placement limit`);
    }
    paginate();
    doc.end();
    return new Promise((resolve, reject) => {
      stream.on("error", reject);
      stream.on("finish", () => {
        const dir = path.dirname(outPath);
        const file = path.join(dir, "manifest.json");
        const all = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
        all[path.basename(outPath)] = { pages, bytes: statSync(outPath).size };
        // Sorted by rebuilding the object, not via stringify's replacer array — that
        // argument is a key *filter*, and passing the top-level names to it stripped
        // `pages` and `bytes` out of every entry.
        const sorted = Object.fromEntries(Object.keys(all).sort().map((k) => [k, all[k]]));
        writeFileSync(file, JSON.stringify(sorted, null, 2) + "\n", "utf8");
        resolve();
      });
    });
  }

  return { doc, F, S, pic, rtlWrap, rtlDraw, cover, chapter, section, h2, paragraph, paragraphHeight, bullet, callout, translation, table, tableHeight, tip, barChart, pageNumber, setOnline, setPageEnd, plan, contentTop, ensureSpace, contentWidth, contentBottom, finish };
}
