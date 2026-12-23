# Dincharya — Life Planner 🌅

A playful, all-in-one life planner web app: your day, goals, health, money,
family chores, reading and reflection in one calm dashboard.

_Dincharya_ (दिनचर्या) is Sanskrit/Hindi for "daily routine" — the shape of
your day. The signature idea: **every tracker is a tactile, illustrated
object, not a form.** Drag a moon to set sleep, tap a bottle to log water,
drop coins into a jar to save, spin a wheel to assign chores, and grow a
flower for every focus session.

## Features

Seven tabs, all interactive, with one-click dark mode that restyles the
illustrations too:

- **Today** — illustrated hero landscape whose sky follows the real time of
  day (with a sunrise/day/sunset/night preview switch), a 24-hour radial day
  dial, tap-to-log stat cards (water, steps, reading, budget, next trip), a
  **draggable timeline** of day blocks (15-minute snapping, no overlaps,
  tap/Enter to edit, arrow keys to move), checklist with progress ring,
  Pomodoro focus timer, day notes, and a "Close the day" review.
- **Plans** — mountain-path goal tracker with flags and a hiker that moves as
  you tick milestones, flip-card trip postcards with packing checklists,
  this-week view and a monthly calendar.
- **Health** — fillable water bottle (tap = +250 ml, droplet row, undo),
  sleep arc with **draggable moon/sun** plus keyboard steppers, last-7-nights
  starry chart, steps with a weekly view, habit checklist with streaks.
- **Money** — savings jars that fill with coins, daily budget with
  tap-to-add expenses, category donut, bills list.
- **Family** — spin-the-wheel chore picker with eased physics, result
  assignment, history and fairness tally; plant shelf you tap to water;
  birthday cakes that light up.
- **Library** — current book with page logging, yearly reading goal ring,
  a bookshelf of spines you can pull out and open, and a 12-week reading
  heatmap with stats.
- **Journal** — year-in-pixels mood grid (click any day to write), a focus
  garden where each completed focus session grows a flower, daily
  mood/gratitude/reflection entries, and entry search.

Everything stays in sync: logging water or pages on Today updates Health and
Library (and the heatmap), and finishing a focus session plants a flower in
the Journal garden.

## Repository layout (monorepo)

- **Web app** at the repo root (Vite + React + TypeScript, PWA).
- **Android app** in [`android/`](android/README.md) (Kotlin + Jetpack
  Compose, Room, Glance widgets; package `com.imkks.dincharya`).
- **CI:** `.github/workflows/ci.yml` (web lint/typecheck/test/build +
  Playwright), `.github/workflows/android-debug.yml` (Android unit tests +
  lint + debug APK artifact), `.github/workflows/pages.yml` (manual
  GitHub Pages deploy, see below).

## Run it (web)

Requires **Node 20+** (CI runs on Node 20).

```bash
npm ci            # install exact dependencies from package-lock.json
npm run dev       # local dev server (Vite)
```

## Check it

```bash
npm run lint      # ESLint (react-hooks + typescript)
npm run typecheck # TypeScript, no emit
npm test          # unit tests (Vitest)
npm run test:e2e  # Playwright acceptance suite (needs: npx playwright install chromium)
npm run build     # production build into dist/
npm run preview   # preview the production build locally
```

GitHub Actions (`.github/workflows/ci.yml`) runs lint, typecheck, unit tests
and the build, plus a Playwright acceptance job, on pushes and pull
requests to `main` and `feature/**` branches (Android-only changes are
ignored there; they run the Android workflow instead).

## Android app

Kotlin + Jetpack Compose, local-first (Room + DataStore, no backend),
all seven tabs, reminders and Glance widgets. See
[`android/README.md`](android/README.md) for modules and architecture.

```bash
cd android
./gradlew testDebugUnitTest lintDebug assembleDebug
# debug APK: app/build/outputs/apk/debug/app-debug.apk
```

No local Android setup? Run the **Android Debug APK** workflow from the
GitHub Actions tab (it also runs automatically on `android/**` pushes/PRs)
and download the `dincharya-debug-apk` artifact. CI invokes a pinned
Gradle 8.11.1 directly, so it does not depend on the binary
`gradle-wrapper.jar` being present in the repo.

## Deploy

Dincharya is a static single-page app — deploy the `dist/` output of
`npm run build` to any static host. No environment variables, backend or
secrets are required.

### GitHub Pages (manual)

Run the **Deploy GitHub Pages (manual)** workflow from the Actions tab —
it is `workflow_dispatch` only, nothing deploys automatically. It builds
with `VITE_BASE=/Dincharya/` and publishes to
<https://imkks.github.io/Dincharya/>. One-time setup: repo
**Settings → Pages → Source: GitHub Actions**. Hash routing means no SPA
fallback is required (a `404.html` copy is included anyway). Note: the
PWA PNG icons are placeholders in `public/`; if they are absent from the
published tree, installability icons will 404 until hosted copies are
wired into `public/manifest.webmanifest` / `index.html`.

### Vercel

`vercel.json` in the repo root is ready to go: it sets the Vite framework
preset, builds with `npm run build`, serves `dist/`, rewrites all routes to
`index.html` (SPA fallback), and adds security headers (a strict CSP that
still allows the app's inline styles, `nosniff`, frame denial, referrer and
permissions policies) plus immutable caching for hashed `/assets/*`.

Import the repository in Vercel (or run `vercel deploy`) — no extra settings
needed.

### Cloudflare Pages

Create a Pages project from the repository with:

- **Build command:** `npm run build`
- **Build output directory:** `dist`
- **Node version:** 20 (set `NODE_VERSION=20` if the default differs)

Cloudflare Pages serves `index.html` as the SPA fallback automatically for
single-page apps; if you add client-side routes later, add a `_redirects`
file containing `/* /index.html 200` to `public/`. To mirror the Vercel
security/cache headers, add a `_headers` file to `public/` with the same
rules as `vercel.json`.

## Data, export & privacy

Local-first: all state lives in your browser's `localStorage` — no backend,
no accounts, no analytics, and nothing leaves the device. Clearing site data
(or using a different browser/device) starts fresh, so back up anything you
care about:

- **Export** downloads your full state as a JSON file you can keep anywhere.
- **Import** restores state from a previously exported JSON file, replacing
  what's currently stored — export first if you might want to go back.

The app ships with realistic demo data for a user named **Maya** (generated
relative to today, so the Goa trip is always 23 days away). Use the reset
control in the header to restore the demo data at any time; reset replaces
your current state, so export first if needed.

Because data never leaves the browser, whoever hosts the static files cannot
see your planner contents. The exported JSON is plain text — store it
somewhere you'd trust with a diary or budget.

## Tech

- **React 18 + TypeScript**, built with **Vite** — no other runtime
  dependencies, and no webfonts or third-party requests at runtime.
- Hand-built **inline SVG** illustrations and charts (rings, dial, heatmap,
  wheel, jar, bottle) driven by CSS variables, so dark mode recolours the
  art.
- Custom CSS design tokens: warm cream light theme, deep navy dark theme,
  pastel stat cards, serif-italic greeting accents, monospace eyebrows.
- Responsive from 360 px phones (bottom nav) to wide desktops (icon rail),
  keyboard alternatives for every drag/spin interaction, and
  `prefers-reduced-motion` support.

## Project structure

```
.github/workflows/ci.yml            web lint/typecheck/test/build + e2e
.github/workflows/android-debug.yml  Android tests/lint/APK artifact
.github/workflows/pages.yml          manual GitHub Pages deploy
android/                             Kotlin/Compose app (see its README)
index.html                 title, meta, favicon
public/favicon.svg         sun/moon-over-hills app icon
vercel.json                SPA rewrite, security & cache headers
src/
  App.tsx                  shell: pill tabs, icon rail, bottom nav, theme
  lib/                     data model, seed data, store, time helpers
  components/              shared UI (Card, Ring, Bar, Modal, …)
  features/                Today, Plans, Health, Money, Family, Library,
                           Journal
  styles.css               design tokens + shell/today styles
  features.css             per-feature styles
```

## License

[MIT](LICENSE) © 2026 imkks

## Production notes (Phases 2–4)

- **Full CRUD** on every tab: add/edit/delete blocks (drag to move, edge to
  resize), goals + milestones, trips + packing, jars (+ withdraw), expenses,
  bills, plants, birthdays, chores/members (fairness-weighted wheel), habits,
  books, journal entries with year navigation. Deletes are tombstones, so a
  future sync layer can reconcile them.
- **Focus timer** persists its end time — it survives tab switches, reloads
  and background throttling, and notifies on completion (with permission).
- **Accessibility:** modal focus trap + Escape + focus restore, real tablist
  with arrow-key navigation, hash deep links (`#/health`, `#/privacy`, …),
  chart text alternatives, labelled fields, visible focus, reduced-motion
  support (celebrations included).
- **PWA:** installable (`manifest.webmanifest` + maskable icons), hand-rolled
  service worker caches the offline shell and prompts when an update is
  ready. App data itself lives in localStorage, never in the SW cache.
- **Reminders** (Settings, opt-in): water pace, thirsty plants, bills &
  birthdays, bedtime wind-down — generated locally via the Notification API
  while the app is open/installed. No server, no push infrastructure.
- **Privacy:** see the in-app `#/privacy` page. Optional PIN lock (hashed,
  UI-only), clear-all-data, JSON export/import. Analytics/error reporting
  hooks exist but are **off by default** and env-gated
  (`VITE_ANALYTICS_URL`, `VITE_SENTRY_DSN`) plus user opt-in in Settings;
  no keys are hardcoded and no content data is ever sent.
