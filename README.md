# BrainPace

Your life. Your brain. Your pace.

This is the first usable version: the MVP in section 15 of the product spec, as a web app for phone and computer.

## Run it

You need [Node.js](https://nodejs.org) 22.13 or newer.

```
npm install
npm start
```

Open http://localhost:4173. To work on the code, use `npm run dev`, which reloads as you edit. `npm run start:lan` also lets a phone on the same Wi-Fi open it.

Without the account setup below, everything works but is saved in that browser only.

## Put it online with GitHub Pages

1. In the repository: Settings, Pages, Source: **GitHub Actions**.
2. Push to `main`. The workflow in `.github/workflows/pages.yml` runs every test, builds, and publishes to https://caibrasoftware.github.io/brainpace/.

A private repository needs a paid GitHub plan for Pages. The published site is public either way.

## Switch on accounts with Supabase

GitHub Pages only serves files, so accounts and sync live in a [Supabase](https://supabase.com) project.

1. Create a project. Pick its region with care: that is where people's private data will be kept.
2. In the SQL editor, run all of `supabase/migrations/0001_accounts.sql`, once.
3. In Authentication, URL Configuration: set the Site URL and a Redirect URL to `https://caibrasoftware.github.io/brainpace/`. Add `http://localhost:4173/` as a Redirect URL for local work.
4. In Authentication, Providers, Email: keep "Confirm email" on, and set the minimum password length to 10.
5. In GitHub: Settings, Secrets and variables, Actions, **Variables**: add `SUPABASE_URL` and `SUPABASE_KEY` (the *publishable* key, never the secret or service_role one). Run the workflow again.
6. Before inviting anyone outside your Supabase team, connect an email service under Authentication, Emails, SMTP. Supabase's built-in one only writes to team members, a couple of times an hour.

For local work, copy `.env.example` to `.env` and fill in the same two values.

## What's in it

| MVP item | Where |
| --- | --- |
| Responsive application shell | Sidebar on computers, bottom bar on phones, installable when hosted |
| Personal dashboard | Home. "Arrange this page" hides and reorders boxes |
| Today view | Today |
| Quick task capture | "Add something", the + on phones, or the N key |
| Brain Dump | Brain dump: one thought per line, sort later |
| Task breakdown | Steps inside a task, with starter suggestions |
| One flexible routine | Routines: any number, each with a short version for low days |
| Task completion and progress | Progress: no streaks, scores or targets |
| Basic themes | Six themes, text size, spacing, quiet screen, high contrast, reduced motion |
| Personal notification preferences | Reminders: off by default, daily limit, quiet hours |
| Account and data persistence | Saved on the device first, synced when signed in, export and import. See Accounts below |

Four things from later phases are here because the MVP needs them to feel like BrainPace: the daily capacity question (Survival Mode), the welcome back after a break (Recovery Mode), letting tasks go without deleting them, and Bestie's preset voices.

## RPG mode

Settings has a Mode switch: Regular or RPG. Both use the same data, so switching never changes anything saved.

- The path on Home becomes a map. Open tasks carry a "?", finished ones a check, and main quests (tasks kept on low days) a crown. A landmark is chosen from words in the title.
- The land changes with the day of the week. On low days the road is shorter and the other quests "rest in the mist".
- Levels count finished, released and partly done things. There are no daily bonuses, unlocks or losses for time away, in line with section 16 of the spec. The level can be hidden.
- Wording is in `src/lib/words.ts`, map rules in `src/lib/quest.ts`, art in `src/components/sprites.tsx`, and the bard's lines in `src/lib/bestie.ts`.

## What it doesn't do yet

- Reminders only arrive while the app is open. Reaching a closed app needs web push.
- Children's accounts. Sign-up asks people to confirm they are 13 or older, and nothing more. Consent and privacy law for younger children are still open in section 17 of the spec.
- No AI. Suggested steps come from word matching in `src/lib/steps.ts`, and Bestie's lines are written in `src/lib/bestie.ts`.
- No Together, Kids, Kitchen or Money modules, and no paid memberships. Household covers people and shared chores only.
- A privacy policy and terms. You need both before inviting the public.
- Data in Supabase is not end-to-end encrypted: whoever runs the project can read it. The Account page says so.

## Accounts

- Email and password, with email confirmation, password reset, change of email or password, sign-out of other devices, and account deletion.
- Everything a person adds is private. Only chores they choose to share reach their household, and only the title, person, day and status. Steps, notes and focus time never do.
- A household has one owner, who invites people with one-use codes. There are no rankings or counts per person.
- The database has no open tables. Every read and write goes through the functions in `supabase/migrations/`, which act only for the signed-in person. `tests/server.test.ts` checks this against real PostgreSQL.

## How it's built

React, TypeScript and Vite, with Dexie (IndexedDB) on the device and Supabase for accounts.

```
src/data/      types, on-device storage, sync, accounts, household
src/lib/       the rules: capacity, reminders, themes, Bestie, focus, scrolling
src/pages/     one file per screen
src/components/
supabase/      the database, as migrations
tests/         rules, contrast, database, and browser tests
```

- **Adding a module:** add a record kind in `src/data/types.ts` (its shape in `store.ts`, and the allowed kinds in a new migration), then a page in `src/App.tsx`. Storage, sync, export and navigation pick it up.
- **Adding a theme:** add an entry in `src/lib/themes.ts`. A test checks that its text is readable.
- **Conflicts:** when two devices edit the same item, the newest edit wins for that whole item.
- **Scrolling:** the hills, sun and trail are in `src/components/Scene.tsx`. They stay still under Reduce motion, and disappear on the quiet and high contrast screens.

- **`npm audit`:** it currently reports four moderate issues, all in the tool that builds the offline cache. It isn't part of what visitors download. Avoid `npm audit fix --force`, which downgrades that tool.

## Tests

```
npm test                          # rules, themes, database
npx playwright install chromium   # once
npm run test:e2e                  # browser: two devices, password reset, a shared household
```

(C) Caibrasoft 2027
