// Connect: sharing a set (port of deutschacademy src/lib/verbinden/teilen.js). Three ways in,
// all through leseSet() (sets.js), so nothing reaches the page that the builder could not have
// made.
//
//   Link      <game page>#d=<z|u>.<base64url>   the set itself, deflated when the browser can
//             (CompressionStream), in the URL FRAGMENT: it never goes to a server. Capped.
//   Code      <game page>?set=ABC234            a row in verbinden_sets, loaded by the database
//             function verbinden_laden(code, kurs) (anon allowed, nothing about the owner). Needs
//             supabase/migrations/20261201120000_verbinden_sets.sql (not applied yet).
//   Database  the teacher's own list (daten.js).
//
// A set from any of them is untrusted: text only, never HTML.
import { leseSet, GRENZEN } from "./sets.js";

export const LINK_MAX = 4000; // characters of the fragment: browsers and chat apps cut longer links
const ENTPACKT_MAX = 24000; // bytes after inflating: a decompression bomb gets nowhere
const CODE_RE = /^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{6}$/;

export const normCode = (s) => String(s ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
export const istCode = (s) => CODE_RE.test(normCode(s));

/* ------------------------------------------------------------ compact form ---- */

/** The smallest JSON a set can be rebuilt from: pairs as [left, right, why?], or the words. */
export function kompakt(set) {
  const base = { t: set.titel || "", n: set.niveau || "", i: set.anweisung || "" };
  if (set.art === "punkte") return { ...base, a: "p", f: set.folge, ...(set.bild ? { b: set.bild } : {}) };
  const text = (id) => [...set.links, ...set.rechts].find((c) => c.id === id)?.text ?? "";
  return { ...base, a: "z", p: set.paare.map((p) => (p.warum ? [text(p.l), text(p.r), p.warum] : [text(p.l), text(p.r)])) };
}

/** The inverse, shaped for leseSet(). Anything malformed becomes something leseSet refuses. */
export function ausKompakt(k, id = "link") {
  if (!k || typeof k !== "object") return null;
  const kopf = { id, titel: k.t, niveau: k.n, anweisung: k.i };
  if (k.a === "p") return { ...kopf, art: "punkte", folge: k.f, bild: k.b };
  if (k.a !== "z" || !Array.isArray(k.p)) return null;
  const links = [];
  const rechts = [];
  const rId = new Map();
  const paare = [];
  k.p.forEach((row, i) => {
    if (!Array.isArray(row)) return;
    const [l, r, w] = row;
    links.push({ id: `l${i}`, text: l });
    const rk = String(r);
    if (!rId.has(rk)) {
      rId.set(rk, `r${rId.size}`);
      rechts.push({ id: rId.get(rk), text: r });
    }
    paare.push({ l: `l${i}`, r: rId.get(rk), warum: w });
  });
  return { ...kopf, art: "paare", links, rechts, paare };
}

/* -------------------------------------------------------------- the link ---- */

const b64 = (bytes) => {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const unb64 = (s) => {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};

async function strom(bytes, Klasse, grenze) {
  const s = new Blob([bytes]).stream().pipeThrough(new Klasse("deflate-raw"));
  const reader = s.getReader();
  const teile = [];
  let n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    n += value.length;
    if (grenze && n > grenze) {
      reader.cancel();
      throw new Error("zugross");
    }
    teile.push(value);
  }
  const out = new Uint8Array(n);
  let o = 0;
  for (const t of teile) {
    out.set(t, o);
    o += t.length;
  }
  return out;
}

/** The fragment text (without "#d=") for a set, or null when it would be longer than LINK_MAX. */
export async function setZuFragment(set) {
  const roh = new TextEncoder().encode(JSON.stringify(kompakt(set)));
  let text;
  if (typeof CompressionStream === "function") {
    try {
      text = `z.${b64(await strom(roh, CompressionStream))}`;
    } catch {
      text = null;
    }
  }
  text ??= `u.${b64(roh)}`;
  return text.length <= LINK_MAX ? text : null;
}

/** { set } or { fehler } for a fragment. */
export async function setAusFragment(frag) {
  const [art, daten] = String(frag ?? "").split(".");
  if (!daten || daten.length > LINK_MAX || !/^[A-Za-z0-9_-]+$/.test(daten)) return { fehler: "form" };
  try {
    let bytes = unb64(daten);
    if (art === "z") {
      if (typeof DecompressionStream !== "function") return { fehler: "browser" };
      bytes = await strom(bytes, DecompressionStream, ENTPACKT_MAX);
    } else if (art !== "u") return { fehler: "form" };
    if (bytes.length > ENTPACKT_MAX) return { fehler: "zuViel" };
    const k = JSON.parse(new TextDecoder().decode(bytes));
    const raw = ausKompakt(k);
    return raw ? leseSet(raw) : { fehler: "form" };
  } catch {
    return { fehler: "form" };
  }
}

/** `spielUrl` = the absolute URL of the course's game page (with its base path). */
export const linkFuer = (fragment, spielUrl) => `${spielUrl}#d=${fragment}`;
export const codeLinkFuer = (code, spielUrl) => `${spielUrl}?set=${encodeURIComponent(code)}`;

/* -------------------------------------------------------------- the code ---- */

/** { set } or { fehler } for a class code of this course. Needs the migration
 *  (verbinden_laden); until then the stand-in answers with an error and the page says so. */
export async function setAusCode(code, kurs) {
  const c = normCode(code);
  if (!CODE_RE.test(c)) return { fehler: "code" };
  const { createBrowserSupabase } = await import("virtual:icanspeak/app/lib/supabase/browser.js");
  const { data, error } = await createBrowserSupabase().rpc("verbinden_laden", { p_code: c, p_kurs: kurs });
  if (error) return { fehler: "db" };
  if (!data) return { fehler: "code" };
  const raw = ausKompakt(data.inhalt, `c-${c}`);
  if (!raw) return { fehler: "form" };
  return leseSet({ ...raw, titel: data.titel ?? raw.titel, niveau: data.niveau ?? raw.niveau });
}

export { GRENZEN };
