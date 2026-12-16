// "Report a problem": POST /api/meldung of each course's src/lib/meldung.js, answered by the database
// function melde_problem() instead of a server route (the courses are static).
// supabase/migrations/20261216190000_meldungen.sql checks shape, sizes and limits; the reports
// show up on icanspeak.it/intern/meldungen.
//
// Plain fetch, no supabase-js: most people who report are signed out. With a live session the
// token goes along only so that the database can tell an admin's report from a learner's; the
// account itself is not stored with the report.
//
// Answers like the route upstream, because meldung.js decides by status: 4xx is final, 5xx waits
// in the browser's queue and is tried again later.
import { SUPABASE_URL, SUPABASE_KEY, SESSION_KEY } from "./account/config.js";

const answer = (status, data) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });

function bearer() {
  try {
    const s = JSON.parse(localStorage.getItem(SESSION_KEY) ?? "null");
    if (s?.access_token && s.expires_at * 1000 > Date.now() + 10_000) return s.access_token;
  } catch {}
  return SUPABASE_KEY;
}

/** @param {string} body - the JSON meldung.js built */
export async function postMeldung(body) {
  // Never from a dev server, so test clicks don't land among the real reports.
  if (import.meta.env.DEV) return answer(503, { error: "dev" });
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/melde_problem`, {
    method: "POST",
    headers: { apikey: SUPABASE_KEY, authorization: `Bearer ${bearer()}`, "content-type": "application/json" },
    body: `{"p":${body}}`,
  });
  // Function missing, token refused, database down: not the report's fault, so keep it queued.
  if (!res.ok) return answer(503, { error: "upstream" });
  const data = await res.json().catch(() => null);
  if (data?.id) return answer(201, data);
  return answer(data?.error === "rate" ? 429 : 400, data ?? { error: "invalid" });
}
