// The one seam between the site and any backend (auth, database, payments, e-mail, analytics,
// error monitoring, speech services): the shared engine's switches (@icanspeak/core/backend.js,
// where each one is documented) with this course's name in the OFFLINE message. Every page is
// static apart from cookieless PostHog and the icanspeak.it accounts; the stand-in modules
// (supabase/browser.js, api.js, monitoring.js) answer "offline by design".
import course from "../course/config.js";
import { createBackend } from "@icanspeak/core/backend.js";

export const { BACKEND, OFFLINE } = createBackend({
  label: `icanspeak ${course.name}`,
  // This course's own switches on top of the shared defaults (analytics is on everywhere; named
  // here because scripts/check-parity.mjs looks for it in this file).
  overrides: { analytics: true },
});
