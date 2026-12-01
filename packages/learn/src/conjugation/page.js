// The conjugation trainer's page frame (port of deutschacademy src/pages/konjugationstrainer.astro's
// script: f7aa37df, 73ac5c1a, 767b62a0, 543c8b23, 93faef0b): the rail (progress, packs, sprint,
// rule), the level filter over one pack list split into parts, the "All mixed" switch, the tense
// chips, the Practise · Sprint modes, the speaker and the Rule drawer. Markup:
// components/ConjugationTrainer.astro. Work area: trainer.js. Verb engine: the course's plugin.
//
// Deep links (also what the address bar shows): ?level=A2 ?pack=pa-abc ?part=2 ?verb=go
// ?tense=perfect ?mode=sprint
import { mountRuleColumn } from "virtual:icanspeak/app/lib/ruleColumn.js";
import { mountSideNavFold } from "virtual:icanspeak/app/lib/sideNavFold.js";
import { mountSwipeClose } from "@icanspeak/ui/swipeClose.js";
import { t as uiT, onUiText } from "virtual:icanspeak/app/lib/uiText.js";
import { withBase } from "virtual:icanspeak/app/lib/paths.js";
import { loadVerbs, selectVerbs, itemsFor, itemIds, createWorkArea, verlauf, getBest, isSoundOn, setSoundOn } from "./trainer.js";
import { setsFor } from "./sets.js";

/**
 * @param {object} engine  the course's conjugation plugin `trainer`
 * @param {{ data: any, path: string, verbsUrl: string }} opts
 */
export function mountConjugationPage(engine, { data, path, verbsUrl }) {
  const { packs, sessionSize: size, sprintSeconds: seconds, levels: LEVELS } = data;
  const TENSE_IDS = Object.keys(data.tenses);
  const FIRST = TENSE_IDS[0];
  const tenseLabel = (id) => data.tenses[id]?.label ?? id;
  const work = createWorkArea(engine, { path, tenseLabel, firstTense: FIRST });
  const byPack = new Map(packs.map((p) => [p.id, p]));
  const MIXED = packs.find((p) => p.tense === "*");
  const root = document.getElementById("kj-root");
  const nowLine = document.querySelector("[data-now]");
  const page = document.getElementById("vp-page");

  const qs = new URLSearchParams(location.search);
  const wantedLevel = (qs.get("level") || "").toUpperCase();
  let level = LEVELS.includes(wantedLevel) ? wantedLevel : LEVELS[0];
  let pack = byPack.get(qs.get("pack") || "") ?? MIXED;
  // A pack names its tense (pa-abc → past); ?tense= picks one for "mixed" and ?verb=.
  let tense = pack.tense !== "*" ? pack.tense : TENSE_IDS.includes(qs.get("tense") || "") ? qs.get("tense") : FIRST;
  let verbId = qs.get("verb");
  let part = Math.max(1, Number(qs.get("part")) || 1);
  let mode = qs.get("mode") === "sprint" ? "sprint" : "practise";
  let all = [];
  let run = null;

  const isMixed = () => pack.id === MIXED.id;
  const groupsNow = () => setsFor(all, { level, tense, packs, formsOf: engine.formsOf });
  const groupOfPack = () => groupsNow().find((g) => g.pack.id === pack.id);
  const boardOf = () => `${tense}:${verbId ? `verb:${verbId}` : `${level}:${pack.id}${isMixed() ? "" : `:${part}`}`}`;
  // Only this level's verbs, in this tense: the base of "mixed" and of the level's progress.
  const levelVerbs = (lv) => selectVerbs(engine, all, { level: lv, levels: LEVELS, pack: null, tense }).filter((v) => v.level === lv);
  // A verb counts as secure when all its forms are: the numbers on screen are verbs, not forms.
  const verbStats = (vs) => {
    let sicher = 0, gesehen = 0;
    for (const v of vs) {
      const s = verlauf.stats(itemIds(engine, [v], tense));
      if (s.total && s.sicher === s.total) sicher++;
      if (s.gesehen) gesehen++;
    }
    return { sicher, gesehen, total: vs.length };
  };
  // A pack this level has no verbs for, or a part it does not have.
  function settleChoice() {
    if (verbId || isMixed()) return;
    const g = groupOfPack();
    if (!g) { pack = MIXED; part = 1; return; }
    part = Math.min(part, g.sets.length);
  }

  function paintNow() {
    const v = verbId ? all.find((x) => x.id === verbId) : null;
    const parts = !v && !isMixed() && all.length ? groupOfPack()?.sets.length ?? 1 : 1;
    const packName = uiT(`conj.pack.${pack.id}`, pack.name);
    const what = v ? uiT("conj.now.verb", "Verb: {inf}", { inf: v.inf }) : parts > 1 ? `${packName} · ${uiT("conj.part", "Part {n}", { n: part })}` : packName;
    const m = mode === "sprint" ? ` · ${uiT("conj.mode.sprint", "Sprint")}` : "";
    nowLine.textContent = `${uiT("ap.levelName", "Level {level}", { level })} · ${tenseLabel(tense)} · ${what}${m}`;
  }

  // The URL follows the choice, so the address bar is always a deep link.
  function query(u, sprint) {
    if (verbId) u.searchParams.set("verb", verbId);
    else {
      if (level !== LEVELS[0]) u.searchParams.set("level", level);
      if (!isMixed()) u.searchParams.set("pack", pack.id);
      if (!isMixed() && part > 1) u.searchParams.set("part", String(part));
    }
    if (tense !== FIRST && (verbId || pack.tense === "*")) u.searchParams.set("tense", tense);
    if (sprint) u.searchParams.set("mode", "sprint");
    return u;
  }
  function syncUrl() {
    const u = new URL(location.href);
    u.search = "";
    history.replaceState(null, "", query(u, mode === "sprint"));
  }
  const shareUrl = () => query(new URL(withBase(path), location.origin), true).toString();

  function verbsNow() {
    if (verbId) return selectVerbs(engine, all, { level, levels: LEVELS, pack: null, verb: verbId, tense });
    if (isMixed()) return levelVerbs(level);
    return groupOfPack()?.sets[part - 1]?.verbs ?? [];
  }
  function itemsNow() {
    const vs = verbsNow();
    return itemsFor(engine, vs, verbId ? (vs[0]?.level ?? level) : level, tense);
  }

  function switchTense(id, opts = {}) {
    tense = id;
    if (!opts.keepPack && pack.tense !== "*" && pack.tense !== id) { pack = MIXED; part = 1; }
    document.querySelectorAll(".kj-tense[data-tense]").forEach((b) => {
      const on = b.dataset.tense === id;
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-pressed", String(on));
      // Phones: the chips are one swipeable row; keep the chosen one in sight.
      if (on && opts.scroll !== false) b.scrollIntoView({ inline: "nearest", block: "nearest", behavior: "smooth" });
    });
    showRule(id);
    setsDrawn = "";
  }

  // The one pack list follows the level: head and level chips. The i18n attributes go along, so
  // a language switch repaints the chosen level.
  function paintLevel() {
    const head = document.querySelector("[data-kj-head]");
    if (head) {
      head.dataset.i18nVars = JSON.stringify({ level });
      head.textContent = uiT("ap.levelName", "Level {level}", { level });
    }
    const name = document.querySelector("[data-kj-head-name]");
    if (name) {
      name.dataset.i18n = `level.name.${level}`;
      name.textContent = uiT(`level.name.${level}`, level);
    }
    const tip = document.getElementById("kj-mixed-tip-on");
    if (tip) {
      tip.dataset.i18nVars = JSON.stringify({ level });
      tip.textContent = uiT("conj.mixed.tipOn", "Every verb of level {level}, shuffled, in the chosen tense.", { level });
    }
    document.querySelectorAll(".kj-level").forEach((b) => {
      const on = b.dataset.level === level;
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-pressed", String(on));
    });
  }

  function start(opts = {}) {
    run?.stop();
    settleChoice();
    syncUrl();
    paintLevel();
    paintNow();
    refresh();
    const items = opts.items ?? itemsNow();
    if (!items.length) {
      root.innerHTML = `<p class="kj-empty"></p>`;
      root.firstElementChild.textContent = uiT("conj.empty", "This pack has no verbs at this level yet.");
      return;
    }
    if (mode === "sprint") {
      run = work.runSprint(root, { items, seconds, board: boardOf(), shareUrl, onAgain: () => start() });
    } else {
      run = work.runPractise(root, {
        items, size,
        onChange: () => refresh(),
        onDone: ({ again, items: wrong }) => (again === "fehler" ? start({ items: wrong.map((w) => ({ ...w })) }) : start()),
      });
    }
  }

  // The sets of this level and tense. A pack of one set is one row; a bigger pack is a heading
  // (said once) over rows "Part 1", "Part 2" that name their verbs.
  const setsBox = document.querySelector("[data-kj-sets]");
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const mixedSwitch = document.querySelector("[data-mixed]");
  let lastSet = null;
  let setsDrawn = "";
  let setRows = new Map();
  function drawSets() {
    const groups = groupsNow();
    const row = (s, name, sub) => `
      <button type="button" class="nvb-item akp-pack pr-pack" data-set-pack="${esc(s.pack.id)}" data-set-part="${s.part}">
        <span class="pr-pack-body">
          <span class="akp-pack-name">${esc(name)}</span>
          <span class="pr-pack-preps" lang="${engine.lang}">${esc(sub)}</span>
        </span>
        <span class="akp-pack-state" data-pack-state>0/${s.verbs.length}</span>
      </button>`;
    setsBox.innerHTML = groups.map(({ pack: p, sets }) => {
      const name = uiT(`conj.pack.${p.id}`, p.name);
      if (sets.length === 1) return row(sets[0], name, p.example);
      return `<div class="kj-group"><p class="kj-group-name">${esc(name)}</p><p class="kj-group-ex" lang="${engine.lang}">${esc(p.example)}</p></div>`
        + sets.map((s) => row(s, uiT("conj.part", "Part {n}", { n: s.part }), s.verbs.map((v) => v.inf).join(", "))).join("");
    }).join("");
    const flat = groups.flatMap((g) => g.sets);
    setRows = new Map([...setsBox.querySelectorAll("[data-set-pack]")].map((el, i) => [el, flat[i]]));
  }
  setsBox.addEventListener("click", (e) => {
    const b = e.target.closest("[data-set-pack]");
    if (!b) return;
    verbId = null; pack = byPack.get(b.dataset.setPack); part = Number(b.dataset.setPart);
    start(); toExercise();
  });

  // "3/10" per set: verbs with all forms answered right twice in a row (createVerlauf's "sicher").
  function refresh() {
    if (!all.length) return;
    const key = `${tense}:${level}`;
    if (key !== setsDrawn) { drawSets(); setsDrawn = key; }
    setRows.forEach((s, btn) => {
      btn.querySelector("[data-pack-state]").textContent = `${verbStats(s.verbs).sicher}/${s.verbs.length}`;
      btn.classList.toggle("active", !verbId && pack.id === s.pack.id && part === s.part);
    });
    mixedSwitch.setAttribute("aria-checked", String(!verbId && isMixed()));
    const cur = verbStats(verbsNow());
    dispatchEvent(new CustomEvent("da:topic-scope", { detail: { done: cur.sicher, total: cur.total } }));
    paintLevelLine();
    const best = getBest(boardOf());
    const bestEl = document.querySelector("[data-sprint-best]");
    if (bestEl) bestEl.textContent = best ? uiT("conj.sprint.best", "Your best: {n}", { n: best }) : "";
  }

  // Progress reads as a percentage; the words behind it come up on hover over the number.
  // Rounded down, so 100 % always means every verb is secure.
  const pctOf = (s) => (s.total ? Math.floor((s.sicher / s.total) * 100) : 0);
  const sureWords = (s) => uiT("ap.sure", "{n} of {total} secure", { n: s.sicher, total: s.total });

  function paintLevelLine() {
    document.querySelectorAll(".ap-nvb [data-snav-prog]").forEach((el) => {
      const s = verbStats(levelVerbs(level));
      el.hidden = !s.gesehen;
      if (!s.gesehen) return;
      const txt = el.querySelector("[data-snav-prog-txt]");
      txt.classList.add("kj-pct", "kj-pct--below");
      txt.innerHTML = `${pctOf(s)} %<span class="kj-pct-tip"></span>`;
      txt.lastElementChild.textContent = sureWords(s);
      el.querySelector("[data-snav-prog-bar]").style.width = `${pctOf(s)}%`;
    });
    if (!document.getElementById("ap-pane-fortschritt")?.hidden) paintOverview();
  }

  function paintOverview() {
    const box = document.querySelector(".ap-nvb [data-snav-overview]");
    if (!box || !all.length) return;
    const rows = LEVELS.map((lv) => ({ lv, s: verbStats(levelVerbs(lv)) }));
    if (!rows.some((r) => r.s.gesehen)) {
      box.innerHTML = `<p class="snav-empty"></p>`;
      box.firstElementChild.textContent = uiT("conj.prog.empty", "Nothing practised yet. Once you answer, this shows how many verbs you know securely at each level.");
      return;
    }
    box.innerHTML = rows.map(({ lv, s }) => `
      <button type="button" class="snav-lvl" data-snav-lvl="${lv}" aria-label="${lv}: ${esc(sureWords(s))}">
        <span class="snav-lvl-name">${lv}</span>
        <span class="snav-prog-bar"><span style="width:${pctOf(s)}%"></span></span>
        <span class="snav-lvl-n kj-pct">${pctOf(s)} %<span class="kj-pct-tip">${esc(sureWords(s))}</span></span>
      </button>`).join("");
    box.querySelectorAll("[data-snav-lvl]").forEach((b) => b.addEventListener("click", () => {
      level = b.dataset.snavLvl; verbId = null; pack = MIXED; part = 1; showPane("pakete"); start();
    }));
  }

  const railBtns = [...document.querySelectorAll(".ap-nvb [data-rail]")];
  const panes = [...document.querySelectorAll(".ap-nvb [data-pane]")];
  function showPane(key) {
    panes.forEach((p) => { p.hidden = p.dataset.pane !== key; });
    railBtns.forEach((b) => {
      const on = b.dataset.rail === key;
      b.classList.toggle("active", on);
      b.setAttribute("aria-selected", String(on));
    });
  }

  const compact = matchMedia("(max-width: 1000px)");
  let ruleCol = null;
  const toExercise = () => { if (compact.matches) ruleCol?.apply(true, false); };

  function setMode(m) {
    mode = m;
    document.querySelectorAll(".kj-mode-row .akk-mode-btn").forEach((b) => {
      const on = b.dataset.mode === m;
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", String(on));
    });
    page.dataset.mode = m;
  }

  railBtns.forEach((b) => b.addEventListener("click", () => {
    const key = b.dataset.rail;
    if (key === "regel") return openRegel();
    if (fold?.press(b)) return;
    showPane(key);
    if (key === "fortschritt") return paintOverview();
    if (key === "sprint" || key === "pakete") return refresh();
  }));
  // The level shows its own verbs. The sheet stays open on phones: picking a level is usually
  // followed by picking a set.
  document.querySelectorAll(".kj-level").forEach((b) => b.addEventListener("click", () => {
    if (b.dataset.level === level && !verbId) return;
    level = b.dataset.level; verbId = null; part = 1;
    paintLevel();
    if (all.length) start();
  }));

  // The speaker: mutes the read-out after a right answer. Focus goes back to the answer box, so
  // muting does not interrupt the typing.
  const soundBtn = document.querySelector("[data-kj-sound]");
  const paintSound = () => {
    const on = isSoundOn();
    const label = on ? uiT("sprint.sound.off", "Sound off") : uiT("sprint.sound.on", "Sound on");
    soundBtn.setAttribute("aria-pressed", String(on));
    soundBtn.setAttribute("aria-label", label);
    soundBtn.title = label;
  };
  paintSound();
  onUiText(paintSound);
  soundBtn.addEventListener("click", () => {
    setSoundOn(!isSoundOn());
    paintSound();
    document.querySelector(".kj-input")?.focus({ preventScroll: true });
  });

  // "All mixed": on = this level's verbs shuffled. Off = back to the set you had, or the level's
  // first one. Works in Practise and in Sprint alike, so the mode stays as it is.
  mixedSwitch.addEventListener("click", () => {
    if (!all.length) return;
    if (verbId || !isMixed()) {
      if (!verbId) lastSet = { packId: pack.id, part };
      verbId = null; pack = MIXED; part = 1;
    } else {
      const groups = groupsNow();
      const back = groups.find((g) => g.pack.id === lastSet?.packId) ?? groups[0];
      if (!back) return;
      pack = back.pack;
      part = back.pack.id === lastSet?.packId ? lastSet.part : 1;
    }
    start();
  });
  document.querySelectorAll(".kj-tense[data-tense]").forEach((b) => b.addEventListener("click", () => {
    const id = b.dataset.tense;
    if (id === tense) return;
    switchTense(id);
    if (all.length) start();
  }));
  document.querySelector("[data-sprint-go]")?.addEventListener("click", () => { setMode("sprint"); start(); toExercise(); });
  document.querySelectorAll(".kj-mode-row .akk-mode-btn").forEach((b) => b.addEventListener("click", () => {
    if (b.dataset.mode === mode) return;
    setMode(b.dataset.mode);
    if (all.length) start();
  }));

  const regel = document.getElementById("ap-regel");
  // The Rule drawer has its own tense switch: reading another tense's rule does not change the exercise.
  function showRule(id) {
    document.querySelectorAll("[data-rule-tense]").forEach((r) => { r.hidden = r.dataset.ruleTense !== id; });
    document.querySelectorAll("[data-rule-tab]").forEach((b) => {
      const on = b.dataset.ruleTab === id;
      b.classList.toggle("is-on", on);
      b.setAttribute("aria-pressed", String(on));
    });
  }
  document.querySelectorAll("[data-rule-tab]").forEach((b) => b.addEventListener("click", () => showRule(b.dataset.ruleTab)));
  const regelBtn = document.querySelector("[data-regel-open]");
  function openRegel() {
    showRule(tense);
    document.body.classList.add("ap-regel-open");
    regel.removeAttribute("inert");
    regel.setAttribute("aria-hidden", "false");
    regel.querySelector("[data-regel-close]")?.focus({ preventScroll: true });
  }
  function closeRegel() {
    document.body.classList.remove("ap-regel-open");
    regel.setAttribute("inert", "");
    regel.setAttribute("aria-hidden", "true");
    regelBtn?.focus({ preventScroll: true });
  }
  regelBtn?.addEventListener("click", openRegel);
  document.querySelectorAll("[data-regel-close]").forEach((b) => b.addEventListener("click", closeRegel));
  mountSwipeClose(regel, { isOpen: () => document.body.classList.contains("ap-regel-open"), onClose: closeRegel });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && document.body.classList.contains("ap-regel-open")) closeRegel(); });

  const fold = mountSideNavFold(document.querySelector(".ap-nvb"), { page });

  onUiText(() => {
    paintLevel();
    paintNow();
    if (setsDrawn) { setsDrawn = ""; refresh(); }
  });

  setMode(mode);
  switchTense(tense, { keepPack: true, scroll: false });
  loadVerbs(verbsUrl, engine).then((verbs) => {
    all = verbs;
    if (verbId) {
      const v = all.find((x) => x.id === verbId);
      if (v) {
        level = LEVELS.includes(v.level) ? v.level : level;
        // A verb without this tense (know has no continuous): its first tense that it has.
        if (!engine.formsOf(v, tense)) switchTense(TENSE_IDS.find((id) => engine.formsOf(v, id)) ?? FIRST, { keepPack: true, scroll: false });
      } else verbId = null;
    }
    showPane(mode === "sprint" ? "sprint" : "pakete");
    start();
  }).catch(() => {
    root.innerHTML = `<p class="kj-empty"></p>`;
    root.firstElementChild.textContent = uiT("conj.loadError", "The verbs could not be loaded. Reload the page.");
  });

  const regelBeat = {
    get title() { return uiT("intro.regel.title", "The rule, when you need it"); },
    get text() { return uiT("conj.intro.regel", "“Rule” opens the rule for the chosen tense — your exercise stays where it is."); },
    target: () => regelBtn,
    point: () => regelBtn,
  };
  ruleCol = mountRuleColumn(page, {
    defaultHidden: ({ wide }) => !wide,
    seenKey: "da-conj-trainer-rule-peek",
    sheet: true,
    coach: [["conj.intro.title", "conj.intro.text"]],
    coachCompact: [["conj.intro.compactTitle", "conj.intro.compactText"]],
    beats: [regelBeat],
    beatsCompact: [regelBeat],
  });
}
