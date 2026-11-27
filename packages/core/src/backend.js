// The one seam between a course site and any backend (auth, database, payments, e-mail,
// analytics, error monitoring, speech services). Shared engine; each course's
// src/lib/backend.js applies createBackend() and keeps the exports BACKEND and OFFLINE.
//
// The courses ship with one integration, cookieless PostHog (analytics below), plus the
// icanspeak.it accounts. Otherwise every page is static, progress lives in the learner's browser
// (localStorage), and nothing leaves the device. The modules that used to talk to a service
// (src/lib/supabase/browser.js, analytics.js, monitoring.js, api.js) are kept as offline
// stand-ins with the same exports, so every feature still compiles and behaves as "signed out,
// everything free".
//
// To add a real backend later: flip the switch for that service (per course through
// `overrides`, or for all here) and replace the stand-in module's body.
const DEFAULTS = {
  auth: false, // the old Supabase features: classes, live rooms, cloud SRS (tables not in the new project)
  accounts: true, // icanspeak.it sign-in (Google + email link) + per-course progress sync: src/lib/account/
  payments: false, // checkout + entitlements (was Stripe)
  email: false, // newsletters + transactional mail (was Brevo)
  analytics: true, // PostHog EU, cookieless, no banner (src/lib/analytics.js)
  monitoring: false, // error reporting (was Sentry)
  speech: false, // pronunciation scoring + TTS + OCR (was Azure)
  languageTool: false, // "Correct my text" on the writing page also asks api.languagetool.org (schreibKorrektur.js)
  realtime: false, // live quiz / classes rooms (was Supabase Realtime)
};

/**
 * @param {{ label: string, overrides?: Partial<typeof DEFAULTS> }} opts
 *   label: the site's name in the OFFLINE message ("icanspeak Spanish")
 */
export function createBackend({ label, overrides = {} }) {
  const BACKEND = { ...DEFAULTS, ...overrides };
  /** Thrown/returned by every stand-in so callers can tell "offline by design" from a bug. */
  const OFFLINE = { message: `${label}: no backend configured (see src/lib/backend.js)`, code: "offline" };
  return { BACKEND, OFFLINE };
}
