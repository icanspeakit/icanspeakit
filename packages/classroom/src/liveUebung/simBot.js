// Live üben, a 🧪 simulated learner (only with ?sim next to ?live=PIN): works through the
// exercises the teacher picked like a learner – one pill per tick, then "Check", some right, some
// wrong. Acts through the real buttons, so the answers travel to the board the normal way
// (da:answer → schueler.js → Realtime). Exercises without pills (table, match, build) are left
// alone. Loaded by schueler.js with a dynamic import, never in the normal bundle.
//
// Upstream (deutschacademy) drives it from a site-wide simulation harness (phones in frames,
// window.__daSimBot). icanspeak has no such harness: a top-level tab with ?sim drives itself
// (schueler.js), so a few tabs with ?live=PIN&sim give the teacher a class to test with.
// Port of deutschacademy src/lib/liveUebung/simBot.js (ledger port-live-ueben-review).

const norm = (s) => String(s ?? "").trim().toLowerCase();

/** The accepted answers of one slot: a fill item by index, a story gap by its blank number. */
function answerOf(ex, slot) {
  if (!ex) return null;
  if (ex.type === "fill") return [].concat(ex.items?.[+slot]?.answer ?? []);
  if (ex.type === "story" || ex.type === "wordbank") {
    const seg = (ex.segments ?? []).find((s) => String(s.blank) === String(slot));
    return seg ? [].concat(seg.answer) : null;
  }
  return null;
}

/**
 * data: the topic's JSON; lage(): { name, locked } from schueler.js.
 * Returns the bot step: true = handled (or waiting), false = nothing to do yet (no name).
 */
export function makeBot(data, lage) {
  // Every simulated learner a different one: from shaky to good.
  const skill = 0.4 + Math.random() * 0.45;
  let pause = 0;
  return () => {
    const s = lage();
    if (!s.name) return false;
    if (s.locked) return true;
    if (pause > 0) { pause--; return true; }
    if (Math.random() < 0.2) return true; // thinking

    const cards = [...document.querySelectorAll("[data-ex-index]")].filter((c) => c.offsetParent !== null);
    for (const card of cards) {
      const ex = data.exercises?.[+card.dataset.exIndex];
      const open = [...card.querySelectorAll(".vp-pills")].filter((g) => {
        const bs = [...g.querySelectorAll("[data-val]")];
        return bs.length && !bs.some((b) => b.disabled || b.classList.contains("is-chosen"));
      });
      if (open.length) {
        const bs = [...open[0].querySelectorAll("[data-val]")];
        const right = answerOf(ex, bs[0].dataset.slot) ?? [];
        const hits = bs.filter((b) => right.some((a) => norm(a) === norm(b.dataset.val)));
        const misses = bs.filter((b) => !hits.includes(b));
        const pool = hits.length && (Math.random() < skill || !misses.length) ? hits : misses.length ? misses : bs;
        pool[Math.floor(Math.random() * pool.length)].click();
        return true;
      }
      const check = card.querySelector("[data-fill-check]:not([disabled]):not([aria-disabled='true']), [data-story-check]");
      if (check && card.querySelector(".is-chosen")) {
        check.click();
        pause = 1;
        return true;
      }
    }
    return true; // all done here: wait for the teacher
  };
}
