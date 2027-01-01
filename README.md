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
2. In the SQL editor, run each file in `supabase/migrations/` once, in order.
3. In Authentication, URL Configuration: set the Site URL and a Redirect URL to `https://caibrasoftware.github.io/brainpace/`. Add `http://localhost:4173/` as a Redirect URL for local work.
4. In Authentication, Providers, Email: keep "Confirm email" on, and set the minimum password length to 10.
5. In GitHub: Settings, Secrets and variables, Actions, **Variables**: add `SUPABASE_URL` and `SUPABASE_KEY` (the *publishable* key, never the secret or service_role one). Run the workflow again.
6. Before inviting anyone outside your Supabase team, connect an email service under Authentication, Emails, SMTP. Supabase's built-in one only writes to team members, a couple of times an hour.

For local work, copy `.env.example` to `.env` and fill in the same two values.

## What's in it

| Module | What it does |
| --- | --- |
| Home | Nine widgets that read from everything else. Hide, reorder or restore them |
| Me | Today, tasks with steps, brain dump, routines, focus timer, calendar |
| Family | Shared chores, including weekly ones, and events for the people at home |
| Together | Send love, check in, date ideas. Notes pass only between two people who chose each other |
| Kitchen | Dinner ideas, a week plan, recipes (yours and 24 built in), cooking steps, groceries, what's at home |
| Money | Bills, spending, income, limits and savings, typed in by hand |
| Kids | Picture routines and each child's week |
| Rewind | What happened lately, interests, listening history from a Spotify export, a short weekly reset |
| Bestie Lab | Voice, greeting, and subjects that are off limits, tried out before saving |

## How things connect

- **One line goes where it belongs.** "Dentist Tuesday 3pm" is an event, "milk and eggs" are groceries, "hydro $84 due the 15th" is a bill. The guess is always shown and can be changed. Rules: `src/lib/understand.ts`.
- **Suggestions come with a reason, and wait to be pressed.** They read every module: a planned dinner's missing ingredients, a bill coming up, getting ready for a birthday, a big task with no steps. Rules: `src/lib/suggest.ts`.
- **Dinner ideas** follow the cupboard, the evening's calendar, capacity, what was eaten lately and what's off the menu. Taking a dinner off the plan also takes its groceries off the list, and leaves anything typed by hand. Rules: `src/lib/kitchen.ts`.
- **The calendar** gathers events, timed tasks, dinners, bills and chores: `src/lib/agenda.ts`.

None of this is AI, and none of it leaves the device unless the person has an account.

## RPG mode

Settings has a Mode switch: Regular or RPG. Both use the same data, so switching never changes anything saved.

- The path on Home becomes a map. Open tasks carry a "?", finished ones a check, and main quests (tasks kept on low days) a crown. A landmark is chosen from words in the title.
- The land changes with the day of the week. On low days the road is shorter and the other quests "rest in the mist".
- Levels count finished, released and partly done things. There are no daily bonuses, unlocks or losses for time away, in line with section 16 of the spec. The level can be hidden.
- Wording is in `src/lib/words.ts`, map rules in `src/lib/quest.ts`, art in `src/components/sprites.tsx`, and the bard's lines in `src/lib/bestie.ts`.

## What it doesn't do yet

- Reminders only arrive while the app is open. Reaching a closed app needs web push.
- Only chores and partner notes are shared between people. Calendars, groceries, dinner votes and budgets are private to each person.
- No live connection to Spotify, Apple Music, Google Calendar or a bank.
- No AI. Reading a line, suggesting steps and Bestie's lines are all plain rules and written text.
- Allergen filtering goes by the usual contents of an ingredient. It is not a safety check, and the app says so.
- Recipe costs are rough guesses.
- Children's accounts. A child here is only a name in a parent's own data. Consent and privacy law are still open in section 17 of the spec.
- Paid memberships, a privacy policy and terms.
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
src/widgets/   the Home widgets
src/components/
supabase/      the database, as migrations
tests/         rules, contrast, database, and browser tests
```

- **Adding a module:** add a record kind in `src/data/types.ts` (and its shape in `store.ts`), then a page in `src/App.tsx` and, if it earns one, a widget in `src/widgets/`. Storage, sync, export and navigation pick it up.
- **Adding a theme:** add an entry in `src/lib/themes.ts`. A test checks that its text is readable.
- **Conflicts:** when two devices edit the same item, the newest edit wins for that whole item.
- **Scrolling:** the hills, sun and trail are in `src/components/Scene.tsx`. They stay still under Reduce motion, and disappear on the quiet and high contrast screens.

- **`npm audit`:** it currently reports four moderate issues, all in the tool that builds the offline cache. It isn't part of what visitors download. Avoid `npm audit fix --force`, which downgrades that tool.

## Tests

```
npm test                          # rules, connections, themes, database
npx playwright install chromium   # once
npm run test:e2e                  # browser: two devices, password reset, a shared household
```

(C) Caibrasoft 2027
