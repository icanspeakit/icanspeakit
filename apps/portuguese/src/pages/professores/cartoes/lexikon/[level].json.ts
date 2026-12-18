// The lexicon's flashcards per level, for a teacher's saved card set (Vokabeln vom Foto):
// /professores/cartoes/aprender loads the set at runtime and takes each known word's card from
// here, so it plays exactly like the public decks (audio, picture, every language, SRS by id).
//   /professores/cartoes/lexikon/index.json   { <lexicon id>: "a1" | … }
//   /professores/cartoes/lexikon/a1.json      { <lexicon id>: card }
//   …/lexikon/themen.json  { names: { <topic>: "Home" }, ids: { <lexicon id>: [topic …] } }
//     for the proposed name of a new set (@icanspeak/learn vokabelFoto/topics.js).
// Public data only (the same cards /vocabulario/<level> ships); no set is read at build time.
import type { APIRoute } from "astro";
import { existsSync } from "node:fs";
import path from "node:path";
import { LEVELS, all, asVokabelCards } from "../../../../lib/lexicon.js";
import { topicIndex } from "@icanspeak/learn/vokabelFoto/topics.js";
import { satzSlug, solvedHint } from "../../../../lib/audioSlug.js";

export function getStaticPaths() {
  return [{ params: { level: "index" } }, { params: { level: "themen" } }, ...LEVELS.map((l) => ({ params: { level: l.toLowerCase() } }))];
}

// Same audio checks as VokabelTrainer.astro (example, solved gap sentence, „Auf Deutsch“
// explanation): a play button only where the file exists.
// ICANSPEAK_AUDIO_DIR: the Brazilian build has its own recordings (brazil-variety.mjs).
const onDisk = (dir: string, text: string) => {
  const src = `/audio/${dir}/${satzSlug(text)}.mp3`;
  return existsSync(path.join(process.cwd(), "public", src.replace(/^\/audio\//, `/${process.env.ICANSPEAK_AUDIO_DIR || "audio"}/`))) ? src : null;
};
function withAudio(c: any) {
  const exampleAudio = c.example ? onDisk("saetze", c.example) : null;
  const solved = c.deFill && c.translations?.de ? solvedHint(c.translations.de, c.deFill) : null;
  const solvedAudio = solved ? onDisk("saetze", solved) : null;
  const de = c.translations?.de;
  const deAudio = de && !de.includes("…") ? onDisk("erklaerung", de) : null;
  return {
    ...c,
    ...(exampleAudio ? { exampleAudio } : {}),
    ...(solvedAudio ? { solvedAudio } : {}),
    ...(deAudio ? { deAudio } : {}),
  };
}

export const GET: APIRoute = ({ params }) => {
  if (params.level === "themen") {
    return new Response(JSON.stringify(topicIndex(all() as any[])), { headers: { "content-type": "application/json" } });
  }
  const body =
    params.level === "index"
      ? Object.fromEntries(LEVELS.flatMap((l) => asVokabelCards({ level: l }).map((c: any) => [c.id, l.toLowerCase()])))
      : Object.fromEntries(asVokabelCards({ level: String(params.level).toUpperCase() }).map((c: any) => [c.id, withAudio(c)]));
  return new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });
};
