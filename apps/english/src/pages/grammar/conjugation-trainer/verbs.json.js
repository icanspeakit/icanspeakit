// /grammar/conjugation-trainer/verbs.json: every lexicon verb with forms, packed for the trainer
// (src/course/conjugationTrainer.js packVerb: [lemma, he-form, past, participle, level, rank,
// gloss]). Static, built with the site; the page fetches it once.
import { all } from "../../../lib/lexicon.js";
import { HELP_LANGS } from "../../../lib/textHelp.js";
import { packVerb } from "../../../course/conjugationTrainer.js";

export function GET() {
  const langs = HELP_LANGS.map((l) => l.code).filter((c) => c !== "en");
  const verbs = all().map((w, i) => packVerb(w, w.rank ?? i, langs)).filter(Boolean);
  return new Response(JSON.stringify({ verbs }), { headers: { "Content-Type": "application/json" } });
}
