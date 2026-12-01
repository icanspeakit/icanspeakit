// The level ladder bound to the course being built: its published grammar topics, its related
// topics, its guided-run order and its ladders (src/data/grammatik-stufen.json, optional).
// Build time only (StufenLeiter.astro and GrammarActions.astro read it).
import { grammarTopics } from "virtual:icanspeak/app/lib/catalog.js";
import verwandt from "virtual:icanspeak/app/data/grammatik-verwandt.json";
import { topicKeyFromSlug } from "virtual:icanspeak/app/lib/routes.js";
import { planAt } from "./lehrplan.js";
import { stufenView, LEVELS } from "./stufenLeiter.js";

// A glob, not an import: a course without ladders has no file and shows nothing.
const mods = import.meta.glob("/src/data/grammatik-stufen.json", { eager: true });
const data = Object.values(mods).map((m) => m.default ?? m)[0] ?? null;
const ladders = data?.ladders ?? [];

// The published topics, keyed like grammatik-verwandt.json (the routes key, which the URL slug maps back to).
const topics = grammarTopics.map((t) => ({ key: topicKeyFromSlug(String(t.href).replace(/^\/+/, "")), href: t.href, name: t.name, level: t.level }));

// Learning order: level first, then the place in the guided run (ids like "x:A2" count as x).
const runIdx = new Map();
for (const level of LEVELS) planAt(level).forEach((x, i) => { const k = String(x).split(":")[0]; if (!runIdx.has(k)) runIdx.set(k, i); });
const rank = (t) => Math.max(0, LEVELS.indexOf(t.level)) * 1000 + (runIdx.get(t.key) ?? 999);

/** What the topic `key` shows in the row ("row") or after the exercises ("end"). */
export const stufenFor = (key, place) =>
  stufenView({ key, place, ladders, topics, verwandt: verwandt?.topics ?? {}, rank });
