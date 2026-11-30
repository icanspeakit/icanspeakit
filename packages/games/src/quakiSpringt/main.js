// Quaki springt: wires the game page (the course's Quaki Jumps page) to the run. Screens, HUD, the
// question bar, the controls (← → walk and steer in the air, jump: the longer held, the higher,
// X: the tongue), the fixed 120 Hz loop, the sounds and the music. All UI strings are in TXT.
// Physics v2, birds, tongue and music: port of deutschacademy 7bc3c737, f674f30d, eb6bb0ef, 9f328374.

import course from "virtual:icanspeak/course";
import games from "virtual:icanspeak/app/course/games.js";
import turm from "virtual:icanspeak/app/data/quakiSpringt/turm.json";
import fragen from "virtual:icanspeak/app/data/quakiSpringt/fragen.json";
import { P, buildWorld } from "./physics.js";
import { createRun, fmtTime, LEVEL_IDS } from "./game.js";
import { createRenderer } from "./renderer.js";
import { qsfx } from "./sound.js";
import { createMusic } from "./music.js";
import { unlock, setMuted, isMuted } from "../artikelSprint/sound.js";
import { newSeed } from "../artikelSprint/rng.js";
import { gameMuted, setGameMuted, reducedMotion, GAME_MUTE_EVENT } from "../spieleEinstellungen.js";
import { spielMelden } from "../spielMelden.js";

// The language of the missed-questions list (src/course/games.js features.quakiLangEn: "en", as the copies had it; else the course locale).
const MISSED_LANG = games.features.quakiLangEn ? "en" : course.locale;

export const TXT = {
  title: "Quaki Jumps",
  lead: "Walk, jump, steer: Quaki climbs the language tower, from A1 to C1. The lily pads carry answers – the wrong one sinks.",
  sanft: "Gentle mode",
  sanftHint: "A flag on each level catches you.",
  wut: "Rage mode",
  wutHint: "No flags. One fall can take you right back to the bottom.",
  how: "How to play",
  how1: "<b>Walk:</b> ← / → (or A / D). You steer in the air with them too.",
  how2: "<b>Jump:</b> space bar or ↑. A short tap = a small hop, hold it = a high jump.",
  how3: "<b>On a phone:</b> ◀ ▶ at the bottom left to walk, the right half to jump – with two thumbs at once. Slopes make you slide.",
  how4: "Before each gap there is a <b>sign</b> with a question. Jump onto the lily pad with the right answer.",
  how5: "<b>Tongue:</b> X (or J, Shift), on a phone the field next to ▲. Catch the flies – every fifth one gives you a soap bubble. From A2 on, birds fly in from the side (red <b>!</b>) and push you away: jump over them, bounce on them or shoo them off with your tongue.",
  how6: "<b>Collect:</b> pretzels are all over the tower, some of them well hidden. The feather makes your next jump huge, the soap bubble stops one bird.",
  level: "Level",
  height: "Height",
  falls: "Falls",
  record: "Longest fall",
  time: "Time",
  pause: "Pause",
  resume: "Continue",
  quit: "Give up",
  restart: "Start again",
  sound: "Sound",
  soundOff: "Sound off",
  pauseBtn: "Pause (P)",
  quaak: "QUAAACK!",
  right: "Right!",
  wrongSanft: "Sorry, that's wrong. The answer is: {a}",
  wrongWut: "Splash!",
  caught: "The flag catches you.",
  flag: "Flag {lv} – from now on you land here.",
  levelUp: "Level {lv}: {ort}",
  winTitle: "You made it!",
  overTitle: "Run over",
  overStats: { time: "Time", falls: "Falls", longest: "Longest fall", answers: "Questions right", height: "Highest point", brezeln: "Pretzels", fliegen: "Flies caught" },
  missed: "Look again",
  again: "Play again",
  toStart: "Back to start",
  touchL: "left",
  touchU: "jump",
  touchR: "right",
  touchT: "tongue",
  brezeln: "Pretzels",
  fliegen: "Flies",
  blase: "Soap bubble!",
  blasePop: "The bubble popped – nothing happened.",
  feder: "Feather: your next jump will be huge!",
  schubs: "Ouch!",
  canvas: "Game area: the language tower, Quaki jumps from platform to platform",
  questionFor: "Question",
  ruleLabel: "Rule",
};

const TONGUE_KEYS = new Set(["KeyX", "KeyJ", "KeyK", "ShiftLeft", "ShiftRight"]);
const fill = (s, vars = {}) => s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");
const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);

export function mountQuakiSpringt(root) {
  const $ = (sel) => root.querySelector(sel);
  const $$ = (sel) => [...root.querySelectorAll(sel)];
  const stage = $("[data-stage]");
  const canvas = $("[data-canvas]");
  const world = buildWorld(turm);
  const renderer = createRenderer(canvas, { reduced: reducedMotion });
  const params = new URLSearchParams(location.search);
  const showGrid = import.meta.env.DEV && params.has("raster");

  let phase = "start";
  let run = null;
  let mode = "sanft";
  let acc = 0;
  let last = performance.now();
  let toastTimer = 0;
  let fallBanner = null; // { from } while a long fall is shown
  const keys = { space: false, left: false, right: false, tongue: false };
  const pointers = new Map(); // pointerId → "l" | "r" | "t" | "j" (touch: several thumbs at once)
  let lastLevel = 0;
  const music = createMusic();
  const BREZELN = world.items.filter((it) => it.kind === "brezel").length;

  // Idle run behind the start card.
  run = createRun({ world, fragen, seed: 1, mode: "sanft" });

  spielMelden(root, "quaki-springt", () => {
    const q = run?.question();
    return {
      modus: mode,
      stufe: LEVEL_IDS[run?.level() ?? 0],
      hoehe_m: run ? Math.round(run.height()) : 0,
      frage: q ? { text: q.q.q, antworten: q.slots, richtig: q.q.a[0], id: q.q.id } : null,
      verpasst: run?.missed.slice(0, 10) ?? null,
    };
  });

  function setPhase(p) {
    phase = p;
    root.dataset.phase = p;
    for (const el of $$("[data-screen]")) el.hidden = el.dataset.screen !== p;
    $("[data-hud]").hidden = p === "start";
    $("[data-touch]").hidden = p !== "play";
    if (p !== "play") qsfx.chargeStop();
    if (p === "play") music.play(run.level());
    else music.stop();
  }

  function start(m) {
    unlock();
    mode = m;
    run = createRun({ world, fragen, seed: newSeed(), mode });
    lastLevel = 0;
    renderer.reset();
    acc = 0;
    last = performance.now();
    fallBanner = null;
    $("[data-fall]").hidden = true;
    paintHud(true);
    setPhase("play");
    stage.scrollIntoView?.({ block: "nearest", behavior: reducedMotion() ? "auto" : "smooth" });
    stage.focus({ preventScroll: true });
  }

  function pause() {
    if (phase === "play") setPhase("pause");
  }
  function resume() {
    if (phase !== "pause") return;
    last = performance.now();
    acc = 0;
    setPhase("play");
    stage.focus({ preventScroll: true });
  }

  // ---- input -----------------------------------------------------------------------
  function bits() {
    const roles = new Set(pointers.values());
    const held = keys.space || roles.has("j");
    const left = keys.left || roles.has("l");
    const right = keys.right || roles.has("r");
    const tongue = keys.tongue || roles.has("t");
    const dir = left && !right ? -1 : right && !left ? 1 : 0;
    return (held ? 1 : 0) | (dir < 0 ? 2 : dir > 0 ? 4 : 0) | (tongue ? 8 : 0);
  }
  const syncInput = () => { if (phase === "play") run.input(bits()); };

  window.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (phase !== "play" && phase !== "pause") return;
    if ((e.code === "KeyP" || e.code === "Escape") && !e.repeat) {
      e.preventDefault();
      return phase === "play" ? pause() : resume();
    }
    if (phase !== "play") return;
    if (e.target instanceof HTMLElement && e.target.closest("button, a, input, textarea, select") && e.code === "Space") return;
    if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") keys.space = true;
    else if (e.code === "ArrowLeft" || e.code === "KeyA") keys.left = true;
    else if (e.code === "ArrowRight" || e.code === "KeyD") keys.right = true;
    else if (TONGUE_KEYS.has(e.code)) keys.tongue = true;
    else return;
    e.preventDefault();
    syncInput();
  });
  window.addEventListener("keyup", (e) => {
    if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") keys.space = false;
    else if (e.code === "ArrowLeft" || e.code === "KeyA") keys.left = false;
    else if (e.code === "ArrowRight" || e.code === "KeyD") keys.right = false;
    else if (TONGUE_KEYS.has(e.code)) keys.tongue = false;
    else return;
    syncInput();
  });
  // Pointer (mouse and touch), like a gamepad on the glass: the left quarter walks left, the
  // second quarter right, then the tongue, and the rest jumps. Several fingers at once (walk +
  // jump); a thumb that slides from ◀ to ▶ turns him round.
  const roleOf = (clientX) => {
    const r = stage.getBoundingClientRect();
    const f = (clientX - r.left) / r.width;
    return f < 0.25 ? "l" : f < 0.5 ? "r" : f < 0.7 ? "t" : "j";
  };
  stage.addEventListener("pointerdown", (e) => {
    if (phase !== "play") return;
    if (e.target instanceof HTMLElement && e.target.closest("button, a")) return;
    unlock();
    pointers.set(e.pointerId, roleOf(e.clientX));
    try { stage.setPointerCapture(e.pointerId); } catch {}
    e.preventDefault();
    syncInput();
    paintTouch();
  });
  stage.addEventListener("pointermove", (e) => {
    const was = pointers.get(e.pointerId);
    if (!was || was === "j" || was === "t") return; // a jumping (or licking) thumb stays one
    const r = roleOf(e.clientX);
    if (r !== "j" && r !== "t" && r !== was) { pointers.set(e.pointerId, r); syncInput(); paintTouch(); }
  });
  const up = (e) => {
    if (!pointers.delete(e.pointerId)) return;
    syncInput();
    paintTouch();
  };
  stage.addEventListener("pointerup", up);
  stage.addEventListener("pointercancel", up);
  stage.addEventListener("contextmenu", (e) => e.preventDefault());
  window.addEventListener("blur", () => { keys.space = keys.left = keys.right = keys.tongue = false; pointers.clear(); syncInput(); });

  function paintTouch() {
    const roles = new Set(pointers.values());
    for (const z of $$("[data-zone]")) z.classList.toggle("is-on", roles.has(z.dataset.zone));
  }

  // ---- HUD, question bar, toasts -------------------------------------------------
  let hudAt = 0;
  let lastQ = null;
  function paintHud(force = false) {
    const now = performance.now();
    if (!force && now - hudAt < 90) return;
    hudAt = now;
    const s = run.s;
    $("[data-lv]").textContent = LEVEL_IDS[run.level()];
    $("[data-h]").textContent = `${Math.max(0, run.height()).toFixed(0)} m`;
    $("[data-falls]").textContent = s.sturze;
    $("[data-rec]").textContent = `${Math.round(s.rekord / P.METER)} m`;
    $("[data-time]").textContent = fmtTime(run.seconds());
    $("[data-brezeln]").textContent = s.brezeln;
    $("[data-fliegen]").textContent = s.fliegen;
    $("[data-time-wrap]").hidden = mode === "sanft";
  }

  function paintQuestion() {
    const q = run.question();
    const key = q ? `${q.room}:${q.state?.revealed ? 1 : 0}` : "";
    if (key === lastQ) return;
    lastQ = key;
    const bar = $("[data-q]");
    if (!q || phase === "start") { bar.hidden = true; return; }
    bar.hidden = false;
    const reveal = q.state?.revealed;
    $("[data-q-text]").innerHTML = esc(q.q.q).replace("___", reveal ? `<b class="qs-fill">${esc(q.q.a[0])}</b>` : '<span class="qs-gap">___</span>');
    const rule = $("[data-q-rule]");
    rule.hidden = !reveal;
    rule.textContent = reveal ? q.q.r : "";
  }

  function toast(text, kind = "info", ms = 1800) {
    const el = $("[data-toast]");
    el.textContent = text;
    el.className = `qs-toast is-${kind}`;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (el.hidden = true), ms);
  }

  // ---- events from the run ------------------------------------------------------------
  const feet = () => ({ x: run.s.x + P.W / 2, y: run.s.y + P.H });

  function onEvents(evs) {
    for (const e of evs) {
      switch (e.type) {
        case "jump": qsfx.jump(e.c); renderer.fx("jump", feet()); break;
        case "bonk": qsfx.bonk(); break;
        case "land":
          qsfx.land(e.drop);
          renderer.fx("land", { ...feet(), drop: e.drop });
          if (fallBanner) endFall(e.drop);
          break;
        case "sturz":
          if (e.drop >= P.QUAAK_AT) run.splatUntil = run.s.tick + 50;
          break;
        case "quaak":
          qsfx.quaak();
          fallBanner = { from: run.s.apexY };
          $("[data-fall]").hidden = false;
          $("[data-fall]").classList.remove("is-done");
          break;
        case "pad":
          if (!e.answer) break;
          if (e.ok && run.answers.get(e.room)?.first && run.answers.get(e.room).wrong === 0 && !run.answers.get(e.room).cheered) {
            run.answers.get(e.room).cheered = true;
            qsfx.right();
            toast(TXT.right, "ok");
          } else if (!e.ok) {
            qsfx.wrong();
            toast(mode === "sanft" ? fill(TXT.wrongSanft, { a: e.answer.right }) : TXT.wrongWut, "bad", 2600);
          }
          break;
        case "sink": {
          qsfx.blubb();
          const pd = world.pads[e.pad];
          renderer.fx("sink", { x: ((pd.c0 + pd.c1 + 1) * P.TILE) / 2, y: pd.y });
          break;
        }
        case "flag":
          if (mode === "sanft" && e.level > 0) { qsfx.flag(); toast(fill(TXT.flag, { lv: LEVEL_IDS[e.level] }), "ok"); }
          break;
        case "catch": toast(TXT.caught, "info"); break;
        case "tongue": qsfx.tongue(); break;
        case "eat":
          qsfx.eat();
          renderer.fx("sparkle", e);
          renderer.fx("text", { x: e.x, y: e.y - 8, text: "+1" });
          break;
        case "bubble": qsfx.bubble(); toast(TXT.blase, "ok"); break;
        case "item":
          if (e.kind === "brezel") { qsfx.brezel(); renderer.fx("text", { x: e.x, y: e.y - 8, text: "+1" }); }
          else if (e.kind === "feder") { qsfx.feder(); toast(TXT.feder, "ok"); }
          else { qsfx.bubble(); toast(TXT.blase, "ok"); }
          renderer.fx("sparkle", e);
          break;
        case "super": qsfx.superJump(); break;
        case "birdWarn": qsfx.birdWarn(); break;
        case "birdBonk": qsfx.birdBonk(); renderer.fx("feathers", e); break;
        case "kick": qsfx.kick(); renderer.fx("feathers", feet()); renderer.fx("text", { x: feet().x, y: run.s.y - 6, text: TXT.schubs }); break;
        case "pop": qsfx.pop(); renderer.fx("pop", feet()); toast(TXT.blasePop, "info"); break;
        case "crumble": if (e.fall) qsfx.crumble(); break;
        case "win": finish(true); break;
      }
    }
  }

  function endFall(drop) {
    const el = $("[data-fall]");
    $("[data-fall-m]").textContent = `${Math.round(drop / P.METER)} m`;
    el.classList.add("is-done");
    fallBanner = null;
    setTimeout(() => { if (!fallBanner) el.hidden = true; }, 1400);
  }

  function finish(won) {
    if (phase !== "play" && phase !== "pause") return;
    qsfx.chargeStop();
    if (won) qsfx.win();
    const s = run.s;
    $("[data-o-title]").textContent = won ? TXT.winTitle : TXT.overTitle;
    $("[data-o-time]").textContent = fmtTime(run.seconds());
    $("[data-o-falls]").textContent = s.sturze;
    $("[data-o-longest]").textContent = `${Math.round(s.rekord / P.METER)} m`;
    $("[data-o-answers]").textContent = `${run.richtig} / ${run.richtig + run.falsch}`;
    $("[data-o-height]").textContent = `${Math.round(s.maxHeight / P.METER)} m · ${LEVEL_IDS[run.levelReached]}`;
    $("[data-o-brezeln]").textContent = `${s.brezeln} / ${BREZELN}`;
    $("[data-o-fliegen]").textContent = s.fliegen;
    const list = $("[data-o-missed]");
    list.innerHTML = run.missed.map((m) => `<li><span lang="${MISSED_LANG}">${esc(m.q).replace("___", `<b>${esc(m.right)}</b>`)}</span><br><small>${esc(TXT.ruleLabel)}: ${esc(m.rule)} · <s>${esc(m.picked)}</s></small></li>`).join("");
    $("[data-o-missed-wrap]").hidden = !run.missed.length;
    setTimeout(() => setPhase("over"), won ? 900 : 0);
  }

  // ---- buttons --------------------------------------------------------------------
  $("[data-start-sanft]").addEventListener("click", () => start("sanft"));
  $("[data-start-wut]").addEventListener("click", () => start("wut"));
  $("[data-pause]").addEventListener("click", pause);
  $("[data-resume]").addEventListener("click", resume);
  $("[data-restart]").addEventListener("click", () => start(mode));
  $("[data-quit]").addEventListener("click", () => finish(false));
  $("[data-again]").addEventListener("click", () => start(mode));
  $("[data-tostart]").addEventListener("click", () => setPhase("start"));

  const syncMute = () => {
    for (const b of $$("[data-mute]")) {
      b.setAttribute("aria-pressed", String(isMuted()));
      b.classList.toggle("is-muted", isMuted());
    }
  };
  setMuted(gameMuted(false));
  syncMute();
  for (const b of $$("[data-mute]")) b.addEventListener("click", () => { setGameMuted(!isMuted()); unlock(); });
  addEventListener(GAME_MUTE_EVENT, (e) => { setMuted(e.detail.muted); syncMute(); music.syncMute(); if (e.detail.muted) qsfx.chargeStop(); });
  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });

  // Checks in dev (tests/quaki-springt/browser.mjs): window.__qs.
  if (import.meta.env.DEV) window.__qs = { get run() { return run; }, world, P, fragen, createRun, start, finish, get phase() { return phase; } };

  // ---- loop -------------------------------------------------------------------------
  const ro = new ResizeObserver(() => renderer.resize());
  ro.observe(canvas);
  renderer.resize();

  function frame(now) {
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.25) dt = 0.25;
    if (phase === "play" && !run.s.won) {
      acc += dt;
      let n = 0;
      while (acc >= P.DT && n < 40) {
        onEvents(run.step());
        acc -= P.DT;
        n++;
        if (phase !== "play") break;
      }
      const lv = run.level();
      if (lv > lastLevel) {
        lastLevel = lv;
        toast(fill(TXT.levelUp, { lv: LEVEL_IDS[lv], ort: turm.levels[lv].ort }), "ok", 2400);
        music.level(lv);
      }
      if (fallBanner) $("[data-fall-m]").textContent = `${Math.round((run.s.y - fallBanner.from) / P.METER)} m`;
      paintHud();
      paintQuestion();
    }
    renderer.render(world, run, { time: now / 1000, dt, grid: showGrid });
    requestAnimationFrame(frame);
  }
  setPhase("start");
  requestAnimationFrame(frame);
}
