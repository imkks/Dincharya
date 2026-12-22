# Dayline — Life Planner 🌅

A playful, all-in-one life planner web app: your day, goals, health, money,
family chores, reading and reflection in one calm dashboard.

The signature idea: **every tracker is a tactile, illustrated object, not a
form.** Drag a moon to set sleep, tap a bottle to log water, drop coins into a
jar to save, spin a wheel to assign chores, and grow a flower for every focus
session.

## Features

Seven tabs, all interactive, with one-click dark mode that restyles the
illustrations too:

- **Today** — illustrated hero landscape whose sky follows the real time of day
  (with a sunrise/day/sunset/night preview switch), a 24-hour radial day dial,
  tap-to-log stat cards (water, steps, reading, budget, next trip), a
  **draggable timeline** of day blocks (15-minute snapping, no overlaps,
  tap/Enter to edit, arrow keys to move), checklist with progress ring,
  Pomodoro focus timer, day notes, and a "Close the day" review.
- **Plans** — mountain-path goal tracker with flags and a hiker that moves as
  you tick milestones, flip-card trip postcards with packing checklists,
  this-week view and a monthly calendar.
- **Health** — fillable water bottle (tap = +250 ml, droplet row, undo),
  sleep arc with **draggable moon/sun** plus keyboard steppers, last-7-nights
  starry chart, steps with a weekly view, habit checklist with streaks.
- **Money** — savings jars that fill with coins (+$25 / +$100 / +$400, funded
  celebration), daily budget with tap-to-add expenses, category donut,
  bills list.
- **Family** — spin-the-wheel chore picker with eased physics, result
  assignment, history and fairness tally; plant shelf you tap to water;
  birthday cakes that light up.
- **Library** — current book with +10-pages logging, yearly reading goal ring,
  a bookshelf of spines you can pull out and open, and a 12-week reading
  heatmap with stats.
- **Journal** — year-in-pixels mood grid (click any day to write), a focus
  garden where each completed focus session grows a flower, daily
  mood/gratitude/reflection entries, and entry search.

Everything stays in sync: logging water or pages on Today updates Health and
Library (and the heatmap), and finishing a focus session plants a flower in
the Journal garden.

## Run it

```bash
npm install
npm run dev      # local dev server (Vite)
npm run build    # type-check + production build into dist/
npm run preview  # preview the production build
```

Requires Node 18+.

## Tech

- **React 18 + TypeScript**, built with **Vite** — no other runtime
  dependencies.
- Hand-built **inline SVG** illustrations and charts (rings, dial, heatmap,
  wheel, jar, bottle) driven by CSS variables, so dark mode recolours the art.
- Custom CSS design tokens: warm cream light theme, deep navy dark theme,
  pastel stat cards, serif-italic greeting accents, monospace eyebrows.
- Responsive from 360 px phones (bottom nav) to wide desktops (icon rail),
  keyboard alternatives for every drag/spin interaction, and
  `prefers-reduced-motion` support.

## Data

Local-first: all state lives in your browser's `localStorage`
(`dayline-state-v1`) — no backend, no accounts, nothing leaves the device.
The app ships with realistic demo data for a user named **Maya** (generated
relative to today, so the Goa trip is always 23 days away). Use the ↺ button
in the header to reset the demo data at any time.

## Project structure

```
src/
  App.tsx            shell: pill tabs, icon rail, bottom nav, theme toggle
  lib/
    types.ts         data model
    seed.ts          Maya demo data (relative to today)
    store.tsx        context store, localStorage persistence, clock, toasts
    time.ts          time/date helpers
  components/ui.tsx  Card, Ring, Bar, Modal, CheckRow
  features/          Today, Plans, Health, Money, Family, Library, Journal
  styles.css         design tokens + shell/today styles
  features.css       per-feature styles
```

Deploy `dist/` to any static host (Vercel, Netlify, GitHub Pages…).
