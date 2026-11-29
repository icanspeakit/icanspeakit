// The practice counter's rules, the pure part: what counts as active time and which reports are
// believable. Port of deutschacademy lib/lernZaehlerRegeln.js (76b341aa and the commits after it).
// Used by ./lernZaehler.js, ./uebungTrack.js and ./progress.js. zaehle_lernen() in
// supabase/migrations/20261129120000_lern_zaehler.sql checks the same limits again: keep the two
// in step.
export const BEREICHE = ["grammatik", "wortschatz", "fuehrerschein", "hoeren", "lesen", "kultur", "schreiben", "sprechen", "aussprache", "pruefung", "kartenset", "sonst", "spiel"];

const MAX_ABSTAND_MS = 60_000; // a longer pause between two answers counts as 60 s
export const MAX_ANTWORTEN = 200;
const MAX_SEK = 1800;

/** Active time between two answers: an open background tab never adds more than this. */
export const aktiverAbstand = (vorherMs, jetztMs) => Math.min(Math.max(jetztMs - vorherMs, 0), MAX_ABSTAND_MS);

/** The seconds a report may claim. A re-checked item adds time but no answer, so it is capped here. */
export const sekDerUebung = (aktivMs, gesamt) => Math.min(Math.round(aktivMs / 1000), gesamt * 60, MAX_SEK);
export const sekDesSpiels = (sek) => Math.min(Math.max(Math.round(Number(sek) || 0), 0), MAX_SEK);

/** One day from this browser and from the account: per value the higher one, nothing gets lost. */
export const tagZusammen = (alt, r) => ({
  sek: Math.max(alt.sek, r.aktiv_sek || 0),
  richtig: Math.max(alt.richtig, r.richtig || 0),
  antworten: Math.max(alt.antworten, r.antworten || 0),
});

/** A report, untrusted. @returns {{ bereich: string, richtig: number, gesamt: number, sek: number } | null} */
export function pruefeMeldung(m) {
  const { bereich, richtig, gesamt, sek } = m ?? {};
  if (!BEREICHE.includes(bereich)) return null;
  if (![richtig, gesamt, sek].every((n) => Number.isInteger(n) && n >= 0)) return null;
  if (richtig > gesamt || gesamt > MAX_ANTWORTEN) return null;
  if (bereich === "spiel") {
    if (gesamt !== 0 || sek > MAX_SEK) return null;
  } else if (gesamt < 1 || sek > Math.min(gesamt * 60, MAX_SEK)) {
    return null; // an exercise counts from its first answer on
  }
  return { bereich, richtig, gesamt, sek };
}

// The public numbers (home-page block, upstream lernZaehlerAnzeige.js): only real totals, rounded
// down, so "over 750" never promises more than was measured. A number under its threshold is left
// out; with all three under, there is no block at all.
const SCHWELLEN = [
  { key: "stunden", ab: 100, wert: (s) => Math.floor((Number(s.aktiv_sek) || 0) / 3600) },
  { key: "richtig", ab: 5000, wert: (s) => Number(s.richtig) || 0 },
  { key: "uebungen", ab: 1000, wert: (s) => Number(s.uebungen) || 0 },
];

/** The next round step strictly below `n` ("over" stays true at exactly 750): 763 → 750, 3,280 → 3,200, 48,312 → 48,000. */
export function abgerundet(n) {
  const stufe = n < 1000 ? 50 : n < 10_000 ? 100 : n < 100_000 ? 1000 : 10_000;
  return Math.floor((n - 1) / stufe) * stufe;
}

/** @returns {{ key: string, n: number }[]} what to show, [] for no block */
export function anzeigeZahlen(summe) {
  if (!summe) return [];
  return SCHWELLEN.map((z) => ({ key: z.key, wert: z.wert(summe), ab: z.ab }))
    .filter((z) => z.wert >= z.ab)
    .map((z) => ({ key: z.key, n: abgerundet(z.wert) }));
}
