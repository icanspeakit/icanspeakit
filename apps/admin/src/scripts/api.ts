// Client side of the admin board. Sign-in is the normal icanspeak.it account (the same Supabase
// session as the courses, one localStorage key on icanspeak.it), like deutschacademy's /intern.
// Data comes from the admin_* SQL functions (supabase/migrations/20261205130000_admin_and_referrals.sql),
// called with the admin's own token; each one refuses anyone whose email is not in public.admins.
// The status checks that need service keys go through the Worker (/intern/api/*), which checks the
// same token.
import { getClient, hasSession } from "@icanspeak/core/account/client.js";

export const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");
export const API = `${BASE}/api`;
/** Where to sign in: the English course's account page, which sends you back here afterwards. */
export const signInUrl = () => `/english/account?next=${encodeURIComponent(location.pathname + location.search)}`;

export { getClient, hasSession };

let adminCheck: Promise<{ email: string; admin: boolean } | null> | null = null;

/** The signed-in account and whether it is an admin; null when nobody is signed in. */
export function whoAmI() {
  return (adminCheck ??= (async () => {
    if (!hasSession()) return null;
    const sb = await getClient();
    const { data } = await sb.auth.getSession();
    const user = data?.session?.user;
    if (!user) return null;
    const { data: admin, error } = await sb.rpc("is_admin");
    if (error) throw new Error(friendly(error.message));
    return { email: user.email ?? "", admin: admin === true };
  })());
}

const friendly = (m: string) =>
  /Could not find the function|PGRST202/i.test(m)
    ? "The admin functions this page needs are not in the database yet: apply the newest files in supabase/migrations/."
    : /not an admin/i.test(m) ? "This account is not an admin." : m;

/** Call an admin_* SQL function. */
export async function rpc<T = any>(name: string, args?: Record<string, unknown>): Promise<T> {
  const sb = await getClient();
  const { data, error } = await sb.rpc(name, args);
  if (error) throw new Error(friendly(error.message));
  return data as T;
}

/** Call the admin Worker with the session token. */
export async function api<T = any>(path: string, init: RequestInit = {}): Promise<T> {
  const sb = await getClient();
  const { data } = await sb.auth.getSession();
  const token = data?.session?.access_token;
  let res: Response;
  try {
    res = await fetch(`${API}/${path}`, {
      cache: "no-store",
      credentials: "same-origin",
      ...init,
      headers: { ...(init.headers ?? {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    });
  } catch {
    throw new Error("No connection to the admin API.");
  }
  const d = await res.json().catch(() => null);
  if (!d) throw new Error(res.status === 404 ? "The admin API is not running here (use `pnpm --filter @icanspeak/admin preview` or the live site)." : `HTTP ${res.status}`);
  if (!res.ok || d.ok === false) throw new Error(d.error ?? `HTTP ${res.status}`);
  return d as T;
}

export const ago = (iso?: string | null) => {
  if (!iso) return "never";
  const min = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (min < 60) return `${min} min ago`;
  if (min < 1440) return `${Math.round(min / 60)} h ago`;
  const d = Math.round(min / 1440);
  return d < 60 ? `${d} day${d === 1 ? "" : "s"} ago` : new Date(iso).toISOString().slice(0, 10);
};

export const num = (n: number) => Number(n ?? 0).toLocaleString("en");

export const COURSE_NAMES: Record<string, string> = {
  english: "English",
  espanol: "Español",
  francais: "Français",
  portugues: "Português",
  "portugues-brasil": "Português (Brasil)",
  italiano: "Italiano",
  ellinika: "Ελληνικά",
};

/** Build an element: el("td", { class: "n" }, "12"). */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, string> = {}, ...kids: (Node | string)[]) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  e.append(...kids);
  return e;
}

/** Run a page's loader only once the gate in Admin.astro has confirmed an admin. */
export function whenAdmin(fn: () => void | Promise<void>) {
  if (document.body.dataset.gate === "ok") fn();
  else document.addEventListener("admin:ok", () => fn(), { once: true });
}
