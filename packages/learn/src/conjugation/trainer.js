// The conjugation trainer's work area: Practise and Sprint (port of deutschacademy
// src/lib/konjugationTrainer.js: e49c8da4, f7aa37df, 73ac5c1a, 767b62a0, 6bf0d30e, 93faef0b).
// Language-neutral: the verbs, forms, checking and explanations come from the course's verb engine,
// the `trainer` member of its conjugation plugin (src/course/conjugation.js). The page frame
// (rail, packs, Rule drawer) is page.js; this module draws the card, grades through the engine and
// reports to the site's records:
//   every answer → recordResult (fehler.js, "My mistakes") + recordAttempt (progress.js)
//   a finished round → recordSession, the per-item history → createVerlauf(<course key>)
// Nothing leaves the device.
import { createVerlauf } from "../artikelVerlauf.js";
import { recordResult } from "../fehler.js";
import { setWaiting } from "@icanspeak/ui/notReady.js";
import { track } from "@icanspeak/core/track.js";
import { recordAttempt, recordSession } from "virtual:icanspeak/app/lib/progress.js";
import { t } from "virtual:icanspeak/app/lib/uiText.js";
import { helpLang } from "virtual:icanspeak/app/lib/textHelp.js";
import { withBase } from "virtual:icanspeak/app/lib/paths.js";
import { esc, formHtml } from "./html.js";

export const TOPIC = "conjugation-trainer";
export const verlauf = createVerlauf("da-conj-trainer-verlauf-v1");
const BEST_KEY = "da.conjSprint.v1";

const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pick = (a) => a[Math.floor(Math.random() * a.length)];

/** The trainer's address for one verb (and tense): the way in from a flashcard or a mistake. */
export function verbHref(path, id, tense, firstTense) {
  return `${path}?verb=${encodeURIComponent(id)}${tense && tense !== firstTense ? `&tense=${tense}` : ""}`;
}

/* ------------------------------------------------------------------ best score ---- */
function readBest() {
  try { const v = JSON.parse(localStorage.getItem(BEST_KEY) || "null"); return v && typeof v === "object" ? v : {}; } catch { return {}; }
}
export const getBest = (board) => Number(readBest()[board]) || 0;
function saveBest(board, score) {
  const all = readBest();
  if (score <= (Number(all[board]) || 0)) return false;
  all[board] = score;
  try { localStorage.setItem(BEST_KEY, JSON.stringify(all)); } catch {}
  return true;
}

/* ------------------------------------------------------------------- data ---- */
let dataPromise = null;
/** The verbs, fetched once from the course's endpoint and built by its engine. */
export function loadVerbs(url, engine) {
  dataPromise ??= fetch(url).then((r) => {
    if (!r.ok) throw new Error(String(r.status));
    return r.json();
  }).then((d) => engine.buildVerbs(d.verbs));
  return dataPromise;
}

/** The verbs of a pack up to a level, or one verb by id: only those the tense has. */
export function selectVerbs(engine, verbs, { level, levels, pack, verb, tense }) {
  const has = (v) => !!engine.formsOf(v, tense) && !!v.tags?.[tense];
  if (verb) return verbs.filter((v) => v.id === verb && has(v));
  const max = levels.indexOf(level);
  return verbs.filter((v) => levels.indexOf(v.level) <= max && has(v) && (!pack?.tag || v.tags[tense].includes(pack.tag)));
}

/** Items (one per verb × slot) with a freqPos: the chosen level first, frequent verbs first. */
export function itemsFor(engine, verbs, level, tense) {
  const order = [...verbs].sort((a, b) => (a.level === level ? 0 : 1) - (b.level === level ? 0 : 1) || a.rank - b.rank);
  return order.flatMap((v, i) => engine.slotsOf(v, tense).map((sl) => ({
    id: `${v.id}:${tense}:${sl.slot}`, verb: v, tense, slot: sl.slot, person: sl.persons[0], prons: sl.prons,
    freqPos: i + engine.slotWeight(sl.slot),
  })));
}
/** The item ids a list of verbs asks in a tense (for the "secure" counts). */
export const itemIds = (engine, verbs, tense) => verbs.flatMap((v) => engine.slotsOf(v, tense).map((sl) => `${v.id}:${tense}:${sl.slot}`));

/** A round: history first (errors, new, oldest), at most two persons per verb. */
function buildRound(items, size) {
  const many = verlauf.buildSession(items, Math.min(items.length, size * 4));
  const per = new Map();
  const out = [];
  for (const it of many) {
    const n = per.get(it.verb.id) ?? 0;
    if (n >= 2 && items.length > size * 2) continue;
    per.set(it.verb.id, n + 1);
    out.push(it);
    if (out.length >= size) break;
  }
  return shuffle(out);
}

/* --------------------------------------------------------------- rendering ---- */
export { formHtml };

// t() as HTML, with each var isolated (<bdi>): words of the learned language inside a translated
// sentence (Arabic, Russian) otherwise get reordered by the bidi algorithm.
function tHtml(key, text, vars = {}, lang = "en") {
  const marks = Object.fromEntries(Object.keys(vars).map((k, i) => [k, `\u0001${i}\u0001`]));
  let out = esc(t(key, text, marks));
  Object.keys(vars).forEach((k, i) => { out = out.split(`\u0001${i}\u0001`).join(`<bdi lang="${lang}" dir="ltr">${esc(vars[k])}</bdi>`); });
  return out;
}

/**
 * The work area for one course.
 * @param {object} engine  the conjugation plugin's `trainer`
 * @param {{ path: string, tenseLabel: (id: string) => string, firstTense: string }} opts
 */
export function createWorkArea(engine, { path, tenseLabel, firstTense }) {
  const L = engine.lang;
  const href = (id, tense) => withBase(verbHref(path, id, tense, firstTense));

  function gloss(v) {
    const lang = helpLang();
    if (!lang || lang === L) return "";
    const text = v.gloss?.[lang];
    if (!text) return "";
    const dir = lang === "ar" ? "rtl" : "ltr";
    return `<span class="kj-gloss" lang="${lang}" dir="${dir}">${esc(text)}</span>`;
  }
  const verbLine = (v) => `<p class="kj-verb"><span class="kj-inf" lang="${L}">${esc(v.inf)}</span>${gloss(v)}</p>`;
  const answerHtml = (pron, f) => `${esc(pron)} ${formHtml(f)}`;

  function gridHtml(v, persons, tense) {
    const forms = engine.formsOf(v, tense);
    const rows = engine.gridRows.map((i) => {
      const asked = persons.includes(i);
      return `<tr class="${asked ? "is-asked" : ""}"><th scope="row" class="ct-pron">${esc(engine.persons[i])}</th><td class="ct-form" lang="${L}">${formHtml(forms[i])}</td></tr>`;
    }).join("");
    const pageDir = document.documentElement.dir === "rtl" ? "rtl" : "ltr";
    return `<figure class="ct kj-grid"><figcaption class="kj-cap" dir="${pageDir}">${tHtml("conj.grid.caption", "{inf} in the {tense}", { inf: v.inf, tense: tenseLabel(tense) }, L)}</figcaption><div class="ct-scroll"><table class="ct-table" lang="${L}"><tbody>${rows}</tbody></table></div></figure>`;
  }

  function whyHtml(v, person, tense) {
    const w = engine.why(v, person, tense);
    return w.parts.map((p) => tHtml(p.key, p.text, Object.fromEntries(Object.entries(w.vars).filter(([k]) => p.text.includes(`{${k}}`))), L)).join(" ");
  }

  function askHtml(item, pron) {
    const v = item.verb;
    return `
      <form class="kj-ask" novalidate>
        <div class="kj-line" lang="${L}" dir="ltr">
          <span class="kj-pron">${esc(pron)}</span>
          <input class="kj-input" type="text" lang="${L}" dir="ltr" inputmode="text" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="done"
            aria-label="${esc(t("conj.input.label", "Form of {inf} for {pron}", { inf: v.inf, pron }))} · ${esc(tenseLabel(item.tense))}" />
        </div>
        ${engine.keys.length ? `<div class="kj-keys" role="group" aria-label="${esc(t("conj.keys", "Special letters"))}">
          ${engine.keys.map((k) => `<button type="button" class="kj-key" data-key="${esc(k)}" tabindex="-1">${esc(k)}</button>`).join("")}
        </div>` : ""}
        <button type="submit" class="akk-btn akk-btn-primary kj-check" data-i18n="conj.check">${esc(t("conj.check", "Check"))}</button>
      </form>
      <div class="kj-fb" aria-live="polite"></div>`;
  }

  /** Wire the special-letter keys, the not-ready Check and the on-screen keyboard. */
  function wireAsk(root, onSubmit) {
    const form = root.querySelector(".kj-ask");
    const input = root.querySelector(".kj-input");
    const btn = root.querySelector(".kj-check");
    const ready = () => setWaiting(btn, input.value.trim() ? null : t("conj.wait.empty", "Type the form first"), ".kj-input");
    ready();
    input.addEventListener("input", ready);
    root.querySelectorAll(".kj-key").forEach((k) => {
      // Keep the field focused (and the phone keyboard open): no focus move on press.
      k.addEventListener("pointerdown", (e) => e.preventDefault());
      k.addEventListener("click", () => {
        const s = input.selectionStart ?? input.value.length;
        const e = input.selectionEnd ?? s;
        input.value = input.value.slice(0, s) + k.dataset.key + input.value.slice(e);
        input.setSelectionRange(s + 1, s + 1);
        input.focus({ preventScroll: true });
        ready();
      });
    });
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!input.value.trim()) { btn.click(); return; } // the not-ready bubble says why
      onSubmit(input.value);
    });
    return { input, btn, form };
  }

  // After a right answer: the form just typed, read out with its pronoun ("she has gone"), by the
  // browser's voice of the course language. On or off through the speaker button; the key is the
  // site's own practice sound setting, so muting here mutes there too.
  function sayForm(pron, f) {
    if (!isSoundOn()) return;
    try {
      const synth = window.speechSynthesis;
      if (!synth) return;
      synth.cancel();
      const u = new SpeechSynthesisUtterance(engine.answerText(pron, f));
      u.lang = engine.speech.lang;
      u.rate = 0.9;
      const voices = synth.getVoices();
      const v = voices.find((x) => engine.speech.voice.test(x.lang)) ?? voices.find((x) => engine.speech.fallbackVoice.test(x.lang));
      if (v) u.voice = v;
      synth.speak(u);
    } catch { /* no speech: the green line says it in writing */ }
  }

  function record(item, pron, ok, given, firstTry) {
    const v = item.verb;
    const f = engine.formsOf(v, item.tense)[item.person];
    recordResult({
      source: "conjugation", itemId: item.id,
      prompt: `${v.inf} · ${tenseLabel(item.tense)} · ${pron} ___`,
      expected: engine.answerText(pron, f), given: String(given ?? ""),
      level: v.level, topic: `${t("conj.title", "Conjugation trainer")} (${tenseLabel(item.tense)})`,
      href: verbHref(path, v.id, item.tense, firstTense),
    }, ok);
    recordAttempt({ skill: "grammatik", correct: ok, id: item.id, topic: TOPIC });
    if (firstTry) verlauf.record(item.id, ok);
    dispatchEvent(new CustomEvent("da:progress", { detail: { topic: TOPIC, correct: ok } }));
  }

  /* ------------------------------------------------------------------- Practise ---- */
  function runPractise(root, { items, size, onDone, onChange }) {
    keepInView();
    let queue = buildRound(items, size);
    const total = queue.length;
    // A round on one verb (?verb=, the way in from a flashcard) ends with its whole table, in each
    // tense it asked: looked up on the card, practised here, seen once more complete (93faef0b).
    const roundVerbs = new Map(queue.map((i) => [i.verb.id, i.verb]));
    const roundTenses = [...new Set(queue.map((i) => i.tense))];
    let done = 0;
    let rightFirst = 0;
    const wrong = new Map();
    const tries = new Map();
    let alive = true;

    function next() {
      if (!alive) return;
      if (!queue.length) return summary();
      const item = queue.shift();
      const pron = pick(item.prons);
      root.innerHTML = `
        <div class="kj-card" data-state="ask">
          <div class="kj-head"><span class="kj-count">${esc(t("conj.count", "{n} of {total}", { n: Math.min(done + 1, total), total }))}</span><span class="kj-bar"><span style="width:${Math.round((done / total) * 100)}%"></span></span></div>
          ${verbLine(item.verb)}
          <p class="kj-tense-now" lang="${L}">${esc(tenseLabel(item.tense))}</p>
          ${askHtml(item, pron)}
        </div>`;
      const card = root.querySelector(".kj-card");
      const { input, form } = wireAsk(root, (value) => grade(item, pron, value, card, form, input));
      input.focus({ preventScroll: true });
      onChange?.({ done, total, rightFirst });
    }

    function grade(item, pron, value, card, form, input) {
      const v = item.verb;
      const f = engine.formsOf(v, item.tense)[item.person];
      const res = engine.check(f, value, { prons: item.prons });
      const n = (tries.get(item.id) ?? 0) + 1;
      tries.set(item.id, n);
      const firstTry = n === 1;
      record(item, pron, res.ok, value, firstTry);
      input.readOnly = true;
      form.classList.add("is-done");
      const fb = root.querySelector(".kj-fb");
      if (res.ok) {
        if (firstTry) rightFirst++;
        done++;
        card.dataset.state = "right";
        fb.innerHTML = res.hint
          ? `<p class="kj-ok">${esc(t("conj.right.spelling", "Right! The trainer's spelling:"))} <b lang="${L}" dir="ltr">${answerHtml(pron, f)}</b></p>`
          : `<p class="kj-ok">${esc(t("conj.right", "Right!"))} <span lang="${L}" dir="ltr">${answerHtml(pron, f)}</span></p>`;
        // The form that was typed, not the infinitive (6bf0d30e).
        sayForm(pron, f);
        // Stays long enough to read (slow reader on a phone); a tap on the card goes on at once.
        let went = false;
        const timer = setTimeout(() => go(), res.hint ? 2400 : 1600);
        const go = () => { if (went) return; went = true; clearTimeout(timer); card.removeEventListener("click", go); next(); };
        card.addEventListener("click", go);
        return;
      }
      card.dataset.state = "wrong";
      wrong.set(item.id, item);
      // Back three cards later, once; a second miss is left for the summary.
      if (n < 2) queue.splice(Math.min(3, queue.length), 0, item);
      else done++;
      const slot = engine.slotsOf(v, item.tense).find((s) => s.slot === item.slot);
      fb.innerHTML = `
        <p class="kj-no"><span>${esc(t("conj.wrong", "The right form:"))}</span> <b class="kj-answer" lang="${L}" dir="ltr">${answerHtml(pron, f)}</b></p>
        <p class="kj-why">${whyHtml(v, item.person, item.tense)}</p>
        ${gridHtml(v, slot?.persons ?? [item.person], item.tense)}
        <button type="button" class="akk-btn akk-btn-primary kj-next" data-i18n="conj.next">${esc(t("conj.next", "Next"))}</button>`;
      const nb = fb.querySelector(".kj-next");
      nb.addEventListener("click", next);
      nb.focus({ preventScroll: true });
      fb.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }

    function summary() {
      recordSession("grammatik");
      const list = [...wrong.values()];
      const verbs = [...new Map(list.map((i) => [i.verb.id, i.verb])).values()];
      const only = roundVerbs.size === 1 ? [...roundVerbs.values()][0] : null;
      root.innerHTML = `
        <div class="kj-card kj-summary">
          <h3 class="kj-sum-title">${esc(t("conj.summary.title", "Round done"))}</h3>
          <p class="kj-sum-score"><b>${rightFirst}</b> / ${total}</p>
          <p class="kj-sum-sub">${esc(t("conj.summary.score", "{right} of {total} right first time", { right: rightFirst, total }))}</p>
          ${verbs.length
            ? `<p class="kj-sum-sub">${esc(t("conj.summary.repeat", "Practise these verbs again:"))}</p><ul class="kj-sum-list" lang="${L}">${verbs.map((v) => `<li><a href="${esc(href(v.id, list[0]?.tense))}">${esc(v.inf)}</a></li>`).join("")}</ul>`
            : `<p class="kj-sum-sub">${esc(t("conj.summary.none", "No mistakes – well done!"))}</p>`}
          ${only ? `<div class="kj-sum-grids">${roundTenses.filter((tn) => engine.formsOf(only, tn)).map((tn) => gridHtml(only, [], tn)).join("")}</div>` : ""}
          <div class="kj-actions">
            ${list.length ? `<button type="button" class="akk-btn akk-btn-primary" data-act="fehler">${esc(t("conj.summary.mistakes", "Only the mistakes again"))}</button>` : ""}
            <button type="button" class="akk-btn ${list.length ? "" : "akk-btn-primary"}" data-act="again">${esc(t("conj.summary.again", "New round"))}</button>
          </div>
        </div>`;
      onChange?.({ done: total, total, rightFirst });
      root.querySelector('[data-act="fehler"]')?.addEventListener("click", () => onDone?.({ again: "fehler", items: list }));
      root.querySelector('[data-act="again"]').addEventListener("click", () => onDone?.({ again: "new" }));
      root.querySelector("[data-act]")?.focus({ preventScroll: true });
    }

    next();
    return { stop() { alive = false; } };
  }

  /* ------------------------------------------------------------------ Sprint ---- */
  function runSprint(root, { items, seconds, board, shareUrl, onAgain }) {
    keepInView();
    let alive = true;
    let timer = 0;
    const best = getBest(board);

    root.innerHTML = `
      <div class="kj-card kj-sprint kj-sprint--start">
        <p class="kj-sp-kicker">${esc(t("conj.mode.sprint", "Sprint"))}</p>
        <h3 class="kj-sp-title">${esc(t("conj.sprint.title", "{n} seconds", { n: seconds }))}</h3>
        <p class="kj-sp-lead">${esc(t("conj.sprint.lead", "As many forms as you can. From 5 right in a row each one counts double, from 10 triple."))}</p>
        ${best ? `<p class="kj-sp-best">${esc(t("conj.sprint.best", "Your best: {n}", { n: best }))}</p>` : ""}
        <button type="button" class="akk-btn akk-btn-primary kj-sp-go">${esc(t("conj.sprint.start", "Go!"))}</button>
      </div>`;
    root.querySelector(".kj-sp-go").addEventListener("click", start);

    function start() {
      let deck = buildRound(items, Math.min(items.length, 200));
      if (!deck.length) return;
      let score = 0, streak = 0, right = 0, wrongN = 0;
      const missed = new Map();
      const end = performance.now() + seconds * 1000;
      track("conjugation_sprint_start", { board });
      root.innerHTML = `
        <div class="kj-card kj-sprint" data-state="ask">
          <div class="kj-sp-hud" dir="ltr">
            <div class="kj-sp-stat"><span class="kj-sp-num" data-time>${seconds}</span><span class="kj-sp-lbl">${esc(t("conj.sprint.time", "Seconds"))}</span></div>
            <div class="kj-sp-stat kj-sp-stat--main"><span class="kj-sp-num" data-score>0</span><span class="kj-sp-lbl">${esc(t("conj.sprint.points", "Points"))}</span></div>
            <div class="kj-sp-stat"><span class="kj-sp-num" data-mult>×1</span><span class="kj-sp-lbl" data-streak>${esc(t("conj.sprint.streak", "Streak {n}", { n: 0 }))}</span></div>
          </div>
          <div class="kj-sp-timebar"><span data-timebar></span></div>
          <div class="kj-sp-body"></div>
        </div>`;
      const card = root.querySelector(".kj-sprint");
      const body = card.querySelector(".kj-sp-body");
      const $time = card.querySelector("[data-time]"), $score = card.querySelector("[data-score]");
      const $mult = card.querySelector("[data-mult]"), $streak = card.querySelector("[data-streak]"), $bar = card.querySelector("[data-timebar]");
      const mult = () => (streak >= 10 ? 3 : streak >= 5 ? 2 : 1);

      function hud() {
        $score.textContent = String(score);
        $mult.textContent = `×${mult()}`;
        $mult.parentElement.classList.toggle("is-hot", mult() > 1);
        $streak.textContent = t("conj.sprint.streak", "Streak {n}", { n: streak });
      }

      function ask() {
        if (!alive) return;
        if (!deck.length) deck = buildRound(items, Math.min(items.length, 200));
        const item = deck.shift();
        const pron = pick(item.prons);
        body.innerHTML = `${verbLine(item.verb)}<p class="kj-tense-now" lang="${L}">${esc(tenseLabel(item.tense))}</p>${askHtml(item, pron)}`;
        card.dataset.state = "ask";
        const w = wireAsk(body, (value) => {
          const f = engine.formsOf(item.verb, item.tense)[item.person];
          const res = engine.check(f, value, { prons: item.prons });
          record(item, pron, res.ok, value, true);
          if (res.ok) {
            streak++; right++;
            score += 10 * mult();
            hud();
            card.dataset.state = "right";
            card.classList.remove("is-flash"); void card.offsetWidth; card.classList.add("is-flash");
            ask();
            return;
          }
          streak = 0; wrongN++;
          missed.set(item.verb.id, { v: item.verb, pron, f, item });
          hud();
          card.dataset.state = "wrong";
          w.input.readOnly = true;
          body.querySelector(".kj-fb").innerHTML = `<p class="kj-no kj-no--big"><b lang="${L}" dir="ltr">${answerHtml(pron, f)}</b></p>`;
          card.classList.remove("is-shake"); void card.offsetWidth; card.classList.add("is-shake");
          deck.splice(3 + Math.floor(Math.random() * 3), 0, item);
          setTimeout(ask, 1000);
        });
        w.input.focus({ preventScroll: true });
      }

      function tick() {
        if (!alive) return;
        const left = Math.max(0, end - performance.now());
        $time.textContent = String(Math.ceil(left / 1000));
        $bar.style.width = `${(left / (seconds * 1000)) * 100}%`;
        card.classList.toggle("is-late", left < 10000);
        if (left <= 0) return finish();
        timer = requestAnimationFrame(tick);
      }

      function finish() {
        alive = false;
        cancelAnimationFrame(timer);
        const isBest = saveBest(board, score);
        recordSession("grammatik");
        track("conjugation_sprint_over", { score, right, wrong: wrongN, board });
        const wrongs = [...missed.values()];
        root.innerHTML = `
          <div class="kj-card kj-sprint kj-sprint--end">
            <p class="kj-sp-kicker">${esc(t("conj.sprint.end", "Time's up!"))}</p>
            <p class="kj-sp-final" dir="ltr">${score}</p>
            <p class="kj-sp-lbl">${esc(t("conj.sprint.points", "Points"))}</p>
            ${isBest && score > 0 ? `<p class="kj-sp-newbest">${esc(t("conj.sprint.newBest", "New best!"))}</p>` : `<p class="kj-sp-best">${esc(t("conj.sprint.best", "Your best: {n}", { n: Math.max(best, score) }))}</p>`}
            <p class="kj-sp-sub">${esc(t("conj.sprint.result", "{right} right · {wrong} wrong", { right, wrong: wrongN }))}</p>
            ${wrongs.length ? `<p class="kj-sp-sub">${esc(t("conj.sprint.wrongList", "These were wrong:"))}</p><ul class="kj-sum-list kj-sp-wrong" lang="${L}" dir="ltr">${wrongs.map((w) => `<li><a href="${esc(href(w.v.id, w.item.tense))}">${esc(w.v.inf)}</a>: ${answerHtml(w.pron, w.f)}</li>`).join("")}</ul>` : ""}
            <div class="kj-actions">
              <button type="button" class="akk-btn akk-btn-primary" data-act="again">${esc(t("conj.sprint.again", "Again"))}</button>
              <button type="button" class="akk-btn" data-act="share">${esc(t("conj.sprint.share", "Share"))}</button>
            </div>
            <p class="kj-sp-copied" aria-live="polite"></p>
          </div>`;
        root.querySelector('[data-act="again"]').addEventListener("click", () => onAgain?.());
        root.querySelector('[data-act="share"]').addEventListener("click", () => share(score));
        root.querySelector('[data-act="again"]').focus({ preventScroll: true });
      }

      async function share(n) {
        const text = t("conj.sprint.shareText", "I scored {n} points in the conjugation sprint on icanspeak. Can you beat it?", { n });
        const url = shareUrl();
        const said = root.querySelector(".kj-sp-copied");
        try {
          if (navigator.share) { await navigator.share({ title: t("conj.sprint.shareTitle", "Conjugation sprint"), text, url }); return; }
        } catch (e) { if (e?.name === "AbortError") return; }
        try { await navigator.clipboard.writeText(`${text} ${url}`); said.textContent = t("conj.sprint.copied", "Link copied"); } catch { said.textContent = url; }
      }

      hud();
      ask();
      timer = requestAnimationFrame(tick);
    }

    return { stop() { alive = false; cancelAnimationFrame(timer); } };
  }

  return { runPractise, runSprint, gridHtml, formHtml };
}

// The phone keyboard must not cover the field: keep it in view while the viewport shrinks.
let vvBound = false;
function keepInView() {
  if (vvBound || typeof window === "undefined" || !window.visualViewport) return;
  vvBound = true;
  window.visualViewport.addEventListener("resize", () => {
    const el = document.activeElement;
    if (el?.classList?.contains("kj-input")) el.scrollIntoView({ block: "center", behavior: "smooth" });
  });
}

const SOUND_KEY = "da.practice.sound";
export function isSoundOn() {
  try { return localStorage.getItem(SOUND_KEY) !== "off"; } catch { return true; }
}
export function setSoundOn(on) {
  try { localStorage.setItem(SOUND_KEY, on ? "on" : "off"); } catch {}
  if (!on) { try { window.speechSynthesis?.cancel(); } catch {} }
}
