// "Show how-it-works guides" (account page): the "How it works" boxes (MascotGuide).
// Port of deutschacademy 1f3ecc11 (port-kurzfilm-standard).
//
// Per guide, on this device (localStorage "da_guide_<id>"): nothing = open, "zu" = folded to
// the bar, "weg" = hidden; then only a small ? beside the page's H1 is left, which brings it
// back. "da_guide_<id>_n" counts arrivals without touching it: after three it starts folded.
//
// Site-wide, like the mascot switch (@icanspeak/ui/mascotPrefs.js): localStorage["da-guides"] is
// what every page reads before paint (MascotGuide's inline script); signed in, the choice is
// also kept on the one icanspeak.it account (user_metadata.guides), so it follows the learner
// or teacher to another browser and every course. Switching it back on also brings back every
// guide hidden on this device. No database change: user_metadata is part of Supabase Auth.
import { getClient, hasSession } from "./account/client.js";

const STORAGE_KEY = "da-guides";
const EVENT = "da:guides-change";

export function guidesEnabled() {
  try { return localStorage.getItem(STORAGE_KEY) !== "off"; } catch { return true; }
}

function applyLocal(on) {
  try {
    localStorage.setItem(STORAGE_KEY, on ? "on" : "off");
    // On again: every hidden guide comes back (folded ones stay folded).
    if (on) {
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i);
        if (k?.startsWith("da_guide_") && localStorage.getItem(k) === "weg") localStorage.removeItem(k);
      }
    }
  } catch {}
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { on } }));
}

/** Set the preference here and, when signed in, on the account. Resolves to whether the account write succeeded (null = not signed in). */
export async function setGuidesEnabled(on) {
  applyLocal(on);
  if (!hasSession()) return null;
  try {
    const sb = await getClient();
    const { data } = await sb.auth.getSession();
    if (!data?.session) return null;
    const { error } = await sb.auth.updateUser({ data: { guides: on ? "on" : "off" } });
    return !error;
  } catch {
    return false;
  }
}

/** Copy the account's choice into this browser, if the account has one. Safe to call on every page. */
export function syncGuidesFromAccount(user) {
  const v = user?.user_metadata?.guides;
  if (v !== "on" && v !== "off") return;
  if ((v === "on") !== guidesEnabled()) applyLocal(v === "on");
}
