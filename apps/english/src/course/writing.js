// The writing plugin (docs/shared-engine/PLAN.md §2): the English writing check's own rules (the
// findings the course adds to LanguageTool's), the task's word range and LanguageTool's language
// code. Used by src/lib/schreibKorrektur.js. Moved from there unchanged. Plain JS, no imports
// but the plugin contract.
import { definePlugin } from "@icanspeak/core/language.js";

// A sentence that starts like this is a question. "Have", "Do" and "Will" are left out on
// purpose: "Have a great trip.", "Do come round." and the name Will start statements too.
const QUESTION_START = /^(What|Where|When|Who|Whose|Why|How|Which|Can|Could|Would|Shall|Should|Are|Is|Was|Were|Does|Did|Do you|Have you|Has|May|Might)\b/;
// The lower-case pronoun "i" (also in "i'm", "i've"), but not "i.e." or a list item "i)".
const LOWER_I = /(?<![\p{L}\d.'’-])i(?=['’\s,!?;:]|$)/gu;

export function ownRules(text, task) {
  const out = [];
  const add = (cat, offset, length, message, replacements = []) => out.push({ cat, offset, length, message, replacements, source: "own" });

  // 1. "I" is always a capital letter.
  for (const m of text.matchAll(LOWER_I)) {
    add("rechtschreibung", m.index, 1, "“I” is always written with a capital letter.", ["I"]);
  }

  // 2. Sentence ends: a question needs "?", and the text needs a final mark.
  const sentences = [...text.matchAll(/[^.!?\n]+[.!?]*/g)];
  for (const s of sentences) {
    const raw = s[0];
    const body = raw.trimEnd();
    const lead = raw.length - raw.trimStart().length;
    const sentence = body.trimStart();
    if (!sentence || sentence.split(/\s+/).length < 3) continue; // "Dear Mira," and the sign-off are not sentences
    const endAt = s.index + body.length;
    const lastWord = sentence.match(/(\S+)$/)[1];
    const wordAt = endAt - lastWord.length;
    if (QUESTION_START.test(sentence) && !/[?!]$/.test(sentence)) {
      add("satzzeichen", wordAt, lastWord.length, "A question ends with a question mark.", [lastWord.replace(/[.]$/, "") + "?"]);
    } else if (!/[.!?:]$/.test(sentence) && s.index + lead + sentence.length === text.trimEnd().length && !/,$/.test(sentence)) {
      add("satzzeichen", wordAt, lastWord.length, "The sentence needs a full stop at the end.", [`${lastWord}.`]);
    }
  }

  // 3. Three sentences in a row that start with "I".
  let run = 0;
  for (const s of sentences) {
    const sentence = s[0].trimStart();
    if (/^I\b/.test(sentence)) {
      run++;
      if (run === 3) add("ausdruck", s.index + (s[0].length - sentence.length), 1, "Three sentences in a row start with “I”. Start one differently: “Unfortunately …”, “On Saturday …”, “Then …”.");
    } else run = 0;
  }

  // 4. A message, email or letter needs a greeting and a sign-off.
  if (["nachricht", "email", "brief"].includes(task?.type)) {
    const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
    if (lines.length && !/^(Dear|Hi|Hello|Hey|Good (morning|afternoon|evening)|To whom it may concern)\b/i.test(lines[0])) {
      add("ausdruck", 0, 0, "A greeting is missing at the start, e.g. “Hi Mira,” or “Dear Mrs Clarke,”.");
    }
    const tail = lines.slice(-3).join(" ");
    if (lines.length > 1 && !/(regards|wishes|Yours|Love\b|Thanks|Thank you|See you|Speak soon|Take care|Cheers|All the best|Best\b|x{1,3}$)/i.test(tail)) {
      add("ausdruck", text.trimEnd().length, 0, "A sign-off is missing at the end, e.g. “Best wishes,” or “Kind regards,”.");
    }
  }
  return out;
}

/** "(30–40 words)" in the task situation, or null. */
export function wordRange(task) {
  const m = (task?.situation ?? "").match(/(\d+)\s*[–-]\s*(\d+)\s*(words|Wörter)/);
  return m ? { min: +m[1], max: +m[2] } : null;
}

export default definePlugin("writing", { languageTool: "en-GB", ownRules, wordRange });
