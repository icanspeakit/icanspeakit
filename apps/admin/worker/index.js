// icanspeak-admin Worker: serves the static ops board (cf-dist/intern/…) and the few live checks
// that need service keys, under /intern/api/*. Every /intern request runs through here first
// (wrangler.jsonc → run_worker_first): without the admin cookie a page address answers with the
// sign-in page only, so no board content leaves the server (as deutschacademy's /intern).
//
// The board's data (accounts, learners, creators, referrals) does NOT come through here: the pages
// call the admin_* SQL functions in Supabase with the admin's own session
// (supabase/migrations/20261205130000_admin_and_referrals.sql). No service-role key exists anywhere.
//
// Who may call this API — either is enough:
//   1. the icanspeak.it account, like deutschacademy: `Authorization: Bearer <access token>` from the
//      page; checked with Supabase (/auth/v1/user) and the email must be in ADMIN_EMAILS;
//   2. Cloudflare Access: the Cf-Access-Jwt-Assertion header, verified against the team's keys
//      (CF_ACCESS_TEAM, CF_ACCESS_AUD), the email again in ADMIN_EMAILS.
//
// The pages: after one sign-in, POST /intern/api/session swaps the account's token for a signed,
// HttpOnly cookie (SESSION_SECRET). It is renewed on use, so it does not run out while the board is
// used; ADMIN_EMAILS is checked again on every request, so taking an address out locks it out at once.
//
//   POST /intern/api/session               Bearer token → admin cookie; DELETE clears it
//   GET /intern/api/me                     who is calling
//   GET /intern/api/stats?days=7|30|90     visitor numbers from PostHog (worker/stats.js)
//   GET /intern/api/online                 who is on the site right now
//   GET /intern/api/status?service=<id>    one outside service, checked live → { result: { ok, info, ms } }
//
// Vars and secrets: see apps/admin/README.md.

import { online, stats, statsReady } from "./stats.js";

const SUPABASE_URL_DEFAULT = "https://ycyijcukokgmgkrxcbga.supabase.co";
const SUPABASE_KEY_DEFAULT = "sb_publishable_2CMlAI-Krx2T0Xis36XB9Q_qGQ8lcvu"; // public; RLS decides

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "private, no-store",
      "x-robots-tag": "noindex",
    },
  });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/intern/api/")) return page(request, env, url);

    const route = url.pathname.slice("/intern/api/".length).replace(/\/+$/, "");
    if (route === "session" && request.method === "DELETE") return withCookie(json({ ok: true }), "", 0);
    const opening = route === "session" && request.method === "POST";
    if (request.method !== "GET" && !opening) return json({ ok: false, error: "GET only." }, 405);

    const who = await caller(request, env, url);
    if (!who.ok) return json({ ok: false, error: who.error }, who.status);

    if (opening) {
      if (!env.SESSION_SECRET) return json({ ok: false, error: "SESSION_SECRET is not set (apps/admin/README.md)." }, 503);
      return withCookie(json({ ok: true, email: who.email }), await sealCookie(who.email, env));
    }
    if (route === "me") return json({ ok: true, email: who.email, via: who.via });
    if (route === "status") return json({ ok: true, result: await status(env, url.searchParams.get("service") ?? "") });
    if (route === "stats" || route === "online") {
      if (!statsReady(env)) return json({ ok: false, error: "PostHog is not connected yet: the secret POSTHOG_PERSONAL_API_KEY is missing (apps/admin/README.md)." }, 503);
      try {
        if (route === "online") return json({ ok: true, result: await online(env) });
        const days = [7, 30, 90].find((d) => String(d) === url.searchParams.get("days")) ?? 30;
        return json({ ok: true, result: await stats(env, days, url.searchParams.get("fresh") === "1") });
      } catch (e) {
        return json({ ok: false, error: e instanceof Error ? e.message : String(e) }, 502);
      }
    }
    return json({ ok: false, error: "Not found." }, 404);
  },
};

// ---------------------------------------------------------------- the pages

const COOKIE = "isk_admin";
const COOKIE_SECONDS = 400 * 24 * 60 * 60; // the longest a browser keeps a cookie; renewed on use
const RENEW_MS = 24 * 60 * 60 * 1000;

// Open without the cookie: what the sign-in page itself loads, and the file list that
// scripts/deploy.mjs compares before a deploy.
const OPEN = /^\/intern\/(_astro\/[^/]+\.(js|css)|favicon\.(svg|ico)|deploy-manifest\.json)$/;

async function page(request, env, url) {
  if (OPEN.test(url.pathname) || devNoAuth(env, url)) return env.ASSETS.fetch(request);
  const who = await openCookie(request, env);
  const isLogin = /^\/intern\/login(\/|\.html|\/index\.html)?$/.test(url.pathname);
  if (isLogin) return Response.redirect(`${url.origin}/intern`, 302);
  if (!who) {
    const login = await env.ASSETS.fetch(new Request(`${url.origin}/intern/login`));
    return privately(new Response(request.method === "HEAD" ? null : login.body, { status: 401, headers: login.headers }));
  }
  const res = privately(await env.ASSETS.fetch(request));
  return Date.now() - who.at > RENEW_MS ? withCookie(res, await sealCookie(who.email, env)) : res;
}

function privately(res) {
  const out = new Response(res.body, res);
  out.headers.set("cache-control", "private, no-store");
  out.headers.set("x-robots-tag", "noindex, nofollow, noarchive");
  return out;
}

function withCookie(res, value, maxAge = COOKIE_SECONDS) {
  const out = new Response(res.body, res);
  out.headers.append("set-cookie", `${COOKIE}=${value}; Path=/intern; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`);
  return out;
}

const hmacKey = (env, use) =>
  crypto.subtle.importKey("raw", new TextEncoder().encode(env.SESSION_SECRET), { name: "HMAC", hash: "SHA-256" }, false, [use]);
const toB64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

/** "<payload>.<signature>"; payload = the email and when it was issued. */
async function sealCookie(email, env) {
  const payload = toB64url(new TextEncoder().encode(JSON.stringify({ email, at: Date.now() })));
  const sig = await crypto.subtle.sign("HMAC", await hmacKey(env, "sign"), new TextEncoder().encode(payload));
  return `${payload}.${toB64url(new Uint8Array(sig))}`;
}

/** The admin behind the cookie, or null: bad signature, too old, or no longer in ADMIN_EMAILS. */
async function openCookie(request, env) {
  if (!env.SESSION_SECRET) return null;
  const raw = (request.headers.get("cookie") ?? "").match(new RegExp(`(?:^|;\\s*)${COOKIE}=([\\w-]+)\\.([\\w-]+)`));
  if (!raw) return null;
  try {
    const ok = await crypto.subtle.verify("HMAC", await hmacKey(env, "verify"), b64url(raw[2]), new TextEncoder().encode(raw[1]));
    if (!ok) return null;
    const { email, at } = JSON.parse(new TextDecoder().decode(b64url(raw[1])));
    if (!admins(env).includes(email) || Date.now() - at > COOKIE_SECONDS * 1000) return null;
    return { email, at };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------- who is calling

const admins = (env) => (env.ADMIN_EMAILS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);

const devNoAuth = (env, url) => ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) && env.DEV_NO_AUTH === "1";

async function caller(request, env, url) {
  if (devNoAuth(env, url)) return { ok: true, email: "dev@localhost", via: "dev" };
  if (!admins(env).length) return { ok: false, status: 503, error: "ADMIN_EMAILS is not set (apps/admin/wrangler.jsonc)." };

  const bearer = request.headers.get("authorization")?.match(/^Bearer\s+(\S+)$/i)?.[1];
  if (bearer) {
    const email = await supabaseEmail(bearer, env);
    if (!email) return { ok: false, status: 401, error: "Your icanspeak.it session has expired. Reload the page." };
    if (!admins(env).includes(email)) return { ok: false, status: 403, error: `${email} is not an admin.` };
    return { ok: true, email, via: "account" };
  }

  const access = request.headers.get("cf-access-jwt-assertion");
  if (access && env.CF_ACCESS_TEAM && env.CF_ACCESS_AUD) {
    const claims = await verifyJwt(access, `https://${env.CF_ACCESS_TEAM.trim()}.cloudflareaccess.com`);
    const auds = claims ? (Array.isArray(claims.aud) ? claims.aud : [claims.aud]) : [];
    if (!claims || !auds.includes(env.CF_ACCESS_AUD.trim())) return { ok: false, status: 401, error: "Access token did not verify." };
    const email = String(claims.email ?? "").toLowerCase();
    if (!admins(env).includes(email)) return { ok: false, status: 403, error: `${email} is not an admin.` };
    return { ok: true, email, via: "access" };
  }
  return { ok: false, status: 401, error: "Not signed in." };
}

/** The confirmed email behind a Supabase access token, or null. One round trip; fine for an admin page. */
async function supabaseEmail(token, env) {
  const r = await fetch(`${(env.SUPABASE_URL || SUPABASE_URL_DEFAULT).replace(/\/$/, "")}/auth/v1/user`, {
    headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY || SUPABASE_KEY_DEFAULT, Authorization: `Bearer ${token}` },
  }).catch(() => null);
  if (!r?.ok) return null;
  const u = await r.json().catch(() => null);
  return u?.email && u.email_confirmed_at ? String(u.email).toLowerCase() : null;
}

let certs = null;
let certsAt = 0;
const b64url = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "=")), (c) => c.charCodeAt(0));

async function teamKeys(issuer, force = false) {
  if (!force && certs && Date.now() - certsAt < 10 * 60 * 1000) return certs;
  const r = await fetch(`${issuer}/cdn-cgi/access/certs`).catch(() => null);
  if (!r?.ok) return certs ?? [];
  certs = (await r.json()).keys ?? [];
  certsAt = Date.now();
  return certs;
}

async function verifyJwt(token, issuer) {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  let header, claims;
  try {
    header = JSON.parse(new TextDecoder().decode(b64url(parts[0])));
    claims = JSON.parse(new TextDecoder().decode(b64url(parts[1])));
  } catch {
    return null;
  }
  if (header.alg !== "RS256") return null;
  const now = Math.floor(Date.now() / 1000);
  if (typeof claims.exp !== "number" || claims.exp < now - 30) return null;
  if (typeof claims.nbf === "number" && claims.nbf > now + 30) return null;
  if (claims.iss !== issuer) return null;
  // A key id we have not cached (after Cloudflare rotates its keys): fetch the set once more.
  for (const force of [false, true]) {
    const jwk = (await teamKeys(issuer, force)).find((k) => k.kid === header.kid);
    if (!jwk) continue;
    const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64url(parts[2]), new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
    return ok ? claims : null;
  }
  return null;
}

// ---------------------------------------------------------------- status checks

const SERVICES = {
  brevo: async (env) => {
    if (!env.BREVO_API_KEY) return [null, "BREVO_API_KEY not set"];
    const r = await fetch("https://api.brevo.com/v3/account", { headers: { "api-key": env.BREVO_API_KEY, accept: "application/json" } });
    if (!r.ok) return [false, `HTTP ${r.status}`];
    const d = await r.json();
    const credits = (d.plan ?? []).map((p) => `${p.type}: ${p.credits ?? "–"}`).join(" · ");
    return [true, `${d.email ?? "account ok"}${credits ? ` · ${credits}` : ""}`];
  },
  posthog: async (env) => {
    if (!env.POSTHOG_PERSONAL_API_KEY || !env.POSTHOG_PROJECT_ID) return [null, "POSTHOG_PERSONAL_API_KEY / POSTHOG_PROJECT_ID not set"];
    const r = await fetch(`https://eu.posthog.com/api/projects/${env.POSTHOG_PROJECT_ID}/`, { headers: { Authorization: `Bearer ${env.POSTHOG_PERSONAL_API_KEY}` } });
    return r.ok ? [true, `project ${(await r.json()).name ?? env.POSTHOG_PROJECT_ID}`] : [false, `HTTP ${r.status}`];
  },
  elevenlabs: async (env) => {
    if (!env.ELEVENLABS_API_KEY) return [null, "ELEVENLABS_API_KEY not set"];
    const r = await fetch("https://api.elevenlabs.io/v1/user/subscription", { headers: { "xi-api-key": env.ELEVENLABS_API_KEY } });
    if (!r.ok) return [false, `HTTP ${r.status}`];
    const d = await r.json();
    return [true, `${d.tier ?? "plan"} · ${(d.character_count ?? 0).toLocaleString("en")} / ${(d.character_limit ?? 0).toLocaleString("en")} characters`];
  },
  azure: async (env) => {
    if (!env.AZURE_SPEECH_KEY || !env.AZURE_SPEECH_REGION) return [null, "AZURE_SPEECH_KEY / AZURE_SPEECH_REGION not set"];
    const r = await fetch(`https://${env.AZURE_SPEECH_REGION}.api.cognitive.microsoft.com/sts/v1.0/issueToken`, { method: "POST", headers: { "Ocp-Apim-Subscription-Key": env.AZURE_SPEECH_KEY, "content-length": "0" } });
    return r.ok ? [true, `token issued (${env.AZURE_SPEECH_REGION})`] : [false, `HTTP ${r.status}`];
  },
};
// The public sites: one HEAD each.
for (const [id, path] of [["site-hub", "/"], ["site-english", "/english"], ["site-espanol", "/espanol"], ["site-francais", "/francais"], ["site-portugues", "/portugues"], ["site-italiano", "/italiano"], ["site-linguistics", "/linguistics/"], ["site-creators", "/creators"]]) {
  SERVICES[id] = async () => {
    const r = await fetch(`https://icanspeak.it${path}`, { method: "HEAD", redirect: "manual" });
    return [r.status < 400, `HTTP ${r.status}`];
  };
}

async function status(env, id) {
  const check = SERVICES[id];
  if (!check) return { ok: false, info: `unknown service "${id}"`, ms: 0 };
  const t = Date.now();
  try {
    const [ok, info] = await Promise.race([
      check(env),
      new Promise((_, rej) => setTimeout(() => rej(new Error("timeout after 10 s")), 10000)),
    ]);
    return { ok, info, ms: Date.now() - t };
  } catch (e) {
    return { ok: false, info: e instanceof Error ? e.message : String(e), ms: Date.now() - t };
  }
}
