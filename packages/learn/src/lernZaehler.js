// The practice counter, the browser's side: one anonymous report per finished exercise.
// Port of deutschacademy lib/lernZaehler.js (76b341aa, 8e5137d2). It carries the course, the area
// and three counts, no id and no content, and leaves nothing on the device.
//
// DIFFERENT FROM UPSTREAM: deutschacademy posts to its own server route, which calls the database
// with the service-role key. The icanspeak course apps are static Workers with no server code
// (DEPLOY.md), so the report goes straight to the database function zaehle_lernen() with the
// public anon key (supabase/migrations/20261129120000_lern_zaehler.sql grants it to anon). The
// function checks every limit itself and has a daily cap per course and area, which is all the
// upstream route added in practice.
//
// Off unless the course sets features.lernZaehler (packages/core/src/course.js): the migration
// has to be applied first. Never from a dev server, so local clicks don't land in the live
// numbers, and never from our own browsers (?intern=1, stored as da_internal).
import course from "virtual:icanspeak/course";
import { COURSE } from "@icanspeak/core/courseStorage.js";
import { pruefeMeldung } from "./lernZaehlerRegeln.js";

const URL_ = import.meta.env.PUBLIC_SUPABASE_URL;
const KEY = import.meta.env.PUBLIC_SUPABASE_ANON_KEY;

/** True when this build reports and reads the counter at all. */
export const lernZaehlerAn = () => !!(course.features.lernZaehler && URL_ && KEY && !import.meta.env.DEV);

function rpc(fn, body, { keepalive = false } = {}) {
  return fetch(`${URL_}/rest/v1/rpc/${fn}`, {
    method: "POST",
    keepalive,
    headers: { apikey: KEY, authorization: `Bearer ${KEY}`, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

/** @param {{ bereich: string, richtig: number, gesamt: number, sek: number }} meldung */
export function zaehleLernen(meldung) {
  try {
    if (!lernZaehlerAn()) return;
    if (localStorage.getItem("da_internal") === "1") return;
    const m = pruefeMeldung(meldung);
    if (!m) return;
    // keepalive: the last set of a page is reported in pagehide.
    rpc("zaehle_lernen", { p_course: COURSE, p_bereich: m.bereich, p_richtig: m.richtig, p_gesamt: m.gesamt, p_sek: m.sek }, { keepalive: true }).catch(() => {});
  } catch {}
}

/** This course's totals, or null. @returns {Promise<{ uebungen: number, richtig: number, gesamt: number, aktiv_sek: number } | null>} */
export async function holeSumme() {
  if (!lernZaehlerAn()) return null;
  try {
    const res = await rpc("lern_zaehler_summe", { p_course: COURSE });
    if (!res.ok) return null;
    const data = await res.json();
    const r = Array.isArray(data) ? data[0] : data;
    if (!r) return null;
    const n = (v) => Number(v) || 0;
    return { uebungen: n(r.uebungen), richtig: n(r.richtig), gesamt: n(r.gesamt), aktiv_sek: n(r.aktiv_sek) };
  } catch {
    return null;
  }
}
