// Card rows without a lonely last card (port of deutschacademy 9fcc1e77, 13420f62). A grid of
// 7 cards in 3 columns leaves one card alone under two full rows; a wrapping flex row of 4
// buttons, 3 per line, leaves one on its own. `pnpm check:grid` finds these
// (scripts/check-grid.mjs); this evens them out, for the containers listed below, at whatever
// width the page has right now:
//
//   grid  c columns, r cards left over → the template gets c·r tracks, a card spans r of them
//         and the last r cards span c each: they share the last row in equal parts.
//         One left over in three columns → the last four cards make two rows of two.
//   flex  n items on k lines → each line gets ceil(n / k) items of equal width (4 → 2 + 2).
//
// Opt-in on purpose: game boards and tables must keep their gaps. A container with a child
// placed by hand (grid-column / grid-area) is left alone. Screen only: print layouts
// (worksheets) set their own columns. Add a selector to SELECTORS to cover another grid,
// or put data-grid-balance on the container. Loaded once per page by Layout.astro.

// The upstream list, minus the containers no course has (sh-, kn-, pk-mat-, rw-start-, wd-,
// mx-, ba-tage).
const SELECTORS = [
  "[data-grid-balance]",
  ".lp-tools-grid", ".vp-qa-grid", ".vp-ref-grid", ".bv-grid", ".ku-grid", ".ku-tiles", ".ku-links",
  ".wi-grid", ".tool-grid", ".exam-grid", ".skill-grid", ".sk-grid", ".sk-phrases", ".quiz-choices",
  ".md-pairs", ".fe-mistakes", ".fe-picks", ".in-vocab", ".in-decoder", ".lk-grid", ".lk-list",
  ".sp-games", ".vb-practice-row", ".fs-actions",
  ".exam-meta-row", ".sp-chips", ".sp-branches", ".sp-others-grid", ".us-list",
  ".wg-chain", ".wg-chips", ".zt-groups", ".wa-ex", ".bk-grid",
  ".vp-pills", ".wg-recent > ul",
].join(",");

const STYLE = `@media screen {
  .gb-grid { grid-template-columns: repeat(var(--gb-t), minmax(0, 1fr)) !important; }
  .gb-grid > .gb-i { grid-column: span var(--gb-s) !important; }
  .gb-flex > .gb-i { flex: 1 1 calc((100% - (var(--gb-q) - 1) * var(--gb-gap)) / var(--gb-q)) !important; max-width: 100%; }
}`;

const items = (el) => [...el.children].filter((c) => {
  if (c.offsetParent === null && getComputedStyle(c).position !== "fixed") return false; // hidden
  const cs = getComputedStyle(c);
  return cs.position !== "absolute" && cs.position !== "fixed" && cs.display !== "contents";
});

function clear(el) {
  el.classList.remove("gb-grid", "gb-flex");
  for (const c of el.children) { c.classList.remove("gb-i"); c.style.removeProperty("--gb-s"); }
  el.style.removeProperty("--gb-t");
  el.style.removeProperty("--gb-q");
  el.style.removeProperty("--gb-gap");
}

const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const lcm = (a, b) => (a * b) / gcd(a, b);

// A heading across the whole grid (grid-column: 1 / -1) starts a new run of cards; each run
// is balanced on its own. Any other hand placement → the grid is left as it is.
function balanceGrid(el, kids) {
  const cols = getComputedStyle(el).gridTemplateColumns.split(" ").filter((x) => x && x !== "none").length;
  if (cols < 2) return;
  const runs = [[]];
  const cards = [];
  for (const c of kids) {
    const s = getComputedStyle(c);
    const auto = s.gridColumnStart === "auto" && s.gridColumnEnd === "auto" && s.gridRowStart === "auto";
    const full = s.gridColumnStart === "1" && s.gridColumnEnd === "-1";
    if (full) { runs.push([]); continue; }
    if (!auto) return;
    runs.at(-1).push(c);
    cards.push(c);
  }
  // Per run: how many cards are left over, and the factor the tracks need for them.
  const plans = runs.filter((r) => r.length).map((run) => {
    const n = run.length;
    if (n === 1 || n % cols === 0) return null;
    const rest = n % cols;
    if (n < cols) return { run, last: n, k: n, share: n };           // one short row: share it
    if (rest === 1 && cols === 3 && n >= 4) return { run, last: 4, k: 2, share: 2 }; // … + 2 + 2
    return { run, last: rest, k: rest, share: rest };
  }).filter(Boolean);
  if (!plans.length) return;
  const L = plans.reduce((a, p) => lcm(a, p.k), 1);
  el.style.setProperty("--gb-t", cols * L);
  // Full-width children keep their 1 / -1; only the cards get spans.
  for (const c of cards) { c.style.setProperty("--gb-s", L); c.classList.add("gb-i"); }
  for (const p of plans) p.run.slice(-p.last).forEach((c) => c.style.setProperty("--gb-s", (cols * L) / p.share));
  el.classList.add("gb-grid");
}

function balanceFlex(el, kids) {
  const tops = [...new Set(kids.map((c) => Math.round(c.offsetTop)))];
  const lines = tops.length;
  if (lines < 2) return;
  const last = kids.filter((c) => Math.round(c.offsetTop) === tops[tops.length - 1]);
  const width = el.clientWidth;
  const used = last.reduce((w, c) => w + c.offsetWidth, 0);
  if (used / width >= 0.85) return;
  const q = Math.ceil(kids.length / lines);
  el.style.setProperty("--gb-q", q);
  el.style.setProperty("--gb-gap", getComputedStyle(el).columnGap === "normal" ? "0px" : getComputedStyle(el).columnGap);
  kids.forEach((c) => c.classList.add("gb-i"));
  el.classList.add("gb-flex");
  // Equal shares must still fit: pills with a minimum width did not, and 4 + 3 became
  // 3 + 3 + 1, a line more and the lonely item this is meant to prevent.
  if (new Set(kids.map((c) => Math.round(c.offsetTop))).size > lines) clear(el);
}

function balance(el) {
  clear(el);
  if (!el.isConnected || el.offsetParent === null && getComputedStyle(el).position !== "fixed") return;
  const cs = getComputedStyle(el);
  const kids = items(el);
  if (kids.length < 2) return;
  if (cs.display === "grid" || cs.display === "inline-grid") balanceGrid(el, kids);
  else if ((cs.display === "flex" || cs.display === "inline-flex") && cs.flexWrap === "wrap" && !cs.flexDirection.startsWith("column")) balanceFlex(el, kids);
}

const pending = new Set();
let frame = 0;
const schedule = (el) => {
  pending.add(el);
  frame ||= requestAnimationFrame(() => {
    frame = 0;
    const list = [...pending];
    pending.clear();
    for (const e of list) balance(e);
  });
};

const watched = new WeakSet();
const ro = new ResizeObserver((entries) => {
  for (const e of entries) {
    // Our own change resizes nothing in the inline direction; skip it to avoid loops.
    const w = Math.round(e.contentRect.width);
    if (e.target.__gbW === w) continue;
    e.target.__gbW = w;
    schedule(e.target);
  }
});
const mo = new MutationObserver((records) => {
  for (const r of records) if (r.target instanceof Element && r.target.matches(SELECTORS)) balance(r.target);
  added(records);
});

function watch(el, now = false) {
  if (watched.has(el)) return;
  watched.add(el);
  ro.observe(el);
  mo.observe(el, { childList: true });
  el.__gbW = Math.round(el.getBoundingClientRect().width);
  if (now) balance(el);
  else schedule(el);
}

// A container drawn anew (an exercise re-renders its card on every tap) is balanced in the
// mutation callback itself, which runs before the next paint. Waiting a frame showed it
// unbalanced for two frames first: on a phone the card jumped on every answer pill.
function added(records) {
  for (const r of records) {
    for (const n of r.addedNodes) {
      if (!(n instanceof Element)) continue;
      if (n.matches(SELECTORS)) watch(n, true);
      n.querySelectorAll(SELECTORS).forEach((el) => watch(el, true));
    }
  }
}

let scanning = 0;
function scan() {
  scanning ||= requestAnimationFrame(() => {
    scanning = 0;
    document.querySelectorAll(SELECTORS).forEach(watch);
  });
}

function boot() {
  const style = document.createElement("style");
  style.textContent = STYLE;
  document.head.append(style);
  scan();
  // New containers (a quiz renders its choices later, a tab opens): look again.
  new MutationObserver(added).observe(document.body, { childList: true, subtree: true });
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
else boot();
