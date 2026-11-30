// Regi's Sentence Rain (the course's Sentence Rain page, e.g. /juegos/lluvia-de-frases): the page side. Builds the markup, reads keys, taps and
// swipes, runs the fixed-step loop of engine.js and draws its state into the DOM.
//
// DOM, not canvas (docs/satzregen-tier0-v1.md): the pieces are text. The board is a stack of
// absolutely placed sentence lines (one per row, notebook ruling behind them); the falling
// chunk is one element moved with a transform. Lines are redrawn only when something lands
// or a line is checked; the falling chunk every frame.
//
// port-satzregen-polish (upstream deutschacademy tiers 3, 4, 6 and the solved-rows column):
// Regi beside the board, sound and music (sound.js), the notebook look and the danger
// heartbeat, local records, the daily round, sharing (Wordle-style text, a 9:16 picture, a duel
// link), ?clip=1, and every solved line kept as tiles in the side column. Not ported: the online
// leaderboard (needs its own table and API).
//
// port-satzregen-modes (upstream 72eef42a, 6fb27f54): the course's modes (src/course/games.js
// satzregen.modes, engine in modes.js) on the start card, plus a mix with a level choice; the
// daily round is the mix at the chosen level, a duel link carries the mode (mix-B1 for a mix).
//
// Every text the learner sees goes through T() → t("sr.<key>") with the English in EN as the
// fallback; the keys are in each app's public/i18n/*.json. Static markup carries data-sr-t
// (text), data-sr-h (html) or data-sr-a ("attr:key;…") and is repainted when the dictionary
// arrives or the language changes. The sentences are content (src/data/satzregen/).
import { applyVolume } from "../spieleEinstellungen.js";
import { mascotSvg } from "virtual:icanspeak/app/lib/mascots.js";
// check.js stays in each course (src/lib/satzregen/check.js): its sentence typography (Spanish ¿,
// French no-break space) is course language code, and scripts/build-satzregen.mjs loads it in Node.
import { chunkLabel, sentenceText } from "virtual:icanspeak/app/lib/satzregen/check.js";
import * as E from "./engine.js";
import { makeModes } from "./modes.js";
import { newSeed } from "../artikelSprint/rng.js";
import { makeSound } from "./sound.js";
import { clipModus, tagesSeed, teilBild, teileLauf } from "../spielTeilen.js";
import { withBase } from "virtual:icanspeak/app/lib/paths.js";
import { t, onUiText } from "virtual:icanspeak/app/lib/uiText.js";
import { track } from "virtual:icanspeak/app/lib/track.js";
import { cleanName } from "@icanspeak/core/live/protocol.js";
import games from "virtual:icanspeak/app/course/games.js";

// Course differences (src/course/games.js satzregen): the tiles' lang attribute (null = none,
// English), the rule line per mode and the subtitle of the word-order mode.
const SR = games.satzregen;
const LANG_ATTR = SR.lang ? ` lang="${SR.lang}"` : "";

/** The English of every sr.* key (the fallback before / without the dictionary). */
const EN = {
  eyebrow: "Game · Prototype",
  lead: "Words rain from the sky. Put them in the right order – then the line is a sentence and disappears. Wrong? Then it turns to stone.",
  modeLabel: "What do you want to practise?",
  modeV2: "Word order",
  modeMix: "Mix",
  modeMixSub: "everything up to your level",
  levelLabel: "Your level",
  go: "Let's go",
  how: "How to play",
  howPc: "<b>Computer:</b> ← → = move the tile, ↓ = faster, space bar = drop, C = hold, P = pause.",
  howPhone: "<b>Phone:</b> Tap a box – the tile falls there. Swipe down = drop.",
  howHold: "<b>Hold:</b> Put a tile aside and take the next one. Once per tile.",
  howStone: "A wrong line turns to <b>stone</b> and stays there. When the pile reaches the sky, the game is over.",
  points: "Points",
  pointsShort: "Pts",
  lines: "Lines",
  level: "Speed",
  combo: "Streak",
  hold: "Hold",
  holdKey: "Hold (C)",
  holdEmpty: "empty",
  next: "Next",
  nextLast: "last tile",
  pause: "Pause",
  pauseKey: "Pause (P)",
  resume: "Continue",
  restart: "Start again",
  quit: "Quit",
  soundOff: "Sound off",
  soundOn: "Sound on",
  levelUp: "Speed {n}!",
  regi: "Regi the hedgehog",
  tag: "Daily round",
  tagSub: "the same for everyone today",
  tagBest: "Today so far: {lines}",
  line1: "1 line",
  linesN: "{n} lines",
  duellHead: "{name} cleared {lines}. Can you beat that?",
  someone: "Someone",
  duellGo: "Accept the duel",
  duellSkip: "No thanks",
  duellWon: "You won! You beat {name} ({lines}).",
  foeAcc: "your opponent",
  duellLost: "{name} is still ahead ({lines}). One more go?",
  foeNom: "Your opponent",
  duellDraw: "A draw – {lines} each.",
  share: "Share result",
  shareDuell: "Challenge a friend",
  nameLabel: "Your name (for the duel link)",
  sharedOk: "Shared – thank you!",
  sharedCopied: "Text copied, picture saved.",
  linkCopied: "Duel link copied.",
  shareImgLine: "{mode} · {acc} % right",
  duellText: "I cleared {lines} in Regi's Sentence Rain. Can you beat that?",
  beat: "Can you beat that?",
  over: "The pile has reached the top!",
  ended: "Round over",
  again: "Play again",
  back: "Back to the start",
  resAcc: "right",
  resCombo: "best streak",
  log: "Your sentences",
  tricky: "These sentences were tricky",
  trickyNone: "No stone lines – great!",
  yours: "Yours:",
  right: "Right:",
  listen: "Listen",
  canvas: "Game area: word tiles fall onto a sentence line",
  slot: "Slot {i} of {n}",
  radier: "Rubber",
  radierHint: "Drop it – it rubs out the top stone line.",
  lupeHint: "The magnifying glass shows you where this tile goes.",
  sentences: "{n} sentences",
  best: "Your record here: {lines}",
  newRecord: "New record!",
};

const T = (k, vars) => t(`sr.${k}`, EN[k], vars);
const linesTxt = (n) => (n === 1 ? T("line1") : T("linesN", { n }));

const TITLE = "Regi's Sentence Rain";
// The modes this course offers (src/course/games.js satzregen.modes) and their engine.
const M = makeModes(SR.modes);
const HAS_MIX = M.mixLevels.length > 0;
/** The i18n key of a mode's name: sr.modeV2, sr.modeJanein, sr.modeMix … */
const nameKey = (id) => `mode${id.charAt(0).toUpperCase()}${id.slice(1)}`;
const nameOf = (id) => (id === "mix" ? T("modeMix") : t(`sr.${nameKey(id)}`, M.byId(id)?.name || id));

export const STR = {
  title: TITLE,
  get modes() {
    const out = Object.fromEntries(M.modes.map((m) => [m.id, { name: nameOf(m.id), sub: m.sub, level: m.level }]));
    if (HAS_MIX) out.mix = { name: T("modeMix"), sub: T("modeMixSub"), level: M.mixLevels[0] };
    return out;
  },
  rule: SR.rule,
};

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/** The rule line for a sentence (end screen, Steinzeile). */
export function ruleFor(s) {
  if (s.rule) return s.rule;
  if (s.mode === "v2") return s.e === "?" ? STR.rule.w : STR.rule.v2;
  return STR.rule[s.mode] || "";
}

/* ------------------------------------------------------------ local records ---- */
const REC_KEY = "satzregen.records";
function readRecords() {
  try {
    return JSON.parse(localStorage.getItem(REC_KEY) || "{}") || {};
  } catch {
    return {};
  }
}
/** Save a run; returns true when it beat the record (lines, then points). */
function saveRecord(key, run) {
  try {
    const all = readRecords();
    const old = all[key];
    const better = !old || run.zeilen > old.zeilen || (run.zeilen === old.zeilen && run.punkte > old.punkte);
    if (better) {
      all[key] = run;
      localStorage.setItem(REC_KEY, JSON.stringify(all));
    }
    return better && run.zeilen > 0;
  } catch {
    return false;
  }
}

// static text with its repaint marker
const tx = (k) => ` data-sr-t="${k}">${esc(T(k))}`;
const hx = (k) => ` data-sr-h="${k}">${T(k)}`;
const ax = (pairs) => ` data-sr-a="${pairs.join(";")}" ${pairs.map((p) => { const [a, k] = p.split(":"); return `${a}="${esc(T(k))}"`; }).join(" ")}`;

/** Under a mix level: the modes it adds ("Word order + Yes/no questions", "+ Verb groups"). */
function levelSub(l) {
  const i = M.mixLevels.indexOf(l);
  const prev = i > 0 ? M.sourcesOf("mix", M.mixLevels[i - 1]) : [];
  const add = M.sourcesOf("mix", l).filter((id) => !prev.includes(id)).map(nameOf).join(" + ");
  return prev.length ? `+ ${add}` : add;
}

function markup() {
  const list = [...M.modes, ...(HAS_MIX ? [{ id: "mix", level: null }] : [])];
  const modes = list
    .map((m, i) => {
      const sub = m.id === "mix" ? `<small data-sr-t="modeMixSub">${esc(T("modeMixSub"))}</small>` : `<small>${esc(m.sub)} · ${m.level}</small>`;
      return `<button type="button" class="sr-seg-btn" data-mode="${m.id}" aria-pressed="${i === 0}"><span data-sr-mode="${m.id}">${esc(nameOf(m.id))}</span>${sub}</button>`;
    })
    .join("");
  const levels = M.mixLevels
    .map((l, i) => `<button type="button" class="sr-seg-btn" data-stufe="${l}" aria-pressed="${i === 0}"><span>${l}</span><small data-sr-level="${l}">${esc(levelSub(l))}</small></button>`)
    .join("");
  return `
  <div class="sr-hud" data-hud hidden>
    <span class="sr-hud-item"><span class="sr-long"${tx("points")}</span><span class="sr-short"${tx("pointsShort")}</span> <b data-score>0</b></span>
    <span class="sr-hud-item"><span${tx("lines")}</span> <b data-lines>0</b></span>
    <span class="sr-hud-item"><span${tx("level")}</span> <b data-level>1</b></span>
    <span class="sr-hud-item sr-combo" data-combo-wrap><span${tx("combo")}</span> <b data-combo>0</b></span>
    <button type="button" class="sr-icon sr-mute" data-mute aria-pressed="false" aria-label="${esc(T("soundOff"))}" title="${esc(T("soundOff"))}">
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor"/><path class="sr-on" d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/><path class="sr-off" d="m16 9 6 6m0-6-6 6"/></svg>
    </button>
    <button type="button" class="sr-icon" data-pause${ax(["aria-label:pauseKey", "title:pauseKey"])}>
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1.2" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1.2" fill="currentColor"/></svg>
    </button>
  </div>
  <div class="sr-play">
    <aside class="sr-side">
      <div class="sr-regi" data-regi role="img"${ax(["aria-label:regi"])}>${mascotSvg({ name: "regi", expr: "happy", size: 120 })}</div>
      <button type="button" class="sr-box sr-hold" data-hold${ax(["title:holdKey", "aria-label:holdKey"])}>
        <span class="sr-box-k"><span${tx("hold")}</span> <kbd>C</kbd></span>
        <span class="sr-box-v" data-hold-v>${esc(T("holdEmpty"))}</span>
      </button>
      <div class="sr-box sr-next">
        <span class="sr-box-k"${tx("next")}</span>
        <span class="sr-box-v" data-next-v></span>
      </div>
      <div class="sr-box sr-solved" data-solved hidden aria-live="polite"></div>
      <section class="sr-log" data-log hidden${ax(["aria-label:log"])}>
        <h3 class="sr-box-k"${tx("log")}</h3>
        <ol class="sr-log-list" data-log-list></ol>
      </section>
    </aside>
    <div class="sr-board" data-board role="application"${ax(["aria-label:canvas"])}>
      <div class="sr-rows" data-rows></div>
      <div class="sr-fall" data-fall hidden></div>
      <div class="sr-show" data-show hidden aria-live="polite"></div>
      <p class="sr-toast" data-toast hidden role="status"></p>
    </div>
  </div>

  <section class="sr-card sr-card--start" data-start>
    <div class="sr-start-regi" aria-hidden="true">${mascotSvg({ name: "regi", expr: "happy", size: 120 })}</div>
    <p class="sr-eyebrow"${tx("eyebrow")}</p>
    <h1>${TITLE}</h1>
    <div class="sr-duell" data-duell hidden>
      <p data-duell-text></p>
      <button type="button" class="sr-go" data-duell-go${tx("duellGo")}</button>
      <button type="button" class="sr-quiet" data-duell-skip${tx("duellSkip")}</button>
    </div>
    <p class="sr-lead"${tx("lead")}</p>
    <p class="sr-label"${tx("modeLabel")}</p>
    <div class="sr-seg sr-seg--modes" role="group"${ax(["aria-label:modeLabel"])}>${modes}</div>
    <div data-stufe-wrap hidden>
      <p class="sr-label"${tx("levelLabel")}</p>
      <div class="sr-seg" role="group"${ax(["aria-label:levelLabel"])}>${levels}</div>
    </div>
    <p class="sr-count" data-count></p>
    <button type="button" class="sr-go" data-go${tx("go")}</button>
    <p class="sr-best" data-best></p>
    <button type="button" class="sr-tag" data-tag><span><span aria-hidden="true">📅</span> <span${tx("tag")}</span></span><small data-tag-sub></small></button>
    <label class="da-vol-row" data-vol-slot><span data-i18n="spiel.volume">${esc(t("spiel.volume", "Volume"))}</span></label>
    <details class="sr-how">
      <summary${tx("how")}</summary>
      <ul><li${hx("howPc")}</li><li${hx("howPhone")}</li><li${hx("howHold")}</li><li${hx("howStone")}</li></ul>
    </details>
  </section>

  <section class="sr-card sr-card--pause" data-pause-card hidden role="dialog" aria-modal="true"${ax(["aria-label:pause"])}>
    <h2${tx("pause")}</h2>
    <button type="button" class="sr-go" data-resume${tx("resume")}</button>
    <label class="da-vol-row" data-vol-slot><span data-i18n="spiel.volume">${esc(t("spiel.volume", "Volume"))}</span></label>
    <button type="button" class="sr-quiet" data-restart${tx("restart")}</button>
    <button type="button" class="sr-quiet" data-quit${tx("quit")}</button>
  </section>

  <section class="sr-card sr-card--end" data-end hidden>
    <h2 data-end-title>${esc(T("over"))}</h2>
    <p class="sr-record" data-record hidden${tx("newRecord")}</p>
    <div class="sr-result" data-result></div>
    <p class="sr-duell-res" data-duell-res hidden></p>
    <div class="sr-share">
      <button type="button" class="sr-share-btn" data-share><span aria-hidden="true">📤</span> <span${tx("share")}</span></button>
      <button type="button" class="sr-share-btn" data-share-duell><span aria-hidden="true">⚔️</span> <span${tx("shareDuell")}</span></button>
      <label class="sr-name"><span${tx("nameLabel")}</span><input type="text" maxlength="16" autocomplete="nickname" data-name></label>
      <p class="sr-share-msg" data-share-msg role="status"></p>
    </div>
    <button type="button" class="sr-go" data-again${tx("again")}</button>
    <button type="button" class="sr-quiet" data-back${tx("back")}</button>
    <h3${tx("tricky")}</h3>
    <ol class="sr-tricky" data-tricky></ol>
    <div data-log-end hidden>
      <h3${tx("log")}</h3>
      <ol class="sr-log-list sr-log-list--end" data-log-end-list></ol>
    </div>
  </section>`;
}

/** Sentence audio: the voiced example sentences (public/audio/saetze). */
let audioEl = null;
function playAudio(slug, done) {
  if (!slug) return;
  try {
    audioEl?.pause();
    audioEl = applyVolume(new Audio(withBase(`/audio/saetze/${slug}.mp3`)));
    audioEl.addEventListener("ended", () => done?.());
    audioEl.addEventListener("error", () => done?.());
    audioEl.play().catch(() => done?.());
  } catch {
    done?.();
  }
}

/** Mount the game into `root`. `data`: every sentence (saetze.json). */
export function mountSatzregen(root, data) {
  root.innerHTML = markup();
  const $ = (sel) => root.querySelector(sel);
  const board = $("[data-board]");
  const rowsEl = $("[data-rows]");
  const fallEl = $("[data-fall]");
  const showEl = $("[data-show]");
  const solvedEl = $("[data-solved]");
  const logEl = $("[data-log]");
  const logList = $("[data-log-list]");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  let mode = M.modes[0]?.id || "v2";
  let stufe = M.mixLevels[0] || "A1"; // the mix's level (the topic modes have their own)
  let kind = "frei"; // frei | tag | duell
  let duell = readDuell();
  let g = null;
  let raf = 0;
  let last = 0;
  let acc = 0;
  let paused = false;
  let rowH = 56;
  let lineGeom = null; // { n, left, slotW, gap } of the active line

  const setPhase = (p) => (root.dataset.phase = p);
  const sound = makeSound();
  const levelOf = (m) => M.levelOf(m, stufe);

  // Regi beside the board: cheers on a clear, sighs on stone, wobbles (worried) on danger.
  const regiEl = $("[data-regi]");
  let regiExpr = "happy";
  let regiTimer = 0;
  function regi(expr, cls = "", ms = 1400) {
    clearTimeout(regiTimer);
    if (expr !== regiExpr) {
      regiEl.innerHTML = mascotSvg({ name: "regi", expr, size: 120 });
      regiExpr = expr;
    }
    regiEl.className = `sr-regi${cls ? ` ${cls}` : ""}`;
    if (ms) regiTimer = setTimeout(() => regiRest(), ms);
  }
  const regiRest = () => regi(root.classList.contains("is-danger") ? "thinking" : "happy", root.classList.contains("is-danger") ? "is-wobble" : "", 0);

  /** The static texts again (the dictionary arrived or the language changed). */
  function paint() {
    root.querySelectorAll("[data-sr-t]").forEach((el) => (el.textContent = T(el.dataset.srT)));
    root.querySelectorAll("[data-sr-h]").forEach((el) => (el.innerHTML = T(el.dataset.srH)));
    root.querySelectorAll("[data-sr-a]").forEach((el) =>
      el.dataset.srA.split(";").forEach((p) => {
        const [a, k] = p.split(":");
        el.setAttribute(a, T(k));
      }),
    );
    root.querySelectorAll("[data-sr-mode]").forEach((el) => (el.textContent = nameOf(el.dataset.srMode)));
    root.querySelectorAll("[data-sr-level]").forEach((el) => (el.textContent = levelSub(el.dataset.srLevel)));
  }

  function drawMute() {
    const b = $("[data-mute]");
    const label = sound.muted ? T("soundOn") : T("soundOff");
    b.setAttribute("aria-pressed", String(sound.muted));
    b.setAttribute("aria-label", label);
    b.title = label;
  }

  const recKey = () => `${mode}-${levelOf(mode)}`;
  // The daily round: the mix at the chosen level (a course with one mode: that mode, as before).
  const tagMode = () => (HAS_MIX ? "mix" : M.modes[0]?.id || "v2");
  const tagName = () => (HAS_MIX ? `mix-${M.levelOf("mix", stufe)}` : tagMode());
  const tagId = () => `satzregen-${tagName()}`;
  const tagKey = (d) => `tag-${d}-${tagName()}`;
  function drawChoice() {
    root.querySelectorAll("[data-mode]").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.mode === mode)));
    root.querySelectorAll("[data-stufe]").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.stufe === stufe)));
    $("[data-stufe-wrap]").hidden = mode !== "mix";
    $("[data-count]").textContent = T("sentences", { n: pool().length });
    const rec = readRecords()[recKey()];
    $("[data-best]").textContent = rec ? T("best", { lines: linesTxt(rec.zeilen) }) : "";
    const today = readRecords()[tagKey(tagesSeed(tagId()).datum)];
    const sub = HAS_MIX ? `${T("tagSub")} · ${T("modeMix")} ${M.levelOf("mix", stufe)}` : T("tagSub");
    $("[data-tag-sub]").textContent = today ? `${sub} · ${T("tagBest", { lines: linesTxt(today.zeilen) })}` : sub;
  }
  root.querySelectorAll("[data-mode]").forEach((b) =>
    b.addEventListener("click", () => {
      mode = b.dataset.mode;
      drawChoice();
    }),
  );
  root.querySelectorAll("[data-stufe]").forEach((b) =>
    b.addEventListener("click", () => {
      stufe = b.dataset.stufe;
      drawChoice();
    }),
  );

  /** ?duel=<seed base36>.<mode>.<lines>&from=<name>; a mix carries its level: mix-B1. */
  function readDuell() {
    try {
      const q = new URLSearchParams(location.search);
      const [seed36, m, score] = (q.get("duel") || "").split(".");
      const seed = parseInt(seed36, 36);
      const [mid, lv] = String(m || "").split("-");
      if (!Number.isFinite(seed) || !M.has(mid) || (mid === "mix" && !HAS_MIX)) return null;
      if (mid === "mix" && !M.mixLevels.includes(lv)) return null;
      return { seed: seed >>> 0, mode: mid, stufe: lv || M.levelOf(mid), score: Math.max(0, parseInt(score, 10) || 0), name: cleanName(q.get("from")) };
    } catch {
      return null;
    }
  }
  function duellUrl() {
    const u = new URL(location.pathname, location.origin);
    const m = g.mode === "mix" ? `mix-${g.stufe}` : g.mode;
    u.searchParams.set("duel", `${(g.seed >>> 0).toString(36)}.${m}.${g.lines}`);
    const n = cleanName($("[data-name]").value);
    if (n) u.searchParams.set("from", n);
    return u.toString();
  }
  function dropDuell() {
    try {
      const u = new URL(location.href);
      u.searchParams.delete("duel");
      u.searchParams.delete("from");
      history.replaceState(history.state, "", u);
    } catch {}
  }
  const modeName = (m, l) => (m === "mix" ? `${T("modeMix")} ${l || ""}`.trim() : nameOf(m));

  function pool() {
    return M.poolFor(data, mode, levelOf(mode));
  }

  function start(seed = newSeed(), only = null, how = "frei") {
    kind = how;
    if (how === "tag") mode = tagMode();
    if (mode === "mix") stufe = M.levelOf("mix", stufe);
    const sentences = only ? data.filter((s) => only.includes(s.id)) : pool();
    track("satzregen_start", { modus: mode, stufe: levelOf(mode), art: how });
    g = E.createGame({ sentences, seed, mode, stufe: levelOf(mode) });
    paused = false;
    okKept = null;
    solvedLog = [];
    showEl.hidden = true;
    solvedEl.hidden = true;
    drawLog();
    $("[data-start]").hidden = true;
    $("[data-end]").hidden = true;
    $("[data-pause-card]").hidden = true;
    $("[data-hud]").hidden = false;
    setPhase("play");
    layout();
    drawLines();
    drawSide();
    drawHud();
    last = performance.now();
    acc = 0;
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(frame);
    board.focus({ preventScroll: true });
    beatAt = 0;
    lastLand = null;
    sound.musicSpeed(1);
    sound.musicStart();
    regi("happy");
  }
  const startTag = () => start(tagesSeed(tagId()).seed, null, "tag");

  /* ---------------------------------------------------------------- geometry ---- */
  function layout() {
    const h = board.clientHeight || 448;
    rowH = h / E.K.rows;
    root.style.setProperty("--sr-row", `${rowH}px`);
  }

  function geomFor(n) {
    const w = board.clientWidth;
    const pad = Math.max(6, Math.min(16, w * 0.025));
    const gap = Math.max(4, Math.min(10, w * 0.015));
    const end = Math.max(14, rowH * 0.32); // room for the end mark
    const slotW = (w - 2 * pad - end - gap * (n - 1)) / n;
    return { n, left: pad, slotW, gap };
  }
  const laneX = (geo, i) => geo.left + i * (geo.slotW + geo.gap) + geo.slotW / 2;

  /* ------------------------------------------------------------------- drawing ---- */
  function lineHtml(s, cells, cls, row) {
    const n = cells.length;
    const geo = geomFor(n);
    const slots = cells
      .map((c, i) => {
        const x = geo.left + i * (geo.slotW + geo.gap);
        const label = c.text === null ? T("holdEmpty") : chunkLabel(c.text, i, s.e);
        return `<span class="sr-slot${c.text === null ? " is-empty" : ""}${c.cls ? ` ${c.cls}` : ""}" data-slot="${i}" style="left:${x}px;width:${geo.slotW}px" aria-label="${esc(T("slot", { i: i + 1, n }))}: ${esc(label)}">${c.text === null ? "" : `<span class="sr-chunk"${LANG_ATTR}>${esc(chunkLabel(c.text, i, s.e))}</span>`}</span>`;
      })
      .join("");
    const endX = geo.left + n * (geo.slotW + geo.gap) - geo.gap + 3;
    return `<div class="sr-line ${cls}" style="top:${row * rowH}px">${slots}<span class="sr-end" style="left:${endX}px">${s.e}</span></div>`;
  }

  function drawLines() {
    if (!g) return;
    let html = "";
    for (let r = 0; r < E.K.rows; r++) html += `<div class="sr-rule" style="top:${(r + 1) * rowH}px"></div>`;
    g.stones.forEach((st, i) => {
      const row = E.K.rows - 1 - i;
      html += lineHtml(st.s, st.order.map((t, j) => ({ text: t, cls: st.wrong[j] ? "is-wrong" : "" })), "is-stone", row);
    });
    const ar = E.activeRow(g);
    if (g.line) {
      lineGeom = geomFor(g.line.slots.length);
      const lupe = g.falling?.lupe ? E.lupeSlot(g) : -1;
      const landed = lastLand && lastLand.at === g.steps ? lastLand.lane : -1;
      html += lineHtml(g.line.s, g.line.slots.map((t, i) => ({ text: t, cls: i === lupe ? "is-lupe" : i === landed ? "is-landed" : "" })), "is-active", ar);
    } else if (g.showing && !g.showing.ok) {
      // a cleared line is drawn by drawShow (it outlives the show phase)
      const sh = g.showing;
      html += lineHtml(sh.s, sh.order.map((t, j) => ({ text: t, cls: sh.wrong[j] ? "is-wrong" : "" })), "is-stone is-new", ar + 1);
    }
    rowsEl.innerHTML = html;
    const danger = ar <= 2 && g.phase !== "over";
    if (danger !== root.classList.contains("is-danger")) {
      root.classList.toggle("is-danger", danger);
      regiRest();
    }
    root.classList.toggle("is-danger-max", danger && ar <= 1);
  }

  function drawFalling() {
    const f = g?.falling;
    if (!f || !g.line) {
      fallEl.hidden = true;
      return;
    }
    const text = f.kind === "radier" ? `<span aria-hidden="true">🧽</span> ${esc(T("radier"))}` : esc(g.line.s.c[f.chunk]);
    const html = `${text}${f.lupe ? ' <span class="sr-lupe-ico" aria-hidden="true">🔍</span>' : ""}`;
    if (fallEl.dataset.html !== html) {
      fallEl.innerHTML = html;
      fallEl.dataset.html = html;
      fallEl.classList.toggle("is-radier", f.kind === "radier");
      fallEl.classList.toggle("has-lupe", !!f.lupe);
      fallEl.style.maxWidth = `${Math.max(lineGeom.slotW * 1.6, 90)}px`;
      fallEl.style.minWidth = `${Math.min(lineGeom.slotW, 160)}px`;
    }
    fallEl.hidden = false;
    const x = laneX(lineGeom, f.lane) - fallEl.offsetWidth / 2;
    const maxX = board.clientWidth - fallEl.offsetWidth - 2;
    fallEl.style.transform = `translate(${Math.max(2, Math.min(maxX, x))}px, ${f.y * rowH}px)`;
  }

  function drawSide() {
    if (!g) return;
    const hv = $("[data-hold-v]");
    hv.textContent = g.hold !== null && g.line ? g.line.s.c[g.hold] : T("holdEmpty");
    hv.classList.toggle("is-empty", g.hold === null);
    $("[data-hold]").classList.toggle("is-used", g.holdUsed);
    const nx = E.preview(g);
    const nv = $("[data-next-v]");
    nv.textContent = nx ?? (g.line ? T("nextLast") : "");
    nv.classList.toggle("is-empty", nx === null);
  }

  function drawHud() {
    $("[data-score]").textContent = g.score;
    $("[data-lines]").textContent = g.lines;
    $("[data-level]").textContent = g.level;
    $("[data-combo]").textContent = g.combo;
    $("[data-combo-wrap]").classList.toggle("is-hot", g.combo >= 2);
  }

  const sayBtn = (sh) => (sh.s.au ? ` <button type="button" class="sr-say" data-say="${sh.s.au}" aria-label="${esc(T("listen"))}">🔈</button>` : "");

  // the cleared line as its own tiles, with the translation and 🔈 as a caption
  function keptHtml(sh) {
    const cap = `<p class="sr-kept-en">${esc(sh.s.en)}${sayBtn(sh)}</p>`;
    return lineHtml(sh.s, sh.order.map((t) => ({ text: t, cls: "is-ok" })), "is-kept", 0) + cap;
  }

  // a solved line as small tiles, the way it was answered, with translation and 🔈
  function chipsHtml(sh) {
    const tiles = sh.order.map((t, i) => `<span class="sr-solved-chip">${esc(chunkLabel(t, i, sh.s.e))}</span>`).join("") + `<span class="sr-solved-end">${sh.s.e}</span>`;
    return `<span class="sr-solved-tiles"${LANG_ATTR}>${tiles}</span><span class="sr-solved-en">${esc(sh.s.en)}${sayBtn(sh)}</span>`;
  }

  function solvedHtml(sh) {
    return `<span class="sr-box-k">${esc(T("right").replace(/[:：]\s*$/, ""))}</span>${chipsHtml(sh)}`;
  }

  // every solved line of the run, newest first; the one in the "Right" box joins once it leaves it
  function logHtml(skip = null) {
    return solvedLog.filter((sh) => sh !== skip).reverse().map((sh) => `<li class="sr-log-item">${chipsHtml(sh)}</li>`).join("");
  }

  function drawLog(skip) {
    const html = logHtml(skip);
    logEl.hidden = !html;
    if (logList.dataset.html !== html) {
      logList.innerHTML = html;
      logList.dataset.html = html;
    }
  }

  // innerHTML only when it changes: keeps the 🔈 button (and its focus) and the tile pop alive
  function setShow(cls, html) {
    showEl.className = cls;
    if (showEl.dataset.html !== html) {
      showEl.innerHTML = html;
      showEl.dataset.html = html;
    }
  }

  function drawShow() {
    if (!g) return;
    const sh = g.showing;
    const ar = E.activeRow(g);
    if (sh && !sh.ok) {
      showEl.hidden = false; // visible before measuring its height
      setShow("sr-show is-stone", `<p class="sr-show-k">${esc(T("right"))}</p><p class="sr-show-de"${LANG_ATTR}>${esc(sentenceText(sh.best, sh.s.e))}</p><p class="sr-show-rule">${esc(ruleFor(sh.s))}</p>`);
      showEl.style.top = `${Math.max(0, (ar + 1) * rowH - showEl.offsetHeight - 6)}px`;
      return;
    }
    // A cleared line keeps its tiles: on its row while the game waits, then in the side column
    // until K.keepOk, then it slides to the top of the board until K.keepTop.
    if (!okKept || g.steps >= okKept.until) {
      okKept = null;
      showEl.hidden = true;
      solvedEl.hidden = true;
      drawLog();
      return;
    }
    okKept.top = g.steps >= okKept.mid;
    const side = !sh && !okKept.top;
    solvedEl.hidden = !side;
    drawLog(okKept.top ? null : okKept.sh);
    if (side && solvedEl.dataset.html !== okKept.sh.s.id) {
      solvedEl.innerHTML = solvedHtml(okKept.sh);
      solvedEl.dataset.html = okKept.sh.s.id;
    }
    showEl.hidden = side || (okKept.top && ar < 2); // at the top: the stack climbed under it, give the line room
    setShow(`sr-show is-tiles${okKept.top ? " is-top" : ""}`, keptHtml(okKept.sh));
    showEl.style.top = `${(okKept.top ? 0 : ar) * rowH}px`;
  }

  /* --------------------------------------------------------------------- loop ---- */
  function handleEvents() {
    let lines = false;
    let side = false;
    for (const ev of g.events) {
      if (ev.t === "land" || ev.t === "line" || ev.t === "radier" || ev.t === "spawn") (lines = true), (side = true);
      if (ev.t === "hold" || ev.t === "holdNo") side = true;
      if (ev.t === "clear" || ev.t === "stone") {
        lines = true;
        drawLinesThenShow = true;
      }
      if (ev.t === "spawn" && ev.piece?.kind === "radier") toast(T("radierHint"));
      else if (ev.t === "spawn" && ev.piece?.lupe) toast(T("lupeHint"));
      if (ev.t === "move") sound.play("move");
      if (ev.t === "land") {
        sound.play("drop");
        lastLand = { lane: ev.lane, at: g.steps };
      }
      if (ev.t === "hold") sound.play("hold");
      if (ev.t === "holdNo") sound.play("no");
      if (ev.t === "radier") {
        sound.play("radier");
        regi("celebrate", "is-hop", 900);
      }
      if (ev.t === "clear") {
        const mid = g.steps + Math.round(E.K.keepOk / E.STEP);
        okKept = { sh: g.showing, mid, until: mid + Math.round(E.K.keepTop / E.STEP), top: false };
        solvedLog.push(g.showing);
        sound.play("clear", ev.combo);
        regi("celebrate", "is-hop");
      }
      if (ev.t === "stone") {
        okKept = null;
        sound.play("stone");
        regi("oops", "is-sigh", 1800);
      }
      if (ev.t === "level") {
        sound.play("level");
        sound.musicSpeed(ev.level);
        toast(T("levelUp", { n: ev.level }));
      }
      if (ev.t === "over") {
        sound.play("over");
        end();
      }
    }
    g.events.length = 0;
    if (lines) drawLines();
    if (side) drawSide();
    if (drawLinesThenShow || (!g.showing && (okKept || !showEl.hidden))) {
      drawShow();
      drawLinesThenShow = false;
    }
  }
  let drawLinesThenShow = false;
  let solvedLog = []; // every cleared line of this run, in order (shown as tiles in the side column and at the end)
  let okKept = null; // { sh, mid, until, top } – the last cleared line: in the side column until step `mid`, at the top until `until`
  let lastLand = null;
  let beatAt = 0; // seconds of play when the danger heartbeat ticks next

  let toastTimer = 0;
  function toast(text) {
    const el = $("[data-toast]");
    el.textContent = text;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (el.hidden = true), 2600);
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!g || paused) {
      last = now;
      return;
    }
    acc += Math.min(0.25, (now - last) / 1000);
    last = now;
    while (acc >= E.STEP) {
      E.step(g);
      acc -= E.STEP;
      if (g.events.length) handleEvents();
      if (g.phase === "over") return;
    }
    if (okKept && (g.steps >= okKept.until || (!okKept.top && g.steps >= okKept.mid))) drawShow();
    drawFalling();
    drawHud();
    // danger heartbeat: faster when only one line of sky is left
    if (root.classList.contains("is-danger") && g.phase === "play") {
      const now2 = g.steps * E.STEP;
      if (now2 >= beatAt) {
        sound.play("danger");
        beatAt = now2 + (E.activeRow(g) <= 1 ? 0.55 : 0.85);
      }
    }
  }

  function end(reason = "over") {
    cancelAnimationFrame(raf);
    sound.musicStop();
    root.classList.remove("is-danger", "is-danger-max");
    $("[data-end-title]").textContent = reason === "quit" ? T("ended") : T("over");
    setPhase("end");
    fallEl.hidden = true;
    showEl.hidden = true;
    solvedEl.hidden = true;
    $("[data-hud]").hidden = true;
    const endLog = logHtml();
    $("[data-log-end]").hidden = !endLog;
    $("[data-log-end-list]").innerHTML = endLog;
    const r = $("[data-result]");
    r.innerHTML = `
      <div class="sr-big"><b>${g.lines}</b><span>${esc(T("lines"))}</span></div>
      <dl class="sr-stats">
        <div><dt>${esc(T("resAcc"))}</dt><dd>${E.accuracy(g)} %</dd></div>
        <div><dt>${esc(T("resCombo"))}</dt><dd>${g.bestCombo}</dd></div>
        <div><dt>${esc(T("points"))}</dt><dd>${g.score}</dd></div>
      </dl>`;
    const run = { zeilen: g.lines, punkte: g.score, kombo: g.bestCombo, am: new Date().toISOString().slice(0, 10) };
    const isNew = saveRecord(recKey(), run);
    if (kind === "tag") saveRecord(tagKey(tagesSeed(tagId()).datum), run);
    $("[data-record]").hidden = !isNew;
    track("satzregen_ende", { modus: g.mode, stufe: g.stufe, art: kind, zeilen: g.lines, punkte: g.score, steine: g.stonesTotal, kombo: g.bestCombo, sekunden: E.seconds(g) });
    const dr = $("[data-duell-res]");
    dr.hidden = kind !== "duell" || !duell;
    if (kind === "duell" && duell) {
      const z = linesTxt(duell.score);
      dr.textContent =
        g.lines > duell.score
          ? T("duellWon", { name: duell.name || T("foeAcc"), lines: z })
          : g.lines === duell.score
            ? T("duellDraw", { lines: linesTxt(g.lines) })
            : T("duellLost", { name: duell.name || T("foeNom"), lines: z });
      dr.className = `sr-duell-res ${g.lines > duell.score ? "is-won" : ""}`;
    }
    $("[data-share-msg]").textContent = "";
    const list = $("[data-tricky]");
    // one entry per sentence, the latest attempt, with how often it turned to stone
    const seen = new Map();
    for (const st of g.tricky) seen.set(st.s.id, { ...st, n: (seen.get(st.s.id)?.n || 0) + 1 });
    const tricky = [...seen.values()];
    list.innerHTML = tricky.length
      ? tricky
          .map(
            (st) => `<li>
              <p class="sr-tr-right"><span${LANG_ATTR}>${esc(sentenceText(st.best, st.s.e))}</span>${sayBtn(st)}</p>
              <p class="sr-tr-yours"><span>${esc(T("yours"))}</span> <span${LANG_ATTR}>${esc(sentenceText(st.order, st.s.e))}</span>${st.n > 1 ? ` <span class="sr-tr-n">(${st.n}×)</span>` : ""}</p>
              <p class="sr-tr-rule">${esc(ruleFor(st.s))}</p>
            </li>`,
          )
          .join("")
      : `<li class="sr-tr-none">${esc(T("trickyNone"))}</li>`;
    $("[data-end]").hidden = false;
    $("[data-again]").focus({ preventScroll: true });
  }

  function setPaused(p) {
    if (!g || g.phase === "over" || root.dataset.phase !== "play") return;
    paused = p;
    $("[data-pause-card]").hidden = !p;
    if (p) sound.musicStop();
    else sound.musicStart();
    if (p) $("[data-resume]").focus({ preventScroll: true });
    else board.focus({ preventScroll: true });
  }

  /* -------------------------------------------------------------------- input ---- */
  function act(fn) {
    if (!g || paused || root.dataset.phase !== "play") return;
    fn();
    if (g.events.length) handleEvents();
    drawFalling();
  }

  document.addEventListener("keydown", (e) => {
    if (root.dataset.phase !== "play" || e.target.closest?.("input, textarea, select")) return;
    const k = e.key;
    if (k === "p" || k === "P" || k === "Escape") {
      e.preventDefault();
      return setPaused(!paused);
    }
    if (paused) return;
    if (k === "ArrowLeft") act(() => E.move(g, -1));
    else if (k === "ArrowRight") act(() => E.move(g, 1));
    else if (k === "ArrowDown") act(() => (g.soft = true));
    else if (k === " " || k === "Spacebar") act(() => E.hardDrop(g));
    else if (k === "c" || k === "C") act(() => E.holdSwap(g));
    else return;
    e.preventDefault();
  });
  document.addEventListener("keyup", (e) => {
    if (e.key === "ArrowDown" && g) g.soft = false;
  });

  // Touch and mouse: tap the board = send the chunk to the nearest empty slot in that
  // column; swipe down = drop it where it is.
  let down = null;
  board.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button")) return;
    down = { x: e.clientX, y: e.clientY, t: performance.now() };
  });
  board.addEventListener("pointerup", (e) => {
    if (!down || !g) return;
    const dx = e.clientX - down.x;
    const dy = e.clientY - down.y;
    down = null;
    if (dy > 40 && Math.abs(dy) > Math.abs(dx) * 1.5) return act(() => E.hardDrop(g));
    if (Math.abs(dx) > 30 || Math.abs(dy) > 30) return;
    const f = g.falling;
    if (!f || !g.line || !lineGeom) return;
    const rect = board.getBoundingClientRect();
    const x = e.clientX - rect.left;
    let best = -1;
    let bestD = Infinity;
    g.line.slots.forEach((t, i) => {
      if (t !== null && f.kind === "chunk") return;
      const d = Math.abs(laneX(lineGeom, i) - x);
      if (d < bestD) (best = i), (bestD = d);
    });
    if (best >= 0) act(() => E.sendTo(g, best));
  });
  board.addEventListener("pointercancel", () => (down = null));

  root.addEventListener("click", (e) => {
    const say = e.target.closest("[data-say]");
    if (say) {
      sound.duck(true);
      return playAudio(say.dataset.say, () => sound.duck(false));
    }
  });
  $("[data-hold]").addEventListener("click", () => act(() => E.holdSwap(g)));
  $("[data-mute]").addEventListener("click", () => {
    sound.setMuted(!sound.muted);
    drawMute();
  });
  drawMute();
  $("[data-go]").addEventListener("click", () => start());
  $("[data-tag]").addEventListener("click", () => startTag());
  // ?tag=1 (a "game of the day" link): the daily button in focus, one tap to start.
  try {
    if (new URLSearchParams(location.search).get("tag") === "1") $("[data-tag]").focus();
  } catch {}
  $("[data-again]").addEventListener("click", () => (kind === "tag" ? startTag() : kind === "duell" && duell ? start(duell.seed, null, "duell") : start()));

  // Duel from a link: the friend's mode, seed and number to beat
  function showDuell() {
    $("[data-duell]").hidden = !duell;
    if (!duell) return;
    $("[data-duell-text]").textContent = T("duellHead", { name: duell.name || T("someone"), lines: linesTxt(duell.score) });
    mode = duell.mode;
    if (mode === "mix") stufe = duell.stufe;
    drawChoice();
  }
  $("[data-duell-go]").addEventListener("click", () => {
    mode = duell.mode;
    if (mode === "mix") stufe = duell.stufe;
    track("satzregen_duell_offen", { modus: mode, stufe: levelOf(mode), ziel: duell.score });
    start(duell.seed, null, "duell");
  });
  $("[data-duell-skip]").addEventListener("click", () => {
    duell = null;
    dropDuell();
    showDuell();
  });
  showDuell();

  // Sharing: Wordle-style text (one square per line) + a 9:16 picture
  try {
    $("[data-name]").value = localStorage.getItem("satzregen.name") || "";
  } catch {}
  $("[data-name]").addEventListener("change", (e) => {
    try {
      localStorage.setItem("satzregen.name", cleanName(e.target.value));
    } catch {}
  });
  const url = () => `${location.origin}${location.pathname}`;
  const sharedMsg = (res) => ({ geteilt: T("sharedOk"), kopiert: T("sharedCopied") })[res] || "";
  function shareText() {
    const squares = g.history.map((h) => (h === "ok" ? "🟩" : "🟫"));
    const row = squares.length > 30 ? `${squares.slice(0, 30).join("")}…` : squares.join("");
    const head = kind === "tag" ? `${TITLE} · ${T("tag")} ${tagesSeed(tagId()).datum}` : TITLE;
    return `${head}\n${row}\n${linesTxt(g.lines)} · ${modeName(g.mode, g.stufe)}`;
  }
  $("[data-share]").addEventListener("click", async () => {
    const msg = $("[data-share-msg]");
    let bild = null;
    try {
      bild = await teilBild({
        spiel: TITLE,
        mascot: mascotSvg({ name: "regi", expr: "celebrate", size: 200, extra: "bleistift" }),
        titel: kind === "tag" ? T("tag") : "",
        zahl: String(g.lines),
        zeile: `${T("lines")} · ${T("shareImgLine", { mode: modeName(g.mode, g.stufe), acc: E.accuracy(g) })}`,
        frage: T("beat"),
        url: url(),
      });
    } catch {}
    const res = await teileLauf({ text: shareText(), bild, url: kind === "tag" ? url() : duellUrl() });
    msg.textContent = sharedMsg(res);
    track("satzregen_teilen", { ergebnis: res, art: kind, was: "ergebnis" });
  });
  $("[data-share-duell]").addEventListener("click", async () => {
    const link = duellUrl();
    const res = await teileLauf({ text: T("duellText", { lines: linesTxt(g.lines) }), url: link });
    $("[data-share-msg]").textContent = res === "kopiert" ? T("linkCopied") : sharedMsg(res);
    track("satzregen_teilen", { ergebnis: res, art: kind, was: "duell" });
  });
  $("[data-back]").addEventListener("click", () => {
    $("[data-end]").hidden = true;
    $("[data-start]").hidden = false;
    setPhase("start");
    drawChoice();
  });
  $("[data-pause]").addEventListener("click", () => setPaused(true));
  $("[data-resume]").addEventListener("click", () => setPaused(false));
  $("[data-restart]").addEventListener("click", () => start());
  $("[data-quit]").addEventListener("click", () => {
    paused = false;
    $("[data-pause-card]").hidden = true;
    end("quit");
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && g && g.phase !== "over") setPaused(true);
  });
  addEventListener("resize", () => {
    if (!g) return;
    layout();
    drawLines();
    drawShow();
  });

  // ?clip=1: no site chrome, a 9:16 stage, a bigger HUD (for recording Reels in OBS)
  if (clipModus()) {
    root.dataset.clipStage = "";
    root.classList.add("is-clip");
  }

  // The dictionary loads after mount (and can change): repaint the static texts and the start card.
  onUiText(() => {
    paint();
    drawMute();
    drawChoice();
    showDuell();
  });

  // For the browser tests (and curious developers): the live game and the engine.
  root.__sr = { get g() { return g; }, E, shareText: () => shareText(), duellUrl: () => duellUrl(), start: (seed, only, how) => start(seed, only, how), setMode: (m, l) => ((mode = m), l && (stufe = l), drawChoice()), reduced };
  drawChoice();
}
