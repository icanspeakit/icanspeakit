// The directions game (port of deutschacademy /wegbeschreibung, 7956755a + 92d13cbb): draws a
// level's plan (karte.js) and runs the three tasks. The page passes the levels (texts.js
// buildLevels of the course's src/data/wege.json), the task lines and the pictures as data-*.
//
//   finden       the description is shown (and can be heard); the learner taps the points of
//                the way in order, then the goal. A wrong point shakes and marks the sentence.
//   beschreiben  the walker walks one piece, the learner picks the sentence for it (3 choices),
//                last the sentence for the goal.
//   wo           a wrong description: tap where you end up; then the way is walked.
// Every route or wo item is one graded answer (progress.recordAttempt), right = no mistakes.
//
// Listening uses the browser voice of the course locale (no recordings yet: upstream reads
// ElevenLabs files, here that is a later item). Learning content carries lang = course.code;
// the instructions are UI text (wege.* keys, t() with the English fallback).
import course from "virtual:icanspeak/course";
import { t, onUiText } from "virtual:icanspeak/app/lib/uiText.js";
import { recordAttempt } from "virtual:icanspeak/app/lib/progress.js";
import { setWaiting } from "virtual:icanspeak/app/lib/notReady.js";
import { enhanceSwitch } from "virtual:icanspeak/app/lib/segSwitch.js";
import { speechVolume } from "../spieleEinstellungen.js";
import { zeichnePlan } from "./karte.js";
import { fillPrompt, findenText, woText } from "./texts.js";

const LANG = course.code;
const LOCALE = course.locale;
const MODES = ["finden", "beschreiben", "wo"];
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// One thing plays at a time: the browser's voice of the course language. onAudio(fn) hears when
// it starts or stops, so the button can say "Stop".
let playing = false;
const audioSubs = new Set();
const setPlaying = (on) => { playing = on; for (const fn of audioSubs) fn(on); };
const onAudio = (fn) => audioSubs.add(fn);

function stopAudio() {
  try { window.speechSynthesis?.cancel(); } catch {}
  if (playing) setPlaying(false);
}

function pickVoice(synth) {
  const all = synth.getVoices();
  const exact = LOCALE.toLowerCase();
  return all.find((v) => (v.lang ?? "").toLowerCase().replace("_", "-").startsWith(exact))
    || all.find((v) => (v.lang ?? "").toLowerCase().startsWith(LANG)) || null;
}

function say(text) {
  stopAudio();
  try {
    const synth = window.speechSynthesis;
    if (!synth || !text) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = LOCALE;
    u.rate = 0.85;
    u.volume = speechVolume();
    const v = pickVoice(synth);
    if (v) u.voice = v;
    u.onend = u.onerror = () => setPlaying(false);
    setPlaying(true);
    synth.speak(u);
  } catch { setPlaying(false); }
}

export function startWege(root) {
  const levels = JSON.parse(root.dataset.wege);
  const prompts = JSON.parse(root.dataset.prompts);
  const bilder = JSON.parse(root.dataset.bilder);
  const svg = root.querySelector("[data-map]");
  const $ = (s) => root.querySelector(s);
  const taskEl = $("[data-task]");
  const hintEl = $("[data-hint]");
  const optsEl = $("[data-options]");
  const yoursEl = $("[data-yours]");
  const yoursList = $("[data-yours-list]");
  const fbEl = $("[data-feedback]");
  const countEl = $("[data-count]");
  const nextBtn = $("[data-next]");
  const solBtn = $("[data-solution]");
  const levelSeg = $("[data-levels]");
  const modeSeg = $("[data-modes]");

  const params = new URLSearchParams(location.search);
  const askedLv = params.get("level")?.toUpperCase();
  const state = {
    lv: askedLv && levels[askedLv] ? askedLv : Object.keys(levels)[0],
    mode: MODES.includes(params.get("task")) ? params.get("task") : "finden",
    i: 0,
    hideText: false,
  };
  let run = null; // the item being played
  let anim = 0; // bumps to cancel a running walk

  const L = () => levels[state.lv];
  const place = (id) => L().places.find((p) => p.id === id);
  const pt = (id) => L().points[id];
  const items = () => (state.mode === "wo" ? L().wo : L().routes);

  // ---------------------------------------------------------------- the plan
  let lineEl, walkerEl, placeEls = {}, ptEls = {};

  function drawMap() {
    svg.replaceChildren();
    ({ placeEls, ptEls, lineEl, walkerEl } = zeichnePlan(svg, L(), bilder, LANG));
  }

  function setWalker([x, y], visible = true) {
    walkerEl.setAttribute("cx", x);
    walkerEl.setAttribute("cy", y);
    walkerEl.style.opacity = visible ? "1" : "0";
    const ring = svg.querySelector(".wg-here-ring");
    if (ring) { ring.setAttribute("cx", x); ring.setAttribute("cy", y); }
  }

  let linePts = [];
  function resetLine(startId) {
    linePts = [pt(startId).slice(0, 2)];
    lineEl.setAttribute("d", "");
  }
  const isStair = (a, b) => L().edges.some(([x, y, ty]) => ty === "treppe" && ((x === a && y === b) || (x === b && y === a)));

  // linePts: points, and "|" where the way changes floor (no line across the plan there).
  function pathD(list) {
    let d = "", move = true;
    for (const p of list) {
      if (p === "|") { move = true; continue; }
      d += `${move ? "M" : "L"}${p[0]} ${p[1]} `;
      move = false;
    }
    return d.trim();
  }
  const paintLine = () => lineEl.setAttribute("d", pathD(linePts));
  const paintLineWith = (extra) => lineEl.setAttribute("d", pathD([...linePts, extra]));

  /** Walks the walker over `ids` (points), drawing the line. Resolves when done. */
  function walk(fromId, ids) {
    const my = ++anim;
    return new Promise((resolve) => {
      let prev = fromId;
      const legs = ids.map((id) => {
        const leg = { a: pt(prev).slice(0, 2), b: pt(id).slice(0, 2), stair: isStair(prev, id), id };
        prev = id;
        return leg;
      });
      if (reduced()) {
        for (const leg of legs) { if (leg.stair) linePts.push("|"); linePts.push(leg.b); }
        paintLine();
        setWalker(legs.at(-1)?.b ?? pt(fromId));
        return resolve();
      }
      let k = 0;
      const step = () => {
        if (my !== anim) return resolve();
        const leg = legs[k];
        if (!leg) return resolve();
        const dist = Math.hypot(leg.b[0] - leg.a[0], leg.b[1] - leg.a[1]);
        const dur = leg.stair ? 650 : Math.max(260, dist * 5);
        const t0 = performance.now();
        const frame = (now) => {
          if (my !== anim) return resolve();
          const f = Math.min(1, (now - t0) / dur);
          if (leg.stair) {
            setWalker(f < 0.5 ? leg.a : leg.b);
            walkerEl.style.opacity = String(Math.abs(1 - f * 2));
          } else {
            const at = [leg.a[0] + (leg.b[0] - leg.a[0]) * f, leg.a[1] + (leg.b[1] - leg.a[1]) * f];
            setWalker(at);
            paintLineWith(at);
          }
          if (f < 1) requestAnimationFrame(frame);
          else {
            walkerEl.style.opacity = "1";
            if (leg.stair) linePts.push("|");
            linePts.push(leg.b);
            paintLine();
            k++;
            step();
          }
        };
        requestAnimationFrame(frame);
      };
      step();
    });
  }

  function mark(sel, cls, on = true) {
    for (const n of svg.querySelectorAll(sel)) n.classList.toggle(cls, on);
  }
  function flash(node, cls = "is-wrong") {
    if (!node) return;
    node.classList.remove(cls);
    void node.getBoundingClientRect();
    node.classList.add(cls);
    setTimeout(() => node.classList.remove(cls), 700);
  }

  // ---------------------------------------------------------------- tasks
  const routeOf = (item) => (state.mode === "wo" ? L().routes.find((r) => r.id === item.route) : item);

  function prompt(kind, start, goal) {
    return fillPrompt(esc(prompts[kind]), { at: esc(start.at), from: esc(start.from), to: `<b>${esc(goal.to)}</b>` });
  }

  function stepsHtml(r, { withZiel, ohne }) {
    const lis = r.steps.map((s, i) => `<li data-step="${i}">${esc(s.t)}</li>`);
    if (withZiel) lis.push(`<li data-step="${r.steps.length}">${esc(r.zielSatz.t)}</li>`);
    if (ohne) lis.push(`<li data-step="${r.steps.length}">${esc(r.ohne)}</li>`);
    return `<ol class="wg-steps" lang="${LANG}">${lis.join("")}</ol>`;
  }

  function setNext(done) {
    setWaiting(nextBtn, done ? null : t("wege.wait", "Finish this way first."));
    solBtn.hidden = done;
  }

  function feedback(text, kind = "") {
    fbEl.textContent = text;
    fbEl.className = `wg-feedback${kind ? ` is-${kind}` : ""}`;
  }

  function grade(r, ok) {
    if (run.graded) return;
    run.graded = true;
    recordAttempt({ skill: "lesen", correct: ok, id: `wege:${state.lv}:${state.mode}:${r.id}`, topic: "wege", ref: `l:wege/${state.lv.toLowerCase()}/${state.mode}`, item: r.id });
  }

  function finish(ok, text) {
    run.done = true;
    feedback(text, ok ? "ok" : "shown");
    hintEl.textContent = "";
    setNext(true);
    mark(".wg-pt", "is-active", false);
  }

  const doneText = () => (run.errors ? t("wege.doneErrors", "Done! Mistakes: {n}", { n: run.errors }) : t("wege.done", "No mistakes!"));
  const wrongPlace = (p) => t("wege.wrongPlace", "That is {name}. Read the last sentence again.", { name: p.the });

  function render() {
    anim++;
    stopAudio();
    const list = items();
    state.i = ((state.i % list.length) + list.length) % list.length;
    const item = list[state.i];
    const r = routeOf(item);
    run = { r, item, pos: 0, errors: 0, step: 0, done: false, graded: false, busy: false, path: r.steps.flatMap((s) => s.p) };
    svg.dataset.mode = state.mode;
    for (const g of Object.values(placeEls)) g.classList.remove("is-goal", "is-wrong", "is-right", "is-start");
    placeEls[r.start]?.classList.add("is-start");
    mark(".wg-pt", "is-done", false);
    resetLine(place(r.start).door);
    setWalker(pt(place(r.start).door));
    optsEl.innerHTML = "";
    yoursEl.hidden = true;
    yoursList.innerHTML = "";
    feedback("");
    countEl.textContent = t("wege.count", "Task {n} of {total}", { n: state.i + 1, total: list.length });
    setNext(false);

    const start = place(r.start);
    const listen = `<button type="button" class="wg-listen" data-listen aria-pressed="false"><span class="wg-listen-ic" aria-hidden="true">🔊</span> <span data-listen-label>${esc(t("wege.listen", "Listen"))}</span></button>`;
    if (state.mode === "finden") {
      taskEl.innerHTML = `<p class="wg-prompt" lang="${LANG}">${prompt("finden", start, place(r.ziel))}</p>
        <div class="wg-listen-row">${listen}<label class="wg-hide"><input type="checkbox" data-hide ${state.hideText ? "checked" : ""}> <span>${esc(t("wege.onlyListen", "Hide the text (listen only)"))}</span></label></div>
        <div class="wg-text${state.hideText ? " is-hidden" : ""}" data-text>${stepsHtml(r, { withZiel: true })}</div>`;
      hintEl.textContent = t("wege.hint.finden", "Tap the way on the plan, point by point.");
      markStep();
    } else if (state.mode === "beschreiben") {
      taskEl.innerHTML = `<p class="wg-prompt" lang="${LANG}">${prompt("beschreiben", start, place(r.ziel))}</p>`;
      hintEl.textContent = t("wege.hint.beschreiben", "Watch where the way goes. Which sentence fits?");
      yoursEl.hidden = false;
      placeEls[r.ziel]?.classList.add("is-goal");
      describeStep();
    } else {
      taskEl.innerHTML = `<p class="wg-prompt" lang="${LANG}">${prompt("wo", start, place(item.wollte))}</p>
        <div class="wg-listen-row">${listen}</div>
        <div class="wg-text" data-text>${stepsHtml(r, { ohne: true })}</div>`;
      hintEl.textContent = t("wege.hint.wo", "Where do you end up? Tap the place.");
    }
    taskEl.querySelector("[data-listen]")?.addEventListener("click", () => {
      if (playing) return stopAudio();
      say(state.mode === "wo" ? woText(r) : findenText(r));
    });
    taskEl.querySelector("[data-hide]")?.addEventListener("change", (e) => {
      state.hideText = e.target.checked;
      taskEl.querySelector("[data-text]").classList.toggle("is-hidden", state.hideText);
    });
    mark(".wg-pt", "is-active", state.mode === "finden");
    $("[data-redemittel-list]").innerHTML = L().redemittel.map((s) => `<li>${esc(s)}</li>`).join("");
    const url = new URL(location.href);
    url.searchParams.set("level", state.lv);
    url.searchParams.set("task", state.mode);
    history.replaceState(history.state, "", url);
  }

  // finden: which sentence the next point belongs to
  function stepIndexAt(pos) {
    let n = 0;
    for (let i = 0; i < run.r.steps.length; i++) {
      n += run.r.steps[i].p.length;
      if (pos < n) return i;
    }
    return run.r.steps.length; // the goal sentence
  }
  function markStep() {
    const i = stepIndexAt(run.pos);
    for (const li of taskEl.querySelectorAll("[data-step]")) li.classList.toggle("is-now", Number(li.dataset.step) === i);
  }

  async function tapPoint(id) {
    if (state.mode !== "finden" || run.done || run.busy) return;
    const cur = run.pos === 0 ? place(run.r.start).door : run.path[run.pos - 1];
    if (id === cur) return;
    if (run.pos >= run.path.length || id !== run.path[run.pos]) {
      run.errors++;
      flash(ptEls[id]);
      feedback(run.pos >= run.path.length ? t("wege.hint.ziel", "Now tap the goal.") : t("wege.wrongPoint", "The way doesn't go on there. Read the marked sentence again."), "no");
      markStep();
      return;
    }
    run.busy = true;
    feedback("");
    await walk(cur, [id]);
    run.busy = false;
    ptEls[id]?.classList.add("is-done");
    run.pos++;
    markStep();
    if (run.pos === run.path.length) hintEl.textContent = t("wege.hint.ziel", "Now tap the goal.");
  }

  async function tapPlace(id) {
    if (run.done || run.busy) return;
    const p = place(id);
    if (state.mode === "finden") {
      if (run.pos < run.path.length) {
        run.errors++;
        flash(placeEls[id]);
        feedback(t("wege.notYet", "Not yet. First tap the points on the way."), "no");
        return;
      }
      if (id === run.r.ziel) {
        placeEls[id].classList.add("is-right");
        grade(run.r, run.errors === 0);
        finish(true, `${t("wege.right", "Right!")} ${doneText()}`);
      } else {
        run.errors++;
        flash(placeEls[id]);
        feedback(wrongPlace(p), "no");
      }
    } else if (state.mode === "wo") {
      if (id === run.r.ziel) {
        placeEls[id].classList.add("is-right");
        grade(run.r, run.errors === 0);
        run.busy = true;
        await walk(place(run.r.start).door, run.path);
        run.busy = false;
        finish(true, t("wege.doneWo", "Exactly! You are here: {name}.", { name: p.the }));
      } else {
        run.errors++;
        flash(placeEls[id]);
        feedback(wrongPlace(p), "no");
      }
    }
  }

  // beschreiben: walk one piece, then offer the sentences
  async function describeStep() {
    const r = run.r;
    const i = run.step;
    optsEl.innerHTML = "";
    const isGoal = i === r.steps.length;
    const s = isGoal ? r.zielSatz : r.steps[i];
    if (!isGoal) {
      run.busy = true;
      const from = i === 0 ? place(r.start).door : r.steps[i - 1].p.at(-1);
      await walk(from, s.p);
      if (run.r !== r) return;
      run.busy = false;
    }
    hintEl.textContent = isGoal ? t("wege.hint.goalSentence", "And where is the goal? Which sentence fits?") : t("wege.hint.beschreiben", "Watch where the way goes. Which sentence fits?");
    for (const text of shuffle([s.t, ...s.f])) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "wg-opt";
      b.lang = LANG;
      b.textContent = text;
      b.addEventListener("click", () => {
        if (run.r !== r || run.step !== i || run.done || b.classList.contains("is-wrong")) return;
        if (text === s.t) {
          b.classList.add("is-right");
          const li = document.createElement("li");
          li.textContent = text;
          yoursList.appendChild(li);
          say(text);
          feedback("");
          run.step++;
          if (run.step > r.steps.length) {
            grade(r, run.errors === 0);
            optsEl.innerHTML = "";
            placeEls[r.ziel]?.classList.add("is-right");
            finish(true, doneText());
          } else setTimeout(describeStep, 350);
        } else {
          run.errors++;
          b.classList.add("is-wrong");
          b.setAttribute("aria-disabled", "true");
          feedback(t("wege.wrongSentence", "That doesn't fit the way. Look at the plan again."), "no");
        }
      });
      optsEl.appendChild(b);
    }
  }

  async function showSolution() {
    if (run.done) return;
    grade(run.r, false);
    run.busy = true;
    optsEl.innerHTML = "";
    resetLine(place(run.r.start).door);
    if (state.mode === "beschreiben") {
      yoursList.innerHTML = [...run.r.steps.map((s) => s.t), run.r.zielSatz.t].map((s) => `<li>${esc(s)}</li>`).join("");
    }
    if (state.mode === "finden") for (const id of run.path) ptEls[id]?.classList.add("is-done");
    const r = run.r;
    await walk(place(r.start).door, run.path);
    if (run.r !== r) return;
    run.busy = false;
    placeEls[r.ziel]?.classList.add("is-right");
    finish(false, t("wege.solShown", "Here is the way. Try the next one!"));
  }

  // ---------------------------------------------------------------- wiring
  svg.addEventListener("click", (e) => {
    const p = e.target.closest("[data-pt]");
    if (p && state.mode === "finden") return tapPoint(p.dataset.pt);
    const pl = e.target.closest("[data-place]");
    if (pl) tapPlace(pl.dataset.place);
  });
  svg.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const p = e.target.closest("[data-pt]");
    const pl = e.target.closest("[data-place]");
    if (!p && !pl) return;
    e.preventDefault();
    if (p) tapPoint(p.dataset.pt);
    else tapPlace(pl.dataset.place);
  });
  nextBtn.addEventListener("click", () => {
    if (nextBtn.getAttribute("aria-disabled") === "true") return;
    state.i++;
    render();
  });
  solBtn.addEventListener("click", showSolution);

  function press(seg, attr, val) {
    for (const b of seg.querySelectorAll("button")) b.setAttribute("aria-pressed", String(b.dataset[attr] === val));
  }
  for (const b of levelSeg.querySelectorAll("button")) b.addEventListener("click", () => {
    if (state.lv === b.dataset.level) return;
    state.lv = b.dataset.level;
    state.i = 0;
    press(levelSeg, "level", state.lv);
    drawMap();
    render();
  });
  for (const b of modeSeg.querySelectorAll("button")) b.addEventListener("click", () => {
    if (state.mode === b.dataset.mode) return;
    state.mode = b.dataset.mode;
    state.i = 0;
    press(modeSeg, "mode", state.mode);
    render();
  });
  press(levelSeg, "level", state.lv);
  press(modeSeg, "mode", state.mode);
  enhanceSwitch(levelSeg);
  enhanceSwitch(modeSeg);
  // The listen button says "Stop" while something plays.
  onAudio((on) => {
    const b = taskEl.querySelector("[data-listen]");
    if (!b) return;
    b.setAttribute("aria-pressed", String(on));
    b.querySelector(".wg-listen-ic").textContent = on ? "⏹" : "🔊";
    b.querySelector("[data-listen-label]").textContent = on ? t("wege.stop", "Stop") : t("wege.listen", "Listen");
  });
  addEventListener("pagehide", stopAudio);
  drawMap();
  render();
  // A language switch repaints the instructions (the course language stays as it is).
  onUiText(() => {
    if (!run) return;
    countEl.textContent = t("wege.count", "Task {n} of {total}", { n: state.i + 1, total: items().length });
    if (!run.done) setNext(false);
  });
}
