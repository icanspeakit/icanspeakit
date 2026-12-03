// The writing plugin (docs/shared-engine/PLAN.md §2): the French writing check's own rules (the
// findings the course adds to LanguageTool's), the task's word range and LanguageTool's language
// code. Used by src/lib/schreibKorrektur.js. Moved from there unchanged. Plain JS, no imports
// but the plugin contract.
import { definePlugin } from "@icanspeak/core/language.js";

// Only words that make a sentence a question beyond doubt count here.
const QUESTION_START = /^(Est-ce que|Pourquoi|Pouvez-vous|Pourriez-vous|Avez-vous|Auriez-vous|Peux-tu|Pourrais-tu|Où est|Où sont|Quand est|Combien de)(?![\p{L}])/u;
const NBSP = " ";
// Only words with one possible spelling, so the hint can't be wrong: "a/à", "ou/où", "sur/sûr",
// "du/dû" depend on the sentence and are left to a person.
const ALWAYS_ACCENT = {
  deja: "déjà", tres: "très", apres: "après", etre: "être", eleve: "élève", eleves: "élèves", ecole: "école",
  francais: "français", francaise: "française", etudiant: "étudiant", etudiante: "étudiante", etudes: "études",
  probleme: "problème", problemes: "problèmes", systeme: "système", theme: "thème", mere: "mère", pere: "père",
  frere: "frère", meme: "même", cafe: "café", voila: "voilà", bientot: "bientôt", plutot: "plutôt", aout: "août",
  fevrier: "février", decembre: "décembre", ete: "été", numero: "numéro", telephone: "téléphone", prefecture: "préfecture",
  reponse: "réponse", recu: "reçu", lecon: "leçon", garcon: "garçon", dejeuner: "déjeuner", reunion: "réunion",
  quartier: "quartier", appartement: "appartement", resume: "résumé", demenagement: "déménagement", demenager: "déménager",
  adresse: "adresse", cote: "côté", hopital: "hôpital", pret: "prêt", ecrire: "écrire", ecris: "écris", echeance: "échéance",
  eteint: "éteint", electricite: "électricité", memoire: "mémoire", medecin: "médecin", sante: "santé", securite: "sécurité",
  societe: "société", presente: "présente", cordialement: "cordialement", desole: "désolé", desolee: "désolée",
  ca: "ça", a_bientot: "à bientôt",
};
delete ALWAYS_ACCENT.quartier; delete ALWAYS_ACCENT.appartement; delete ALWAYS_ACCENT.adresse;
delete ALWAYS_ACCENT.cordialement; delete ALWAYS_ACCENT.a_bientot;
// "Le Lundi", "en Mars": days and months take a small letter in French. Letter lookarounds,
// because \b counts "é" as a word break.
const CAPITAL_DATE = /(?<=(?<!\p{L})(?:le|ce|du|chaque|prochain)\s)(?:Lundi|Mardi|Mercredi|Jeudi|Vendredi|Samedi|Dimanche)(?!\p{L})|(?<=(?:(?<!\p{L})(?:en|de|mi|début|fin)\s|d'|\d\s|1er\s))(?:Janvier|Février|Mars|Avril|Mai|Juin|Juillet|Août|Septembre|Octobre|Novembre|Décembre)(?!\p{L})/gu;
// Fixed errors: wrong in any sentence these words can appear in.
const MASC = "problème|logement|document|appartement|dossier|travail|courriel|bureau|contrat|loyer|titre|chauffage|immeuble|rendez-vous|certificat|justificatif|formulaire";
const FEM = "maison|lettre|demande|réunion|facture|chambre|adresse|attestation|préfecture|mairie|caution|carte|date|candidature|réclamation|réponse|signature|pièce";
const FIXED = [
  [new RegExp(`(?<!\\p{L})(la|une) (${MASC})(?!\\p{L})`, "giu"), (m) => `${m[1].toLowerCase() === "la" ? "le" : "un"} ${m[2]}`, "This noun is masculine."],
  [new RegExp(`(?<!\\p{L})(le|un) (${FEM})(?!\\p{L})`, "giu"), (m) => `${m[1].toLowerCase() === "le" ? "la" : "une"} ${m[2]}`, "This noun is feminine."],
  [/(?<!\p{L})à le(?!\p{L})/giu, () => "au", "“à” + “le” contracts to “au”."],
  [/(?<!\p{L})à les(?!\p{L})/giu, () => "aux", "“à” + “les” contracts to “aux”."],
  [/(?<!\p{L})de le(?!\p{L})/giu, () => "du", "“de” + “le” contracts to “du”."],
  [/(?<!\p{L})de les(?!\p{L})/giu, () => "des", "“de” + “les” contracts to “des”."],
  [/(?<!\p{L})[Jj]e (ai|aime|habite|arrive|écris|attends|espère|étais|essaie|ouvre)(?!\p{L})/gu, (m) => `j'${m[1]}`, "“je” elides before a vowel or mute h: “j'ai”, “j'habite”."],
  [/(?<!\p{L})[Cc]e est(?!\p{L})/gu, () => "c'est", "“ce” + “est” becomes “c'est”."],
  [/(?<!\p{L})[Ss]i (il|ils)(?!\p{L})/gu, (m) => `s'${m[1]}`, "“si” elides before “il”/“ils”: “s'il vous plaît”, “s'ils”."],
  [/(?<!\p{L})que (il|elle|ils|elles|on)(?!\p{L})/giu, (m) => `qu'${m[1]}`, "“que” elides before a vowel: “qu'il”, “qu'elle”."],
  [/(?<!\p{L})([Jj]e|[Ii]l|[Ee]lle|[Oo]n) à (été|fait|eu|dit|reçu|pris|vu)(?!\p{L})/gu, (m) => `${m[1]} a ${m[2]}`, "“a” (from “avoir”) takes no accent: “il a été”."],
  [/(?<!\p{L})[Jj]e suis (\d+) ans(?!\p{L})/gu, (m) => `j'ai ${m[1]} ans`, "French gives age with “avoir”: “j'ai 30 ans”."],
  [/(?<!\p{L})très beaucoup(?!\p{L})/giu, () => "beaucoup", "“Très” does not go with “beaucoup”: say “beaucoup” or “très bien”."],
];
const GREETING = /^(Bonjour|Bonsoir|Salut|Coucou|Madame|Monsieur|Mesdames|Chère?s?|Chères|À l'attention|A l'attention|Objet)(?![\p{L}])/iu;
const SIGN_OFF = /(cordialement|salutations|bien à vous|bien a vous|amicalement|bises?|bisous|à bientôt|a bientot|à très bientôt|à plus|merci|bonne (journée|soirée)|veuillez agréer|je vous prie d'agréer|dans l'attente|amitiés|je t'embrasse|à demain|à samedi|à dimanche)/iu;
const count = (s, ch) => s.split(ch).length - 1;
const keepCase = (src, fix) => (src[0] === src[0].toUpperCase() ? fix[0].toUpperCase() + fix.slice(1) : fix);

export function ownRules(text, task) {
  const out = [];
  const add = (cat, offset, length, message, replacements = []) => out.push({ cat, offset, length, message, replacements, source: "own" });

  // A "sentence" here runs to the next end mark, so "M." and "3e" can cut one in two.
  const sentences = [...text.matchAll(/[^.!?\n]+[.!?]*/g)];
  for (const s of sentences) {
    const raw = s[0];
    const body = raw.trimEnd();
    const lead = raw.length - raw.trimStart().length;
    const sentence = body.trimStart();
    if (!sentence) continue;
    const start = s.index + lead;
    const endAt = s.index + body.length;
    const words = sentence.split(/\s+/);
    const lastWord = words.at(-1);
    // 1. A question that starts like one but has no question mark.
    if (QUESTION_START.test(sentence) && !/[?!]/.test(sentence) && words.length >= 3) {
      add("satzzeichen", endAt - lastWord.length, lastWord.length, "A question ends with “?”, and French puts a non-breaking space before it.", [`${lastWord.replace(/[.,]$/, "")}${NBSP}?`]);
    }
    // 2. The text needs a final mark. A last line of capitalised words is a signature.
    const isLast = start + sentence.length === text.trimEnd().length;
    if (isLast && words.length >= 3 && !/[.!?:,]$/.test(sentence) && words.some((w) => /^\p{Ll}/u.test(w))) {
      add("satzzeichen", endAt - lastWord.length, lastWord.length, "The sentence needs a full stop at the end.", [`${lastWord}.`]);
    }
  }

  // 3. French typography: a space before ? ! ; : (a non-breaking one is the standard; a normal
  //    space is accepted by most readers, no space at all is the mistake English speakers make).
  //    A colon inside a time (10:00) or a web address is left alone.
  for (const m of text.matchAll(/(?<=\p{L}|[)»"0-9])([ ]?)([?!;:])(?=\s|$)/gu)) {
    add("satzzeichen", m.index, m[1].length, "French writes a non-breaking space before ? ! ; and : — “Vous venez ?”, “Attention !”.", [NBSP]);
  }
  // 4. Words that always carry an accent when written correctly.
  for (const m of text.matchAll(/\p{L}+/gu)) {
    const low = m[0].toLowerCase();
    const fix = Object.hasOwn(ALWAYS_ACCENT, low) ? ALWAYS_ACCENT[low] : null;
    if (fix) add("rechtschreibung", m.index, m[0].length, "This word needs its accent. In French it is part of the spelling.", [keepCase(m[0], fix)]);
  }

  // 5. Days and months take a small letter in French.
  for (const m of text.matchAll(CAPITAL_DATE)) {
    add("rechtschreibung", m.index, m[0].length, "Days and months are written with a small letter in French.", [m[0].toLowerCase()]);
  }

  // 6. Fixed errors of gender, contraction, elision and a few verbs.
  for (const [re, fix, msg] of FIXED) {
    for (const m of text.matchAll(re)) add("grammatik", m.index, m[0].length, msg, [keepCase(m[0], fix(m))]);
  }

  // 7. "Je" at the start of three sentences in a row: it reads like a list.
  let run = 0;
  for (const s of sentences) {
    const sentence = s[0].trimStart();
    if (/^(Je|J')(?!\p{L})/u.test(sentence)) {
      run++;
      if (run === 3) add("ausdruck", s.index + (s[0].length - sentence.length), 2, "Three sentences in a row start with “Je”. Vary the start: “Il y a…”, “C'est…”, “Depuis lundi, …”, “Pourriez-vous…”.");
    } else run = 0;
  }

  // 8. A message, email or letter needs a greeting and a sign-off.
  if (["nachricht", "email", "brief"].includes(task?.type)) {
    const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
    // A letter may open with the sender's address and the date, so the greeting can be a few lines down.
    const greeting = lines.slice(0, 8).find((l) => GREETING.test(l));
    if (lines.length && !greeting) {
      add("ausdruck", 0, 0, "A greeting is missing at the start, e.g. “Bonjour Léa,” or “Madame, Monsieur,”.");
    }
    const tail = lines.slice(-4).join(" ");
    if (lines.length > 1 && !SIGN_OFF.test(tail)) {
      add("ausdruck", text.trimEnd().length, 0, "A sign-off is missing at the end, e.g. “Cordialement,” or “À bientôt,”.");
    }
    // 9. The greeting's punctuation: a comma, not a colon; and no comma at all is a gap.
    if (greeting) {
      const lineAt = text.indexOf(greeting);
      if (/[:;]$/.test(greeting)) {
        add("satzzeichen", lineAt + greeting.length - 1, 1, "In French the greeting of an email or letter ends with a comma, not a colon: “Madame, Monsieur,”.", [","]);
      } else if (task.type !== "nachricht" && greeting.split(/\s+/).length <= 6 && !/[,!?]$/.test(greeting) && /^(Bonjour|Bonsoir|Madame|Monsieur|Mesdames|Chère?s?)/iu.test(greeting)) {
        add("satzzeichen", lineAt + greeting.length, 0, "The greeting ends with a comma: “Bonjour Madame Lefèvre,”.", [","]);
      }
    }
  }
  return out;
}

/** "(30–40 words)" or "(80–100 mots)" in the task situation, or null. */
export function wordRange(task) {
  const m = (task?.situation ?? "").match(/(\d+)\s*[–-]\s*(\d+)\s*(words|mots)/);
  return m ? { min: +m[1], max: +m[2] } : null;
}

export default definePlugin("writing", { languageTool: "fr", ownRules, wordRange });
