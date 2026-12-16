// The admin menu: groups and pages in one place (same idea as deutschacademy's internMenu.js).
// `db: true` = needs a database/service the icanspeak sites do not have yet; the page says what is missing.
// `live: true` = reads live data from the admin Worker (/intern/api/*, worker/index.js).
export const GROUPS = [
  { id: "center", name: "Center", icon: "◧", color: "#0d9488" },
  { id: "crm", name: "CRM", icon: "🗂", color: "#db2777" },
  { id: "people", name: "People", icon: "👥", color: "#3b82f6" },
  { id: "growth", name: "Growth", icon: "📈", color: "#16a34a" },
  { id: "quality", name: "Quality", icon: "⚑", color: "#ea580c" },
  { id: "data", name: "Data", icon: "🗄", color: "#8b5cf6" },
] as const;

export interface Page { id: string; name: string; info: string; group: string; icon: string; db?: boolean; live?: boolean }

export const PAGES: Page[] = [
  { id: "", name: "Cockpit", info: "accounts and learners live, reminders, audio and content per course", group: "center", icon: "◧", live: true },
  { id: "stats", name: "Stats", info: "visitors, courses, downloads, where they come from", group: "center", icon: "📊", live: true },
  { id: "status", name: "Status", info: "every outside service, checked live", group: "center", icon: "🟢", live: true },
  { id: "not-ported", name: "Not ported", info: "deutschacademy admin features not here yet, and what each needs", group: "center", icon: "🚧" },
  { id: "features", name: "Features", info: "what is built, and where to find it", group: "center", icon: "✨" },
  { id: "arbeitslog", name: "Work log", info: "what was worked on, day by day", group: "center", icon: "🗓" },
  { id: "skripte", name: "Scripts", info: "every script, what it does, the command to copy", group: "center", icon: "⌨" },
  { id: "ideen", name: "Ideas Bucket", info: "tested ideas that fit many pages", group: "center", icon: "🪣" },
  { id: "fehler", name: "Sentry · Errors", info: "open errors", group: "center", icon: "🐞", db: true },
  { id: "nutzer", name: "Users", info: "every icanspeak.it account and its courses", group: "crm", icon: "👤", live: true },
  { id: "crm", name: "B2B-CRM", info: "schools and teachers to write to", group: "crm", icon: "🏫", db: true },
  { id: "lehrkraefte", name: "Teachers", info: "teacher accounts", group: "people", icon: "🧑‍🏫", db: true },
  { id: "abos", name: "Subscriptions", info: "paid-plan concept: plans, prices per country, creator share", group: "people", icon: "€" },
  { id: "einladungen", name: "Invitations", info: "give someone Premium for free", group: "people", icon: "✉", db: true },
  { id: "marketing", name: "Marketing", info: "posts, outreach, AI-visibility texts", group: "growth", icon: "📣" },
  { id: "creator-program", name: "Creator program", info: "start here: what exists for creators, how to onboard one, where it all lives", group: "growth", icon: "🧭", live: true },
  { id: "creators", name: "Creators", info: "every creator: add, accept, ref code, numbers link", group: "growth", icon: "🎥", live: true },
  { id: "partner", name: "Partners", info: "partners and affiliates", group: "growth", icon: "🤝" },
  { id: "power", name: "Power mails", info: "thank-you mail to the most active learners", group: "growth", icon: "💌", db: true },
  { id: "instagram", name: "Instagram", info: "post plan as a checklist", group: "growth", icon: "◎", db: true },
  { id: "merch", name: "Merch", info: "demand test for the shop", group: "growth", icon: "👕", db: true },
  { id: "inhalte", name: "Content", info: "every page and topic: untouched or edited", group: "quality", icon: "🗃" },
  { id: "meldungen", name: "Reports", info: "mistakes reported by learners", group: "quality", icon: "⚑", live: true },
  { id: "replays", name: "Replays", info: "session replays (PostHog)", group: "quality", icon: "▶" },
  { id: "personas", name: "Personas", info: "simulated learners test the sites", group: "quality", icon: "🤖", db: true },
  { id: "audits", name: "Audits", info: "checks of what the sites show", group: "quality", icon: "🔎" },
  { id: "offen", name: "Open", info: "to-do board", group: "quality", icon: "📋" },
  { id: "stufen-nachbarn", name: "Level neighbours", info: "what each grammar topic lists as easier and harder", group: "quality", icon: "🪜", db: true },
  { id: "russisch", name: "Russian check", info: "link for native speakers to proofread the Russian interface", group: "quality", icon: "🇷🇺", db: true },
  { id: "lieblingswort", name: "Favourite word", info: "approve words that learners send in", group: "quality", icon: "💬", db: true },
  { id: "ux", name: "UX checklist", info: "what a page must show, what can go", group: "quality", icon: "🧭" },
  { id: "daten", name: "Data", info: "every table, read-only, and the services", group: "data", icon: "🗄", live: true },
];
export const href = (p: Page) => {
  const base = import.meta.env.BASE_URL.replace(/\/$/, "");
  return p.id ? `${base}/${p.id}` : base || "/";
};
