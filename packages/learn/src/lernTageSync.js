// The learner's practice per day on every device: merges this browser's numbers (./progress.js)
// with the account's (public.lern_tage, own rows by RLS, one row per course and day). Port of
// deutschacademy lib/lernTageSync.js (fc5a8650). Called from the progress page (LernWoche.astro);
// signed out it does nothing and nothing leaves the device. Per day the higher value wins
// (mergeTage), so a sync never loses anything; two devices on the same day show the busier one,
// not the sum.
//
// Off unless the course sets features.lernZaehler: supabase/migrations/20261129120100_lern_tage.sql
// has to be applied first.
import course from "virtual:icanspeak/course";
import { COURSE } from "@icanspeak/core/courseStorage.js";
import { createBrowserSupabase } from "virtual:icanspeak/app/lib/supabase/browser.js";
import { getTage, mergeTage } from "./progress.js";

const SPALTEN = "day, aktiv_sek, richtig, antworten";
const TAGE_ZURUECK = 60;

/** @returns {Promise<boolean>} whether this browser's numbers changed */
export async function syncLernTage() {
  try {
    if (!course.features.lernZaehler) return false;
    const db = createBrowserSupabase();
    const { data: { session } } = await db.auth.getSession();
    const user = session?.user;
    if (!user) return false;
    const seit = new Date(Date.now() - TAGE_ZURUECK * 86_400_000).toISOString().slice(0, 10);
    const { data: rows, error } = await db.from("lern_tage").select(SPALTEN).eq("course", COURSE).gte("day", seit);
    if (error) return false;
    const geaendert = mergeTage(rows ?? []);
    const dort = new Map((rows ?? []).map((r) => [r.day, r]));
    const neu = Object.entries(getTage())
      .filter(([day, t]) => {
        const r = dort.get(day);
        return !r || t.sek > r.aktiv_sek || t.richtig > r.richtig || t.antworten > r.antworten;
      })
      .map(([day, t]) => ({
        user_id: user.id, course: COURSE, day,
        aktiv_sek: Math.min(t.sek, 86400), richtig: t.richtig, antworten: Math.max(t.antworten, t.richtig),
        updated_at: new Date().toISOString(),
      }));
    if (neu.length) await db.from("lern_tage").upsert(neu);
    return geaendert;
  } catch {
    return false;
  }
}
