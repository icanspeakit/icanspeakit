// Visitor numbers for /intern/stats and the "online" badge, from PostHog (HogQL query API).
// The queries follow deutschacademy's marketingAdmin.server.ts. Differences here: consent is told by
// the id (PostHog gives everyone who has not accepted an id starting with "cookieless"), and the
// region comes from the browser's time zone (properties.tz), because GeoIP gets no IP.
//
// Needs POSTHOG_PERSONAL_API_KEY (secret, scope "Query: read") and POSTHOG_PROJECT_ID (var).
const HOST = "https://eu.posthog.com";
const COURSE_PATHS = ["english", "espanol", "francais", "italiano", "portugues", "linguistics"];
const n = (v) => Number(v ?? 0) || 0;
const s = (v) => (v == null ? "" : String(v));

export const statsReady = (env) => Boolean(env.POSTHOG_PERSONAL_API_KEY && env.POSTHOG_PROJECT_ID);

async function hogql(env, query) {
  const res = await fetch(`${HOST}/api/projects/${env.POSTHOG_PROJECT_ID}/query/`, {
    method: "POST",
    headers: { authorization: `Bearer ${env.POSTHOG_PERSONAL_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({ query: { kind: "HogQLQuery", query } }),
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(res.status === 401 || res.status === 403 ? "PostHog refused the key (needs the scope Query: read)" : `PostHog HTTP ${res.status}`);
  return (await res.json()).results ?? [];
}

/** Runs the named queries three at a time (PostHog limits parallel ones). A failed one → null + its message. */
async function runAll(env, queries) {
  const out = {};
  const errors = [];
  const todo = Object.entries(queries);
  await Promise.all([0, 1, 2].map(async () => {
    for (let job; (job = todo.shift()); ) {
      const [name, q] = job;
      try { out[name] = await hogql(env, q); }
      catch (e) { out[name] = null; errors.push(`${name}: ${e instanceof Error ? e.message : e}`); }
    }
  }));
  return { out, errors };
}

const BERLIN = "toTimeZone(timestamp, 'Europe/Berlin')";
const SITE = "coalesce(properties.$host, '') in ('icanspeak.it', 'www.icanspeak.it') and coalesce(properties.$pathname, '') not like '/intern%'";
const SEG = "splitByChar('/', coalesce(properties.$pathname, '/'))[2]";
const COURSE = `if(${SEG} in (${COURSE_PATHS.map((c) => `'${c}'`).join(", ")}), ${SEG}, 'main')`;
const OUTSIDE = "lower(coalesce(properties.$referring_domain, '')) not like '%icanspeak.it%'";
const CONSENT = "not startsWith(distinct_id, 'cookieless')";

const CHANNELS = [
  ["Ads", (d, src, med) => /^(cpc|ppc|paid|ads?|display|paidsocial)$/.test(med)],
  ["Email", (d, src, med) => /^(e-?mail|newsletter)$/.test(med) || /brevo|sendibt|newsletter/.test(src) || /mail\.|android\.gm|gmx|web\.de|outlook|t-online/.test(`${d} ${src}`)],
  // Before search: gemini.google.com is an assistant, not a search engine.
  ["AI assistant", (d, src) => /chatgpt|openai|perplexity|claude\.ai|gemini|copilot|you\.com|phind|deepseek|mistral/.test(`${d} ${src}`)],
  ["Search engine", (d, src) => /google\.|bing\.|duckduckgo|ecosia|yahoo|yandex|startpage|qwant|search\.brave|baidu|naver/.test(`${d} ${src}`) || /^(google|bing)$/.test(src)],
  ["Social media", (d, src, med) => med === "social" || /^(fb|ig|insta|yt)$/.test(src) || /facebook|fb\.|instagram|t\.co\b|twitter|(^|\.)x\.com|tiktok|youtube|youtu\.be|linkedin|reddit|pinterest|telegram|t\.me|whatsapp|wa\.me|vk\.com|snapchat|threads/.test(`${d} ${src}`)],
];
/** Referrer domain (+ utm) → channel. "$direct" = typed in, bookmark, app, or a messenger that hides the referrer. */
export function channel(domain, source = "", medium = "") {
  const [d, src, med] = [domain, source, medium].map((v) => s(v).toLowerCase());
  const hit = CHANNELS.find(([, test]) => test(d, src, med));
  if (hit) return hit[0];
  return (!d || d === "$direct") && !src ? "Direct / bookmark" : "Other sites";
}

const rows = (r, name = (v) => v || "unknown") => (r ?? []).map((x) => ({ name: name(s(x[0])), visitors: n(x[1]), views: n(x[2]) }));

const CACHE_MS = 5 * 60 * 1000;
const cache = new Map();

/** Everything on /intern/stats for the last `days` days; kept for five minutes per Worker. */
export async function stats(env, days, fresh = false) {
  const hit = cache.get(days);
  if (!fresh && hit && Date.now() - hit.at < CACHE_MS) return { ...hit.value, cached: true };

  const t = `timestamp > now() - interval ${days} day and ${SITE}`;
  const pv = `event = '$pageview' and ${t}`;
  const top = (expr, limit, extra = "") => `select ${expr} as k, uniq(distinct_id) as v, count() as c from events where ${pv}${extra} group by k order by v desc limit ${limit}`;
  const { out, errors } = await runAll(env, {
    total: `select uniq(distinct_id), count(), uniqIf(distinct_id, ${CONSENT}) from events where ${pv}`,
    before: `select uniq(distinct_id), count() from events where event = '$pageview' and ${SITE} and timestamp > now() - interval ${days * 2} day and timestamp <= now() - interval ${days} day`,
    perDay: `select toDate(${BERLIN}) as d, uniq(distinct_id), count() from events where ${pv} group by d order by d`,
    perWeek: `select toStartOfWeek(${BERLIN}, 1) as w, uniq(distinct_id), count() from events where event = '$pageview' and ${SITE} and timestamp > now() - interval 84 day group by w order by w`,
    back: `select toStartOfWeek(f0, 1) as w, count(), countIf(days >= 2) from (select distinct_id, min(timestamp) as f0, uniq(toDate(timestamp)) as days from events where event = '$pageview' and ${SITE} and ${CONSENT} and timestamp > now() - interval 63 day group by distinct_id) where f0 > now() - interval 56 day group by w order by w desc`,
    courses: `select ${COURSE} as k, uniqIf(distinct_id, event = '$pageview'), countIf(event = '$pageview'), countIf(event = 'pdf_download'), uniqIf(distinct_id, event = 'pdf_download'), countIf(event = 'exam_start'), countIf(event = 'exam_finish') from events where event in ('$pageview', 'pdf_download', 'exam_start', 'exam_finish') and ${t} group by k order by 2 desc`,
    locks: `select toString(properties.feature) as k, uniq(distinct_id), count() from events where event = 'would_lock' and ${t} group by k order by 2 desc limit 12`,
    pdfs: `select toString(properties.pdf) as k, uniq(distinct_id), count() from events where event = 'pdf_download' and ${t} group by k order by 3 desc limit 15`,
    sources: `select coalesce(properties.$referring_domain, '$direct') as d, coalesce(properties.utm_source, '') as us, coalesce(properties.utm_medium, '') as um, uniq(distinct_id), count() from events where ${pv} and ${OUTSIDE} group by d, us, um order by count() desc limit 300`,
    campaigns: `select properties.utm_source as us, coalesce(properties.utm_medium, '') as um, coalesce(properties.utm_campaign, '') as uc, uniq(distinct_id) as v from events where ${pv} and properties.utm_source is not null group by us, um, uc order by v desc limit 15`,
    landing: top("properties.$pathname", 15, ` and ${OUTSIDE}`),
    pages: top("properties.$pathname", 20),
    zones: top("coalesce(toString(properties.tz), '')", 15),
    devices: top("coalesce(properties.$device_type, '')", 5),
    languages: top("lower(substring(coalesce(properties.$browser_language, ''), 1, 2))", 12),
    searches: `select lower(trim(toString(properties.query))) as k, uniq(distinct_id), count(), countIf(toString(properties.results_count) = '0') from events where event = 'site_search' and ${t} group by k order by 3 desc limit 15`,
  });
  if (!out.total) throw new Error(errors[0] ?? "PostHog did not answer");

  const byChannel = new Map();
  const byDomain = new Map();
  const add = (map, name, r) => {
    const x = map.get(name) ?? { name, visitors: 0, views: 0 };
    x.visitors += n(r[3]); x.views += n(r[4]);
    map.set(name, x);
  };
  for (const r of out.sources ?? []) {
    add(byChannel, channel(r[0], r[1], r[2]), r);
    add(byDomain, !r[0] || r[0] === "$direct" ? "direct" : s(r[0]).replace(/^www\./, ""), r);
  }
  const bySize = (map) => [...map.values()].sort((a, b) => b.visitors - a.visitors);

  const value = {
    days,
    at: new Date().toISOString(),
    errors,
    total: { visitors: n(out.total[0]?.[0]), views: n(out.total[0]?.[1]), consented: n(out.total[0]?.[2]) },
    before: out.before && { visitors: n(out.before[0]?.[0]), views: n(out.before[0]?.[1]) },
    perDay: (out.perDay ?? []).map((r) => ({ day: s(r[0]).slice(0, 10), visitors: n(r[1]), views: n(r[2]) })),
    perWeek: (out.perWeek ?? []).map((r) => ({ week: s(r[0]).slice(0, 10), visitors: n(r[1]), views: n(r[2]) })),
    // "recent": the week's visitors have not had two weeks yet to come back.
    back: (out.back ?? []).map((r) => ({ week: s(r[0]).slice(0, 10), fresh: n(r[1]), back: n(r[2]), recent: Date.parse(s(r[0]).slice(0, 10)) > Date.now() - 21 * 864e5 })),
    courses: (out.courses ?? []).map((r) => ({ course: s(r[0]), visitors: n(r[1]), views: n(r[2]), pdfs: n(r[3]), pdfPeople: n(r[4]), examStarts: n(r[5]), examFinishes: n(r[6]) })),
    locks: rows(out.locks),
    pdfs: rows(out.pdfs),
    channels: bySize(byChannel),
    domains: bySize(byDomain).slice(0, 15),
    campaigns: (out.campaigns ?? []).map((r) => ({ name: [r[0], r[1], r[2]].map(s).filter(Boolean).join(" · "), visitors: n(r[3]) })),
    landing: rows(out.landing, (v) => v || "/"),
    pages: rows(out.pages, (v) => v || "/"),
    zones: rows(out.zones),
    devices: rows(out.devices),
    languages: rows(out.languages),
    searches: (out.searches ?? []).map((r) => ({ name: s(r[0]), visitors: n(r[1]), views: n(r[2]), empty: n(r[3]) })),
  };
  // Not kept when something failed, so the next visit asks again.
  if (!errors.length) cache.set(days, { at: Date.now(), value });
  return value;
}

let onlineCache = null;
/** Visitors with a page view in the last five minutes, each counted on the page they saw last. */
export async function online(env) {
  if (onlineCache && Date.now() - onlineCache.at < 20000) return onlineCache.value;
  const r = await hogql(env, `select p, count() as c from (select distinct_id, argMax(properties.$pathname, timestamp) as p from events where event = '$pageview' and timestamp > now() - interval 5 minute and ${SITE} group by distinct_id) group by p order by c desc limit 200`);
  const value = { visitors: r.reduce((sum, x) => sum + n(x[1]), 0), pages: r.slice(0, 8).map((x) => ({ path: s(x[0]) || "/", visitors: n(x[1]) })) };
  onlineCache = { at: Date.now(), value };
  return value;
}
