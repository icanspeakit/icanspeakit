// Zen mode of the grammar topic page (components/ZenMode.astro has the buttons and the CSS).
// Port of deutschacademy ZenModus.astro (8e1161b2). The state is <html data-zen>: every ancestor
// of <main> gets data-zen-path, what stands beside that path gets data-zen-hide, and the CSS does
// the rest. It stays on (localStorage "da-zen"), on the next topic too. Out: ✕, Esc, or a click on
// the empty margin; Z switches. ?zen=1 / ?zen=0 force it.
//
// Unlike upstream, only what is there when Zen comes on is marked, and the list below is never
// marked: dialogs, the rule tour, the rule's focus view, the lesson bar and live practice are
// added to <body> and have to stay usable.
import { track } from "@icanspeak/core/track.js";

const KEY = "da-zen";
const KEEP = "script, style, link, dialog, [role='dialog'], [aria-modal='true'], [popover], [data-consent], [hidden], .zen-off, .topic-draft, .ri-overlay, .vp-rule-scrim, [class^='lu-'], [class^='ut-']";
// While one of these is on screen, Esc, Z and a click beside it belong to it.
const OWNS_INPUT = "dialog[open], [aria-modal='true'], .ri-overlay, .share-menu, details.lm-dd[open], details.sl-dd[open], #vp-page[data-rule-max], .ap-regel-open .ap-drawer";

export function mountZenMode() {
  const root = document.documentElement;
  const main = document.querySelector("main");
  const enter = document.querySelector("[data-zen-on-btn]");
  const leave = document.querySelector("[data-zen-off-btn]");
  if (!main || !enter || !leave) return;
  const on = () => root.hasAttribute("data-zen");
  const wide = matchMedia("(min-width: 1001px)"); // the split layout (verben-praepositionen.css)

  // Beside the printer on a desktop, at the toolbar's start on a phone (the printer's row is not
  // shown there); floating where the page has no exercise toolbar (the article trainer).
  const place = () => {
    const bar = main.querySelector(".vp-ex-toolbar");
    if (!bar || getComputedStyle(bar).display === "none") return;
    const print = wide.matches && bar.querySelector(".ga-print");
    enter.classList.add("zen-on--bar");
    if (print) print.after(enter);
    else bar.prepend(enter);
  };

  const mark = (next) => {
    document.querySelectorAll("[data-zen-path]").forEach((el) => el.removeAttribute("data-zen-path"));
    document.querySelectorAll("[data-zen-hide]").forEach((el) => el.removeAttribute("data-zen-hide"));
    main.toggleAttribute("data-zen-main", next);
    if (!next) return;
    for (let el = main; el.parentElement && el.parentElement !== root; el = el.parentElement) {
      el.parentElement.setAttribute("data-zen-path", "");
      for (const side of el.parentElement.children) {
        if (side !== el && !side.matches(KEEP)) side.setAttribute("data-zen-hide", "");
      }
    }
  };

  // The ✕ is nearly invisible and shows when the mouse moves or the page is scrolled back up.
  let timer = 0;
  const wake = () => {
    root.setAttribute("data-zen-awake", "");
    clearTimeout(timer);
    timer = setTimeout(() => root.removeAttribute("data-zen-awake"), 1800);
  };

  function set(next, byUser = true) {
    // Keep the reader's place: what was near the top of the screen stays there.
    const anchor = document.elementFromPoint(innerWidth / 2, 120)?.closest("section, li, p, h2, h3, .vp-card");
    mark(next);
    leave.hidden = !next;
    root.toggleAttribute("data-zen", next);
    if (byUser) {
      try { next ? localStorage.setItem(KEY, "1") : localStorage.removeItem(KEY); } catch {}
      track(next ? "zen_on" : "zen_off", { path: location.pathname });
    }
    if (anchor && main.contains(anchor) && scrollY > 200) anchor.scrollIntoView({ block: "start" });
    if (next) wake();
    requestAnimationFrame(() => dispatchEvent(new Event("resize")));
  }

  // Looked at before anyone handles the event: the dialog or menu closes itself on the way.
  let taken = false;
  const look = () => {
    const sheet = !wide.matches && main.dataset.rule === ""; // the phone's open rule sheet (ruleColumn.js)
    taken = sheet || root.hasAttribute("data-praes") ||
      [...document.querySelectorAll(OWNS_INPUT)].some((el) => el.getClientRects().length > 0);
  };
  document.addEventListener("keydown", look, true);
  document.addEventListener("click", look, true);

  enter.addEventListener("click", () => set(true));
  leave.addEventListener("click", () => set(false));
  document.addEventListener("keydown", (e) => {
    if (taken || e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target.closest?.("input, textarea, select, [contenteditable]:not([contenteditable='false'])")) return;
    if (e.key === "Escape" && on()) set(false);
    else if (e.key === "z" || e.key === "Z") set(!on());
  });
  // A click on the empty margin (not on the rule, an exercise or a button) ends Zen.
  document.addEventListener("click", (e) => {
    if (taken || !on() || e.button !== 0 || String(getSelection() ?? "").length) return;
    const el = e.target;
    if (el === root || el === document.body || el === main || el.hasAttribute?.("data-zen-path")) set(false);
  });

  let lastY = scrollY;
  addEventListener("mousemove", () => on() && wake(), { passive: true });
  addEventListener("scroll", () => {
    if (on() && scrollY < lastY - 8) wake();
    lastY = scrollY;
  }, { passive: true });

  place();
  wide.addEventListener("change", place);
  const forced = new URLSearchParams(location.search).get("zen");
  let stored = false;
  try { stored = localStorage.getItem(KEY) === "1"; } catch {}
  if (forced === "1" || (forced !== "0" && stored)) set(true, forced === "1");
}
