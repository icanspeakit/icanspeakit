// One exercise "set" at a time, for the practice counter and the short note when an exercise
// ends. Port of the counter part of deutschacademy lib/uebungTrack.js (76b341aa, 22c2a892,
// 853a7715); icanspeak sends no PostHog exercise events, so that half is not here.
//
// progress.js calls in from recordAttempt() / recordSession(), ./versuche.js endSet() from
// uebungEnde(). The answers of one exercise (one ref; the page path when the caller passes none)
// form a set; a re-check of the same item replaces its result. The set ends when the engine says
// so, when another exercise starts, at 200 items, or when the page is left. Then:
//   - one anonymous report to the practice counter (./lernZaehler.js; off unless the course
//     switches features.lernZaehler on), from the first answer on;
//   - "+3 min · 8/10 correct" for a moment (./lernRueckmeldung.js), not on the way out of the
//     page and not for fewer than 3 answers.
// Active time is the gaps between answers, each at most 60 s, never the time the tab was open.
import { aktiverAbstand, sekDerUebung, MAX_ANTWORTEN } from "./lernZaehlerRegeln.js";
import { zaehleLernen } from "./lernZaehler.js";

const BEREICH = { g: "grammatik", w: "wortschatz", f: "fuehrerschein", h: "hoeren", l: "lesen", k: "kultur", s: "schreiben", sp: "sprechen", a: "aussprache", x: "pruefung", vs: "kartenset" };
const bereichVon = (ref) => BEREICH[String(ref).split(":")[0]] ?? "sonst";

let open = null; // { ref, items: {key: bool}, seq, scored, zuletzt, aktivMs }
let inited = false;

function init() {
  if (inited) return;
  inited = true;
  addEventListener("pagehide", () => finish(true));
}

function begin(ref) {
  open = { ref, items: {}, seq: 0, scored: false, zuletzt: Date.now(), aktivMs: 0 };
}

function finish(weg = false) {
  if (!open) return;
  const set = open;
  open = null;
  if (!set.scored) return;
  const results = Object.values(set.items);
  const gesamt = Math.min(results.length, MAX_ANTWORTEN);
  if (!gesamt) return;
  const richtig = Math.min(results.filter(Boolean).length, gesamt);
  const sek = sekDerUebung(set.aktivMs, gesamt);
  zaehleLernen({ bereich: bereichVon(set.ref), richtig, gesamt, sek });
  if (!weg && gesamt >= 3) import("./lernRueckmeldung.js").then((m) => m.zeigeRueckmeldung({ sek, richtig, gesamt })).catch(() => {});
}

const refOf = (ref) => ref || `p:${location.pathname}`;

/** One graded answer (from progress.recordAttempt). */
export function uebungAntwort({ ref, skill, correct, item }) {
  try {
    if (!skill || typeof window === "undefined") return;
    init();
    const r = refOf(ref);
    if (open && open.ref !== r) finish();
    if (!open) begin(r);
    const key = item == null ? `#${open.seq++}` : String(item);
    open.items[key] = !!correct;
    const jetzt = Date.now();
    open.aktivMs += aktiverAbstand(open.zuletzt, jetzt);
    open.zuletzt = jetzt;
    open.scored = true;
    if (Object.keys(open.items).length >= MAX_ANTWORTEN) finish();
  } catch {}
}

/** Practice without right/wrong (from progress.recordSession): starts a set, counts no answer. */
export function uebungSession({ ref, skill }) {
  try {
    if (!skill || typeof window === "undefined") return;
    init();
    const r = refOf(ref);
    if (open && open.ref !== r) finish();
    if (!open) begin(r);
  } catch {}
}

/** The engine knows the exercise is over (./versuche.js endSet). */
export function uebungEnde(ref) {
  try {
    if (open && (!ref || open.ref === ref)) finish();
  } catch {}
}
