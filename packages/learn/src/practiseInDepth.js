// "Practise in depth" (port of deutschacademy e4f73b5f, port-ausfuehrlich-ueben).
//
// A grammar topic shows its core exercises; the ones a workspace marks `"zusatz": true` (more
// of the same material) stay folded away until the learner asks for them. Upstream decided
// this when its long A1 topics had grown to 60–80 tasks.
//
// The switch belongs to the account (user_metadata.practise_in_depth on the one icanspeak.it
// account, @icanspeak/core/account), so it follows the learner to every device and every
// course; signed out, the button sends the learner to the account page and switches on after
// the sign-in. localStorage only mirrors the last known value, so the page paints right
// before Supabase has answered (InDepthPrepaint.astro reads the mirror in an inline script).
// On the dev server the mirror alone is enough.
//
// What does NOT look at this: the topic's task count and progress (grammarTasks.js counts the
// core only), and everything for teachers (worksheet, live quiz, live practice, PDF), which
// keep every exercise.
//
// No database change: user_metadata is part of Supabase Auth.

// The mirror, per course (CourseStorage adds the course suffix) and, starting with "__", left out
// of the per-course progress sync (account/sync.js): the account is its home, not the snapshot.
export const KEY = "__in_depth";
const WANT = "__in_depth_want"; // asked for while signed out: switch on after the sign-in
const META = "practise_in_depth";
const DEV = import.meta.env.DEV;

// ---- build time (the topic page) ----

/** Exercises marked as extra ("zusatz"). */
export const extraOf = (exercises) => (exercises ?? []).filter((ex) => ex?.zusatz);

/** Per exercise: its number among the core exercises (1…n without gaps), 0 for an extra one. */
export function coreNumbers(exercises) {
  let n = 0;
  return (exercises ?? []).map((ex) => (ex?.zusatz ? 0 : ++n));
}

// ---- browser ----

let accountMod;
const account = () => (accountMod ??= import("@icanspeak/core/account/client.js"));

/** Is a session stored in this browser? Same cheap check as the account nav. */
export async function signedIn() {
  try { return (await account()).hasSession(); } catch { return false; }
}

const mirror = (on) => { try { localStorage.setItem(KEY, on ? "on" : "off"); } catch {} };

/** The last known value on this device (the mirror); the inline pre-paint script reads the same. */
export function mirrored() {
  try { return localStorage.getItem(KEY) === "on"; } catch { return false; }
}

/** Shows or folds the extra exercises on this page and tells the controls (ics:in-depth). */
export function paintInDepth(on) {
  document.documentElement.toggleAttribute("data-in-depth", on);
  dispatchEvent(new CustomEvent("ics:in-depth", { detail: { on } }));
}

/**
 * Saves the switch. Resolves to "ok", or to "account" when nobody is signed in (nothing saved:
 * the caller sends the learner to sign in, see wantAfterSignIn). Throws when the account refuses.
 */
export async function setInDepth(on) {
  if (!(await signedIn())) {
    if (!DEV) return "account";
  } else {
    const sb = await (await account()).getClient();
    const { error } = await sb.auth.updateUser({ data: { [META]: on } });
    if (error) throw error;
  }
  mirror(on);
  paintInDepth(on);
  return "ok";
}

/** Remembers that a signed-out learner asked for it, for the first page load after the sign-in. */
export function wantAfterSignIn() {
  try { localStorage.setItem(WANT, "1"); } catch {}
}

/**
 * Brings this device in line with the account: another device may have switched it. Also
 * finishes a switch that was asked for just before signing in. Asks nothing when signed out
 * (and then folds the extras again: the setting is the account's).
 * Resolves to the value now in force.
 */
export async function syncInDepth() {
  if (!(await signedIn())) {
    if (!DEV && mirrored()) { mirror(false); paintInDepth(false); }
    return mirrored();
  }
  try {
    let want = false;
    try { want = localStorage.getItem(WANT) === "1"; localStorage.removeItem(WANT); } catch {}
    if (want) { await setInDepth(true); return true; }
    const sb = await (await account()).getClient();
    const { data } = await sb.auth.getSession();
    const user = data?.session?.user;
    if (!user) return mirrored();
    const on = user.user_metadata?.[META] === true;
    if (on !== mirrored()) mirror(on);
    if (on !== document.documentElement.hasAttribute("data-in-depth")) paintInDepth(on);
    return on;
  } catch {
    // Offline or Supabase down: the mirror stands.
    return mirrored();
  }
}
