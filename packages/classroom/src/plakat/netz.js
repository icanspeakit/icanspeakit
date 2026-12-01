// One Supabase Realtime channel (broadcast + presence) for the group poster: the class channel
// pk:<pin> and the group channel pk:<pin>:<g> (see protocol.js). Reconnects on its own after a
// dead spot (staggered, so a class does not come back at once). Port of deutschacademy
// src/lib/zeichnenRaten/klasseNetz.js, which the upstream poster uses; Draw and guess is not in
// icanspeakit, so the helper lives here.
import { createBrowserSupabase } from "virtual:icanspeak/app/lib/supabase/browser.js";

/**
 * handlers: { [event]: (payload) => void, presence: (list) => void, verbunden: () => void, status: (ok) => void }.
 * Returns { senden, melde, anwesend, schliessen, offen }.
 */
export function kanal(name, schluessel, events, handlers) {
  const supabase = createBrowserSupabase();
  let ch = null;
  let offen = false;
  let meldung = null;
  let zu = false;
  let tries = 0, retryT = 0;

  function auf() {
    clearTimeout(retryT);
    if (ch) { try { supabase.removeChannel(ch); } catch {} }
    offen = false;
    const mein = (ch = supabase.channel(name, { config: { broadcast: { self: false }, presence: { key: schluessel } } }));
    for (const ev of events) {
      ch.on("broadcast", { event: ev }, ({ payload }) => {
        try { handlers[ev]?.(payload ?? {}); } catch (e) { console.error("[poster]", ev, e); }
      });
    }
    ch.on("presence", { event: "sync" }, () => { if (ch === mein) handlers.presence?.(anwesend()); });
    ch.subscribe(async (status) => {
      if (ch !== mein || zu) return;
      if (status === "SUBSCRIBED") {
        tries = 0;
        offen = true;
        if (meldung) await ch.track(meldung).catch(() => {});
        handlers.status?.(true);
        handlers.verbunden?.();
      } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
        offen = false;
        handlers.status?.(false);
        tries += 1;
        retryT = setTimeout(auf, Math.min(15000, 1000 * tries + Math.random() * 3000));
      }
    });
  }
  const anwesend = () => (ch ? Object.values(ch.presenceState()).flat().filter((p) => p && typeof p === "object") : []);
  const wieder = () => { if (!zu && !offen) auf(); };
  const sichtbar = () => { if (document.visibilityState === "visible") wieder(); };
  addEventListener("online", wieder);
  document.addEventListener("visibilitychange", sichtbar);
  auf();

  // Presence has a rate limit (Supabase closes the channel when it is exceeded): merged, at most one per second.
  let letzt = 0, meldeT = 0;
  return {
    senden: (event, payload) => (offen && ch ? ch.send({ type: "broadcast", event, payload }).catch(() => {}) : Promise.resolve()),
    melde: (p) => {
      meldung = p;
      clearTimeout(meldeT);
      meldeT = setTimeout(() => { letzt = Date.now(); if (offen && ch && !zu) ch.track(meldung).catch(() => {}); }, Math.max(0, letzt + 1000 - Date.now()));
    },
    anwesend,
    offen: () => offen,
    schliessen: () => {
      zu = true;
      offen = false;
      clearTimeout(retryT);
      clearTimeout(meldeT);
      removeEventListener("online", wieder);
      document.removeEventListener("visibilitychange", sichtbar);
      if (ch) { try { supabase.removeChannel(ch); } catch {} }
      ch = null;
    },
  };
}
