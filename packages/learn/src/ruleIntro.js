/* How does a learner find out the rule panel exists?
 *
 * It starts collapsed, and the only thing pointing at it is one quiet pill in the
 * corner of a page full of exercises. So on a learner's first grammar page the page
 * shows them, once: a scrim dims everything, a simulated cursor travels to the
 * toggle and clicks it, the cutout follows the panel out and a coach mark names it,
 * then the cutout returns to the toggle for a second coach mark before the fake
 * click puts the panel away again. About nine seconds, and impossible to miss.
 *
 * (An earlier, quieter variant just slid the panel out and back with no scrim. It
 * lost: a learner already reading exercise 1 never noticed it happen.)
 *
 * Any real input cancels the tour, and it never writes the rule preference — a demo
 * is not a choice the learner made.
 *
 * `compact: true` is the phone telling of the same story, and it differs in one prop:
 * there is no simulated mouse cursor, because that is a device the learner is not
 * holding. Everything else is the same shape — the panel opens so the learner sees
 * what is behind the button, holds long enough to be read as "this is the rule", then
 * closes and the light moves to the button that brings it back.
 *
 * Framing an opened panel on a phone is the one hard part: it is routinely taller than
 * the screen, and a cutout bigger than the viewport is just an undimmed page. So the
 * lit region is clamped to the top of the panel — enough to show what kind of thing it
 * is — which also leaves room under it for the coach mark.
 *
 * Where there is no panel to open (`ruleCard` absent) or only one beat of copy, the
 * tour falls back to lighting the button alone: a spotlight travelling from a target
 * to itself is a beat nobody needs to sit through.
 *
 * `restHidden: false` is the same story told backwards, for a column that is open by
 * default — the Wortschatz Lernset list on a desktop. There the learner can already see
 * the panel, so beat 1 names what is in front of them and beat 2 is the interesting one:
 * the column closes, and the light lands on whatever brings it back. Passing `pivot` makes
 * that the edge tab rather than the toolbar pill, because the tab is what the learner will
 * actually reach for once the column is away.
 *
 * Either way the tour ends where it started. `restHidden` is not a preference the tour
 * sets; it is the one it borrowed and has to give back, including when it is cancelled
 * halfway through.
 */

import { getLang, loadDict, onLangChange } from "virtual:icanspeak/app/lib/i18n.js";
import { mascotSvg, MASCOT_LABELS } from "@icanspeak/ui/mascots.js";
import { mascotsEnabled } from "@icanspeak/ui/mascotPrefs.js";
import { track } from "@icanspeak/core/track.js";

const CURSOR_SVG =
  '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">' +
  '<path d="M5.5 2.2 5.5 20.4 10.1 16.1 13.1 22.2 16.1 20.7 13.1 14.7 19.2 14.7z" ' +
  'fill="#0f172a" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/></svg>';

// Coach copy is given as i18n keys. The tour paints from whatever dictionary is
// current at play() time — see `dict` below — and falls back to the key itself, so a
// caller that still passes plain German sentences keeps working unchanged.
// Seeded with the German so a tour that somehow plays before /i18n/de.json has landed
// shows a sentence rather than the key. Keep in sync with public/i18n/de.json.
let dict = {
  "intro.rule.title": "Die Regel bleibt neben dir",
  "intro.rule.text": "Erklärung und Übungen nebeneinander — statt einer Erklärung, an der du einmal vorbeiscrollst.",
  "intro.toggle.title": "Hier ein- und ausblenden",
  "intro.toggle.text": "Über diesen Schalter. Deine Wahl wird gemerkt, auch für die nächste Übung.",
  "intro.ruleCompact.title": "Das ist die Regel",
  "intro.ruleCompact.text": "Sie ist eingeklappt, damit die Übungen sofort beginnen — sie geht nicht verloren.",
  "intro.toggleCompact.text": "Ein Tippen zeigt sie ganz, ein zweites klappt sie wieder ein. Deine Wahl wird gemerkt.",
  "intro.hello.title": "Hallo, ich bin {name}!",
  "intro.hello.text": "Ich zeige dir kurz, wie diese Seite funktioniert.",
};
// Coach marks painted before a dictionary arrived, so they can be repainted when it does.
// The seed above only carries the grammar tour's keys: a tour with its own copy (the
// Wortschatz Lernsets tour, intro.sets.*) could play before applyLang() had resolved and
// showed the raw key. So the dictionary is also fetched here, on import, instead of
// waiting for the page's i18n pass to broadcast it.
const painted = new Set();
function useDict(d) {
  dict = d;
  for (const repaint of painted) repaint();
}
onLangChange((_code, d) => useDict(d));
loadDict(getLang()).then((d) => { if (d && Object.keys(d).length) useDict(d); }).catch(() => {});
const say = (k) => dict[k] ?? k;

// Two beats: what the panel is, then where the control for it lives. The second
// beat matters — the first one lights a panel whose toggle is still in the dark.
const COACH = [
  ["intro.rule.title", "intro.rule.text"],
  ["intro.toggle.title", "intro.toggle.text"],
];

// Two beats, matching the two the panel itself plays: what this is, then where the
// switch for it lives.
const COACH_COMPACT = [
  ["intro.ruleCompact.title", "intro.ruleCompact.text"],
  ["intro.toggle.title", "intro.toggleCompact.text"],
];

export function createRuleIntro({
  ruleEl,
  ruleBtn,
  ruleCard,
  setRule,
  compact = false,
  coach: copy,
  /** The state to hand back when the tour ends or is cancelled. */
  restHidden = true,
  /** Edge tab the collapsed column leaves behind; lit instead of `ruleBtn` in beat 2. */
  pivot = null,
  /** Extra beats played while the column is open, between "this is the panel" and
      "this is its switch" — for a column with something in it worth naming on its own.
      Each is `{ title, text, target: () => el, point?: () => el, enter?, act?, leave? }`:
      `enter` gets the page into the state the beat shows, `act` (optional) is the click
      the cursor then makes on `point`, `leave` puts it all back, and `leave` runs on
      cancel too. Desktop only; the phone tellings have no room for them. */
  beats = [],
  /** Who speaks the coach marks: the mascot of the page's subject (Regi for grammar,
      Hamsti for words, Bruno for the class). Left out when the learner switched the
      mascots off; the card then reads as it always did. */
  mascot = "regi",
}) {
  // Two beats either way; `coach` lets a page that is collapsing something other
  // than a grammar rule say so in its own words.
  const script = copy ?? (compact ? COACH_COMPACT : COACH);
  let timers = [];
  let overlay = null;
  let hole = null;
  let coach = null;
  let cursor = null;
  let running = false;
  // The extra beats that have entered and not yet left, so a cancel can undo them.
  let entered = [];

  const at = (ms, fn) => timers.push(setTimeout(fn, ms));
  // Others on the page wait for the tour (the "In short" box folds away after it,
  // briefMini.js): <html data-rule-tour> while it runs, and "da:rule-tour" on start and end.
  const signal = (on, how) => {
    document.documentElement.toggleAttribute("data-rule-tour", on);
    window.dispatchEvent(new CustomEvent("da:rule-tour", { detail: { on, how } }));
  };

  const withMascot = !!mascot && mascotsEnabled();

  function buildOverlay() {
    // The hello beat builds it first; the tour proper then carries on in the same one.
    if (overlay) return;
    overlay = document.createElement("div");
    overlay.className = "ri-overlay";
    overlay.innerHTML =
      '<div class="ri-hole"></div>' +
      '<div class="ri-coach' + (withMascot ? " ri-coach--mascot" : "") + '">' +
      (withMascot ? '<span class="ri-coach-mascot">' + mascotSvg({ name: mascot, size: 52, label: "" }) + "</span>" : "") +
      '<div class="ri-coach-body">' +
      '<p class="ri-coach-title"></p>' +
      '<p class="ri-coach-text"></p>' +
      "</div></div>" +
      '<div class="ri-cursor">' + CURSOR_SVG + '<span class="ri-ripple"></span></div>';
    document.body.appendChild(overlay);
    hole = overlay.querySelector(".ri-hole");
    coach = overlay.querySelector(".ri-coach");
    cursor = overlay.querySelector(".ri-cursor");
  }

  // The "hole" is a zero-size box wearing a 9999px shadow, so moving it moves the
  // lit patch and everything else stays dimmed. Viewport coordinates, hence the
  // abort-on-scroll below.
  // `maxH` clamps the lit region to that many pixels from the target's top. An opened
  // rule panel on a phone is taller than the screen, and a cutout bigger than the
  // viewport dims nothing at all; lighting its first screenful says what it is and
  // leaves the coach mark somewhere to sit. The returned rect is the lit one, so
  // everything positioned against it agrees with what is actually on screen.
  function frame(el, pad, radius, maxH) {
    const box = el.getBoundingClientRect();
    const h = maxH ? Math.min(box.height, maxH) : box.height;
    const r = { left: box.left, top: box.top, width: box.width, height: h,
                right: box.right, bottom: box.top + h };
    // Moved with transform, not left/top: a box sliding by left/top is a layout shift on
    // every frame, and the tour runs on the first visit, when Lighthouse and Google measure
    // (CLS 0.64 on /wh-questions, mobile, 2026-10-04).
    hole.style.transform = `translate(${r.left - pad}px, ${r.top - pad}px)`;
    hole.style.width = r.width + pad * 2 + "px";
    hole.style.height = r.height + pad * 2 + "px";
    hole.style.borderRadius = radius + "px";
    return r;
  }

  function placeCursor(x, y, instant) {
    if (instant) cursor.style.transition = "none";
    cursor.style.transform = "translate(" + x + "px, " + y + "px)";
    if (instant) requestAnimationFrame(() => { if (cursor) cursor.style.transition = ""; });
  }

  function click() {
    cursor.classList.add("is-clicking");
    at(420, () => cursor?.classList.remove("is-clicking"));
  }

  // Beside a tall target (the panel), below a short one (the toggle).
  function showCoach(step, r, below) {
    // A page may tell a one-beat story (coach: [[title, text]]); there is no step 2 to show.
    if (!script[step]) { coach?.classList.remove("is-on"); return; }
    showCoachText(script[step], r, below);
  }
  function showCoachText([title, text], r, below) {
    if (!coach) return;
    const gap = 20;
    const el = coach;
    const paint = () => {
      el.querySelector(".ri-coach-title").textContent = say(title);
      el.querySelector(".ri-coach-text").textContent = say(text);
    };
    paint();
    painted.clear();
    painted.add(paint);
    // The card is narrower than 300px on a small phone, so ask it rather than
    // assume — every clamp below is in terms of its real width.
    const w = coach.offsetWidth;
    const h = coach.offsetHeight;
    // A target at the foot of the screen (the lesson bar, leiste.js) leaves no room below
    // it or beside it at its own height: there the card goes above.
    const roomAbove = r.top - gap - h >= 16;
    const fitsBelow = r.bottom + gap + h <= window.innerHeight - 16;
    const fitsBeside = r.left - gap - w >= 16 || r.right + gap + w <= window.innerWidth - 16;
    if (roomAbove && (below ? !fitsBelow : !fitsBeside)) {
      coach.style.left = Math.max(16, Math.min(r.right - w, window.innerWidth - w - 16)) + "px";
      coach.style.top = r.top - gap - h + "px";
      coach.dataset.side = "bottom";
    } else if (below) {
      coach.style.left = Math.max(16, Math.min(r.right - w, window.innerWidth - w - 16)) + "px";
      // Never past the bottom edge — on a phone the anchor can sit low enough that
      // "below it" is off the screen.
      const top = Math.min(r.bottom + gap, window.innerHeight - coach.offsetHeight - 16);
      coach.style.top = Math.max(16, top) + "px";
      coach.dataset.side = "top";
    } else {
      let left = r.left - gap - w;
      const side = left >= 16 ? "left" : "right";
      if (side === "right") left = Math.min(r.right + gap, window.innerWidth - w - 16);
      coach.style.left = Math.max(16, left) + "px";
      coach.style.top = Math.max(16, r.top + 28) + "px";
      coach.dataset.side = side;
    }
    coach.classList.add("is-on");
  }

  // The control that brings the column back once it is away: the edge tab where a page
  // renders one and the layout is actually showing it, the toolbar pill otherwise.
  // Asked at the moment of use, never cached — the tab does not exist until the column
  // collapses, and below the width that renders it a getBoundingClientRect() is a 0×0
  // box in the top-left corner, which is where a spotlight would go.
  const backControl = () => {
    // Laid out AND on screen. The tab is rendered in both states now so that it can be
    // transitioned, so a box with width is no longer proof that anyone can see it.
    if (!pivot) return ruleBtn;
    const box = pivot.getBoundingClientRect();
    const vis = getComputedStyle(pivot).visibility !== "hidden";
    return box.width > 0 && vis ? pivot : ruleBtn;
  };

  function centerOf(el) {
    const r = el.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  }

  function clearTimers() {
    timers.forEach(clearTimeout);
    timers = [];
  }

  function removeOverlay() {
    overlay?.remove();
    overlay = hole = coach = cursor = null;
  }

  // Any real input wins over the demo — a tour you cannot walk out of is a modal.
  const onAbort = () => cancel();
  // Except one that isn't input: a phone browser retracting its address bar fires a
  // resize during the first seconds of the page, which is exactly when this runs.
  // Only a width change actually invalidates the boxes the spotlight is framing.
  let startW = 0;
  const onResize = () => { if (!compact || window.innerWidth !== startW) cancel(); };

  function listen(on) {
    const fn = on ? "addEventListener" : "removeEventListener";
    document[fn]("pointerdown", onAbort, true);
    document[fn]("keydown", onAbort, true);
    // Text arriving without a key press (dictation, paste, autofill): the learner is answering.
    document[fn]("input", onAbort, true);
    window[fn]("wheel", onAbort, { passive: true, capture: true });
    window[fn]("touchmove", onAbort, { passive: true, capture: true });
    window[fn]("resize", onResize);
  }

  function leaveBeats() {
    entered.forEach((b) => b.leave?.());
    entered = [];
  }

  // Schedules the extra beats from `t0`, and returns how long they take, which is how far
  // everything after them has to move. The panel is already open and still; each beat
  // enters its state, waits a breath for it to paint, then lights it.
  const BEAT_MS = 3400;
  // A beat with `act` shows the control being used, not just named: it lights the
  // target, the cursor presses `point`, `act` changes the page, and the frame follows
  // the new shape. That takes longer to read, so such a beat gets ACT_MS more.
  const ACT_MS = 1800;
  const lengthOf = (b) => BEAT_MS + (b.act ? ACT_MS : 0);
  function playBeats(t0) {
    if (!beats.length) return 0;
    let t = t0;
    beats.forEach((b) => {
      const start = t;
      t += lengthOf(b);
      if (b.act) {
        at(start + 1900, () => {
          if (cursor) click();
          b.act();
        });
        // After the fold has moved: frame what is left of the target.
        at(start + 2400, () => {
          const el = b.target();
          if (el && hole) showCoachText([b.title, b.text], frame(el, 10, 16), false);
        });
      }
      at(start, () => {
        coach?.classList.remove("is-on");
        b.enter?.();
        entered.push(b);
      });
      at(start + 350, () => {
        const el = b.target();
        if (!el || !hole) return;
        const r = frame(el, 10, 16);
        const p = b.point?.() ?? null;
        if (p && cursor) {
          const [cx, cy] = centerOf(p);
          cursor.classList.add("is-on");
          placeCursor(cx, cy);
        }
        showCoachText([b.title, b.text], r, false);
      });
    });
    at(t, () => { coach?.classList.remove("is-on"); leaveBeats(); });
    return t - t0;
  }

  /* The mascot never just vanishes (upstream, 2026-11-27). A tap beside the tour ends it in a
     blink, and with it the figure that was showing the learner round. So when the tour
     ends — cancelled or played out — the mascot jumps in an arc to a small button: in the
     page's topic bar when it has one (TopicBar's data-mascot-dock), in the corner otherwise.
     One tap and it shows the tour again. */
  const MINI = 52;
  let mini = null;
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  /** Where the mascot is on screen right now: the hello figure, the coach card's figure,
   *  or — between beats — nowhere in particular, the middle of the screen. */
  function mascotRect() {
    const el = overlay?.querySelector(".ri-hello-fig svg") ??
      (coach?.classList.contains("is-on") ? coach.querySelector(".ri-coach-mascot svg") : null);
    const r = el?.getBoundingClientRect();
    if (r && r.width) return r;
    const s = 96;
    return { left: innerWidth / 2 - s / 2, top: innerHeight / 2 - s / 2, width: s, height: s };
  }

  /* Where the parked mascot sits (upstream, 2026-11-28). On a folded topic bar its dock is
     hidden, so in his first days he rides on the bar's tab, where he can be seen: the day
     of the tour and the next two days the learner comes back (days, not page loads: five
     topics in one evening would use them up in an hour). After that the folded bar is his
     tray: he is in it, seen only when the learner opens the bar. Tapping him (he shows the
     tour again) counts as wanting him, and the three days start over. The key keeps the
     upstream "da-…" prefix like the site's other first-visit keys. */
  const DAYS_KEY = "da-regi-seen-days";
  const TAB_DAYS = 3;
  const today = () => new Date().toISOString().slice(0, 10);
  function tabDays() {
    let days = [];
    try { days = JSON.parse(localStorage.getItem(DAYS_KEY) || "[]"); } catch {}
    if (!Array.isArray(days)) days = [];
    if (!days.includes(today())) {
      days.push(today());
      try { localStorage.setItem(DAYS_KEY, JSON.stringify(days.slice(-(TAB_DAYS + 1)))); } catch {}
    }
    return days.length;
  }
  const onTab = () => tabDays() <= TAB_DAYS;
  /** How many visit days he has had (read only, for tracking). */
  function tabDaysSeen() {
    try { const d = JSON.parse(localStorage.getItem(DAYS_KEY) || "[]"); return Array.isArray(d) ? d.length : 0; } catch { return 0; }
  }
  let shownSent = false;
  /** tab = on the folded bar's tab; bar = in the open bar; tray = in the folded bar, out of
   *  sight (after his first days); corner = a page without a topic bar. */
  function whereNow() {
    const host = mini?.parentElement;
    if (host?.hasAttribute("data-mascot-dock-tab")) return "tab";
    if (host?.hasAttribute("data-mascot-dock")) return host.closest(".is-folded") ? "tray" : "bar";
    return "corner";
  }

  function park(from, { quiet = false } = {}) {
    if (!withMascot || !document.body) return;
    // In the page's top bar when it has a place for him (TopicBar's data-mascot-dock, shown
    // and laid out), in the corner otherwise. A folded bar hides that dock: then the tab
    // in his first days, the hidden bar (his tray) after.
    const place = onTab() ? "tab" : "tray";
    const tab = place === "tab" ? document.querySelector("[data-topic-bar].is-folded [data-mascot-dock-tab]") : null;
    const dock = tab ?? document.querySelector("[data-mascot-dock]");
    if (!mini) {
      mini = document.createElement("button");
      mini.type = "button";
      mini.className = "ri-mini";
      mini.innerHTML = mascotSvg({ name: mascot, expr: "happy", view: "three", size: MINI - 8, label: "" });
      mini.addEventListener("click", (e) => {
        e.stopPropagation();
        // Does anyone use him after the tour? Tap rate per place = taps / tour_mini_shown.
        track("tour_mini_tap", { mascot, place: whereNow(), day: tabDaysSeen(), path: location.pathname });
        try { localStorage.removeItem(DAYS_KEY); } catch {}
        play();
      });
      if (dock) {
        dock.hidden = false;
        mini.classList.add("is-shown", "ri-mini--dock"); // laid out, so the dock has a width
        if (dock === tab) mini.classList.add("ri-mini--tab");
        dock.appendChild(mini);
        if (!dock.getBoundingClientRect().width) {
          dock.hidden = true;
          mini.classList.remove("ri-mini--dock", "ri-mini--tab");
          document.body.appendChild(mini);
        }
      } else document.body.appendChild(mini);
    }
    mini.dataset.place = place;
    if (!shownSent) {
      shownSent = true;
      // place: tab = seen on the folded bar's tab; tray = in the bar, seen only when it is open.
      track("tour_mini_shown", { mascot, place: whereNow(), day: tabDaysSeen(), path: location.pathname });
    }
    if (mini.parentElement === dock) dock.hidden = false;
    const label = say("intro.hello.text");
    mini.setAttribute("aria-label", label);
    mini.title = label;
    mini.classList.add("is-shown");
    if (quiet) return;
    const hop = () => { mini.classList.remove("is-hopping"); void mini.offsetWidth; mini.classList.add("is-hopping"); };
    if (calm() || !from || !mini.animate) return hop();
    const to = mini.getBoundingClientRect();
    const ghost = document.createElement("span");
    ghost.className = "ri-mini-ghost";
    ghost.innerHTML = mascotSvg({ name: mascot, expr: "happy", view: "three", size: 96, label: "" });
    const size = Math.max(48, Math.min(132, from.width));
    Object.assign(ghost.style, { left: `${from.left + from.width / 2 - size / 2}px`, top: `${from.top + from.height / 2 - size / 2}px`, width: `${size}px`, height: `${size}px` });
    document.body.appendChild(ghost);
    mini.style.visibility = "hidden";
    const dx = to.left + to.width / 2 - (from.left + from.width / 2);
    const dy = to.top + to.height / 2 - (from.top + from.height / 2);
    const k = (to.width - 8) / size;
    const done = () => { ghost.remove(); if (mini) { mini.style.visibility = ""; hop(); } };
    ghost.animate([
      { transform: "translate(0, 0) scale(1)", offset: 0 },
      { transform: "translate(0, 10px) scale(1.06, .9)", offset: 0.16 },
      { transform: `translate(${dx * 0.45}px, ${Math.min(dy, 0) - 90}px) scale(${(1 + k) / 2}) rotate(-14deg)`, offset: 0.55 },
      { transform: `translate(${dx}px, ${dy}px) scale(${k}) rotate(-4deg)`, offset: 1 },
    ], { duration: 850, easing: "cubic-bezier(.45, 0, .4, 1)", fill: "both" }).finished.then(done, done);
  }

  function cancel() {
    if (!running) return;
    running = false;
    const from = withMascot ? mascotRect() : null;
    clearTimers();
    listen(false);
    removeOverlay();
    park(from);
    leaveBeats();
    ruleBtn?.removeAttribute("data-peek");
    pivot?.removeAttribute("data-peek");
    setRule(restHidden);
    signal(false, "cancel");
  }

  function finish() {
    running = false;
    listen(false);
    park(null); // the overlay is long gone: the mini just appears and hops
    signal(false, "done");
  }

  function run() {
    setRule(true);
    buildOverlay();

    const [bx, by] = centerOf(ruleBtn);
    frame(ruleBtn, 8, 999);
    // Start off to one side, but inside the viewport: a cursor that begins beyond
    // the edge either gets clipped away or drags the document wider.
    placeCursor(
      Math.min(bx + 130, window.innerWidth - 28),
      Math.min(by + 110, window.innerHeight - 28),
      true
    );
    requestAnimationFrame(() => overlay?.classList.add("is-on"));

    at(400, () => cursor?.classList.add("is-on"));
    at(650, () => placeCursor(bx, by));
    at(1500, () => {
      click();
      setRule(false);
    });
    // The panel has to finish sliding before its box is worth measuring — and the
    // toggle moves with it, so every later beat re-measures rather than reusing bx/by.
    // 900ms after the click is --vp-slide plus a breath; keep the two in step.
    at(2400, () => showCoach(0, frame(ruleEl, 12, 22), false));
    // Anything in the column worth its own beat, while the column is still open.
    const d = playBeats(4700);
    at(4700 + d, () => {
      coach?.classList.remove("is-on");
      const r = frame(ruleBtn, 8, 999);
      placeCursor(r.left + r.width / 2, r.top + r.height / 2);
    });
    at(5300 + d, () => showCoach(1, ruleBtn.getBoundingClientRect(), true));
    at(7100 + d, () => {
      coach?.classList.remove("is-on");
      click();
      setRule(true);
    });
    // The panel is away by now, so on a page with an edge tab the tab is what the eye
    // should be left on — following the light back to the toolbar pill would point at
    // the wrong one of the two ways back.
    at(8000 + d, () => {
      const r = frame(backControl(), 8, 999);
      placeCursor(r.left + r.width / 2, r.top + r.height / 2);
    });
    at(8500 + d, () => {
      overlay?.classList.remove("is-on");
      cursor?.classList.remove("is-on");
      backControl().setAttribute("data-peek", "");
    });
    at(9100 + d, removeOverlay);
    at(11600 + d, () => {
      ruleBtn?.removeAttribute("data-peek");
      pivot?.removeAttribute("data-peek");
      finish();
    });
  }

  // The phone telling. Same three moves as the desktop one — open it, name it, show
  // the switch — minus the cursor, and with the lit region clamped to the top of the
  // panel because an opened rule is taller than a phone.
  //
  // 900ms after each setRule is --vp-slide plus a breath; keep the two in step, or the
  // spotlight measures a box that is still moving.
  function runCompact() {
    setRule(true);
    buildOverlay();

    // Nothing to open, or only one beat of copy: light the button and say the one
    // thing. (`ruleEl` being the button itself is normal here — a collapsed card has
    // no box to point at before the tour opens it — so it is not a reason to bail.)
    const single = !ruleCard || script.length < 2;
    frame(ruleBtn, 8, 999);
    requestAnimationFrame(() => overlay?.classList.add("is-on"));

    if (single) {
      at(500, () => showCoach(0, ruleBtn.getBoundingClientRect(), true));
      // Phone beats (beatsCompact): things on screen beside the button, after it.
      const d = playBeats(4400);
      at(4400 + d, () => {
        coach?.classList.remove("is-on");
        cursor?.classList.remove("is-on");
        overlay?.classList.remove("is-on");
        ruleBtn?.setAttribute("data-peek", "");
      });
      at(5000 + d, removeOverlay);
      at(7600 + d, () => {
        ruleBtn?.removeAttribute("data-peek");
        leaveBeats();
        finish();
      });
      return;
    }

    // Beat 1 — the panel opens behind the light, and the light follows it.
    at(500, () => setRule(false));
    at(1400, () => {
      const lit = frame(ruleCard, 10, 20, Math.round(window.innerHeight * 0.42));
      showCoach(0, lit, true);
    });

    // Beat 2 — it closes again, and the light lands on the control that reopens it.
    at(4600, () => {
      coach?.classList.remove("is-on");
      setRule(true);
    });
    at(5500, () => frame(ruleBtn, 8, 999));
    at(5900, () => showCoach(1, ruleBtn.getBoundingClientRect(), true));

    at(8600, () => {
      coach?.classList.remove("is-on");
      overlay?.classList.remove("is-on");
      ruleBtn?.setAttribute("data-peek", "");
    });
    at(9200, removeOverlay);
    at(11800, () => {
      ruleBtn?.removeAttribute("data-peek");
      setRule(restHidden);
      finish();
    });
  }

  /* The desktop telling for a column that is already open.
   *
   * run() above has to open the panel before it can point at it, which costs it the
   * first two seconds. Here the panel is on screen from the start, so beat 1 is simply
   * "this is yours" — and the beat worth spending time on is the second: the column
   * closes and the learner watches where it went. That is the moment the edge tab has
   * to be lit, because a column that folds away with nothing marking the spot is the
   * exact confusion this tour exists to prevent.
   *
   * 900ms after each setRule is --vp-slide plus a breath, the same as everywhere else
   * in this file; keep the two in step or the spotlight measures a moving box.
   */
  function runOpen() {
    setRule(false);
    buildOverlay();

    const [bx, by] = centerOf(ruleBtn);
    frame(ruleEl, 12, 22);
    placeCursor(
      Math.min(bx + 130, window.innerWidth - 28),
      Math.min(by + 110, window.innerHeight - 28),
      true
    );
    requestAnimationFrame(() => overlay?.classList.add("is-on"));

    // Beat 1 — name what is already there.
    at(500, () => showCoach(0, frame(ruleEl, 12, 22), false));
    const d = playBeats(3200);

    // Beat 2 — put it away, and show what is left behind.
    at(3200 + d, () => {
      coach?.classList.remove("is-on");
      cursor?.classList.add("is-on");
      placeCursor(bx, by);
    });
    at(3900 + d, () => {
      click();
      setRule(true);
    });
    at(4900 + d, () => {
      const target = backControl();
      const r = frame(target, 8, 14);
      showCoach(1, r, false);
      const [cx, cy] = centerOf(target);
      placeCursor(cx, cy);
    });

    // And give the page back the way it was found.
    at(7600 + d, () => {
      coach?.classList.remove("is-on");
      click();
      setRule(false);
    });
    at(8500 + d, () => {
      overlay?.classList.remove("is-on");
      cursor?.classList.remove("is-on");
      ruleBtn?.setAttribute("data-peek", "");
    });
    at(9100 + d, removeOverlay);
    at(11600 + d, () => {
      ruleBtn?.removeAttribute("data-peek");
      finish();
    });
  }

  /* The hello beat. Before the light starts moving, the mascot who tells the tour pops
     up in the middle of the dimmed page, waves and says who it is — so the spotlight that
     follows is someone showing you round, not the page doing things on its own. Then it
     shrinks away, and the same figure is the one speaking from every coach card after.
     Only with the mascots on: without one there is nobody to say hello. */
  const HELLO_MS = 4000;
  const WALK_MS = 1300;
  function hello() {
    buildOverlay();
    // The scrim with nothing lit: the hole parked, zero-size, behind the card.
    hole.style.transform = `translate(${window.innerWidth / 2}px, ${window.innerHeight / 2}px)`;
    const name = (MASCOT_LABELS[mascot] ?? mascot).split(",")[0];
    const card = document.createElement("div");
    card.className = "ri-hello";
    card.innerHTML =
      '<span class="ri-hello-fig">' + mascotSvg({ name: mascot, expr: "happy", view: "front", size: 132, label: "" }) + "</span>" +
      '<div class="ri-hello-bubble"><p class="ri-hello-title"></p><p class="ri-hello-text"></p></div>';
    const paint = () => {
      card.querySelector(".ri-hello-title").textContent = say("intro.hello.title").replace("{name}", name);
      card.querySelector(".ri-hello-text").textContent = say("intro.hello.text");
    };
    paint();
    painted.clear();
    painted.add(paint);
    overlay.appendChild(card);
    requestAnimationFrame(() => {
      overlay?.classList.add("is-on");
      card.classList.add("is-on");
      // He trots in from the right edge of the screen, a run of small hops, and stops in
      // the middle with a little bounce; then he waves and the bubble opens.
      const fig = card.querySelector(".ri-hello-fig");
      if (calm() || !fig.animate) { card.classList.add("is-here"); return; }
      const r = fig.getBoundingClientRect();
      const from = innerWidth - r.left + 20;
      card.classList.add("is-walking");
      fig.animate([{ transform: `translateX(${from}px)` }, { transform: "translateX(0)" }],
        { duration: WALK_MS, easing: "cubic-bezier(.25, .1, .35, 1)", fill: "both" }).finished.then(() => {
        card.classList.remove("is-walking");
        card.classList.add("is-here");
      }, () => {});
    });
    at(HELLO_MS - 450, () => card.classList.add("is-leaving"));
    at(HELLO_MS, () => card.remove());
  }

  function play() {
    cancel();
    if (!ruleEl || !ruleBtn) return;
    mini?.classList.remove("is-shown", "is-hopping");
    if (mini?.parentElement?.hasAttribute("data-mascot-dock")) mini.parentElement.hidden = true;
    running = true;
    signal(true);
    startW = window.innerWidth;
    listen(true);
    const tour = () => {
      if (compact) runCompact();
      else if (restHidden) run();
      else runOpen();
    };
    if (withMascot) { hello(); at(HELLO_MS, tour); }
    else tour();
  }

  /** A later visit, the tour long seen: the mascot comes back to his place by himself,
   *  a few seconds after the page settled, with a hop, as long as he rides on the tab.
   *  In his tray (after his first days) he is just there: no entrance, nothing moving. */
  function rest({ delay = 4000 } = {}) {
    // Only where a topic bar gives him a place: a page without one would get a floating
    // corner button on every visit, which is exactly the clutter this is meant to avoid.
    if (!withMascot || mini || !document.querySelector("[data-mascot-dock]")) return;
    if (!onTab()) return park(null, { quiet: true });
    const go = () => { if (!running && !mini) park(null); };
    setTimeout(() => {
      if (document.visibilityState === "visible") go();
      else document.addEventListener("visibilitychange", go, { once: true });
    }, calm() ? 0 : delay);
  }

  return { play, cancel, rest, get running() { return running; } };
}
