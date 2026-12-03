// Writing board, the teacher's side (the course's paths.teacher, e.g. /teachers/writing-board).
// Port of deutschacademy src/lib/schreibtafel/lehrkraft.js (9375227d, 781db7d7, 1b131d98,
// 825f6d4e, 650d83ce, 23c01ab1, 166009dc, 62d6622f, 0d700dbf, d5a2428f, ffac0427).
//   1. the task (own words, free writing, or one of the course's ready ones per level),
//   2. the board: one card per phone, texts growing live; "Correct": all texts underneath each
//      other with the correction panel beside them; "Show on board", "Present", rounds,
//      "Common mistakes", print, self-check, the photo of the book page.
// How the phones and this tab talk: protocol.js. Nothing is stored on a server; the tab keeps
// texts and corrections of the running lesson in localStorage (hours), so a reload loses
// nothing. All text from phones is untrusted and only ever set as textContent.
//
// The teacher's UI is English (lang="en"), like the other teacher tools that render in script
// (the signpost, the timetable). The learners' texts, the tasks and the corrections carry the
// course language (course.lang).
import QRCode from "qrcode";
import { createBrowserSupabase } from "virtual:icanspeak/app/lib/supabase/browser.js";
import { setWaiting } from "virtual:icanspeak/app/lib/notReady.js";
import { track } from "virtual:icanspeak/app/lib/track.js";
import { LIVE_JOIN_PATH } from "virtual:icanspeak/app/lib/routes.js";
import { withBase } from "virtual:icanspeak/app/lib/paths.js";
import course from "virtual:icanspeak/app/course/schreibtafel.js";
import {
  bereichGrenzen, CATS, channelName, haeufigeFehler, korrekturId, makePin, markenAnwenden,
  BILD_MAX, hashOf, passendeMarken, PIN_RE, readAufgabe, readStand, wortDiff, wortGrenzen,
} from "./protocol.js";
import { vorschlaegeDetail } from "./vorschlaege.js";
import { createTiernamen } from "./tiernamen.js";

const { tierName, tierVonName } = createTiernamen(course.animals);
const KEY = "da-st-tafel";
const KEEP_MS = 8 * 60 * 60 * 1000;
const LT_COOLDOWN = 6000;
const LEVELS = ["A1", "A2", "B1"];
const KAT = { grammatik: "Grammar", ausdruck: "Expression", satzzeichen: "Punctuation", rechtschreibung: "Spelling" };
const LOB = course.praise.map(([text]) => text);
const LOB_ICON = Object.fromEntries(course.praise);

function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === "class") e.className = v;
    else if (k === "text") e.textContent = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k === "dataset") Object.assign(e.dataset, v);
    else e.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) e.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return e;
}
/** The task as the teacher reads it; a free round is labelled so. */
const aufgabeText = (a) => (a.frei ? "Free writing" + (a.text ? ": " + a.text : "") : a.text);
/** Text in the course language (the learners' texts, tasks, corrections). */
const kl = (props = {}) => ({ lang: course.lang, dir: "ltr", ...props });
const sortName = (a, b) => a.name.localeCompare(b.name, course.lang);
const unitName = (einheit) => (einheit === "saetze" ? "sentences" : "words");

// ── Stored state ─────────────────────────────────────────────────────────────────────────
function fresh() {
  return { pin: makePin(), runden: [], akt: -1, neu: true, namenZeigen: true, namenV: 2, schrift: 1.15, spalten: 3, abZuerst: false, ansicht: "tafel", entwurf: null, at: Date.now() };
}
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "null");
    // namenV 2: names show by default, since the phones start with an animal name the learner
    // may replace (upstream 166009dc); older saved boards had them hidden by default.
    if (s && PIN_RE.test(s.pin) && Date.now() - s.at < KEEP_MS && Array.isArray(s.runden)) return { ...fresh(), ...s, ...(s.namenV === 2 ? {} : { namenZeigen: true, namenV: 2 }) };
  } catch {}
  return fresh();
}

export function mountTafel(root, katalog = course.tasks) {
  let S = load();
  let saveT = 0;
  const save = () => {
    clearTimeout(saveT);
    saveT = setTimeout(() => { try { S.at = Date.now(); localStorage.setItem(KEY, JSON.stringify(S)); } catch {} }, 250);
  };
  const runde = () => S.runden[S.akt] ?? null;
  const istLaufend = () => S.akt === S.runden.length - 1 && !!runde();
  const joinWhere = () => `${location.host}${withBase(LIVE_JOIN_PATH)}`;
  let online = new Set();
  let ch = null;
  let connected = false;
  let editor = null; // { id, text, h, vorschlaege: [], status }
  let selMenu = null;

  // ── The channel ────────────────────────────────────────────────────────────────────────
  const raumPayload = () => {
    const r = S.runden[S.runden.length - 1];
    return r ? { aufgabe: r.aufgabe, runde: r.runde, offen: r.offen, selbst: r.selbst ?? 0, bild: r.bild ? hashOf(r.bild) : "", at: S.at } : null;
  };
  let helloT = 0;
  const hello = () => {
    clearTimeout(helloT);
    helloT = setTimeout(() => { const r = raumPayload(); if (r && ch) ch.send({ type: "broadcast", event: "hallo", payload: r }); }, 250);
  };
  const track_ = () => { const r = raumPayload(); if (r && ch) ch.track({ role: "host", tafel: true, ...r, at: Date.now() }); };
  const announce = () => { track_(); hello(); };

  function connect() {
    if (ch) return;
    const sb = createBrowserSupabase();
    ch = sb.channel(channelName(S.pin), { config: { broadcast: { self: false }, presence: { key: "host" } } });
    ch.on("broadcast", { event: "stand" }, ({ payload }) => onStand(payload));
    // A phone that has the room but not the photo asks for it; one answer reaches every phone.
    ch.on("broadcast", { event: "bildfrage" }, ({ payload }) => {
      const r = S.runden[S.runden.length - 1];
      if (r?.bild && payload?.id === hashOf(r.bild)) sendBild();
    });
    ch.on("presence", { event: "sync" }, () => {
      const next = new Set(Object.keys(ch.presenceState()).filter((k) => k !== "host"));
      const joined = [...next].some((id) => !online.has(id) || !(runde()?.s[id]));
      online = next;
      if (joined) hello();
      drawCount();
      drawBoard();
    });
    let first = true;
    ch.subscribe((status) => {
      connected = status === "SUBSCRIBED";
      if (connected) {
        announce();
        if (first) { first = false; track("st_room_open"); }
      }
      drawCount();
    });
  }

  // ── The photo of the book page ───────────────────────────────────────────────
  // Squeezed in the browser to one JPEG under BILD_MAX, kept with the round (localStorage, like
  // the texts) and sent as one broadcast: no server stores it. Phones ask for it with "bildfrage",
  // so a late joiner gets it too; answers are spaced so 30 asking phones cause one send.
  let bildSentAt = 0;
  function sendBild() {
    const r = S.runden[S.runden.length - 1];
    if (!r?.bild || !ch || !connected || Date.now() - bildSentAt < 2500) return;
    bildSentAt = Date.now();
    ch.send({ type: "broadcast", event: "bild", payload: { id: hashOf(r.bild), data: r.bild } });
  }
  async function verkleinere(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
      for (const [seite, q] of [[1400, 0.72], [1200, 0.65], [1000, 0.6], [800, 0.55], [640, 0.5]]) {
        const k = Math.min(1, seite / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(img.naturalWidth * k));
        c.height = Math.max(1, Math.round(img.naturalHeight * k));
        const g = c.getContext("2d");
        g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
        g.drawImage(img, 0, 0, c.width, c.height);
        const d = c.toDataURL("image/jpeg", q);
        if (d.length <= BILD_MAX) return d;
      }
    } catch {} finally { URL.revokeObjectURL(url); }
    return null;
  }

  // The task line can be edited while the round runs (a typo, a page number): the new text goes
  // out like any change of the room, and every phone redraws its task.
  let taskEdit = false;
  function taskForm(r) {
    const text = h("textarea", { class: "st-in st-task-in st-task-edit", rows: 2, maxlength: 300, "aria-label": "Task", ...kl() });
    text.value = r.aufgabe.text;
    const hilfen = r.aufgabe.frei ? null : h("input", { class: "st-in", type: "text", "aria-label": "Prompts, separated by commas", placeholder: "Prompts, separated by commas", ...kl() });
    if (hilfen) hilfen.value = r.aufgabe.hilfen.join(", ");
    const speichern = () => {
      const a = readAufgabe({ ...r.aufgabe, text: text.value, hilfen: hilfen ? hilfen.value.split(/[,\n]/).map((x) => x.trim()).filter(Boolean) : [] });
      if (!a) { text.focus(); return; }
      r.aufgabe = a; taskEdit = false; save(); announce(); draw();
    };
    const abbrechen = () => { taskEdit = false; draw(); };
    text.addEventListener("keydown", (e) => {
      if (e.key === "Escape") { e.preventDefault(); abbrechen(); }
      else if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); speichern(); }
    });
    queueMicrotask(() => { text.focus(); text.setSelectionRange(text.value.length, text.value.length); });
    return h("div", { class: "st-task-form" }, text, hilfen,
      h("div", { class: "st-task-tools" },
        h("button", { type: "button", class: "st-btn st-btn--main", onclick: speichern }, "Save"),
        h("button", { type: "button", class: "st-btn", onclick: abbrechen }, "Cancel")));
  }
  function taskTools(r, laufend) {
    if (!laufend) return r.bild ? h("img", { class: "st-foto", src: r.bild, alt: "Photo of the book page" }) : null;
    const msg = h("span", { class: "st-small", role: "status" });
    const file = h("input", { type: "file", accept: "image/*", hidden: true, onchange: async (e) => {
      const f = e.target.files?.[0];
      e.target.value = "";
      if (!f) return;
      msg.textContent = "Preparing the photo …";
      const d = await verkleinere(f);
      if (!d) { msg.textContent = "The photo could not be read. Try another one."; return; }
      r.bild = d; save(); bildSentAt = 0; announce(); sendBild(); draw();
    } });
    return h("div", { class: "st-task-extra" },
      r.bild ? h("img", { class: "st-foto", src: r.bild, alt: "Photo of the book page" }) : null,
      h("div", { class: "st-task-tools" },
        h("button", { type: "button", class: "st-btn", onclick: () => { taskEdit = true; draw(); } }, "Edit task"),
        h("button", { type: "button", class: "st-btn", onclick: () => file.click() }, r.bild ? "Replace photo" : "Photo of the book"),
        r.bild ? h("button", { type: "button", class: "st-btn st-btn--quiet", onclick: () => { r.bild = ""; save(); announce(); draw(); } }, "Remove photo") : null,
        file, msg));
  }

  function onStand(raw) {
    const p = readStand(raw);
    const r = runde();
    if (!p || !r || !istLaufend() || p.runde !== r.runde) return;
    let s = r.s[p.id];
    if (!s) {
      s = r.s[p.id] = { id: p.id, name: p.name, nr: (r.nr = (r.nr ?? 0) + 1), v: p.v, text: p.text, h: p.h, ab: p.ab, k: p.k, korr: {}, at: Date.now() };
      track("st_join");
    } else {
      if (p.v < s.v) return; // a stale state of an older version
      if (p.v > s.v && s.text) s.vorher = s.text; // the version before: the board shows what changed
      const wasAb = s.ab;
      Object.assign(s, { name: p.name, v: p.v, text: p.text, h: p.h, ab: p.ab, k: p.k, at: Date.now() });
      if (p.ab && !wasAb) track("st_handed_in");
    }
    // A phone that has not got the correction (it reloaded, or was offline): send it again.
    const k = s.korr[s.v];
    if (k?.gesendet && k.h === s.h && p.k !== k.c) sendeKorrektur(s, true);
    save();
    drawCount(); // "x of y handed in" moves with every hand-in, not only on join/leave
    drawBoard();
    if (editor?.id === p.id) { drawEditorBanner(); drawSendState(s); }
    else refreshItem(s);
  }

  function sendeKorrektur(s, again = false) {
    const k = s.korr[s.v];
    if (!k || !ch) return;
    const payload = { an: s.id, v: s.v, h: k.h, c: k.c, runde: runde().runde, marken: k.marken, notiz: k.notiz ?? "", lob: k.lob ?? "" };
    ch.send({ type: "broadcast", event: "korrektur", payload });
    if (!again) track("st_returned");
  }

  // ── Header: task step ──────────────────────────────────────────────────────────────────
  const view = h("div", { class: "st-view" });
  root.append(view);
  // Transitions: when the screen changes (task → board → correcting), its parts rise in one
  // after another. A redraw on the same screen (a toggle, a new text) stays still, or the board
  // would twitch with every phone update.
  let screen = "";
  let enterT = 0;
  const enter = (next) => {
    if (next === screen) return;
    screen = next;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    view.classList.remove("st-enter");
    void view.offsetWidth;
    view.classList.add("st-enter");
    clearTimeout(enterT);
    enterT = setTimeout(() => view.classList.remove("st-enter"), 900);
  };
  const druck = h("section", { class: "st-druck", lang: "en" });
  document.body.append(druck);

  // A placeholder example from the course's own ready tasks.
  const beispiel = (katalog.A2 ?? []).find((a) => !a.frei)?.text ?? "";
  function drawAufgabe() {
    const d = (S.entwurf ??= { text: "", hilfen: "", einheit: "", min: "", max: "", frei: false });
    let level = d.level ?? "A2";
    // A two-way switch (Set a task | Free writing) with a sliding pill. With a task the box
    // opens: the task gets a full field, prompts and length slide in below it. Free writing
    // keeps one short line for an optional topic.
    const modeBox = h("div", { class: "st-mode", role: "group", "aria-label": "Kind of round" });
    const modeBtns = [
      h("button", { type: "button", class: "st-mode-b", onclick: () => { if (!d.frei) return; d.frei = false; drawMode(); sync(); area.focus({ preventScroll: true }); } }, "Set a task"),
      h("button", { type: "button", class: "st-mode-b", onclick: () => { if (d.frei) return; d.frei = true; drawMode(); sync(); } }, "Free writing"),
    ];
    modeBox.append(h("span", { class: "st-mode-pill", "aria-hidden": "true" }), ...modeBtns);
    const more = h("div", { class: "st-more" });
    const labTxt = h("span", {});
    const area = h("textarea", { class: "st-in st-task-in", rows: 3, maxlength: 300, placeholder: beispiel ? `e.g. ${beispiel}` : "", ...kl() });
    area.value = d.text;
    const hilfen = h("input", { class: "st-in", type: "text", placeholder: "Sentence starters, words … (separate with commas)", ...kl() });
    hilfen.value = d.hilfen;
    const einheit = h("select", { class: "st-in" },
      h("option", { value: "", text: "no length" }), h("option", { value: "saetze", text: "sentences" }), h("option", { value: "woerter", text: "words" }));
    einheit.value = d.einheit;
    const min = h("input", { class: "st-in st-num", type: "number", min: 1, max: 200, placeholder: "from" });
    const max = h("input", { class: "st-in st-num", type: "number", min: 1, max: 200, placeholder: "to" });
    min.value = d.min; max.value = d.max;
    const go = h("button", { type: "button", class: "st-btn st-btn--main" }, "Start the task");
    const levelBox = h("div", { class: "st-levels", role: "tablist" });
    const list = h("ul", { class: "st-ready" });

    const sync = () => {
      Object.assign(d, { text: area.value, hilfen: hilfen.value, einheit: einheit.value, min: min.value, max: max.value, level });
      setWaiting(go, d.frei || area.value.trim() ? null : "Write the task first, or pick a ready one.", ".st-task-in");
      min.disabled = max.disabled = !einheit.value;
      save();
    };
    const drawMode = () => {
      modeBox.dataset.frei = String(!!d.frei);
      modeBtns[0].setAttribute("aria-pressed", String(!d.frei));
      modeBtns[1].setAttribute("aria-pressed", String(!!d.frei));
      area.classList.toggle("st-task-in--kurz", !!d.frei);
      more.classList.toggle("is-open", !d.frei);
      more.inert = !!d.frei;
      labTxt.textContent = d.frei ? "Topic, optional (the class writes whatever they like)" : "What should the learners write?";
      area.placeholder = d.frei ? "" : beispiel ? `e.g. ${beispiel}` : "";
    };
    const fill = (a) => {
      d.frei = a.frei === true; drawMode();
      area.value = a.text ?? ""; hilfen.value = (a.hilfen ?? []).join(", "); einheit.value = a.einheit ?? "";
      min.value = a.min ?? ""; max.value = a.max ?? ""; sync();
      area.scrollIntoView({ block: "nearest" });
    };
    const drawList = () => {
      levelBox.replaceChildren(...LEVELS.map((lv) => h("button", { type: "button", class: "st-tab", role: "tab", "aria-selected": String(lv === level), onclick: () => { level = lv; d.level = lv; drawList(); } }, lv)));
      list.classList.remove("st-ready--neu"); void list.offsetWidth; list.classList.add("st-ready--neu");
      list.replaceChildren(...(katalog[level] ?? []).map((a, i) => h("li", { style: `--i:${Math.min(i, 12)}` }, h("button", { type: "button", class: "st-ready-btn", onclick: () => fill(a) },
        a.frei ? h("span", { text: "Free writing" }) : h("span", { ...kl(), text: a.text }),
        a.einheit ? h("small", { text: `${a.min ?? ""}${a.max && a.max !== a.min ? `–${a.max}` : ""} ${unitName(a.einheit)}` }) : null))));
    };
    [area, hilfen, einheit, min, max].forEach((e) => e.addEventListener("input", sync));
    go.addEventListener("click", () => {
      if (!d.frei && !area.value.trim()) return;
      const a = readAufgabe({
        frei: d.frei === true,
        // free writing: what is folded away (prompts, length) is not sent
        text: area.value, hilfen: d.frei ? [] : hilfen.value.split(/[,\n]/).map((x) => x.trim()).filter(Boolean),
        einheit: d.frei ? "" : einheit.value, min: !d.frei && min.value ? +min.value : null, max: !d.frei && max.value ? +max.value : null,
      });
      if (!a) return;
      const n = (S.runden[S.runden.length - 1]?.runde ?? 0) + 1;
      S.runden.push({ runde: n, aufgabe: a, offen: true, s: {}, nr: 0 });
      S.akt = S.runden.length - 1;
      S.neu = false;
      S.entwurf = null;
      save();
      connect();
      announce();
      draw();
    });
    enter("aufgabe");
    view.replaceChildren(
      h("section", { class: "st-card" },
        h("h2", { class: "st-h2" }, h("span", { class: "st-step", "aria-hidden": "true" }, "1"), "The task"),
        modeBox,
        h("label", { class: "st-lab" }, labTxt, area),
        (more.append(h("div", { class: "st-more-in" }, h("div", { class: "st-row" },
          h("label", { class: "st-lab st-grow" }, h("span", {}, "Prompts on the phone (sentence starters, words)"), hilfen),
          h("label", { class: "st-lab" }, h("span", {}, "Length"), h("div", { class: "st-row st-row--tight" }, einheit, min, max))))), more),
        h("div", { class: "st-go" }, go)),
      // A clear break between writing an own task and taking a ready one.
      h("div", { class: "st-oder", "aria-hidden": "true" }, h("span", {}, "or")),
      h("section", { class: "st-card" }, h("h2", { class: "st-h2" }, "Take a ready task"), levelBox, list),
      S.runden.length ? h("p", {}, h("button", { type: "button", class: "st-btn", onclick: () => { S.neu = false; save(); draw(); } }, "‹ Back to the board")) : null);
    drawList();
    drawMode();
    sync();
  }

  // ── Board ──────────────────────────────────────────────────────────────────────────────
  let countEl, boardEl, selbstBtn, praesBtn;

  // Names shown: the name the phone sent – its default animal or the real name the learner
  // typed. Names hidden: a coloured animal stands in for the learner (tiernamen.js), stable per round.
  const name = (s) => (S.namenZeigen ? s.name : tierName(s.nr).text);
  const nameEl = (s) => {
    const t = S.namenZeigen ? tierVonName(s.name) && { ...tierVonName(s.name), text: s.name } : tierName(s.nr);
    if (!t) return s.name;
    return h("span", { class: "st-tier", style: `--tier:${t.farbe}` }, h("span", { class: "st-tier-e", "aria-hidden": "true" }, t.emoji), t.text);
  };
  function zustand(s) {
    const k = s.korr[s.v];
    if (!s.ab) return s.v > 0 ? ["ueberarbeitet", "rewriting …"] : ["schreibt", "writing …"];
    if (k?.gesendet && k.h === s.h) return ["korrigiert", "corrected"];
    if (s.v > 0) return ["ueberarbeitet", runde()?.selbst ? "self-checked" : "rewritten, handed in"];
    return ["abgegeben", "handed in"];
  }
  const order = (r = runde()) => Object.values(r?.s ?? {}).sort((a, b) => (S.abZuerst ? Number(b.ab) - Number(a.ab) : 0) || (S.namenZeigen ? sortName(a, b) : a.nr - b.nr));

  /** Text as nodes, with marks (and optional dashed suggestions) as spans. */
  function textNodes(text, marken, vorschlag = []) {
    const cuts = new Set([0, text.length]);
    for (const m of [...marken, ...vorschlag]) { cuts.add(m.von); cuts.add(m.bis); }
    for (const w of text ? [...text.matchAll(/[\p{L}\p{N}\p{M}]+(?:['’-][\p{L}\p{N}\p{M}]+)*/gu)] : []) { cuts.add(w.index); cuts.add(w.index + w[0].length); }
    const pts = [...cuts].filter((i) => i >= 0 && i <= text.length).sort((a, b) => a - b);
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const von = pts[i], bis = pts[i + 1];
      const m = marken.find((x) => x.von <= von && x.bis >= bis);
      const v = vorschlag.find((x) => x.von <= von && x.bis >= bis);
      const cls = ["st-t", m ? `st-m st-m--${m.kat}${m.von === von ? " st-m--start" : ""}` : "", v && !m ? `st-m st-m--${v.kat} st-m--vorschlag` : ""].filter(Boolean).join(" ");
      const sp = h("span", { class: cls, dataset: { von: String(von), bis: String(bis) } }, text.slice(von, bis));
      if (m) sp.dataset.m = String(marken.indexOf(m));
      out.push(sp);
    }
    return out;
  }

  /** A card's text: with the teacher's marks, or, after a self-check or rewrite (a newer
   *  version, not corrected yet), what changed: new words underlined, removed ones struck. */
  function kartenText(s) {
    const marks = cardMarks(s);
    if (marks.length || !s.vorher || s.v === 0 || s.vorher === s.text) return textNodes(s.text, marks);
    return wortDiff(s.vorher, s.text).map((d) => d.art === "gleich" ? d.text : h("span", { class: `st-d st-d--${d.art}` }, d.text));
  }

  function cardMarks(s) {
    const k = s.korr[s.v];
    return k && k.h === s.h ? passendeMarken(k.marken, s.text) : [];
  }

  function drawCount() {
    if (!countEl) return;
    const r = runde();
    const all = r ? Object.values(r.s) : [];
    const here = all.filter((s) => online.has(s.id)).length;
    const ab = all.filter((s) => s.ab).length;
    countEl.textContent = `${connected ? "" : "Connecting … · "}${here} here · ${ab} of ${all.length} handed in`;
    if (selbstBtn?.isConnected) setWaiting(selbstBtn, ab ? null : "Nobody has handed in yet.");
    if (praesBtn?.isConnected) setWaiting(praesBtn, Object.values(runde()?.s ?? {}).some((s) => s.text.trim()) ? null : "Nobody has written anything yet.");
  }

  const emptyNote = () => h("p", { class: "st-empty" }, "Nobody here yet. The class scans the code or enters the PIN at ", h("b", {}, joinWhere()), ".");

  const gesehen = new Set();
  function drawBoard() {
    if (praes && !slide.hidden) praes.draw();
    if (!boardEl) return;
    const r = runde();
    if (!r) return;
    const list = order(r);
    boardEl.style.setProperty("--st-cols", String(S.spalten));
    boardEl.style.fontSize = `${S.schrift}rem`;
    if (!list.length) {
      boardEl.replaceChildren(emptyNote());
      return;
    }
    // Reuse a card's element while nothing on it changed: rebuilding all cards on every keystroke
    // of every phone restarts hover/transition/pop-in and made the board flicker.
    const cache = (boardEl._cards ??= new Map());
    const alive = new Set();
    const els = list.map((s) => {
      const [z, label] = zustand(s);
      const lern = !online.has(s.id) && !s.ab ? " st-card2--off" : "";
      const sig = JSON.stringify([z, label, lern, s.name, s.nr, S.namenZeigen, s.text, s.v, s.vorher, cardMarks(s)]);
      alive.add(s.id);
      const old = cache.get(s.id);
      if (old && old.sig === sig) return old.el;
      const neu = !gesehen.has(s.id) ? " st-card2--neu" : "";
      gesehen.add(s.id);
      const el = h("button", { type: "button", class: `st-card2 st-card2--${z}${lern}${neu}`, onclick: () => openEditor(s.id) },
        h("span", { class: "st-card2-h" }, h("b", { class: "ph-no-capture rr-mask", "data-private": "", "data-sentry-mask": "" }, nameEl(s)), h("span", { class: "st-badge" }, label)),
        h("span", { class: "st-card2-t ph-no-capture rr-mask", "data-private": "", "data-sentry-mask": "", ...kl() }, ...(s.text ? kartenText(s) : [h("i", { class: "st-ph", lang: "en", text: "nothing written yet" })])));
      cache.set(s.id, { sig, el });
      return el;
    });
    for (const id of [...cache.keys()]) if (!alive.has(id)) cache.delete(id);
    const cur = boardEl.children;
    if (cur.length !== els.length || els.some((e, i) => cur[i] !== e)) boardEl.replaceChildren(...els);
  }

  function draw() {
    const r = runde();
    const korr = S.ansicht === "korr";
    if (!korr) closeEditor();
    if (!r || S.neu) { countEl = boardEl = korrEl = null; closeEditor(); return drawAufgabe(); }
    const link = `${location.origin}${withBase(course.paths.phone)}?pin=${S.pin}`;
    const qrBox = h("div", { class: "st-qr", "aria-hidden": "true" });
    QRCode.toString(link, { type: "svg", margin: 1, errorCorrectionLevel: "M" }).then((svg) => { qrBox.innerHTML = svg; }).catch(() => {});
    countEl = h("p", { class: "st-count", role: "status", "aria-live": "polite" });
    boardEl = korr ? null : h("div", { class: "st-board", "aria-live": "polite" });
    korrEl = korr ? h("div", { class: "st-korr" }) : null;
    const laufend = istLaufend();
    const pin = S.pin;
    const btn = (text, fn, cls = "") => h("button", { type: "button", class: `st-btn ${cls}`, onclick: fn }, text);
    const toggle = (text, on, fn) => h("button", { type: "button", class: "st-btn st-btn--toggle", "aria-pressed": String(on), onclick: fn }, text);
    const earlier = S.runden.length > 1 ? h("select", { class: "st-in st-earlier", "aria-label": "Earlier rounds", onchange: (e) => { S.akt = +e.target.value; save(); draw(); } },
      ...S.runden.map((x, i) => h("option", { value: String(i), selected: i === S.akt, text: `Round ${x.runde}${i === S.runden.length - 1 ? " (current)" : ""}: ${aufgabeText(x.aufgabe).slice(0, 40)}` }))) : null;

    enter(korr ? "korr" : "tafel");
    view.replaceChildren(
      h("section", { class: "st-top" },
        h("div", { class: "st-join" }, qrBox,
          h("div", { class: "st-join-t" },
            h("p", { class: "st-pin" }, h("span", {}, "PIN"), h("b", {}, `${pin.slice(0, 3)} ${pin.slice(3)}`)),
            h("p", { class: "st-small" }, "On the phone: scan the code or enter the PIN at ", h("b", {}, joinWhere()), "."),
            btn("Copy link", async (e) => { const b = e.currentTarget; try { await navigator.clipboard.writeText(link); b.textContent = "Copied"; } catch {} }))),
        h("div", { class: "st-task" },
          h("p", { class: "st-eyebrow" }, `Round ${r.runde}${laufend ? "" : " (earlier)"}${r.offen ? "" : " · writing closed"}${r.selbst && r.offen ? " · self-check" : ""}`),
          taskEdit && laufend ? taskForm(r) : [
            r.aufgabe.frei ? h("p", { class: "st-task-t" }, "Free writing", r.aufgabe.text ? [": ", h("span", { ...kl(), text: r.aufgabe.text })] : "") : h("p", { class: "st-task-t", ...kl(), text: r.aufgabe.text }),
            r.aufgabe.hilfen.length ? h("p", { class: "st-chips", ...kl() }, ...r.aufgabe.hilfen.map((x) => h("span", { class: "st-chip", text: x }))) : null,
            taskTools(r, laufend),
          ],
          countEl)),
      // Two clusters: how the board looks (first row), what happens with the round (second row).
      // Names: the toggle says what it shows when on ("Show names"), so filled = names visible.
      h("section", { class: "st-bar", "aria-label": "Controls" },
        h("div", { class: "st-bar-view", role: "group", "aria-label": "View" },
          // Board = all cards side by side (the projector); Correct = the texts underneath
          // each other with the correction panel beside them.
          h("span", { class: "st-grp st-seg st-ansicht", role: "group", "aria-label": "View" },
            toggle("Board", !korr, () => { if (!korr) return; S.ansicht = "tafel"; save(); draw(); }),
            toggle("Correct", korr, () => { if (korr) return; S.ansicht = "korr"; save(); draw(); })),
          toggle("Show names", S.namenZeigen, () => { S.namenZeigen = !S.namenZeigen; save(); draw(); }),
          toggle("Handed in first", S.abZuerst, () => { S.abZuerst = !S.abZuerst; save(); draw(); }),
          h("span", { class: "st-grp st-seg", role: "group", "aria-label": "Text size" },
            h("span", { class: "st-seg-l", "aria-hidden": "true" }, "Text"),
            btn("A−", () => { S.schrift = Math.max(0.85, S.schrift - 0.15); save(); korr ? drawEditor() : drawBoard(); }),
            btn("A+", () => { S.schrift = Math.min(2.4, S.schrift + 0.15); save(); korr ? drawEditor() : drawBoard(); })),
          korr ? null : h("span", { class: "st-grp st-seg", role: "group", "aria-label": "Columns" },
            h("span", { class: "st-seg-l", "aria-hidden": "true" }, "Columns"),
            ...[2, 3, 4].map((n) => h("button", { type: "button", class: "st-btn st-btn--toggle", "aria-pressed": String(S.spalten === n), onclick: () => { S.spalten = n; save(); draw(); } }, `${n}`)))),
        h("div", { class: "st-bar-act", role: "group", "aria-label": "Round" },
          laufend ? btn(r.offen ? "Stop writing" : "Reopen writing", () => { r.offen = !r.offen; save(); announce(); draw(); }, r.offen ? "st-btn--main" : "") : null,
          // Every phone that handed in gets its text back with a checklist and no hints;
          // the board then shows what each one changed (kartenText).
          laufend && r.offen ? (selbstBtn = btn("Self-check", (e) => {
            if (e.currentTarget.getAttribute("aria-disabled") === "true") return;
            r.selbst = (r.selbst ?? 0) + 1; save(); announce(); track("st_selbst"); draw();
          })) : null,
          laufend ? btn("New task", () => { S.neu = true; save(); draw(); }) : null,
          (praesBtn = btn("Present", (e) => { if (e.currentTarget.getAttribute("aria-disabled") === "true") return; praesentieren(); })),
          btn("Common mistakes", showFehler),
          btn("PDF / print", printRound),
          earlier,
          btn("Delete everything", wipe, "st-btn--quiet"),
          import.meta.env.DEV && laufend && course.testClass ? btn("+ Test class (dev)", testKlasse, "st-btn--quiet") : null)),
      boardEl ?? korrEl);
    drawCount();
    if (korr) drawEditor(); else drawBoard();
  }

  // Dev only (localhost): made-up learners with typical mistakes from the course's testClass,
  // two still writing, one of them typing live, so the board and the correction view can be
  // checked without phones.
  function testKlasse() {
    const r = runde();
    const tc = course.testClass;
    if (!r || !tc) return;
    const t0 = Date.now();
    const learners = [...tc.learners, ["Luca", "", false]];
    for (const [i, [nm, text, ab]] of learners.entries()) {
      const id = `test-${i}-${t0}`;
      r.s[id] = { id, name: nm, nr: (r.nr = (r.nr ?? 0) + 1), v: 0, text, h: `t${t0}${i}${text.length}`, ab, k: "", korr: {}, at: t0 };
    }
    save();
    draw();
    // The last one types: a word every 0.7 s, then hands in.
    const id = `test-${learners.length - 1}-${t0}`;
    const words = tc.typing.split(" ");
    let n = 0;
    const tick = setInterval(() => {
      const s = runde()?.s[id];
      if (!s) return clearInterval(tick);
      n++;
      s.text = words.slice(0, n).join(" ");
      s.h = `t${t0}luca${n}`;
      if (n >= words.length) { s.ab = true; clearInterval(tick); }
      save();
      drawCount();
      drawBoard();
      if (editor?.id === id) { drawEditorBanner(); drawSendState(s); } else refreshItem(s);
    }, 700);
  }

  function wipe() {
    if (!confirm("Delete all texts and corrections of this lesson from this browser?")) return;
    try { localStorage.removeItem(KEY); } catch {}
    if (ch) { ch.untrack(); }
    S = { ...fresh(), pin: S.pin };
    save();
    draw();
    announce();
  }

  // ── Correcting: every text underneath each other, the options in a side panel ─────────
  // (upstream 1b131d98: no longer one text in an overlay. The selected text gets the marks,
  // the panel beside it stays in view while the teacher scrolls.)
  let korrEl = null;
  const orderIds = () => order().map((s) => s.id);
  const draftOf = (s) => {
    let k = s.korr[s.v];
    if (!k || k.h !== editor.h) {
      // An earlier draft was written on another text: it is not carried over, never shifted.
      if (k && !k.gesendet && k.marken.length) editor.verworfen = true;
      k = s.korr[s.v] = { h: editor.h, marken: [], notiz: "", lob: "", gesendet: false, c: "" };
    }
    return k;
  };
  const mask = { "data-private": "", "data-sentry-mask": "" };
  const neuerEditor = (s) => ({ id: s.id, text: s.text, h: s.h, v: s.v, vorschlaege: [], status: "", lastLt: editor?.lastLt ?? 0, verworfen: false });

  function openEditor(id, scroll = true) {
    const s = runde()?.s[id];
    if (!s) return;
    closeMenu();
    editor = neuerEditor(s);
    if (S.ansicht !== "korr") { S.ansicht = "korr"; save(); draw(); } else drawEditor();
    if (scroll) korrEl?.querySelector(`[data-sid="${CSS.escape(id)}"]`)?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }
  function closeEditor() {
    closeMenu();
    editor = null;
  }
  function stepEditor(d) {
    const ids = orderIds();
    const i = ids.indexOf(editor?.id);
    if (i < 0) return;
    openEditor(ids[(i + d + ids.length) % ids.length]);
  }

  let edText, edBanner, lastSide = "";
  function drawEditorBanner() {
    if (!edBanner || !editor) return;
    const s = runde()?.s[editor.id];
    const neuer = s && s.h !== editor.h;
    edBanner.hidden = !neuer;
    edBanner.replaceChildren(neuer ? h("span", {}, "The text has changed. ", h("button", { type: "button", class: "st-link", onclick: () => openEditor(editor.id, false) }, "Load the new version")) : "");
  }

  /** The marks a text shows in the list: the draft for the selected one, else what was saved. */
  const markenVon = (x) => {
    if (x.id !== editor?.id) return cardMarks(x);
    const k = x.korr[x.v]?.h === editor.h ? x.korr[x.v] : null;
    return k ? passendeMarken(k.marken, editor.text) : [];
  };

  /** One text in the list. The selected one is the one the side panel works on. */
  function korrItem(x) {
    const sel = x.id === editor?.id;
    const text = sel ? editor.text : x.text;
    const t = h("div", { class: "st-ed-text ph-no-capture rr-mask", ...mask, ...kl(), tabindex: "0" },
      ...(text ? textNodes(text, markenVon(x), sel ? editor.vorschlaege : []) : [h("i", { class: "st-ph", lang: "en", text: "nothing written yet" })]));
    t.style.fontSize = `${Math.max(S.schrift, 1.1)}rem`;
    if (istLaufend()) wireSelect(t, x);
    else t.addEventListener("click", () => { if (!sel) openEditor(x.id, false); });
    const [z, lab] = zustand(x);
    const item = h("article", { class: `st-ki st-ki--${z}${sel ? " is-sel" : ""}`, dataset: { sid: x.id } },
      h("button", { type: "button", class: "st-ki-h", "aria-pressed": String(sel), onclick: () => { if (!sel) openEditor(x.id, false); } },
        h("b", { class: "ph-no-capture rr-mask", ...mask }, nameEl(x)), h("span", { class: "st-badge" }, lab)),
      sel ? edBanner : null,
      sel && editor.verworfen ? h("p", { class: "st-banner" }, "The text changed after your marks; the old marks were not carried over.") : null,
      t);
    if (sel) edText = t;
    return item;
  }

  /** A text that changed on a phone: only its own entry is redrawn (the note being typed stays). */
  function refreshItem(x) {
    if (!korrEl || x.id === editor?.id) return;
    const list = korrEl.querySelector(".st-kl-list");
    if (!list) return drawEditor();
    const old = list.querySelector(`[data-sid="${CSS.escape(x.id)}"]`);
    if (old) old.replaceWith(korrItem(x));
    else list.append(korrItem(x));
  }

  function drawEditor() {
    if (!korrEl) return;
    const r = runde();
    const ids = r ? orderIds() : [];
    if (!ids.length) {
      editor = null;
      korrEl.replaceChildren(emptyNote());
      return;
    }
    if (!editor || !r.s[editor.id]) editor = neuerEditor(r.s[ids[0]]);
    const s = r.s[editor.id];
    const editable = istLaufend();
    const k = s.korr[s.v]?.h === editor.h ? s.korr[s.v] : null;
    const marken = k ? passendeMarken(k.marken, editor.text) : [];
    edBanner = h("p", { class: "st-banner", role: "status", hidden: true });
    const counts = CATS.map((c) => [c, marken.filter((m, i) => m.kat === c && !(m.g && marken.findIndex((x) => x.g === m.g) !== i)).length]);

    const sideList = h("ol", { class: "st-marks" }, ...marken.map((m, i) => (m.g && marken.findIndex((x) => x.g === m.g) !== i) ? null : h("li", { class: `st-mk st-mk--${m.kat}` },
      h("span", { class: "st-mk-t", ...kl() }, h("s", { text: m.g ? marken.filter((x) => x.g === m.g).map((x) => editor.text.slice(x.von, x.bis)).join(" … ") : editor.text.slice(m.von, m.bis) }), m.fix ? [" → ", h("b", { text: m.fix })] : ""),
      h("small", { lang: "en" }, KAT[m.kat], m.quelle === "lt" ? " · suggestion" : ""),
      editable ? h("button", { type: "button", class: "st-x", "aria-label": "Remove mark", onclick: () => removeMark(s, i) }, "×") : null)));

    const note = h("textarea", { class: "st-in st-note", rows: 2, maxlength: 300, placeholder: "Note to the learner (optional)", ...kl(), disabled: !editable });
    note.value = k?.notiz ?? "";
    note.addEventListener("input", () => { const d = draftOf(s); d.notiz = note.value; d.gesendet = false; save(); drawSendState(s); });
    // Praise goes to the phone at once (with what is marked so far) and pops up there.
    const lob = h("div", { class: "st-lob", role: "group", "aria-label": "Praise, goes to the phone at once" }, ...LOB.map((l) => h("button", { type: "button", class: "st-lob-btn", "aria-pressed": String(k?.lob === l), onclick: () => {
      const d = draftOf(s); d.lob = d.lob === l ? "" : l; d.gesendet = false; save();
      if (d.lob) zurueckgeben(s); else drawEditor();
    } }, h("span", { class: "st-lob-i", "aria-hidden": "true" }, LOB_ICON[l] ?? "★"), h("span", kl(), l))));

    const vor = h("div", { class: "st-vor" },
      h("button", { type: "button", class: "st-btn", onclick: () => holeVorschlaege(s) }, "Suggestions"),
      h("p", { class: "st-small", role: "status", "aria-live": "polite", text: editor.status }),
      editor.vorschlaege.length ? h("button", { type: "button", class: "st-btn", onclick: () => { for (const v of [...editor.vorschlaege]) nimmAn(s, v, true); editor.vorschlaege = []; drawEditor(); } }, "Accept all") : null,
      h("ul", { class: "st-vlist" }, ...editor.vorschlaege.map((v, i) => h("li", { class: `st-mk st-mk--${v.kat} st-mk--vorschlag` },
        h("span", { class: "st-mk-t", ...kl() }, h("s", { text: editor.text.slice(v.von, v.bis) }), v.fix ? [" → ", h("b", { text: v.fix })] : ""),
        h("small", { lang: "en" }, KAT[v.kat], v.hinweis ? ` · ${v.hinweis}` : ""),
        h("span", { class: "st-vbtns" },
          h("button", { type: "button", class: "st-btn st-btn--ok", onclick: () => { nimmAn(s, v); editor.vorschlaege.splice(i, 1); drawEditor(); } }, "Accept"),
          h("button", { type: "button", class: "st-btn", onclick: () => { editor.vorschlaege.splice(i, 1); drawEditor(); } }, "Reject"))))));

    const sendBtn = h("button", { type: "button", class: "st-btn st-btn--main st-send", onclick: () => zurueckgeben(s) }, "Give back");
    const sendInfo = h("p", { class: "st-small st-sendinfo", role: "status" });
    const wegBtn = h("button", { type: "button", class: "st-btn", onclick: () => anDieTafel(s) }, "Show on board");
    const pos = ids.indexOf(s.id) + 1;
    const edSide = h("aside", { class: "st-ed-side", "aria-label": "Correction" },
      h("div", { class: "st-side-head" },
        h("p", { class: "st-side-name" }, h("small", {}, "Correction for"), h("b", { class: "ph-no-capture rr-mask", ...mask }, nameEl(s))),
        h("span", { class: "st-grp" },
          h("small", { class: "st-side-pos" }, `${pos} / ${ids.length}`),
          h("button", { type: "button", class: "st-btn st-btn--icon", "aria-label": "Previous text", onclick: () => stepEditor(-1) }, "↑"),
          h("button", { type: "button", class: "st-btn st-btn--icon", "aria-label": "Next text", onclick: () => stepEditor(1) }, "↓"))),
      h("div", { class: "st-legend" }, ...counts.map(([c, n]) => h("span", { class: `st-lg st-lg--${c}${n ? "" : " is-zero"}` }, h("b", {}, String(n)), ` ${KAT[c]}`))),
      sideList.children.length ? sideList : h("p", { class: "st-small" }, editable ? "Tap a word in the text (or drag across several) and choose the kind of mistake." : "No marks."),
      editable ? [note, lob, vor, h("div", { class: "st-row" }, sendBtn, wegBtn), sendInfo] : wegBtn);

    if (lastSide !== s.id) { edSide.classList.add("st-side--neu"); lastSide = s.id; }
    korrEl.replaceChildren(h("div", { class: "st-kl" }, h("div", { class: "st-kl-list" }, ...ids.map((id) => korrItem(r.s[id]))), edSide));
    drawEditorBanner();
    drawSendState(s);
  }

  function drawSendState(s) {
    const info = korrEl?.querySelector(".st-sendinfo");
    if (!info || !editor) return;
    const k = s.korr[s.v];
    info.textContent = !k || !(k.marken.length || k.notiz || k.lob) ? (s.ab ? "" : "The learner is still writing. You can give it back already.")
      : k.gesendet && k.h === editor.h ? (s.k === k.c ? "Given back, arrived on the phone." : "Given back …") : "Not given back yet.";
  }

  function zurueckgeben(s) {
    const k = draftOf(s);
    if (!k.marken.length && !k.notiz && !k.lob) { k.lob = LOB[0]; }
    k.c = korrekturId({ h: k.h, marken: k.marken, notiz: k.notiz, lob: k.lob });
    k.gesendet = true;
    sendeKorrektur(s);
    save();
    drawEditor();
    drawBoard();
  }

  function addMark(s, m, teile = [m]) {
    const k = draftOf(s);
    // Several parts = one mistake: the parts share a group number g.
    const g = teile.length > 1 ? 1 + Math.max(0, ...k.marken.map((x) => x.g ?? 0)) : 0;
    const neu = teile.map((t) => ({ ...m, von: t.von, bis: t.bis, ...(g ? { g } : {}) }));
    // A new mark replaces what it covers (a group loses all its parts then).
    const weg = new Set(k.marken.filter((x) => neu.some((n) => x.von < n.bis && n.von < x.bis)).map((x) => x.g || x));
    k.marken = passendeMarken([...k.marken.filter((x) => !weg.has(x.g || x)), ...neu], editor.text);
    k.gesendet = false;
    save();
  }
  function removeMark(s, i) {
    const k = draftOf(s);
    const ms = passendeMarken(k.marken, editor.text);
    const g = ms[i]?.g;
    k.marken = ms.filter((x, j) => j !== i && !(g && x.g === g)); k.gesendet = false;
    save();
    drawEditor();
  }
  function nimmAn(s, v, quiet = false) {
    const k = draftOf(s);
    if (k.marken.some((x) => x.von < v.bis && v.von < x.bis)) return;
    k.marken = passendeMarken([...k.marken, { ...v, quelle: v.quelle ?? "lt" }], editor.text);
    k.gesendet = false;
    save();
    if (!quiet) drawEditor();
  }

  async function holeVorschlaege(s) {
    if (editor.busy) return;
    if (editor.text.trim().split(/\s+/).filter(Boolean).length < 2) { editor.status = "The text is still too short."; return drawEditor(); }
    const wait = LT_COOLDOWN - (Date.now() - editor.lastLt);
    if (wait > 0) { editor.status = `One moment … (${Math.ceil(wait / 1000)} s)`; return drawEditor(); }
    editor.busy = true; editor.lastLt = Date.now(); editor.status = "Checking …"; drawEditor();
    const myId = editor.id, myH = editor.h;
    try {
      const r = await vorschlaegeDetail(editor.text, runde()?.aufgabe);
      if (!editor || editor.id !== myId || editor.h !== myH) return;
      const k = s.korr[s.v];
      const frei = r.marken.filter((m) => !(k?.h === editor.h && k.marken.some((x) => x.von < m.bis && m.von < x.bis)));
      editor.vorschlaege = frei;
      editor.status = r.fehler.length && !frei.length ? "The check is not reachable right now." : frei.length ? `${frei.length} suggestion${frei.length === 1 ? "" : "s"}. Nothing goes to the phone before you accept it.` : "No suggestions found.";
      if (r.offline) editor.status += " The spelling check is not reachable; only our own rules apply.";
    } catch {
      if (editor) editor.status = "The check is not reachable right now.";
    } finally {
      if (editor) { editor.busy = false; drawEditor(); }
    }
  }

  // Tap a word, or drag across several → the small menu with the four groups. A tap in a text
  // that is not the selected one selects it and opens the menu there at once.
  function wireSelect(el, x) {
    let start = null;
    const at = (cx, cy) => { const n = document.elementFromPoint(cx, cy)?.closest?.(".st-t"); return n && el.contains(n) ? n : null; };
    el.addEventListener("pointerdown", (e) => { const n = at(e.clientX, e.clientY); start = n ? n : null; closeMenu(); if (n) try { el.setPointerCapture(e.pointerId); } catch {} });
    el.addEventListener("pointermove", (e) => { if (start && e.buttons) zeigeZug(el, start, at(e.clientX, e.clientY)); });
    el.addEventListener("pointerup", (e) => {
      const end = at(e.clientX, e.clientY) ?? start;
      if (!start || !end) { if (x.id !== editor?.id) openEditor(x.id, false); return; }
      const sel = x.id === editor?.id;
      const text = sel ? editor.text : x.text;
      // From the first to the last word the drag touched, in either direction (the end word
      // counts too: its start alone left it out, upstream d5a2428f).
      const a = Math.min(+start.dataset.von, +end.dataset.von), b = Math.max(+start.dataset.bis, +end.dataset.bis);
      const existing = start === end && start.dataset.m != null ? markenVon(x)[+start.dataset.m] : null;
      const range = existing ? { von: existing.von, bis: existing.bis } : (start === end ? wortGrenzen(text, a) : bereichGrenzen(text, a, b));
      start = null;
      if (!range) return;
      if (!sel) openEditor(x.id, false);
      const s = runde()?.s[x.id];
      if (!s || !edText) return;
      const anchor = edText.querySelector(`.st-t[data-von="${range.von}"]`) ?? edText;
      openMenu(s, range, existing, anchor);
    });
  }
  // While dragging: the words from the first to the current one light up.
  function zeigeZug(el, start, cur) {
    if (!cur) return;
    const lo = Math.min(+start.dataset.von, +cur.dataset.von), hi = Math.max(+start.dataset.bis, +cur.dataset.bis);
    el.querySelectorAll(".st-t").forEach((n) => n.classList.toggle("st-sel", +n.dataset.von >= lo && +n.dataset.bis <= hi));
  }
  // The text the menu marks in: the selected text in the list, or the projected one (Show on board).
  let menuText = null;
  let teile = null; // { sid, wo, ranges }: parts picked so far for one mistake
  function closeMenu() { selMenu?.remove(); selMenu = null; (menuText ?? edText)?.querySelectorAll(".st-sel").forEach((n) => n.classList.remove("st-sel")); menuText = null; }
  function openMenu(s, range, existing, anchor, { textEl = edText, box = null, after = drawEditor } = {}) {
    closeMenu();
    menuText = textEl;
    // "+ Another part": one mistake in several separate parts of a sentence (upstream 0d700dbf).
    const wo = textEl === edText ? "liste" : "tafel"; // the list redraws live, so compare where, not the node
    if (teile && (teile.sid !== s.id || teile.wo !== wo)) teile = null;
    if (teile) existing = null;
    const parts = teile ? [...teile.ranges.filter((t) => t.bis <= range.von || t.von >= range.bis), range].sort((a, b) => a.von - b.von) : [range];
    textEl.querySelectorAll(".st-t").forEach((n) => { if (parts.some((t) => +n.dataset.von >= t.von && +n.dataset.bis <= t.bis)) n.classList.add("st-sel"); });
    const fix = h("input", { class: "st-in", type: "text", placeholder: "correct form (optional)", maxlength: 60, ...kl(), autocomplete: "off", spellcheck: "false" });
    fix.value = existing?.fix ?? "";
    const set = (kat) => { teile = null; addMark(s, { von: range.von, bis: range.bis, kat, ...(fix.value.trim() ? { fix: fix.value.trim() } : {}), quelle: "lehrkraft" }, parts); closeMenu(); after(); };
    const mehr = () => {
      teile = { sid: s.id, wo, ranges: parts };
      selMenu.replaceChildren(
        h("p", { class: "st-menu-w", ...kl(), text: parts.map((t) => editor.text.slice(t.von, t.bis)).join(" … ") }),
        h("p", { class: "st-small" }, "Tap the next part (or drag across it)."),
        h("button", { type: "button", class: "st-btn st-btn--quiet", onclick: () => { teile = null; closeMenu(); } }, "Cancel"));
    };
    selMenu = h("div", { class: "st-menu", role: "dialog", "aria-label": "Choose the kind of mistake", lang: "en" },
      h("p", { class: "st-menu-w", ...kl(), text: parts.map((t) => editor.text.slice(t.von, t.bis)).join(" … ") }),
      h("div", { class: "st-menu-k" }, ...CATS.map((c) => h("button", { type: "button", class: `st-btn st-cat st-cat--${c}`, onclick: () => set(c) }, KAT[c]))),
      fix,
      h("div", { class: "st-row st-row--tight" },
        existing ? h("button", { type: "button", class: "st-btn", onclick: () => { removeMark(s, passendeMarken(s.korr[s.v].marken, editor.text).indexOf(existing)); closeMenu(); if (after !== drawEditor) after(); } }, "Remove mark") : null,
        existing ? null : h("button", { type: "button", class: "st-btn", title: "One mistake in several parts of a sentence", onclick: mehr }, "+ Another part"),
        h("button", { type: "button", class: "st-btn st-btn--quiet", onclick: () => { teile = null; closeMenu(); } }, "Cancel")),
      // Right from the word (upstream 23c01ab1): send what is marked, or put the text up.
      istLaufend() ? h("div", { class: "st-menu-go" },
        h("button", { type: "button", class: "st-btn st-btn--main", onclick: () => { closeMenu(); zurueckgeben(s); } }, "Give back"),
        textEl === edText ? h("button", { type: "button", class: "st-btn", onclick: () => { closeMenu(); anDieTafel(s); } }, "Show on board") : null) : null);
    fix.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); set(existing?.kat ?? "grammatik"); } if (e.key === "Escape") { e.stopPropagation(); closeMenu(); } });
    box ??= textEl.closest(".st-ki") ?? textEl.parentElement;
    box.append(selMenu);
    const body = box.getBoundingClientRect();
    const r = anchor.getBoundingClientRect();
    if (innerWidth > 700) {
      selMenu.style.left = `${Math.max(8, Math.min(r.left - body.left, body.width - selMenu.offsetWidth - 8))}px`;
      selMenu.style.top = `${r.bottom - body.top + 8}px`;
    } else selMenu.classList.add("st-menu--sheet");
    selMenu.querySelector(".st-cat")?.focus({ preventScroll: true });
  }

  addEventListener("keydown", (e) => {
    if (!editor || S.ansicht !== "korr") return;
    if (e.key === "Escape") { teile = null; if (selMenu) closeMenu(); return; }
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (e.key === "ArrowUp" && e.altKey) { e.preventDefault(); stepEditor(-1); }
    if (e.key === "ArrowDown" && e.altKey) { e.preventDefault(); stepEditor(1); }
  });

  // ── Slides for the projector: one text, all texts, common mistakes ─────────────────────
  const slide = h("div", { class: "st-slide", hidden: true, lang: "en" });
  document.body.append(slide);
  const closeSlide = () => {
    slide.hidden = true; slide.replaceChildren(); document.body.classList.remove("st-sliding"); praes = null;
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  };
  function openSlide(...kids) {
    slide.replaceChildren(h("button", { type: "button", class: "st-btn st-slide-x", onclick: closeSlide }, "Close ✕"), ...kids);
    slide.hidden = false;
    document.body.classList.add("st-sliding");
    slide.querySelector(".st-slide-x").focus();
  }
  addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || slide.hidden) return;
    e.stopPropagation();
    if (selMenu && slide.contains(selMenu)) { teile = null; closeMenu(); } else closeSlide();
  }, true);

  // The text large for the whole class. While the round runs the teacher marks right here, with
  // the same menu as in the list (upstream 650d83ce): a mark made here is a mark in the correction.
  function anDieTafel(s) {
    let mit = false;
    const editable = istLaufend();
    const body = h("div", { class: "st-slide-text", ...kl() });
    const box = h("div", { class: "st-slide-box" }, body);
    const toggleBtn = h("button", { type: "button", class: "st-btn st-btn--toggle", "aria-pressed": "false", onclick: () => { mit = !mit; draw1(); } }, "Show marks");
    const draw1 = () => {
      toggleBtn.setAttribute("aria-pressed", String(mit));
      body.replaceChildren(...textNodes(editor.text, mit ? markenVon(s) : []));
    };
    draw1();
    if (editable) {
      let start = null;
      const at = (cx, cy) => { const n = document.elementFromPoint(cx, cy)?.closest?.(".st-t"); return n && body.contains(n) ? n : null; };
      body.addEventListener("pointerdown", (e) => { start = at(e.clientX, e.clientY); closeMenu(); if (start) try { body.setPointerCapture(e.pointerId); } catch {} });
      body.addEventListener("pointermove", (e) => { if (start && e.buttons) zeigeZug(body, start, at(e.clientX, e.clientY)); });
      body.addEventListener("pointerup", (e) => {
        const end = at(e.clientX, e.clientY) ?? start;
        if (!start || !end || editor?.id !== s.id) return;
        const a = Math.min(+start.dataset.von, +end.dataset.von), b = Math.max(+start.dataset.bis, +end.dataset.bis);
        const existing = mit && start === end && start.dataset.m != null ? markenVon(s)[+start.dataset.m] : null;
        const range = existing ? { von: existing.von, bis: existing.bis } : (start === end ? wortGrenzen(editor.text, a) : bereichGrenzen(editor.text, a, b));
        start = null;
        if (!range) return;
        const anchor = body.querySelector(`.st-t[data-von="${range.von}"]`) ?? body;
        // After a mark the marks show, here and in the list behind the slide.
        openMenu(s, range, existing, anchor, { textEl: body, box, after: () => { mit = true; draw1(); drawEditor(); } });
      });
    }
    openSlide(
      h("p", { class: "st-eyebrow" }, "Correcting together"),
      box,
      h("p", { class: "st-slide-bar" }, toggleBtn,
        editable ? h("span", { class: "st-small" }, "Tap a word (or drag across several) to mark it.") : null));
  }

  // Present: every text of the round large, one after the other (upstream 62d6622f).
  // ← → (or the buttons) step through; texts still being written update live.
  let praes = null; // { id, mit, draw }
  function praesentieren(startId = null) {
    const liste = () => order().filter((s) => s.text.trim());
    const first = liste();
    if (!first.length) return;
    const eyebrow = h("p", { class: "st-eyebrow st-praes-kopf" });
    const body = h("div", { class: "st-slide-text st-praes-text ph-no-capture rr-mask", "data-private": "", "data-sentry-mask": "", ...kl() });
    const prev = h("button", { type: "button", class: "st-btn", onclick: () => step(-1) }, "‹ Back");
    const next = h("button", { type: "button", class: "st-btn st-btn--main", onclick: () => step(1) }, "Next ›");
    const markBtn = h("button", { type: "button", class: "st-btn st-btn--toggle", "aria-pressed": "false", onclick: () => { praes.mit = !praes.mit; praes.draw(); } }, "Show marks");
    const voll = document.documentElement.requestFullscreen
      ? h("button", { type: "button", class: "st-btn", onclick: () => (document.fullscreenElement ? document.exitFullscreen() : slide.requestFullscreen?.() ?? document.documentElement.requestFullscreen()).catch(() => {}) }, "Full screen")
      : null;
    praes = { id: startId && first.some((s) => s.id === startId) ? startId : first[0].id, mit: false, draw: null };
    const step = (d) => {
      const l = liste();
      if (!l.length) return;
      const i = Math.max(0, l.findIndex((s) => s.id === praes.id));
      praes.id = l[Math.min(l.length - 1, Math.max(0, i + d))].id;
      praes.draw();
    };
    praes.draw = () => {
      const l = liste();
      const i = l.findIndex((s) => s.id === praes.id);
      const s = l[i];
      if (!s) { closeSlide(); return; }
      eyebrow.replaceChildren(h("span", { class: "ph-no-capture rr-mask", "data-private": "", "data-sentry-mask": "" }, nameEl(s)), h("span", {}, `Text ${i + 1} of ${l.length}`));
      body.replaceChildren(...(praes.mit ? kartenText(s) : textNodes(s.text, [])));
      markBtn.setAttribute("aria-pressed", String(praes.mit));
      setWaiting(prev, i > 0 ? null : "This is the first text.");
      setWaiting(next, i < l.length - 1 ? null : "This is the last text.");
    };
    openSlide(eyebrow, h("div", { class: "st-slide-box" }, body), h("p", { class: "st-slide-bar" }, prev, next, markBtn, voll, h("span", { class: "st-small" }, "Arrow keys ← → to page through.")));
    praes.draw();
    track("st_praesentieren");
  }
  addEventListener("keydown", (e) => {
    if (!praes || slide.hidden || e.target.closest?.("input, textarea, select")) return;
    if (e.key === "ArrowRight" || e.key === "PageDown") { e.preventDefault(); slide.querySelector(".st-slide-bar .st-btn--main")?.click(); }
    else if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); slide.querySelector(".st-slide-bar .st-btn")?.click(); }
  });

  function roundTexts(r = runde()) {
    return Object.values(r.s).map((s) => {
      const k = s.korr[s.v];
      return { s, text: s.text, marken: k && k.h === s.h ? passendeMarken(k.marken, s.text) : [] };
    });
  }
  function showFehler() {
    const r = runde();
    const f = haeufigeFehler(roundTexts(r));
    const max = Math.max(1, ...f.nachKat.map((x) => x.n));
    openSlide(
      h("p", { class: "st-eyebrow" }, `Round ${r.runde} · Common mistakes`),
      f.gesamt ? [
        h("div", { class: "st-fehler-kat" }, ...f.nachKat.map((x) => h("div", { class: `st-fk st-fk--${x.kat}` }, h("span", {}, KAT[x.kat]), h("i", { style: `width:${(x.n / max) * 100}%` }), h("b", {}, String(x.n))))),
        h("ol", { class: "st-fehler" }, ...f.paare.slice(0, 10).map((p) => h("li", { class: `st-fp st-fp--${p.kat}` }, h("s", { ...kl(), text: p.falsch }), p.richtig ? [" → ", h("b", { ...kl(), text: p.richtig })] : "", h("small", {}, ` ${KAT[p.kat]} · ${p.n}×`)))),
        h("p", { class: "st-small" }, "No names. Counted are the marks in this round's texts."),
      ] : h("p", { class: "st-empty" }, "No marks in this round yet. Mark mistakes in the texts, then they show up here."));
  }

  function printRound() {
    const r = runde();
    druck.replaceChildren(
      h("h1", {}, "Writing board"),
      h("p", {}, `Round ${r.runde}, ${new Date().toLocaleDateString(course.lang)}: `, r.aufgabe.frei ? "Free writing" : "", r.aufgabe.frei && r.aufgabe.text ? ": " : "", h("span", { ...kl(), text: r.aufgabe.text })),
      ...roundTexts(r).sort((a, b) => a.s.nr - b.s.nr).map(({ s, text, marken }) => {
        const k = s.korr[s.v];
        return h("article", { class: "st-druck-t" },
          h("h2", {}, name(s), S.namenZeigen ? null : [" ", h("small", {}, `(${s.name})`)]),
          h("p", { ...kl() }, ...markenAnwenden(text, marken).map((seg) => seg.marke ? h("span", { class: `st-pm st-pm--${seg.marke.kat}` }, seg.text, h("sup", { lang: "en" }, KAT[seg.marke.kat].slice(0, 2), seg.marke.fix ? ` → ${seg.marke.fix}` : "")) : seg.text)),
          k?.notiz ? h("p", { class: "st-small" }, "Note: ", h("span", { ...kl(), text: k.notiz })) : null);
      }));
    const done = () => { druck.replaceChildren(); removeEventListener("afterprint", done); };
    addEventListener("afterprint", done);
    print();
  }

  // ── Start ──────────────────────────────────────────────────────────────────────────────
  if (runde()) { S.neu = false; connect(); }
  draw();
  addEventListener("pagehide", () => { try { localStorage.setItem(KEY, JSON.stringify({ ...S, at: Date.now() })); } catch {} });
}
