// "Sound on / Sound off" on the flashcards: whether a new card reads its word out by itself and
// the Correct / Wrong tones are heard. The play button on the card always works.
//
// One setting for every course, like the guides switch (./guidePrefs.js): localStorage is what
// the trainer reads ("icanspeakit:" keys are shared by all courses, courseStorage.js); signed in,
// the choice is also kept on the account (user_metadata.cardSound), so it follows the learner to
// another browser. No choice yet = on.
import { getClient, hasSession } from "./account/client.js";

const STORAGE_KEY = "icanspeakit:card-sound";
export const CARD_SOUND_EVENT = "da:card-sound";

export function cardSoundOn() {
  try { return localStorage.getItem(STORAGE_KEY) !== "off"; } catch { return true; }
}

function applyLocal(on) {
  try { localStorage.setItem(STORAGE_KEY, on ? "on" : "off"); } catch {}
  window.dispatchEvent(new CustomEvent(CARD_SOUND_EVENT, { detail: { on } }));
}

/** Set it here and, when signed in, on the account. Resolves to whether the account write succeeded (null = not signed in). */
export async function setCardSound(on) {
  applyLocal(on);
  if (!hasSession()) return null;
  try {
    const sb = await getClient();
    const { data } = await sb.auth.getSession();
    if (!data?.session) return null;
    const { error } = await sb.auth.updateUser({ data: { cardSound: on ? "on" : "off" } });
    return !error;
  } catch {
    return false;
  }
}

/** Copy the account's choice into this browser, if the account has one. Safe to call on every page. */
export function syncCardSoundFromAccount(user) {
  const v = user?.user_metadata?.cardSound;
  if (v !== "on" && v !== "off") return;
  if ((v === "on") !== cardSoundOn()) applyLocal(v === "on");
}
