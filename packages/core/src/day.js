// The learning day: the same day boundary as the server meter (Europe/Berlin). Lives in core
// because core (intent.js, the shadow-paywall meter) and learn (srs.js, which re-exports it)
// both need it, and core must not import from learn.

/** Today in Europe/Berlin, "YYYY-MM-DD" — the same day boundary as the server meter. */
export const today = (d = new Date()) => d.toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });
