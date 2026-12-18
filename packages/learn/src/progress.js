// Shared, honest progress tracking for the exercise hub's dashboard (sections.exercises). No
// accounts, no server — everything lives in this browser's localStorage. Every number the
// dashboard shows is derived from real recorded activity; nothing here is a placeholder or
// estimate presented as fact.
//
// Shared engine (@icanspeak/learn). The course's part is src/course/progress.js: `recentPath`
// (null, or a function that rewrites a saved "where I was" path: English points entries saved
// before its flat URLs at the new address) and `pageRef` (./versuche.js).
const STORE_KEY = "da_progress_v1";
const NAME_KEY = "da_display_name";
const GOAL_KEY = "da_weekly_goal";
const DEFAULT_WEEKLY_GOAL = 50;
const DAILY_ACTIVITY_RETENTION_DAYS = 60;
const RECENTS_MAX = 6;
// Routes worth remembering as "where I was": every page except the hubs and overviews,
// which are places you pass through (see src/lib/routes.js). The trainers are the only
// callers of remember(), so a page that never grades anything never lands here.
import { NOT_RESUMABLE } from "virtual:icanspeak/app/lib/routes.js";
// The Klassen attempt log. It does nothing at all unless the learner is signed in and in a
// class; see the header of ./versuche.js.
import { logAttempt, logSession } from "./versuche.js";
import { currentPath } from "virtual:icanspeak/app/lib/paths.js";
import { recentPath } from "virtual:icanspeak/app/course/progress.js";
// Own practice time per day and the practice counter (port of deutschacademy 76b341aa ff.).
import { aktiverAbstand, tagZusammen } from "./lernZaehlerRegeln.js";
import { uebungAntwort, uebungSession } from "./uebungTrack.js";

// The learner's own calendar day ("2026-11-26"), not UTC: with toISOString() an answer in the
// evening in Lima (or after midnight in Berlin) counted for another day, and the streak broke
// on the wrong night. Every reader of this store keys days with this.
export function dayStr(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function daysAgoStr(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return dayStr(d);
}

function load() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const data = JSON.parse(raw);
      // The stored streak only changes on the next answer, so a learner who stopped ten days
      // ago would still read "6 days in a row". Past yesterday the run is over: it reads as 0.
      const live = data.lastActiveDate >= daysAgoStr(1);
      return {
        streak: live ? data.streak || 0 : 0,
        lastActiveDate: data.lastActiveDate || null,
        lastSkill: data.lastSkill || null,
        skills: data.skills || {},
        dailyActivity: data.dailyActivity || {},
        tage: data.tage || {},
        vocabMastered: data.vocabMastered || [],
        topics: data.topics || {},
        drills: data.drills || {},
        practised: data.practised || {},
        recents: recentPath
          ? (data.recents || []).map((r) => (r && r.path ? { ...r, path: recentPath(r.path) } : r))
          : data.recents || [],
      };
    }
  } catch {}
  return { streak: 0, lastActiveDate: null, lastSkill: null, skills: {}, dailyActivity: {}, tage: {}, vocabMastered: [], topics: {}, drills: {}, practised: {}, recents: [] };
}

function save(data) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(data)); } catch {}
}

// Where the learner was when something got graded. recordAttempt/recordSession always run
// inside the tool's own page, so the route and its <title> ARE the record — no call site has
// to pass them, and a page that never grades anything never appears here. This is the only
// thing the "Weitermachen" card on the exercise hub and / is built from; if it is empty, that card
// does not render at all rather than inventing a plausible last session.
const SKILL_PAGES = new Set(["hoeren", "lesen", "schreiben", "sprechen"]);
function remember(data) {
  if (typeof location === "undefined") return;
  const path = currentPath().replace(/\/+$/, "") || "/";
  if (NOT_RESUMABLE.has(path)) return;
  // "Perfekt – Grammatik – icanspeak <course>" -> "Perfekt". The suffix is the same on every
  // page, so keeping it would make every card in the list read as the site's name.
  const title = (typeof document === "undefined" ? "" : document.title).split(/\s[–—-]\s/)[0].trim();
  const list = data.recents.filter((r) => r.path !== path);
  const prev = data.recents.find((r) => r.path === path);
  // The single skill exercises worked on so far: the menu opens the next one (nextInLevel.js).
  if (SKILL_PAGES.has(data.lastSkill)) data.practised[path] = 1;
  list.unshift({ path, title: title || path, n: (prev?.n || 0) + 1, at: dayStr() });
  data.recents = list.slice(0, RECENTS_MAX);
}

// Streak lengths worth a celebration; past the last one, every 50 days.
const STREAK_MILESTONES = [3, 7, 14, 30, 50, 100];

// Tell the page a milestone was just reached. progress.js stays free of UI: the overlay
// listens in src/lib/mascotCelebrate.js, and says nothing when the mascots are off.
function milestone(detail) {
  if (typeof window === "undefined") return;
  try { window.dispatchEvent(new CustomEvent("da:milestone", { detail })); } catch {}
}

function touch(data, skill) {
  const t = dayStr();
  const weekBefore = getWeeklyCount(data);
  // A last day of "tomorrow" comes from the old UTC keys (or a flight west): that day is
  // already counted, so the streak stays as it is instead of starting again.
  if (data.lastActiveDate !== t && data.lastActiveDate !== daysAgoStr(-1)) {
    data.streak = data.lastActiveDate === daysAgoStr(1) ? data.streak + 1 : 1;
    data.lastActiveDate = t;
    const s = data.streak;
    if (STREAK_MILESTONES.includes(s) || (s > 100 && s % 50 === 0)) milestone({ type: "streak", streak: s });
  }
  data.dailyActivity[t] = (data.dailyActivity[t] || 0) + 1;
  const goal = getWeeklyGoal();
  if (weekBefore < goal && weekBefore + 1 >= goal) milestone({ type: "weekly-goal", goal });
  if (skill) data.lastSkill = skill;
  remember(data);
  const cutoff = daysAgoStr(DAILY_ACTIVITY_RETENTION_DAYS);
  for (const key of Object.keys(data.dailyActivity)) {
    if (key < cutoff) delete data.dailyActivity[key];
  }
  for (const key of Object.keys(data.tage)) {
    if (key < cutoff) delete data.tage[key];
  }
}

// Active time per day, the practice counter's rule (./lernZaehlerRegeln.js): the gaps between two
// answers, each at most 60 s. The first answer on a page adds no time. Kept in this store, so it
// travels with the account sync like the rest; a signed-in learner's days are also merged per day
// from the progress page (./lernTageSync.js).
let letzteAntwort = 0;

function zaehleTag(data, correct) {
  const t = dayStr();
  const tag = (data.tage[t] ??= { sek: 0, richtig: 0, antworten: 0 });
  const nun = Date.now();
  const ms = letzteAntwort ? aktiverAbstand(letzteAntwort, nun) : 0;
  letzteAntwort = nun;
  // Whole seconds, carrying nothing over: a 400 ms gap rounds to 0 and that is fine.
  tag.sek += Math.round(ms / 1000);
  tag.antworten += 1;
  if (correct) tag.richtig += 1;
}

function ensureSkill(data, skill) {
  if (!data.skills[skill]) data.skills[skill] = { attempts: 0, correct: 0, sessions: 0, lastActiveDate: null };
  return data.skills[skill];
}

// Call once per graded answer (a quiz question checked, a flashcard self-assessed, …).
// `trackVocab: true` + a stable `id` also counts this toward the "Wörter gelernt" stat the
// first time that id is answered correctly — pass it only from genuinely vocabulary-teaching
// tools (Wortschatz, Artikel-Trainer), not grammar drills like Akkusativ.
//
// `topic` is the slug of the thing being practised ("dativ", "artikel-trainer", …). The skill
// buckets above are too coarse for /dashboard, which shows a bar per topic and per CEFR level,
// so correct answers are additionally counted per topic here. It stays a count of real answers:
// nothing is ever written except from a graded attempt.
//
// `ref` and `item` are for the Klassen log only (./versuche.js): the exercise this answer
// belongs to, when the page URL doesn't say it, and the item within it, so a re-check of
// the same item replaces its result instead of counting twice. `item` falls back to `id`.
export function recordAttempt({ skill, correct, id, trackVocab, topic, ref, item } = {}) {
  if (!skill) return;
  const data = load();
  touch(data, skill);
  zaehleTag(data, !!correct);
  const s = ensureSkill(data, skill);
  s.attempts += 1;
  if (correct) s.correct += 1;
  s.lastActiveDate = dayStr();
  if (topic) {
    if (!data.topics[topic]) data.topics[topic] = { done: 0, attempts: 0 };
    data.topics[topic].attempts += 1;
    if (correct) data.topics[topic].done += 1;
  }
  if (trackVocab && correct && id) {
    const key = `${skill}:${id}`;
    if (!data.vocabMastered.includes(key)) data.vocabMastered.push(key);
  }
  save(data);
  // Same contract as milestone(): an event, no UI. The onboarding hints count with it.
  if (typeof window !== "undefined") {
    const total = Object.values(data.skills).reduce((n, k) => n + (k.attempts || 0), 0);
    try { window.dispatchEvent(new CustomEvent("da:attempt", { detail: { skill, total } })); } catch {}
  }
  logAttempt({ skill, correct, ref, item: item ?? id });
  uebungAntwort({ ref, skill, correct, item: item ?? id });
}

// Call once per session for tools with no right/wrong answer (Aussprache, Sprechen, flipping
// through flashcards) — counts as real engagement without pretending there's a "correct" score.
export function recordSession(skill, { ref } = {}) {
  if (!skill) return;
  logSession({ skill, ref });
  uebungSession({ ref, skill });
  const data = load();
  touch(data, skill);
  const s = ensureSkill(data, skill);
  s.sessions += 1;
  s.lastActiveDate = dayStr();
  save(data);
}

/**
 * One item of the Sprechen drill, rated by the learner who said it out loud.
 *
 * Deliberately not recordAttempt(): a tap on "Konnte ich" is the learner's own word, not
 * something the site checked. Folding it into skills.grammatik.correct would inflate the
 * accuracy figure /dashboard presents as measured, and the first learner who noticed
 * would be right to stop believing the rest of it. Its own shelf, counted in its own
 * words — "gesprochen", not "richtig".
 *
 * It still touches the skill, because the day you spent drilling out loud is a day you
 * practised, and the streak should say so.
 */
export function recordDrill({ topic, sure } = {}) {
  const data = load();
  touch(data, "grammatik");
  const s = ensureSkill(data, "grammatik");
  s.lastActiveDate = dayStr();
  const key = topic || "_";
  if (!data.drills[key]) data.drills[key] = { said: 0, sure: 0 };
  data.drills[key].said += 1;
  if (sure) data.drills[key].sure += 1;
  save(data);
}

// { [topicSlug]: { said, sure } } — spoken drill items, kept apart from graded answers.
export function getDrillProgress() {
  return load().drills;
}

export function getProgress() {
  return load();
}

// { [topicSlug]: { done, attempts } } — what /dashboard draws its bars from.
export function getTopicProgress() {
  return load().topics;
}

// What the "Weitermachen" card needs, or null when this browser has never practised anything.
// `remote` is the seam for a logged-in learner: when there is an account to read from, the
// caller fetches that record and passes it here, and the newer of the two wins. Nothing in
// this module ever fabricates one — no login exists yet, so today it is always local.
export function getResume({ remote } = {}) {
  const data = load();
  let list = (data.recents || []).filter((r) => r && r.path);
  if (remote?.path) {
    list = [{ ...remote }, ...list.filter((r) => r.path !== remote.path)]
      .sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
  }
  if (!list.length) return null;
  return {
    last: list[0],
    recents: list.slice(1, 4),
    week: { count: getWeeklyCount(data), goal: getWeeklyGoal() },
    streak: data.streak,
  };
}

// Clears everything this module stores. Behind an explicit user action only
// ("Fortschritt zurücksetzen"); there is no undo because there is no server.
export function resetProgress() {
  try { localStorage.removeItem(STORE_KEY); } catch {}
}

const LEERER_TAG = { sek: 0, richtig: 0, antworten: 0 };

/** { [day]: { sek, richtig, antworten } } for the last 60 days. */
export const getTage = () => load().tage;

/** Today: active seconds, right answers, answers, and the streak. */
export function getHeute() {
  const data = load();
  return { ...LEERER_TAG, ...data.tage[dayStr()], streak: data.streak };
}

/** The last seven days, oldest first, today last. */
export function getWoche() {
  const { tage } = load();
  return Array.from({ length: 7 }, (_, i) => {
    const day = daysAgoStr(6 - i);
    return { day, ...LEERER_TAG, ...tage[day] };
  });
}

/**
 * Merges the account's days (public.lern_tage) into this browser: per day and value the higher
 * one wins, so nothing is lost and a repeated merge changes nothing. Past the 60 days: left out.
 * @returns {boolean} whether anything changed here
 */
export function mergeTage(rows) {
  const data = load();
  const cutoff = daysAgoStr(DAILY_ACTIVITY_RETENTION_DAYS);
  let geaendert = false;
  for (const r of rows ?? []) {
    if (!r?.day || r.day < cutoff) continue;
    const alt = data.tage[r.day] ?? LEERER_TAG;
    const neu = tagZusammen(alt, r);
    if (neu.sek !== alt.sek || neu.richtig !== alt.richtig || neu.antworten !== alt.antworten) {
      data.tage[r.day] = neu;
      geaendert = true;
    }
  }
  if (geaendert) save(data);
  return geaendert;
}

export function getWeeklyCount(data = load()) {
  let sum = 0;
  for (let i = 0; i < 7; i++) sum += data.dailyActivity[daysAgoStr(i)] || 0;
  return sum;
}

export function activeToday(skill, data = load()) {
  return data.skills[skill]?.lastActiveDate === dayStr();
}

export function getWeeklyGoal() {
  try {
    const v = parseInt(localStorage.getItem(GOAL_KEY), 10);
    if (v > 0) return v;
  } catch {}
  return DEFAULT_WEEKLY_GOAL;
}

export function setWeeklyGoal(n) {
  try { localStorage.setItem(GOAL_KEY, String(Math.max(10, Math.round(n)))); } catch {}
}

export function getDisplayName() {
  try { return localStorage.getItem(NAME_KEY) || ""; } catch { return ""; }
}

export function setDisplayName(name) {
  try { localStorage.setItem(NAME_KEY, name.trim().slice(0, 40)); } catch {}
}
