// "Why not …?": an exercise item's optional `whyNot` = { "wrong answer": "why it does not fit" }.
// The matching every place shares – the topic page (grammarWorkspace.js), the live practice
// board (@icanspeak/classroom liveUebung/lehrkraft.js) and the check
// (@icanspeak/course-scripts/check-whynot.mjs) – so all of them agree on what counts as the
// same answer. Port of deutschacademy src/lib/whyNot.js (docs/whynot.md).
//
// Same answer = equal after: case, spaces (ends and runs), final punctuation (. ! ? … ; :),
// and quote style (“” „“ ‚‘ »« "" '' all one). Table rows are whole sentences, and "The
// heating is fixed" without the full stop is still the sentence the line is about. Case stays
// for the course's polite forms alone (the answer plugin's `polite`, as in answerMatch.js:
// there it is the meaning).
//
// Pure, no DOM, no app imports: the browser binds it to the course in whyNot.js, the check
// script binds it to the app's src/course/answer.js.

/** The three helpers for one course. `polite`: the answer plugin's RegExp, or null. */
export function createWhyNot(polite = null) {
  /** The form of an answer that whyNot keys are compared in. */
  function whyNotKey(s) {
    let v = String(s ?? "")
      .replace(/[„“”‟″«»"]/g, '"')
      .replace(/[‚‘’‛′‹›']/g, "'")
      .replace(/\s+/g, " ")
      .trim();
    // A key that is only a sign ("." "?" on a punctuation topic) keeps it.
    const bare = v.replace(/\s*[.!?…;:]+$/u, "").trim();
    if (bare) v = bare;
    if (!(polite && polite.test(v))) v = v.toLowerCase();
    return v;
  }

  /** The [key, text] line of `whyNot` for this answer, or null. */
  function whyNotFor(whyNot, value) {
    const v = whyNotKey(value);
    if (!v || !whyNot || typeof whyNot !== "object") return null;
    return Object.entries(whyNot).find(([g]) => whyNotKey(g) === v) ?? null;
  }

  /** The whyNot keys the class wrote (`given`: answers), as a test for one key. */
  function whyNotSaid(given) {
    const said = new Set([...given].map(whyNotKey));
    return (g) => said.has(whyNotKey(g));
  }

  return { whyNotKey, whyNotFor, whyNotSaid };
}
