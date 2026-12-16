// Calls to the site's own server routes (shared engine). The courses have none yet (fully static,
// see backend.js), so every call answers 503 with the OFFLINE error instead of hitting a 404.
// Callers already treat a non-OK response as "not available". The course's src/lib/api.js
// applies createApi() to its OFFLINE.
// One exception is live: POST /api/meldung ("Report a problem") goes to the database (meldungApi.js).
// When a backend arrives: fetch(withBase(path), init) (src/lib/paths.js), never the bare path —
// the site lives under its base path.

/** @param {{ OFFLINE: { message: string, code: string } }} deps */
export function createApi({ OFFLINE }) {
  /**
   * @param {string} _path - a site path starting with "/", e.g. "/api/…"
   * @param {RequestInit} [_init]
   */
  async function apiFetch(_path, _init = {}) {
    if (_path === "/api/meldung" && _init.method === "POST") {
      const { postMeldung } = await import("./meldungApi.js");
      return postMeldung(String(_init.body));
    }
    return new Response(JSON.stringify({ error: OFFLINE.message, code: OFFLINE.code }), {
      status: 503,
      headers: { "Content-Type": "application/json" },
    });
  }
  return { apiFetch };
}
