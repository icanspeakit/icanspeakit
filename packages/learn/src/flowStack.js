// Rule chains on the topic pages ("who? I › whom? me › …", .vp-flow in [id].astro): on one line
// when they fit, otherwise one step per line with the arrows in their own column, so a wrap never
// leaves a ragged "two chips, then one, then one" layout. CSS can't see a wrap, so we measure.
// Port of deutschacademy 10246f84; the .is-stacked rules are in verben-praepositionen.css.
// Browser-only (called from the page's client script).
export function mountFlowStack(root = document) {
  const flows = [...root.querySelectorAll(".vp-flow")];
  if (!flows.length) return;
  const check = (flow) => {
    flow.classList.remove("is-stacked");
    const pairs = flow.querySelectorAll(".vp-flow-pair");
    if (pairs.length < 2 || !flow.offsetWidth) return;
    const top = pairs[0].offsetTop;
    if ([...pairs].some((p) => Math.abs(p.offsetTop - top) > 4)) flow.classList.add("is-stacked");
  };
  if (typeof ResizeObserver === "undefined") return flows.forEach(check);
  // Watch the parent: the flow's own width doesn't change when it switches layout.
  const ro = new ResizeObserver((entries) => {
    for (const e of entries) e.target.querySelectorAll(":scope > .vp-flow").forEach(check);
  });
  new Set(flows.map((f) => f.parentElement)).forEach((p) => p && ro.observe(p));
}
