// The account page (src/components/AccountCard.astro): sign in with Google or an email
// link, see who is signed in, sign out. Both ways come back to this same page; supabase-js
// finishes the sign-in from the ?code= in the URL (PKCE). The same file in every course app.
//
// ?next=/intern/… (the admin board's "Sign in" link): remembered for this tab and, once signed in,
// the browser goes back there. Only same-site paths under /intern and the courses' tutor pages are accepted.
// A brand-new account that arrived through a creator link (?ref=, cookie isk_ref, see
// packages/ui/src/components/RefCapture.astro) is credited to that creator here: claim_referral().
import { getClient } from "./client.js";
import { startSync, flush, forget } from "./sync.js";
import { markSlots, displayName } from "./nav.js";
import { retranslate } from "virtual:icanspeak/app/lib/i18n.js";
import { readRef, courseKey } from "../referral.js";

const NEXT_KEY = "isk_next";
// Also a course's tutor page ("Sign in to contact", packages/ui/src/components/TutorDirectory.astro),
// with an optional UI-language prefix and #anchor: /francais/professeurs-particuliers#tutor-list.
const TUTOR_NEXT = /^\/[a-z]+(\/[a-z]{2})?\/(tutors|profesores-particulares|professeurs-particuliers|insegnanti-privati|professores-particulares)(#[\w-]*)?$/;
const safeNext = (v) =>
  typeof v === "string" && (/^\/intern(\/[\w\-/]*)?(\?[\w=&%-]*)?$/.test(v) || TUTOR_NEXT.test(v)) ? v : null;

/** Credit a brand-new account to the creator link it came through. Never throws, never waits long. */
async function claimReferral(sb) {
  const ref = readRef(document.cookie);
  if (!ref) return;
  try {
    const { data } = await sb.rpc("claim_referral", { p_code: ref.code, p_format: ref.format, p_course: courseKey() });
    // Credited or not (existing account, unknown code), the link has done its job.
    if (data !== null) document.cookie = "isk_ref=; path=/; max-age=0; samesite=lax";
  } catch {}
}

const FALLBACK = {
  "auth.error.google": "Could not sign in with Google. Please try again.",
  "auth.error.email": "The email could not be sent. Is the address correct?",
  "auth.error.callback": "Sign-in was cancelled. Please try again.",
};

export async function initAccountPage(root) {
  if (!root) return;
  const $ = (sel) => root.querySelector(sel);
  const show = (view) => root.querySelectorAll("[data-view]").forEach((v) => (v.hidden = v.dataset.view !== view));
  const error = (key) => {
    const el = $("[data-acct-error]");
    el.hidden = !key;
    if (key) {
      el.setAttribute("data-i18n", key);
      el.textContent = FALLBACK[key] || key;
      retranslate().catch(() => {});
    }
  };
  const busy = (btn, on) => {
    btn.disabled = on;
    btn.querySelector(".da-auth-spinner")?.toggleAttribute("hidden", !on);
  };
  const here = () => location.origin + location.pathname;

  const params = new URLSearchParams(location.search);
  const failed = params.has("error") || params.has("error_description");
  try {
    const n = safeNext(params.get("next"));
    if (n) sessionStorage.setItem(NEXT_KEY, n);
  } catch {}

  const sb = await getClient();
  const { data } = await sb.auth.getSession();
  const user = data?.session?.user;

  // Drop ?code= / ?error= from the address bar once they have been used.
  if (params.has("code") || failed) history.replaceState(null, "", here() + location.hash);

  if (user) {
    const claiming = claimReferral(sb);
    let next = null;
    try {
      next = safeNext(sessionStorage.getItem(NEXT_KEY));
      sessionStorage.removeItem(NEXT_KEY);
    } catch {}
    if (next) {
      // Let the referral call finish first (at most 2.5 s): leaving the page would cancel it.
      await Promise.race([claiming, new Promise((r) => setTimeout(r, 2500))]);
      location.replace(next);
      return;
    }
    $("[data-acct-name]").textContent = displayName(user);
    $("[data-acct-email]").textContent = user.email || "";
    show("in");
    markSlots(user);
    startSync(sb, user);
  } else {
    show("out");
    if (failed) error("auth.error.callback");
  }

  $("[data-acct-google]").addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    error(null);
    busy(btn, true);
    const { error: err } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: here() } });
    if (err) {
      busy(btn, false);
      error("auth.error.google");
    }
  });

  $("[data-acct-form]").addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = $("[data-acct-send]");
    const email = String($("[data-acct-input]").value || "").trim();
    error(null);
    if (!email) return $("[data-acct-input]").focus();
    busy(btn, true);
    const { error: err } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: here(), shouldCreateUser: true } });
    busy(btn, false);
    if (err) return error("auth.error.email");
    $("[data-acct-sent-to]").textContent = email;
    show("sent");
  });

  $("[data-acct-back]").addEventListener("click", () => {
    show("out");
    $("[data-acct-input]").focus();
  });

  $("[data-acct-signout]").addEventListener("click", async (e) => {
    busy(e.currentTarget, true);
    await flush().catch(() => {});
    await sb.auth.signOut().catch(() => {});
    forget();
    markSlots(null);
    show("out");
    busy(e.currentTarget, false);
  });
}
