// One Supabase Realtime channel (broadcast + presence) for the breakout-room games (port of
// deutschacademy src/lib/zeichnenRaten/klasseNetz.js). Used twice: the class channel and one
// channel per room. Reconnects on its own after a dead spot (staggered). With the offline
// stand-in the channel reports an error and `status(false)` tells the page.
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
    let mein;
    try {
      mein = ch = supabase.channel(name, { config: { broadcast: { self: false }, presence: { key: schluessel } } });
    } catch {
      handlers.status?.(false);
      return;
    }
    for (const ev of events) {
      ch.on("broadcast", { event: ev }, ({ payload }) => {
        try { handlers[ev]?.(payload ?? {}); } catch (e) { console.error("[breakout]", ev, e); }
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
        handlers.status?.(false, status);
        tries += 1;
        retryT = setTimeout(auf, Math.min(15000, 1000 * tries + Math.random() * 3000));
      }
    });
  }
  const anwesend = () => (ch?.presenceState ? Object.values(ch.presenceState()).flat().filter((p) => p && typeof p === "object") : []);
  const wieder = () => { if (!zu && !offen) auf(); };
  addEventListener("online", wieder);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") wieder(); });
  auf();

  // Presence has a rate limit (Supabase closes the channel when it is exceeded): merged, at most one per second.
  let letzt = 0, meldeT = 0;
  return {
    senden: (event, payload) => (offen && ch ? Promise.resolve(ch.send({ type: "broadcast", event, payload })).catch(() => {}) : Promise.resolve()),
    melde: (p) => {
      meldung = p;
      clearTimeout(meldeT);
      meldeT = setTimeout(() => { letzt = Date.now(); if (offen && ch && !zu) Promise.resolve(ch.track(meldung)).catch(() => {}); }, Math.max(0, letzt + 1000 - Date.now()));
    },
    anwesend,
    offen: () => offen,
    schliessen: () => {
      zu = true;
      offen = false;
      clearTimeout(retryT);
      clearTimeout(meldeT);
      removeEventListener("online", wieder);
      if (ch) { try { supabase.removeChannel(ch); } catch {} }
      ch = null;
    },
  };
}
