# apps/admin: ops board at icanspeak.it/intern

Static Astro pages plus a small Worker (`worker/index.js`) for the status checks that need service
keys. Own Worker `icanspeak-admin`, route `icanspeak.it/intern*`. Every request passes the Worker:
without an admin sign-in it sends only the sign-in page (`src/pages/login.astro`), never the board.

## How you get in (like deutschacademy's /intern)

Open icanspeak.it/intern, click "Sign in", choose your Google account: that's all. You stay
signed in on that browser (a signed cookie, renewed while you use the board) until you sign out. It
needs one secret, set once: `npx wrangler secret put SESSION_SECRET` (a long random value). (A Cloudflare Access
PIN in front was tried on 2026-12-05 and removed as a second, unneeded login; the Worker still accepts
an Access token if one is added back: fill CF_ACCESS_TEAM "sweet-wave-75ba" and CF_ACCESS_AUD.)

**Your icanspeak.it account**: the board's "Sign in" button goes to `/english/account?next=/intern`
   (Google or email link) and comes back. The account's confirmed email must be in Supabase
   `public.admins` (seeded with hello@icanspeak.it, hello@deutschacademy.com, kretschmann1988@gmail.com, edgarthorben@gmail.com, unit.cloud.team@gmail.com). Add someone:
   `insert into public.admins (email) values ('name@example.com');`
   and add the address to `ADMIN_EMAILS` in `wrangler.jsonc` (the Worker's own check).

All data comes from the `admin_*` SQL functions
(`supabase/migrations/20261205130000_admin_and_referrals.sql`), called with your own session; each
refuses anyone not in `public.admins`. **No service-role key is needed anywhere.**

| Page | What | Data |
| --- | --- | --- |
| Cockpit | accounts, sign-ups (14 days), learners and practice per course, creator links, reminders, audio per course | live + build time |
| Stats | visitors per day, week and course, returning visitors, sources, pages, PDFs, exam starts, limits reached; "online" badge in the menu | live (PostHog) |
| Work log, Content, Scripts | from git and the repo (`scripts/collect-history.mjs`) | deploy time |
| Data | every table, read-only | live |
| Status | Supabase, tables, the Worker, Brevo, PostHog, ElevenLabs, Azure, every public site | live |
| Not ported | deutschacademy admin features not here yet, and what each needs | repo |
| Users | every account, sign-in method, courses with last sync, creator link, search, CSV | live |
| Subscriptions | paid-plan concept: plans, prices per country group, creator share (`packages/core/src/plans.json`) | repo |
| Creators | applications from icanspeak.it/creators: status, ref code + link, visits and new accounts per link, notes | live |
| Reports | “⚑ Report a problem” from every course, one card per item: comment, what they saw, replay; close, reopen, delete, copy for Claude | live |
| Features, Ideas, Open, UX, Audits, Marketing, Partners, Replays | as before | repo |
| Invitations, Power mails, Instagram, Merch, Personas, Level neighbours, Russian check, Favourite word, B2B-CRM, Teachers, Sentry | in the menu as "not yet": the page says what is missing | none |

- **Reminders:** `src/data/todos.json`. **Course status:** `scripts/collect.mjs` at build time.
- **Deploy:** `pnpm --filter @icanspeak/admin run deploy`.
- **Local:** `DEV_NO_AUTH=1` in `apps/admin/.dev.vars` (git-ignored) skips the Worker's check on
  localhost; `pnpm --filter @icanspeak/admin preview` → http://localhost:8799/intern. The data
  needs a real sign-in either way (it comes from Supabase).

## Setup still to do

1. **Apply the migrations** in the Supabase SQL editor (project `ycyijcukokgmgkrxcbga`), in order:
   `20261205120000_creator_applications.sql`, then `20261205130000_admin_and_referrals.sql`,
   for the Reports page `20261216190000_meldungen.sql`, and for the Data page
   `20261216220000_admin_data_browser.sql`.
   (`course_progress` and `lern_zaehler_tag` come first if they are not there yet.) Status → "Supabase · tables" turns green.
2. **Supabase Auth → URL configuration:** the sign-in returns to `/english/account`, which is already
   allowed (the courses use it). Nothing new to add.
3. **Stats page:** in PostHog (project 344818, signed in as hello@icanspeak.it) create a personal API key
   with only the scope "Query: read", then `npx wrangler secret put POSTHOG_PERSONAL_API_KEY --name icanspeak-admin`.
   **Optional, for the status page:** `BREVO_API_KEY`, `ELEVENLABS_API_KEY`, `AZURE_SPEECH_KEY`; and in `vars`
   `AZURE_SPEECH_REGION`. Rows stay grey until set.
4. Deploy the admin, the hub (creator page + referral capture) and the course apps (referral capture,
   account page, privacy page).

## Getting to the board from the site

Signed in as an admin (or in a browser opened once with ?intern=1), every icanspeak.it page shows the
⚙ demo dock bottom left; "▣ Admin" in it opens this board. Courses: `packages/ui/src/components/DemoDock.astro`;
main page: `DemoDockHub.astro`.
