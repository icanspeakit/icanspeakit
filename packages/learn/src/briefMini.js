// The "In short" box on a grammar topic ([id].astro) folds into one line once it has
// done its job, so the exercises move up (port of deutschacademy 885c8c9c):
//   · with the mascot tour: it is there when the tour starts and folds right after the tour
//     ends, so the learner sees where it went;
//   · tour clicked away: it stays a while longer, then folds;
//   · no tour: it folds after WAIT_MS.
// Not while the pointer or focus is in it. A click on the folded line opens it again, and
// then it stays open. Desktop only: on a phone the box is the lookup line alone.
// The tour says when it runs through <html data-rule-tour> and "da:rule-tour" (ruleIntro.js).

const WAIT_MS = 20000;
const AFTER_TOUR_MS = 1400;
const AFTER_CANCEL_MS = 8000;

/** @param {HTMLElement | null} box  .vp-brief */
export function mountBriefMini(box) {
  if (!box) return;
  const wide = matchMedia("(min-width: 1001px)");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  let timer = 0;
  let pinned = false;
  const isMini = () => box.classList.contains("is-mini");

  const morph = (mini) => {
    if (isMini() === mini) return;
    const from = box.offsetHeight;
    box.classList.toggle("is-mini", mini);
    if (mini) {
      box.setAttribute("role", "button");
      box.setAttribute("aria-expanded", "false");
      box.tabIndex = 0;
    } else {
      box.removeAttribute("role");
      box.removeAttribute("aria-expanded");
      box.removeAttribute("tabindex");
    }
    const to = box.offsetHeight;
    if (calm.matches || !from || !to) return;
    box.animate([{ height: `${from}px`, overflow: "hidden" }, { height: `${to}px`, overflow: "hidden" }],
      { duration: 460, easing: "cubic-bezier(.3, 0, .2, 1)" });
    // The content of an opened box fades in instead of popping.
    if (!mini) for (const el of box.children) el.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 360, delay: 120, fill: "backwards" });
  };

  const later = (ms) => {
    clearTimeout(timer);
    if (pinned || !wide.matches) return;
    timer = setTimeout(() => {
      // Being read or worked in: ask again in a moment.
      if (box.matches(":hover, :focus-within")) return later(4000);
      morph(true);
    }, ms);
  };

  const open = (e) => {
    if (!isMini()) return;
    e.preventDefault();
    pinned = true;
    clearTimeout(timer);
    morph(false);
    box.querySelector(".vp-brief-more")?.focus({ preventScroll: true });
  };
  box.addEventListener("click", open);
  box.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") open(e); });

  window.addEventListener("da:rule-tour", (e) => {
    if (e.detail?.on) clearTimeout(timer);
    else later(e.detail?.how === "done" ? AFTER_TOUR_MS : AFTER_CANCEL_MS);
  });
  // A phone turned wide (or a window made wider) starts its own wait.
  wide.addEventListener("change", () => { if (wide.matches && !isMini()) later(WAIT_MS); });
  if (!document.documentElement.hasAttribute("data-rule-tour")) later(WAIT_MS);
}
