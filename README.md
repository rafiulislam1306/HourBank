# HourBank

A calm, guilt-free **Mastery Bank** and deliberate-practice time-tracking studio.
Instead of streaks, you bank hours toward finite targets (20h, 30h, 50h, 100h…)
broken into milestone sprints, with Small-Area framing: progress counts *up*
while you are below halfway, then counts *down* the hours remaining.

## Features

- **Mastery Banks** for projects and skills, grouped into categories, with
  target hours, sprint sizes, and a "next tiny step" for every bank.
- **Focus timers**: 15-minute starter (configurable), stopwatch, and Pomodoro
  with breaks. Timers are wall-clock based, so they stay accurate across
  sleep, tab switches, and reloads; a running timer is restored on return.
- **Wrap-up flow** after each focus block: session quality (stretch/passive),
  a note, and the next tiny step. Starters can roll straight into a stopwatch
  with "Keep Going" when you are in flow.
- **Time log** with manual entry/editing (including midnight-crossing blocks)
  and undoable deletes.
- **Insights**: bounce-back count, recovery speed, weekly rhythm with built-in
  buffer days, milestone ledger, and ETA — deliberately no streak guilt.
- **Guest mode**: everything works locally in the browser with sample data.
  Sign in with Google to sync the same workspace across devices via Firestore,
  with offline persistence and an optional local-to-cloud import.
- **PWA**: installable on Android/desktop, offline app shell, optional timer
  completion notifications, sound, vibration, and keep-screen-awake.

## Tech stack

- React 19 + TypeScript (strict) + Vite
- Tailwind CSS 4
- Firebase Authentication (Google) + Cloud Firestore
- vite-plugin-pwa (Workbox service worker)
- Bun as package manager and test runner

## Getting started

```bash
bun install --frozen-lockfile
bun run dev        # http://localhost:3000
```

No environment variables or API keys are needed for local development; see
`.env.example`. Guest mode works immediately. Google sign-in additionally
requires the dev domain to be listed under Firebase Console →
Authentication → Settings → Authorized domains.

## Checks

```bash
bun run lint       # tsc --noEmit (strict)
bun run test       # domain tests (timer/mastery engines, validation, storage sanitizers)
bun run build      # production build + PWA service worker
bun run check      # all three
```

## Data & security model

- Guest data lives in `localStorage` and is sanitized on load
  (`src/lib/validation.ts`), so malformed or legacy records are repaired or
  dropped instead of crashing the app.
- Settings → Backup & Restore exports a versioned JSON backup
  (`hourbank-backup-YYYY-MM-DD.json`, schema v1: categories, banks, sessions,
  preferences — never credentials) for guest and signed-in workspaces.
  Import validates the whole file first, previews counts, and merges by
  default: existing records are never overwritten, only missing records are
  added. Replace is explicit and destructive. The local→cloud import is
  likewise resumable/idempotent — it writes only records still missing from
  the cloud, so retrying after a partial failure cannot duplicate or strand
  data.
- Cloud data lives under `users/{uid}/…` in Firestore. `firestore.rules`
  default-denies everything, then allows only the email-verified owner, with
  strict schema/bounds validation, immutable ownership, relational checks
  (sessions must reference an existing bank), and server timestamps.
  `security_spec.md` documents the invariants and attack payloads the rules
  are written against.
- `firebase-applet-config.json` contains the public Firebase web config. It
  identifies the project; it is not a credential. Real protection comes from
  Auth + the rules above, plus API-key restrictions and authorized domains in
  the Firebase console.

## Deployment

Pushing to `main` runs `.github/workflows/deploy.yml`: frozen Bun install,
typecheck, tests, then a Vite build with the GitHub Pages base path, deployed
to GitHub Pages. Firestore rules are **not** deployed by CI — publish
`firestore.rules` separately (Firebase console or CLI) whenever they change.

## Project layout

```
src/
  components/   views (Focus, Time Log, Banks, Insights, Settings), modals, glass UI kit
  context/      CadenceContext — auth, cloud sync, timer state, CRUD
  hooks/        online status, PWA install prompt
  lib/          timer/mastery engines, validation, storage, Firebase, sound, seed data
  types/        shared domain types and preferences
```
