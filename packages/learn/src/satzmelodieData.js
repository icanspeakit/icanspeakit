// Satzmelodie (the intonation page): the lines that get a recording, and where each file lives.
// (Not to be confused with satzmelodie.js, the pitch analysis behind the pronunciation check.)
// One list for scripts/generate-satzmelodie-audio.mjs and the page, so both find the same
// file. Text + kind go into the name: a statement and the same words as a question are
// different recordings of the same words.
//
// Shared engine (extract-pronunciation): a factory, because scripts/check-satzmelodie.mjs loads
// it in plain Node. Each app's src/lib/satzmelodieData.js applies it to its own
// src/data/satzmelodie.json, its satzSlug (src/lib/audioSlug.js) and its line marks.

export const AUDIO_DIR = "/audio/satzmelodie";

/**
 * @param {{ data: { families: any[], stress: any[], rules: any[] },
 *           satzSlug: (text: string) => string,
 *           marks: Record<"aussage" | "echo" | "ausruf", [string, string]> }} options
 *   marks: the opening and closing mark of each line type built from a family's base
 *   (Spanish ¿…? ¡…!, the others only the closing mark)
 */
export function createSatzmelodieData({ data, satzSlug, marks }) {
  const MARKS = marks;
  /** The statement base said as a type: base + echo → the base as a question. */
  const baseAs = (base, type) => `${MARKS[type][0]}${base}${MARKS[type][1]}`;

  function familyLines(f) {
    return [
      { type: "aussage", text: baseAs(f.base, "aussage") },
      { type: "jn", text: f.jn },
      { type: "w", text: f.w },
      { type: "echo", text: baseAs(f.base, "echo") },
      { type: "ausruf", text: baseAs(f.base, "ausruf") },
    ];
  }

  const stressText = (s) => s.words.join(" ");
  const ruleText = (r) => r.parts.map((p) => p.t).join(" ");

  function audioKey(kind, text) {
    return `${AUDIO_DIR}/${kind}-${satzSlug(text)}.mp3`;
  }

  /** Every line to voice: { kind, text, src, type?, stress?, parts? }. */
  function allLines() {
    const out = [];
    for (const f of data.families) for (const l of familyLines(f)) out.push({ kind: l.type, type: l.type, text: l.text, src: audioKey(l.type, l.text) });
    data.stress.forEach((s, i) => {
      const text = stressText(s);
      out.push({ kind: `stress-${s.k}`, text, stress: s, src: audioKey(`stress-${s.k}`, text) });
    });
    for (const r of data.rules) {
      const text = ruleText(r);
      out.push({ kind: `rule-${r.id}`, text, parts: r.parts, src: audioKey(`rule-${r.id}`, text) });
    }
    return out;
  }

  return { AUDIO_DIR, MARKS, baseAs, familyLines, stressText, ruleText, audioKey, allLines };
}
