// The live PIN page (the app's LIVE_JOIN_PATH page) finds group posters too (upstream /live asks
// pk:<pin> as well; the phone then picks its group). Listens only (no track: the phone does not
// show up on the teacher's page). Pure apart from the client passed in.
import { klassenKanal, lehrkraftIn } from "./protocol.js";

/**
 * Calls `onFound()` once a poster's teacher is on the class channel of `pin`. Returns stop().
 * @param {any} supabase the browser client
 * @param {string} pin
 * @param {() => void} onFound
 */
export function watchPlakat(supabase, pin, onFound) {
  const ch = supabase.channel(klassenKanal(pin), { config: { presence: { key: "" } } });
  let done = false;
  const stop = () => { if (done) return; done = true; supabase.removeChannel(ch); };
  ch.on("presence", { event: "sync" }, () => {
    if (done || !lehrkraftIn(ch.presenceState())) return;
    stop();
    onFound();
  });
  ch.subscribe(() => {});
  return stop;
}
