#!/usr/bin/env node
// PostHog traffic report for icanspeak.it, straight from the query API (read-only).
//
//   node scripts/posthog-stats.mjs              last 24 hours
//   node scripts/posthog-stats.mjs --hours 72   another window
//   node scripts/posthog-stats.mjs --json       raw numbers instead of the text report
//
// Needs POSTHOG_PERSONAL_API_KEY in .env.local (not committed) or the environment: a personal
// API key from PostHog (Settings → Personal API keys) with the scope "Query: Read" for the
// project below. It only reads; it cannot change anything in PostHog.
//
// "Real" vs "bot": since 2026-11-21 a crawler hits the site as desktop Chrome 140-152 and/or
// zh-CN with time zone Asia/Shanghai or Etc/Unknown, one URL per "visitor", no interaction.
// BOT below is the same rule as the project's "Filter test accounts" setting plus the old
// Chrome versions. Adjust both together when the crawler changes.
// Country is only known for visitors who accepted the consent banner (cookieless mode sends
// PostHog no IP, see apps/*/src/lib/analytics.js), so the report uses language, not country.
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const value = (n, d) => { const i = args.indexOf(n); return i >= 0 && args[i + 1] ? args[i + 1] : d; };
const HOST = 'https://eu.posthog.com';
const PROJECT = 344818;
const hours = Math.max(1, parseInt(value('--hours', '24'), 10) || 24);

function readKey() {
  if (process.env.POSTHOG_PERSONAL_API_KEY) return process.env.POSTHOG_PERSONAL_API_KEY;
  const file = path.join(root, '.env.local');
  if (!existsSync(file)) return null;
  const m = readFileSync(file, 'utf8').match(/^POSTHOG_PERSONAL_API_KEY\s*=\s*["']?([^"'\r\n]+)/m);
  return m ? m[1].trim() : null;
}
const key = readKey();
if (!key) {
  console.error('POSTHOG_PERSONAL_API_KEY is missing. Add it to .env.local (see the top of this file).');
  process.exit(1);
}

async function q(sql) {
  const res = await fetch(`${HOST}/api/projects/${PROJECT}/query/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({ query: { kind: 'HogQLQuery', query: sql } }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`PostHog ${res.status}: ${json.detail ?? res.statusText}`);
  return json.results ?? [];
}

const BOT = `((properties.$browser = 'Chrome' and toInt(properties.$browser_version) between 140 and 152 and properties.$device_type = 'Desktop')
  or (properties.$browser_language = 'zh-CN' and properties.$timezone in ('Asia/Shanghai', 'Etc/Unknown')))`;
const REAL = `not ${BOT}`;
const WIN = `timestamp > now() - interval ${hours} hour`;
const PV = `event = '$pageview'`;

const [daily, totals, sources, pages, events, devices, langs, depth, errors] = await Promise.all([
  q(`select toDate(timestamp) d, uniqIf(distinct_id, ${REAL}) real_visitors, countIf(${REAL}) real_views,
       uniqIf(distinct_id, ${BOT}) bot_visitors, uniqIf(distinct_id, ${REAL} and properties.utm_source = 'chatgpt.com') from_chatgpt
     from events where ${PV} and timestamp > now() - interval 7 day group by d order by d`),
  q(`select uniqIf(distinct_id, ${REAL}), countIf(${REAL}), uniqIf(distinct_id, ${BOT}) from events where ${PV} and ${WIN}`),
  q(`select coalesce(properties.utm_source, properties.$referring_domain) s, uniq(distinct_id) v
     from events where ${PV} and ${REAL} and ${WIN} group by s order by v desc limit 8`),
  q(`select properties.$pathname p, uniq(distinct_id) v, count() views
     from events where ${PV} and ${REAL} and ${WIN} group by p order by v desc limit 15`),
  q(`select event, count() c, uniq(distinct_id) v from events where ${REAL} and ${WIN}
       and event not in ('$autocapture', '$web_vitals', '$pageleave', '$pageview', '$set', '$identify')
     group by event order by c desc limit 12`),
  q(`select properties.$device_type d, uniq(distinct_id) v from events where ${PV} and ${REAL} and ${WIN} group by d order by v desc`),
  q(`select properties.$browser_language l, uniq(distinct_id) v from events where ${PV} and ${REAL} and ${WIN} group by l order by v desc limit 8`),
  q(`select round(avg(pv), 2), countIf(pv = 1), count(), round(median(dur)) from (
       select properties.$session_id s, countIf(event = '$pageview') pv, dateDiff('second', min(timestamp), max(timestamp)) dur
       from events where ${REAL} and event in ('$pageview', '$pageleave', '$autocapture') and ${WIN} group by s having pv > 0)`),
  q(`select substring(toString(properties.$exception_values), 1, 80) m, count() c, uniq(distinct_id) v
     from events where event = '$exception' and ${REAL} and ${WIN} group by m order by c desc limit 5`),
]);

const report = { hours, totals: { realVisitors: totals[0]?.[0], realViews: totals[0]?.[1], botVisitors: totals[0]?.[2] }, daily, sources, pages, events, devices, langs, depth: depth[0], errors };
if (args.includes('--json')) {
  console.log(JSON.stringify(report, null, 2));
  process.exit(0);
}

const table = (rows, heads) => {
  const all = [heads, ...rows.map((r) => r.map((c) => String(c ?? '(none)').slice(0, 60)))];
  const w = heads.map((_, i) => Math.max(...all.map((r) => r[i].length)));
  return all.map((r) => '  ' + r.map((c, i) => c.padEnd(w[i])).join('  ')).join('\n');
};
const t = report.totals;
console.log(`icanspeak.it, last ${hours} h: ${t.realVisitors} real visitors, ${t.realViews} page views (${t.botVisitors} bot "visitors" left out)`);
if (depth[0]) console.log(`Sessions: ${depth[0][2]}, ${depth[0][0]} pages each, ${depth[0][1]} with one page only, median ${depth[0][3]} s`);
console.log('\nLast 7 days\n' + table(daily, ['day', 'real', 'views', 'bots', 'chatgpt']));
console.log('\nSources\n' + table(sources, ['source', 'visitors']));
console.log('\nPages\n' + table(pages, ['path', 'visitors', 'views']));
console.log('\nEvents\n' + table(events, ['event', 'count', 'visitors']));
console.log('\nDevices\n' + table(devices, ['device', 'visitors']));
console.log('\nBrowser languages\n' + table(langs, ['language', 'visitors']));
if (errors.length) console.log('\nErrors\n' + table(errors, ['message', 'count', 'visitors']));
