// Section jumps on the reference lists ([ref] pages, styles/nachschlagen.css): glide to the
// section, clear of the sticky search bar, then light it for a moment with the others dimmed,
// so the learner sees where on the page they are. On arrival with #section (components/
// NrArrive.astro keeps the browser from jumping first) and on the section chips.
// Any wheel, touch or key stops the glide. Port of deutschacademy 46e006da.

const STOP_EVENTS = ["wheel", "touchstart", "keydown"];
const ARRIVE_DELAY = 550; // let the header be seen first, then go down
const SPOT_MS = 2800; // same length as the nr-spot animation

/** Call after the page's own filtering (?q=) has run, so a filtered-out section is skipped. */
export function mountNachschlagenJump() {
  const page = document.getElementById("nr-page");
  if (!page) return;
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  let spotTimer = 0;
  let run = 0; // a newer jump takes over from the one still moving

  const spotlight = (sec) => {
    clearTimeout(spotTimer);
    page.querySelectorAll(".nr-section.is-spot").forEach((x) => x.classList.remove("is-spot"));
    void sec.offsetWidth; // restart the glow when the same chip is pressed twice
    sec.classList.add("is-spot");
    page.classList.add("is-spotting");
    spotTimer = window.setTimeout(() => {
      page.classList.remove("is-spotting");
      sec.classList.remove("is-spot");
    }, SPOT_MS);
  };

  const glide = (sec, stopped) => new Promise((done) => {
    // Clear of the sticky search bar, whatever its height (the chips wrap to two rows).
    const tools = page.querySelector(".nr-tools");
    const ts = tools && getComputedStyle(tools);
    const stuck = ts?.position === "sticky" ? (parseFloat(ts.top) || 0) + tools.offsetHeight + 12 : 0;
    const margin = Math.max(parseFloat(getComputedStyle(sec).scrollMarginTop) || 0, stuck);
    const root = document.documentElement;
    const from = scrollY;
    // Measured on every frame: rules may fold while we move, and the section moves with them.
    const target = () => Math.max(0, Math.min(sec.getBoundingClientRect().top + scrollY - margin, root.scrollHeight - innerHeight));
    const dist = Math.abs(target() - from);
    const prev = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";
    const finish = () => {
      root.style.scrollBehavior = prev;
      done();
    };
    if (calm.matches || dist < 4) {
      scrollTo(0, target());
      return finish();
    }
    const ms = Math.min(1500, Math.max(600, 450 + dist * 0.35));
    const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
    const t0 = performance.now();
    const step = (now) => {
      const t = Math.max(0, Math.min(1, (now - t0) / ms));
      if (stopped()) return finish();
      scrollTo(0, from + (target() - from) * ease(t));
      if (t < 1) return requestAnimationFrame(step);
      finish();
    };
    requestAnimationFrame(step);
  });

  const goTo = (id, delay = 0) => {
    const sec = document.getElementById(id);
    if (!sec?.matches("[data-nr-section]") || sec.hidden) return false;
    const mine = ++run;
    let byUser = false;
    const stop = () => { byUser = true; };
    // Listening from now on: scrolling during the arrival pause counts too.
    STOP_EVENTS.forEach((ev) => addEventListener(ev, stop, { passive: true }));
    const release = () => STOP_EVENTS.forEach((ev) => removeEventListener(ev, stop));
    setTimeout(async () => {
      if (mine !== run) return release();
      if (!byUser) await glide(sec, () => byUser || mine !== run);
      release();
      if (mine !== run) return;
      history.replaceState(history.state, "", `#${id}`);
      spotlight(sec);
    }, calm.matches ? 0 : delay);
    return true;
  };

  for (const chip of page.querySelectorAll(".nr-jump-chip")) {
    chip.addEventListener("click", (e) => {
      // New tab / new window clicks stay the browser's.
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const id = chip.hash.slice(1);
      if (!goTo(id)) return;
      e.preventDefault();
      // As a plain anchor would: the next Tab continues inside the section.
      const sec = document.getElementById(id);
      sec.tabIndex = -1;
      sec.focus({ preventScroll: true });
    });
  }

  const arrived = window.__nrJump;
  if (arrived && !goTo(arrived, ARRIVE_DELAY)) history.replaceState(history.state, "", `#${arrived}`);
}
