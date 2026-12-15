// Creator referral links (port of deutschacademy's src/lib/partnerRef.js).
//
// icanspeak.it/<course>?ref=annaspeaks&utm_content=reel → the first-party cookie isk_ref
// ("annaspeaks.reel", 30 days, first link wins), set by packages/ui/src/components/RefCapture.astro
// on every course page and on the hub. When a brand-new account signs in on the account page,
// packages/core/src/account/page.js calls claim_referral() with it. The database decides what counts
// (an accepted creator's code, an account younger than 15 minutes, once per account):
// supabase/migrations/20261205130000_admin_and_referrals.sql.
export const REF_COOKIE = "isk_ref";

/** "  AnnaSpeaks " → "annaspeaks"; anything that cannot be a code → null. */
export function normCode(value) {
  const code = String(value ?? "").trim().toLowerCase();
  return /^[a-z0-9-]{2,30}$/.test(code) ? code : null;
}

/** utm_content ("reel", "story", "bio") → the format; anything else → null. */
export function normFormat(value) {
  const format = String(value ?? "").trim().toLowerCase();
  return /^[a-z0-9-]{1,40}$/.test(format) ? format : null;
}

/** The cookie's code and format, or null. */
export function readRef(cookies) {
  const m = new RegExp(`(?:^|;\\s*)${REF_COOKIE}=([^;]*)`).exec(cookies ?? "");
  if (!m) return null;
  const [rawCode, rawFormat] = m[1].split(".");
  const code = normCode(rawCode);
  return code ? { code, format: normFormat(rawFormat) } : null;
}

/** Which part of icanspeak.it this page belongs to: "english", "espanol" … or "hub". */
export function courseKey(pathname = location.pathname) {
  return pathname.split("/")[1] || "hub";
}
