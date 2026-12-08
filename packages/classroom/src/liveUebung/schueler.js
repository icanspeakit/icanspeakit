// Live üben, the phone's side: a topic page opened with ?live=PIN (the teacher's QR code).
// Asks for a name once, then works like the page always does – and after every checked
// answer sends this phone's summary to the teacher's board. A slim bar at the foot says
// that it is live, under which name, and how far along. See protocol.js.
//
// When the teacher opens "Live üben" on another topic, the phone follows at once if nothing
// has been answered here yet; otherwise the bar offers the way over.
import { getLang, loadDict } from "virtual:icanspeak/app/lib/i18n.js";
import { createBrowserSupabase } from "virtual:icanspeak/app/lib/supabase/browser.js";
import { onUiText, t } from "virtual:icanspeak/app/lib/uiText.js";
import { setWaiting } from "@icanspeak/ui/notReady.js";
import { topicPath } from "virtual:icanspeak/app/lib/routes.js";
import { withBase } from "virtual:icanspeak/app/lib/paths.js";
import { animalName } from "virtual:icanspeak/app/lib/liveQuiz/names.js";
import { channelName, cleanName, clock, makeId, openOf, PIN_RE, pickOf, summarize, testOf, totalOf, wrongOf } from "./protocol.js";
import "@icanspeak/ui/styles/live-uebung.css";

const NAME_KEY = "da-lu-name";
const ID_KEY = "da-lu-id";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const get = (k, store = localStorage) => { try { return store.getItem(k); } catch { return null; } };
const put = (k, v, store = localStorage) => { try { store.setItem(k, v); } catch {} };
const topicHref = (topic, pin) => `${withBase(topicPath(topic))}?live=${pin}`;

/** The PIN of this page's address, or null. */
export function livePin() {
  const pin = new URLSearchParams(location.search).get("live");
  return PIN_RE.test(pin ?? "") ? pin : null;
}

export function joinLiveUebung(data, topic, pin) {
  const exercises = data.exercises ?? [];
  // The exercises the teacher picked (null = all); the others are hidden on this phone.
  let pick = null;
  const picked = (i) => !pick || pick.includes(Number(i));
  let pickSeen = null; // the exercises this phone showed before the last change
  function applyPick(raw) {
    pick = pickOf(raw, exercises.length);
    exercises.forEach((_, i) => {
      const card = document.getElementById(`uebung-${i + 1}`);
      if (card) card.hidden = !picked(i);
    });
    const now = exercises.map((_, i) => i).filter(picked);
    const added = pickSeen ? now.filter((i) => !pickSeen.includes(i)) : [];
    pickSeen = now;
    if (added.length) newExercises(added);
  }
  // The teacher added an exercise during the round: say so on the phone, and a phone that had
  // handed in is open again (outside a test), so the new one counts and the ✓ comes back with the
  // next hand-in. A test that was handed in stays handed in.
  let neuBox = null;
  function newExercises(added) {
    if (test.on && handedIn) return;
    if (handedIn) {
      handedIn = false;
      try { sessionStorage.removeItem(AB_KEY); } catch {}
      setTimeout(sendNow, 300);
    }
    neuBox?.remove();
    const first = added[0];
    const title = exercises[first]?.title ?? t("lu.t.exN", "Exercise {n}", { n: first + 1 });
    neuBox = document.createElement("div");
    neuBox.className = "lu-neu";
    neuBox.setAttribute("role", "status");
    neuBox.innerHTML = `<span>${added.length > 1 ? t("lu.s.neuN", "{n} new exercises added", { n: added.length }) : t("lu.s.neu", "New exercise added: {title}", { title: esc(title) })}</span>
      <button type="button" class="lu-btn lu-btn--main">${t("lu.s.neuGo", "Go to the exercise")}</button>`;
    const box = neuBox;
    box.querySelector("button").addEventListener("click", () => {
      document.getElementById(`uebung-${first + 1}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
      box.remove();
    });
    document.body.append(box);
    setTimeout(() => box.remove(), 12000);
  }
  // 🧪 ?sim (simBot.js): this tab is a simulated learner. Its id and name live in this tab only,
  // so several tabs of one browser are several learners; the name is an animal name, no sheet.
  const sim = new URLSearchParams(location.search).has("sim");
  const who = sim ? sessionStorage : localStorage;
  let id = get(ID_KEY, who);
  if (!id) { id = makeId(); put(ID_KEY, id, who); }
  let name = cleanName(get(NAME_KEY, who));
  if (sim && !name) { name = cleanName(animalName("")); put(NAME_KEY, name, who); }
  // This page's answers survive a reload of the tab: the teacher's row should not reset.
  const ANS_KEY = `lu:${pin}:${topic}`;
  let answers = {};
  try { answers = JSON.parse(sessionStorage.getItem(ANS_KEY) ?? "{}") ?? {}; } catch {}
  // The items wrong right now, with what was typed: for the teacher's results.
  const WRONG_KEY = `${ANS_KEY}:f`;
  let wrong = {};
  try { wrong = JSON.parse(sessionStorage.getItem(WRONG_KEY) ?? "{}") ?? {}; } catch {}
  // "Check everything and hand in" pressed on this page: the teacher's board shows a ✓.
  const AB_KEY = `${ANS_KEY}:ab`;
  let handedIn = get(AB_KEY, sessionStorage) === "1";
  const totals = exercises.map(totalOf);

  // ── Test mode (protocol.js): set by the teacher, read from presence and "hallo". ──
  // While on: before the start the exercises are hidden; then the first check of an item is
  // final, no right/wrong shows (CSS: body.lu-test), no "Try again"/"Reset"; at 0:00 or after
  // handing in everything is locked (body.lu-test-zu). At the end, with `show`, the colours come
  // back (the exercises have them all along, only hidden).
  let test = { on: false };
  let revealed = false;
  let finishing = false; // checkAll() at the end: its own clicks and answers still count
  const finish = () => { finishing = true; try { checkAll(); } finally { finishing = false; } };
  const timeUp = () => !!(test.on && test.endsAt && Date.now() >= test.endsAt);
  const locked = () => test.on && (handedIn || timeUp() || state === "ende");
  const waitCard = document.createElement("section");
  waitCard.className = "lu-test-warte";
  function drawWait() {
    waitCard.innerHTML = `<span class="lu-test-warte-i" aria-hidden="true">⏱</span><b>${t("lu.x.waitH", "Starting soon")}</b>
    <p>${t("lu.x.waitP", "Your teacher is about to start a short test. Then each answer counts the first time you press “Check” and can't be changed afterwards. You'll see whether it was right at the end.")}</p>`;
    // The quiet note that replaces the verdict on a checked exercise (CSS content).
    document.body.style.setProperty("--lu-saved", JSON.stringify(t("lu.x.saved", "✓ Saved – can't be changed")));
  }
  drawWait();
  document.querySelector(".vp-ex-grid")?.before(waitCard);
  let testTick = 0;
  function applyTest(raw) {
    const next = testOf(raw);
    if (state === "ende") return;
    test = next;
    const b = document.body.classList;
    b.toggle("lu-test", test.on && !revealed);
    b.toggle("lu-test-wait", test.on && !test.endsAt);
    b.toggle("lu-test-zu", locked());
    clearInterval(testTick);
    if (test.on && test.endsAt) testTick = setInterval(onTick, 500);
    drawBar();
    drawCheck();
  }
  function onTick() {
    const el = bar.querySelector("[data-lu-clock]");
    const ms = test.endsAt - Date.now();
    if (el) { el.textContent = clock(ms); el.classList.toggle("is-last", ms < 60000); }
    if (ms < 120000 && !wasUrgent) drawCheck();
    if (ms <= 0) {
      clearInterval(testTick);
      // Time is up: whatever is chosen but not checked is checked now and handed in.
      if (!handedIn) { finish(); handedIn = true; put(AB_KEY, "1", sessionStorage); setTimeout(sendNow, 300); }
      document.body.classList.add("lu-test-zu");
      drawBar();
      drawCheck();
    }
  }
  // In the test: no "Try again", "Reset", "Show the answer"; once locked, no taps at all.
  document.addEventListener("click", (e) => {
    if (!test.on || finishing) return;
    if (!e.target.closest?.("[data-ex-index]")) return;
    if (locked() || e.target.closest(".vp-link-btn, [data-reset], [data-show]")) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }, true);
  document.addEventListener("keydown", (e) => {
    if (locked() && e.target.closest?.("[data-ex-index]") && e.key !== "Tab") { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);

  const bar = document.createElement("div");
  bar.className = "lu-bar";
  bar.setAttribute("role", "status");
  document.body.append(bar);
  document.body.classList.add("lu-mit-bar");
  // Scrolled to from code, nothing lands behind the bar.
  document.documentElement.style.scrollPaddingBottom = "72px";
  let state = "warten"; // warten | live | ende

  // The exercise's own "Check" sits at its end, so behind this bar or further down a long
  // exercise: phones answered everything and never saw it. With answers waiting and that button
  // off screen, the bar offers it too. It presses the real one, so nothing here judges anything.
  const checkBtn = document.createElement("button");
  checkBtn.type = "button";
  checkBtn.className = "lu-btn lu-btn--main lu-bar-check";
  checkBtn.hidden = true;
  let checkTarget = null;
  let barHandsIn = false;
  const hasAnswers = (scope) =>
    !!scope.querySelector(".is-chosen, .vp-chip-chosen") || [...scope.querySelectorAll("input, textarea")].some((i) => i.value.trim());
  function waitingCheck() {
    const mid = innerHeight / 2;
    const card = exercises.map((_, i) => document.getElementById(`uebung-${i + 1}`)).find((c) => {
      if (!c || c.hidden) return false;
      const r = c.getBoundingClientRect();
      return r.top <= mid && r.bottom >= mid;
    });
    if (!card) return null;
    const dist = (b) => Math.abs(b.getBoundingClientRect().top - mid);
    return activeChecks(card).sort((a, b) => dist(a) - dist(b))[0] ?? null;
  }
  // The buttons of one exercise that would judge something now. A sentence builder has one per
  // sentence; everything else one per exercise.
  function activeChecks(card) {
    return [...card.querySelectorAll(".vp-btn-check")]
      .filter((b) => !b.disabled && b.getAttribute("aria-disabled") !== "true" && b.offsetParent)
      .filter((b) => hasAnswers(b.closest(".vp-build-item") ?? card));
  }
  const shownCards = () => exercises
    .map((_, i) => [i, document.getElementById(`uebung-${i + 1}`)])
    .filter(([i, c]) => c && !c.hidden && picked(i));
  /** Chosen but not checked yet, per exercise. */
  function pendingNow() {
    const out = {};
    for (const [i, card] of shownCards()) {
      const active = activeChecks(card);
      if (!active.length) continue;
      const chosen = card.querySelectorAll(".vp-pill-opt.is-chosen, .vp-gap.is-chosen, .is-filled").length;
      const typed = [...card.querySelectorAll("input, textarea")].filter((el) => el.value.trim()).length;
      out[i] = chosen + typed + active.filter((b) => b.closest(".vp-build-item")).length;
    }
    return out;
  }
  const shownIdx = () => shownCards().map(([i]) => i).filter((i) => totals[i] > 0);
  /** Presses every button that has answers waiting. Empty tasks stay open: see "da:answer". */
  function checkAll() {
    for (const [, card] of shownCards()) activeChecks(card).forEach((b) => { if (b.isConnected) b.click(); });
  }

  // The end of the round for this phone: at the foot of the page, and in the bar once nothing
  // is open, so it cannot be missed the way "Check" was.
  const foot = document.createElement("section");
  foot.className = "lu-submit";
  foot.innerHTML = `<div class="lu-submit-t"><b data-lu-foot-h></b><p data-lu-foot-p></p></div>
    <button type="button" class="lu-btn lu-btn--main" data-lu-handin></button>`;
  document.querySelector(".vp-ex-grid")?.after(foot);
  function drawFoot(pending) {
    const shown = shownIdx();
    const sum = summarize(answers);
    const total = shown.reduce((n, i) => n + totals[i], 0);
    const open = openOf(sum, totals, shown, pending);
    const waiting = Object.values(pending).some(Boolean);
    const right = shown.reduce((n, i) => n + Math.min(sum[i]?.[0] ?? 0, totals[i]), 0);
    foot.hidden = state === "ende" && !test.on;
    foot.classList.toggle("lu-submit--ab", handedIn);
    foot.querySelector("[data-lu-foot-h]").textContent = handedIn ? t("lu.s.foot.done", "✓ Handed in") : t("lu.s.foot.ready", "Finished?");
    foot.querySelector("[data-lu-foot-p]").textContent = test.on
      ? handedIn
        ? `${timeUp() && !revealed ? `${t("lu.x.timeUp", "Time's up.")} ` : ""}${revealed ? t("lu.x.footRes", "{right} of {total} correct.", { right, total }) : t("lu.x.footWait", "You'll see your result when your teacher ends the test.")}`
        : t("lu.x.footCount", "{done} of {total} tasks answered. Once you hand in, you can't change anything.", { done: total - open, total })
      : handedIn
        ? t("lu.s.foot.result", "{right} of {total} correct. You can still improve your answers – your teacher will see it.", { right, total })
        : t("lu.s.foot.count", "{done} of {total} tasks answered.", { done: total - open, total });
    const btn = foot.querySelector("[data-lu-handin]");
    btn.hidden = (handedIn && !waiting) || (test.on && (handedIn || !test.endsAt));
    btn.textContent = handedIn ? t("lu.s.checkAll", "Check everything") : test.on ? t("lu.x.handin", "Hand in the test") : t("lu.s.handin", "Check everything and hand in");
    return open;
  }

  function askOpen(n) {
    return new Promise((resolve) => {
      const sheet = document.createElement("div");
      sheet.className = "lu-ask";
      const head = test.on
        ? n === 0 ? t("lu.x.askH", "Hand in the test?")
          : n === 1 ? t("lu.x.askH1", "Hand in the test? 1 task still open") : t("lu.x.askHN", "Hand in the test? {n} tasks still open", { n })
        : n === 1 ? t("lu.s.open1", "1 task still open") : t("lu.s.openN", "{n} tasks still open", { n });
      const note = test.on
        ? n ? t("lu.x.askNoteOpen", "After that you can't change anything. Open tasks count as “not answered”.") : t("lu.x.askNote", "After that you can't change anything.")
        : t("lu.s.openNote", "Open tasks don't count as wrong. In exercises you have started, you'll see the answers afterwards.");
      sheet.innerHTML = `<div class="lu-ask-card" role="dialog" aria-modal="true">
          <h2>${head}</h2>
          <p class="lu-ask-note">${note}</p>
          <button type="button" class="lu-btn lu-btn--main" data-lu-more>${test.on ? t("lu.x.back", "Back to the test") : t("lu.s.more", "Keep practising")}</button>
          <button type="button" class="lu-btn" data-lu-anyway>${test.on ? t("lu.x.final", "Hand in for good") : t("lu.s.anyway", "Hand in anyway")}</button>
        </div>`;
      document.body.append(sheet);
      const done = (v) => { sheet.remove(); resolve(v); };
      sheet.querySelector("[data-lu-more]").addEventListener("click", () => done(false));
      sheet.querySelector("[data-lu-anyway]").addEventListener("click", () => done(true));
      sheet.addEventListener("keydown", (e) => { if (e.key === "Escape") done(false); });
      sheet.querySelector("[data-lu-more]").focus();
    });
  }
  async function handIn() {
    const pending = pendingNow();
    const shown = shownIdx();
    const open = openOf(summarize(answers), totals, shown, pending);
    if (test.on && (handedIn || locked())) return;
    // In a test, handing in is always confirmed: nothing can be changed afterwards.
    if ((open || test.on) && !handedIn && !(await askOpen(open))) {
      // Back to the first exercise with something open.
      const sum = summarize(answers);
      const first = shown.find((i) => (sum[i]?.[1] ?? 0) + (pending[i] ?? 0) < totals[i]);
      if (first != null) document.getElementById(`uebung-${first + 1}`)?.scrollIntoView({ block: "start" });
      return;
    }
    if (test.on) finish(); else checkAll();
    handedIn = true;
    put(AB_KEY, "1", sessionStorage);
    if (test.on) document.body.classList.add("lu-test-zu");
    // After checkAll's answers have come in (they arrive as events).
    setTimeout(sendNow, test.on ? 300 : 0);
    sendNow();
    drawBar();
    drawCheck();
  }
  foot.querySelector("[data-lu-handin]").addEventListener("click", handIn);

  let checkFrame = 0;
  let wasUrgent = false;
  const phone = matchMedia("(max-width: 760px)");
  phone.addEventListener?.("change", () => drawCheck());
  checkBtn.addEventListener("animationend", () => checkBtn.classList.remove("lu-hop"));
  function drawCheck() {
    cancelAnimationFrame(checkFrame);
    checkFrame = requestAnimationFrame(() => {
      const open = drawFoot(pendingNow());
      const b = waitingCheck();
      const r = b?.getBoundingClientRect();
      const inView = r && r.top >= 72 && r.bottom <= bar.getBoundingClientRect().top;
      checkTarget = b && !inView ? b : null;
      // Nothing open: the bar's job is the hand-in, which checks whatever is still waiting.
      // In a running test on a phone it is there from the first answer on, with the count
      // ("Hand in · 7/12"): whoever skips a hard task must still reach it before the time is up.
      const shown = shownIdx();
      const total = shown.reduce((n, i) => n + totals[i], 0);
      const testRun = test.on && !!test.endsAt && !timeUp() && state === "live" && !handedIn;
      const testBar = testRun && phone.matches && total - open > 0;
      barHandsIn = testBar || (!handedIn && !open && state !== "ende" && !(test.on && !test.endsAt) && !locked());
      checkBtn.hidden = !barHandsIn && !checkTarget;
      bar.classList.toggle("lu-bar--check", !checkBtn.hidden);
      // Quiet until the last two minutes, then filled and one hop.
      const urgent = testBar && test.endsAt - Date.now() < 120000;
      checkBtn.classList.toggle("lu-btn--main", !testBar || urgent);
      if (urgent && !wasUrgent) { checkBtn.classList.remove("lu-hop"); void checkBtn.offsetWidth; checkBtn.classList.add("lu-hop"); }
      wasUrgent = urgent;
      if (testBar) checkBtn.textContent = `${t("lu.s.handinShort", "Hand in")} · ${total - open}/${total}`;
      else if (barHandsIn) checkBtn.textContent = t("lu.s.handinShort", "Hand in");
      else if (checkTarget) checkBtn.textContent = checkTarget.textContent.trim();
    });
  }
  checkBtn.addEventListener("click", () => {
    if (barHandsIn) return handIn();
    if (!checkTarget?.isConnected) return drawCheck();
    checkTarget.scrollIntoView({ block: "center" });
    checkTarget.click();
    drawCheck();
  });
  addEventListener("scroll", drawCheck, { passive: true });
  addEventListener("resize", drawCheck);
  // After the exercise has drawn itself anew.
  for (const type of ["click", "input"]) document.addEventListener(type, () => setTimeout(drawCheck, 0));
  let away = null; // { topic, title } the teacher moved on to

  // "My results" (ergebnisse.js): after the round, and after one's own hand-in.
  function resButton() {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "lu-btn lu-btn--main";
    b.dataset.luRes = "";
    b.textContent = t("lu.r.show", "My results");
    b.addEventListener("click", () => import("./ergebnisse.js").then(({ openErgebnisse }) =>
      openErgebnisse({ exercises, picked, answers, wrong, name, topic: data.name ?? "" })));
    return b;
  }

  function drawBar() {
    const mine = Object.entries(answers).filter(([k]) => picked(k.split("/")[0]));
    const done = mine.length;
    const right = mine.filter(([, ok]) => ok).length;
    const total = exercises.reduce((n, ex, i) => n + (picked(i) ? totalOf(ex) : 0), 0);
    bar.classList.toggle("lu-bar--test", test.on);
    if (state === "ende" && test.on) {
      bar.innerHTML = `<span class="lu-bar-t"><b>${t("lu.x.ended", "Test over.")}</b> ${revealed ? t("lu.x.endedRes", "{right} of {total} correct – green and red now show your answers.", { right, total }) : t("lu.x.endedHidden", "Your teacher has the results.")}</span>`;
      if (revealed) bar.append(resButton());
      return;
    }
    if (state === "ende") {
      bar.innerHTML = `<span class="lu-bar-t">${t("lu.s.ended", "The live round has ended. You can keep practising here.")}</span>`;
      bar.append(resButton(), checkBtn);
      return;
    }
    const where = away
      ? `<a class="lu-btn lu-btn--main" href="${esc(topicHref(away.topic, pin))}">${t("lu.s.follow", "Go along: {title}", { title: esc(away.title) })}</a>`
      : "";
    const ms = test.on && test.endsAt ? test.endsAt - Date.now() : 0;
    const status = state !== "live"
      ? t("lu.s.wait", "Waiting for the teacher …")
      : !test.on
        ? t("lu.s.status", "{right} correct · {done}/{total}", { right, done: Math.min(done, total), total })
        : !test.endsAt ? t("lu.x.statusWait", "Test · starting soon") : t("lu.x.status", "Test · {done}/{total} answered", { done: Math.min(done, total), total });
    bar.innerHTML = `
      ${test.on && test.endsAt ? `<span class="lu-bar-clock${ms < 60000 ? " is-last" : ""}" data-lu-clock>${clock(ms)}</span>` : `<span class="lu-live${state === "live" ? "" : " lu-live--wait"}" aria-hidden="true"></span>`}
      <span class="lu-bar-t"><b>${handedIn ? "✓ " : ""}${esc(name)}</b> · ${status}</span>
      ${where}
      <button type="button" class="lu-bar-name" data-lu-rename>${t("lu.s.rename", "Change name")}</button>`;
    bar.querySelector("[data-lu-rename]").addEventListener("click", () => ask(true));
    bar.querySelector("[data-lu-rename]").before(checkBtn);
    if (handedIn && !test.on) bar.querySelector("[data-lu-rename]").before(resButton());
  }

  // The name, once (kept for the next live round on this phone).
  function ask(again = false) {
    return new Promise((resolve) => {
      const sheet = document.createElement("div");
      sheet.className = "lu-ask";
      sheet.innerHTML = `<form class="lu-ask-card" novalidate>
          <p class="lu-ask-eyebrow"><span class="lu-live" aria-hidden="true"></span> ${t("lu.s.eyebrow", "Live with your class")}</p>
          <h2>${esc(data.name ?? "")}</h2>
          <label for="lu-name">${t("lu.s.askName", "What's your name?")}</label>
          <input id="lu-name" name="name" autocomplete="given-name" maxlength="24" value="${esc(again ? name : "")}" />
          <button type="button" class="lu-ask-anon" data-lu-anon>${t("lu.s.anon", "Rather stay anonymous: use an animal name")}</button>
          <p class="lu-ask-note">${t("lu.s.note", "Your name may be shown on the board with your results. You don't have to use your real name. Nothing is saved on our servers.")}</p>
          <button type="submit" class="lu-btn lu-btn--main">${t("lu.s.join", "Join")}</button>
        </form>`;
      document.body.append(sheet);
      const input = sheet.querySelector("input");
      const go = sheet.querySelector("button[type=submit]");
      const check = () => setWaiting(go, cleanName(input.value) ? null : t("lu.s.nameFirst", "Type your name first."), "#lu-name");
      input.addEventListener("input", check);
      sheet.querySelector("[data-lu-anon]").addEventListener("click", () => {
        input.value = animalName(input.value);
        check();
      });
      check();
      sheet.querySelector("form").addEventListener("submit", (e) => {
        e.preventDefault();
        const n = cleanName(input.value);
        if (!n) return;
        name = n;
        put(NAME_KEY, n, who);
        if (joined) ch.track({ name: n });
        sheet.remove();
        // The teacher moved on while this phone was asking for the name: go along now.
        if (away && !Object.keys(answers).length) { location.assign(topicHref(away.topic, pin)); return; }
        drawBar();
        send();
        resolve();
      });
      input.focus();
    });
  }

  const supabase = createBrowserSupabase();
  const ch = supabase.channel(channelName(pin), { config: { broadcast: { self: false }, presence: { key: id } } });
  let joined = false;
  let sendTimer = 0;
  function send() {
    if (!joined || !name) return;
    clearTimeout(sendTimer);
    sendTimer = setTimeout(sendNow, 200);
  }
  function sendNow() {
    if (!joined || !name) return;
    clearTimeout(sendTimer);
    ch.send({ type: "broadcast", event: "stand", payload: { id, name, topic, ex: summarize(answers), f: wrongOf(wrong), ab: handedIn } });
  }

  function follow(hostTopic, title) {
    if (!hostTopic || hostTopic === topic) { away = null; return; }
    // Nothing done and the name typed: just go. Otherwise the bar offers it (a reload here
    // would wipe the name someone is typing; the name form goes along once it is sent).
    if (name && !Object.keys(answers).length) { location.assign(topicHref(hostTopic, pin)); return; }
    away = { topic: hostTopic, title: title || hostTopic };
  }

  // The newest teacher tab wins: that is the topic the class is on now. Presence alone decides.
  // With an older teacher tab still open, its "hallo" names the older topic, and following that
  // too sent phones back and forth between the two pages without end.
  function newestHost() {
    const hosts = (ch.presenceState().host ?? []).filter((h) => h && h.topic);
    return hosts.sort((a, b) => (b.at ?? 0) - (a.at ?? 0))[0] ?? null;
  }

  // After "End" this phone stays in the room: the teacher can reopen the round from the
  // results. The tab that ended it may still show in presence for a moment, so a new host is
  // one with another `at` than that tab's.
  let endedAt = null;
  const stillEnded = () => {
    if (state !== "ende") return false;
    const host = newestHost();
    return !host || host.at === endedAt;
  };

  ch.on("broadcast", { event: "hallo" }, ({ payload }) => {
    if (stillEnded()) return;
    state = "live";
    const host = newestHost();
    if (host) {
      follow(String(host.topic), String(host.title ?? ""));
      if (!away) { applyPick(host.ex); applyTest(host.test); }
    } else if (payload?.topic === topic) {
      applyPick(payload?.ex); // presence not in yet; its sync settles where the class is
      applyTest(payload?.test);
    }
    drawBar();
    send();
  });
  // "End" pressed: what is chosen but not checked still counts for the results.
  ch.on("broadcast", { event: "abschluss" }, () => {
    if (test.on) { if (!handedIn) finish(); } else checkAll();
    sendNow();
  });
  ch.on("broadcast", { event: "ende" }, ({ payload }) => {
    endedAt = newestHost()?.at ?? null;
    const ended = testOf(payload?.test);
    if (test.on || ended.on) {
      clearInterval(testTick);
      test = { ...(ended.on ? ended : test), on: true };
      revealed = test.show;
      document.body.classList.remove("lu-test-wait");
      document.body.classList.toggle("lu-test", !revealed);
      document.body.classList.add("lu-test-zu", "lu-test-ende");
    }
    state = "ende";
    drawBar();
    drawCheck();
  });
  ch.on("presence", { event: "sync" }, () => {
    if (stillEnded()) return;
    const back = state === "ende";
    const host = newestHost();
    state = host ? "live" : "warten";
    if (host) follow(String(host.topic), String(host.title ?? ""));
    if (host && !away) { applyPick(host.ex); applyTest(host.test); }
    drawBar();
    if (back) { drawCheck(); send(); }
  });
  ch.subscribe(async (status) => {
    if (status !== "SUBSCRIBED") return;
    joined = true;
    await ch.track({ name: name || "" });
    send();
  });

  // Every checked answer on this page (grammarWorkspace.js): the last result per item counts.
  addEventListener("da:answer", (e) => {
    const d = e.detail ?? {};
    if (d.topic !== (data.slug ?? data.id) || d.ex == null || d.item == null) return;
    // "Check" with a gap left empty: still open for the teacher, not a wrong answer.
    if (d.given === "") return;
    const key = `${d.ex}/${d.item}`;
    // Test mode: the first checked answer counts; nothing after the end.
    if (test.on && (key in answers || (locked() && !finishing) || revealed)) return;
    answers[key] = !!d.ok;
    put(ANS_KEY, JSON.stringify(answers), sessionStorage);
    if (d.ok) delete wrong[key];
    else wrong[key] = { g: d.given, e: d.expected, p: d.prompt };
    put(WRONG_KEY, JSON.stringify(wrongOf(wrong)), sessionStorage);
    drawBar();
    send();
  });

  drawBar();
  drawCheck();
  onUiText(() => { drawWait(); drawBar(); drawCheck(); });
  // After the dictionary: the name sheet is the first thing a learner reads.
  if (!name) loadDict(getLang()).catch(() => {}).then(() => { if (!name) ask(); });
  // 🧪 Simulation: this phone is a bot that works through the exercises (simBot.js). Upstream's
  // harness steps it through window.__daSimBot from a frame; a top-level tab steps itself.
  if (sim) {
    import("./simBot.js").then(({ makeBot }) => {
      const bot = makeBot(data, () => ({ name, locked: locked() || (test.on && !test.endsAt) }));
      window.__daSimBot = bot;
      if (window.top === window) setInterval(() => { try { bot(); } catch (err) { console.warn("[sim bot]", err); } }, 2500);
    });
  }
}
