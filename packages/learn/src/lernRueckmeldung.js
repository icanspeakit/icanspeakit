// A short note when an exercise ends: "+3 min · 8/10 correct". Port of deutschacademy
// lib/lernRueckmeldung.js (853a7715). Loaded by ./uebungTrack.js only then. It sits under the
// header, where it covers neither the consent banner nor the next exercise's buttons.
import { getLang, loadDict, translate } from "virtual:icanspeak/app/lib/i18n.js";

const DAUER_MS = 3500;
let aktuell = null;

/** Under 30 s no time is named: rounding up to "1 min" would claim too much. */
export const minutenText = (sek) => (sek >= 30 ? Math.max(1, Math.round(sek / 60)) : null);

export async function zeigeRueckmeldung({ sek, richtig, gesamt }) {
  try {
    const dict = await loadDict(getLang());
    const min = minutenText(sek);
    const quote = translate(dict, "lern.fertig.richtig", { richtig, gesamt });
    const text = min == null ? quote : `${translate(dict, "lern.fertig.min", { n: min })} · ${quote}`;
    aktuell?.remove();
    const el = document.createElement("div");
    el.setAttribute("role", "status");
    el.className = "lern-rueckmeldung";
    el.textContent = text;
    el.style.cssText = "position:fixed;top:78px;left:50%;transform:translateX(-50%);z-index:1200;max-width:calc(100vw - 32px);padding:8px 16px;border-radius:999px;border:1px solid var(--border);background:var(--surface-card);color:var(--ink);font-size:.9375rem;box-shadow:0 6px 20px rgb(15 23 42 / .14);pointer-events:none;white-space:nowrap;opacity:0;transition:opacity .2s";
    document.body.append(el);
    aktuell = el;
    requestAnimationFrame(() => { el.style.opacity = "1"; });
    setTimeout(() => {
      el.style.opacity = "0";
      setTimeout(() => { el.remove(); if (aktuell === el) aktuell = null; }, 250);
    }, DAUER_MS);
  } catch {}
}
