// „Vokabeln vom Foto“: the lexicon's topics, for the proposed name of a new card set
// (page.js proposeName → play.js topicName). Port of deutschacademy d2f35acc, which takes the
// German names from its hochstapler game; here the names are English like the rest of the
// teacher tools, and the topic ids are the lexicon's own (the same in every course).
//
// Build time only: each app's paths.cardsLexicon/[level].json.ts serves topicIndex(all()) as
// themen.json. „sprache“ (verbs, adjectives, function words) is left out: it says nothing
// about what a list is about.

export const TOPIC_NAMES = {
  gesellschaft: "Society", geld: "Money and banking", verkehr: "Transport", medien: "Media", bildung: "Education",
  gesundheit: "Health", wohnen: "Home", aemter: "Offices and authorities", arbeit: "Work", recht: "Law",
  freizeit: "Free time", reisen: "Travel", essen: "Food", technik: "Technology", kommunikation: "Communication",
  umwelt: "Environment", migration: "Migration", politik: "Politics", wirtschaft: "Economy", kultur: "Culture",
  psychologie: "Psychology", koerper: "The body", familie: "Family", einkaufen: "Shopping", stadt: "Town",
  natur: "Nature", wetter: "Weather", kleidung: "Clothes", zeit: "Time",
  wissenschaft: "Science", person: "People", gefuehle: "Feelings",
};

/**
 * Lexicon entries → { names: { <topic>: "Home" }, ids: { <lexicon id>: [topic …] } }.
 * @param {{ id: string, topics?: string[] }[]} entries  the course lexicon's all()
 */
export function topicIndex(entries) {
  const ids = {};
  for (const e of entries) {
    const t = (e.topics ?? []).filter((x) => x !== "sprache" && TOPIC_NAMES[x]);
    if (t.length) ids[e.id] = t;
  }
  return { names: TOPIC_NAMES, ids };
}
