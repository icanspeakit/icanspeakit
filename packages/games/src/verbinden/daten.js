// Connect: the teacher's own sets in the database (supabase/migrations/20261201120000_verbinden_sets.sql,
// written, NOT applied). Browser only. RLS is what protects anything; these are conveniences.
// Port of deutschacademy src/lib/verbinden/daten.js, with a `kurs` column: one Supabase project
// serves all five courses, a set belongs to the course it was made in.
//
// The migration is not applied yet, and the course sites run the offline stand-in
// (src/lib/backend.js): every call turns "table or function missing" or "offline" into an
// error with code "tabelle", so the builder can say "Saving doesn't work yet" and still share
// a set by link.
import { createBrowserSupabase } from "virtual:icanspeak/app/lib/supabase/browser.js";
import { kompakt, ausKompakt } from "./teilen.js";
import { leseSet } from "./sets.js";

export const MAX_SETS = 60;
let client = null;
const sb = () => (client ??= createBrowserSupabase());

function fehler(error) {
  const msg = String(error?.message ?? "");
  const e = new Error(msg);
  if (/verbinden_sets_limit/.test(msg)) e.code = "limit";
  else if (error?.code === "42P01" || error?.code === "PGRST205" || error?.code === "PGRST202" || /does not exist|schema cache|Could not find|offline/i.test(msg) || /offline/i.test(String(error?.code ?? ""))) e.code = "tabelle";
  return e;
}

/** The teacher's sets of this course, newest first: [{ id, titel, niveau, art, code, updated_at, set }]. */
export async function meineSets(kurs) {
  const { data, error } = await sb().from("verbinden_sets").select("id, titel, niveau, art, inhalt, code, updated_at").eq("kurs", kurs).order("updated_at", { ascending: false });
  if (error) throw fehler(error);
  return (data ?? []).map((r) => ({ ...r, set: leseSet(ausKompakt({ ...r.inhalt, t: r.titel, n: r.niveau }, `s-${r.code}`))?.set ?? null }));
}

/** Saves a set: a new row, or `id` to replace one. Resolves to { id, code }. */
export async function speichern(set, kurs, id = null, ohneTitel = "Untitled") {
  const k = kompakt(set);
  const { t, n, ...inhalt } = k;
  void t;
  void n;
  const row = { titel: String(set.titel || ohneTitel).slice(0, 80), niveau: set.niveau || null, art: set.art === "punkte" ? "punkte" : "paare", inhalt };
  const q = id ? sb().from("verbinden_sets").update(row).eq("id", id) : sb().from("verbinden_sets").insert({ ...row, kurs });
  const { data, error } = await q.select("id, code").single();
  if (error) throw fehler(error);
  return data;
}

export async function loeschen(id) {
  const { error } = await sb().from("verbinden_sets").delete().eq("id", id);
  if (error) throw fehler(error);
}
