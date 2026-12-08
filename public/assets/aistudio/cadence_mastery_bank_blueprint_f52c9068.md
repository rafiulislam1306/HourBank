# Cadence — Mastery Bank & Deliberate Practice Studio

Cadence is a calm, guilt-free time-tracking and skill-mastery workspace designed for inconsistent, burst-style learners and builders. Instead of punishing daily streaks or rigid weekly quotas, Cadence treats every project or skill as a finite **Mastery Bank** (e.g., 20h, 50h, or 100h) broken into 20-hour sprints. It combines a drift-free wall-clock timer, a low-friction "Just 15 Minutes" launcher, deliberate-practice quality tagging, dynamic Small-Area progress framing, CSV export, and real-time cloud sync.

---

## Core Behavioral Design Principles

Every product decision in this blueprint is grounded in behavioral research to prevent abandonment and "junk hours":

1. **Monotonic Progress (Zero Streak Penalties)**: Missing days never resets your progress. Time banked is permanently yours, eliminating the "what-the-hell effect" that causes people to quit after a break.
2. **Small-Area Progress Framing**: To maximize motivation across a 100-hour goal, the UI automatically adapts at the 50% midpoint—counting **up** from `0% → 50%` (*"14.5h earned"*) and flipping to a **countdown** from `50% → 100%` (*"38.5h remaining"*), reinforced by 20-hour milestone sprints.
3. **Deliberate Practice Guardrails**: Raw time does not equal skill. Every session pairs with an optional pre-session **Micro-Goal** and a post-session **Quality Tag** (`Stretch Work` vs. `Passive / Maintenance`) so your ledger reflects real growth rather than passive tutorial watching.
4. **Zero-Friction Re-entry**: Every project stores a single **"Next Tiny Step"** breadcrumb written at the end of your previous session, paired with a one-click **"Just 15 Minutes"** quick-launch button to eliminate starting dread.
5. **Recovery Speed Over Streaks**: Insights celebrate **Bounce-Backs** (returning after a gap) and rolling pace rather than consecutive-day streaks or empty-day heatmaps.

---

## 1. Overview & Core Concept

- **What It Does**: Provides a distraction-free studio to bank deliberate hours toward finite project/skill goals using a Stopwatch, Pomodoro timer, "Just 15 Minutes" starter timer, or fast manual logging. Tracks stretch-work ratio, milestone sprints, and recovery momentum, with clean RFC-4180 CSV export.
- **Target Audience / Persona**: Self-taught learners, independent builders, engineers, and creatives who struggle with rigid daily routines but can achieve mastery through cumulative, burst-based effort.
- **Key Value**: Removes both the psychological weight of daily quotas and the friction of restarting after a break—while keeping every logged hour honest.

---

## 2. User Experience & Visual Design

### Key User Flows

1. **Zero-Friction Focus Session (15-Min Starter, Stopwatch & Pomodoro)**:
   - Open the **Focus** view. Select a Project/Skill from the category-grouped picker. Immediately below the picker, Cadence surfaces your saved **"Next Tiny Step"** from your last session so you know exactly where to begin.
   - Optionally type a one-line **Session Micro-Goal** (*"Fix auth redirect bug"*), choose `15m Starter`, `Stopwatch`, or `Pomodoro`, and click **Start Session**.
   - While running, the live clock ticks in crisp tabular numerals, the browser tab title mirrors the active time, and a quiet persistent active-session bar stays visible across views.
   - Click **Finish & Save** to open a 5-second wrap-up prompt:
     - Tag the session quality: **Stretch Work** (active, challenging) or **Passive / Maintenance** (reading, tutorials, light admin).
     - Optionally jot down the **Next Tiny Step** for your future self.
   - Saving immediately updates the project's Mastery Bank, sprint progress, and rolling estimated finish date.
2. **Manual Logging & Precision Editing**:
   - Open **Log Time** from the header or **Time Log** view. Enter Date, Start/End time (or direct hours & minutes, two-way synced), Project/Skill, Quality Tag (`stretch` | `passive`), and Session Note.
   - Any past entry in the ledger can be edited, resumed ("Continue"), or deleted with confirmation.
3. **Mastery Banks & 20-Hour Sprints**:
   - In **Projects & Skills**, create Categories (e.g., *Engineering*, *Skill Practice*, *Creative*) and add Projects/Skills with a finite **Hour Bank** (presets: `20h`, `50h`, `100h`, or custom) and a studio color swatch.
   - Each card/row displays:
     - **Dynamic Small-Area Hero Metric**: Shows `Xh banked` below 50% completion, and `Xh remaining` at or above 50%.
     - **Sprint Segmented Bar**: Visualizes the total bank divided into 20-hour milestones (e.g., five 20h blocks for a 100h bank).
     - **Stretch Ratio** (e.g., `82% stretch`) and a one-click **Start** trigger.
   - Archiving completed banks preserves all historical analytics while keeping the active picker clean.
4. **Guilt-Free Insights & CSV Export**:
   - In **Insights**, review:
     - **Total Hours Banked** & **Active Banks Progress**
     - **Stretch vs. Passive Breakdown** (ensuring deliberate practice quality)
     - **Bounce-Backs & Recovery Speed** (average days between sessions and count of successful returns after 3+ day gaps—framed positively with zero red warning colors)
     - **Dynamic Estimated Finish Date** (based on rolling 30-day pace, hidden gracefully when inactive)
     - **Milestone Ledger** (chronological log of every 20h sprint completed)
   - In **Time Log**, filter by search text, category, project, quality tag, tracking mode, or date range, then click **Export CSV**.

### Visual Identity & Theme

- **Aesthetic Direction**: *Warm Tactile Studio* — inspired by precision horology, Japanese architectural stationery, and clean desktop instruments. Flat single-elevation surfaces, crisp 1px hairlines, generous whitespace, and zero pill-badge clutter.
- **Color Palette & Mood (60-30-10 Discipline)**:
  - **Light Mode (Default)**:
    - `--background`: `#F8F7F4` (60% warm alabaster stone canvas)
    - `--surface`: `#FFFFFF` (30% elevated studio paper panels)
    - `--border`: `#E6E3DC` (crisp 1px warm structural hairlines)
    - `--foreground`: `#191816` (deep charcoal ink) / `--muted-foreground`: `#5F5B53`
    - `--primary` (10% accent): `#1F5E4B` (Deep Forest Pine — calm, focused)
  - **Dark Mode (Instant Toggle)**:
    - `--background`: `#141311` (warm matte obsidian canvas)
    - `--surface`: `#1C1B18` (tactile charcoal panels)
    - `--border`: `#2D2B26` (subtle warm-graphite hairlines)
    - `--foreground`: `#F2EFE9` / `--muted-foreground`: `#A39E93`
    - `--primary`: `#34A07B` (high-contrast Sage Pine)
  - **Semantic Data Accents**: Pine Green (`#15803D`) for Stretch Work / completed milestones, Burnished Amber (`#B45309`) for Passive Work / Pomodoro breaks, Crimson (`#B91C1C`) strictly for validation or destructive delete actions (never for missed days).
- **Typography & Hierarchy (2+1 Font System)**:
  - *Display & Navigation*: `Plus Jakarta Sans` (SemiBold 600–700).
  - *Body & Controls*: `DM Sans` (Regular 400 / Medium 500, 14px–15px).
  - *Clocks, Durations & Tables*: `JetBrains Mono` with `font-variant-numeric: tabular-nums`.
- **Component Styling & Layout**:
  - Desktop workspace (`1440px` baseline): Fixed `256px` left sidebar (collapsible drawer on mobile) + single-row top bar with contextual breadcrumb and 2 concise actions (`Log Time`, theme toggle).
  - Zero-pill metadata discipline: Render metadata as clean unboxed text separated by `·` (e.g., `Engineering · Stretch · 15m Starter · 09:15–09:30`).

---

## 3. Key Product Decisions & Trade-Offs

- **Wall-Clock Timestamp Timing vs. `setInterval` Counting**
  - *Chosen Approach*: Persist `startedAt` (epoch ms) and `accumulatedMs` on start/pause; derive displayed elapsed/remaining time from `Date.now() - startedAt + accumulatedMs`.
  - *Why*: Guarantees zero drift across browser tab throttling, refreshes, or laptop sleep.
- **Local-First Guest Workspace + Optional Firebase Cloud Sync**
  - *Chosen Approach*: Full functionality works immediately in local storage with zero sign-up wall. Signing in with Google enables real-time Firestore sync across devices (with one-click local data import on first sign-in).
  - *Why*: Lets you start knocking down your first 100 hours immediately without onboarding friction, while still providing multi-device durability when needed.
- **Decoupled Pure Domain Engine**
  - *Chosen Approach*: Isolate timer/Pomodoro state machines, Small-Area display formatting, 20h sprint math, Bounce-Back / recovery speed calculations, and RFC-4180 CSV serialization into pure, unit-tested TypeScript modules.

---

## 4. Technical Architecture & Data Strategy

### Architecture & Component Diagram

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│                           Cadence Web Application                            │
├──────────────────────────────┬───────────────────────────────────────────────┤
│   Persistence & Auth Layer   │              Pure Domain Engine               │
│  ┌────────────────────────┐  │  ┌──────────────────────┐ ┌────────────────┐  │
│  │ Firebase Auth (Google) │  │  │ Timer, 15m Starter & │ │ Small-Area &   │  │
│  │ + Auth Readiness Gate  │  │  │ Pomodoro State Mach. │ │ 20h Sprint Math│  │
│  └───────────┬────────────┘  │  └──────────────────────┘ └────────────────┘  │
│  ┌───────────▼────────────┐  │  ┌──────────────────────┐ ┌────────────────┐  │
│  │ Cloud Sync Repository  │  │  │ Bounce-Back, Pace &  │ │ RFC-4180 CSV   │  │
│  │ (Firestore / Local     │  │  │ Stretch Ratio Engine │ │ Serializer     │  │
│  │  Guest Fallback)       │  │  └──────────────────────┘ └────────────────┘  │
│  └───────────┬────────────┘  └───────────────────────┬───────────────────────┘
│              └───────────────────┬───────────────────┘                       │
│                                  ▼                                           │
│  ┌────────────────────────────────────────────────────────────────────────┐  │
│  │                        Workspace Shell & Router                        │  │
│  │  ┌───────────────────┐  ┌───────────────────────────────────────────┐  │  │
│  │  │ Persistent Sidebar│  │ Top Bar (Breadcrumb + Log Time + Theme)   │  │  │
│  │  │ - Navigation      │  ├───────────────────────────────────────────┤  │  │
│  │  │ - Mini Live Timer │  │ Active View Viewport:                     │  │  │
│  │  │ - Sync / Account  │  │  1. Focus Studio (15m / Stopwatch / Pomo) │  │  │
│  │  └───────────────────┘  │  2. Time Log (Ledger, Filters, CSV Export)│  │  │
│  │                         │  3. Mastery Banks (Projects & 20h Sprints)│  │  │
│  │                         │  4. Insights (Stretch, Bounce-Backs, Pace)│  │  │
│  │                         │  5. Settings (Timers, Audio, Data Export) │  │  │
│  │                         └───────────────────────────────────────────┘  │  │
│  │  ┌──────────────────────────────────────────────────────────────────┐  │  │
│  │  │ Modals & Feedback: Wrap-Up Prompt (Quality + Next Step) · Manual │  │  │
│  │  │ Log Modal · Bank Creator Modal · Confirm Dialog · Toast System   │  │  │
│  │  └──────────────────────────────────────────────────────────────────┘  │  │
│  └────────────────────────────────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────────────────┘
```

### Data Model & State

All cloud records are strictly scoped to `/users/{uid}/...` with schema-validated security rules:

- **Category** (`/users/{uid}/categories/{categoryId}`):
  `id`, `name`, `color`, `sortOrder`, `createdAt`, `updatedAt`.
- **Mastery Bank (Project / Skill)** (`/users/{uid}/projects/{projectId}`):
  `id`, `categoryId`, `name`, `kind` (`project` | `skill`), `color`, `targetTotalMinutes` (e.g., `6000` for 100h), `sprintSizeMinutes` (default `1200` for 20h sprints), `nextTinyStep` (string, max 200 chars), `archived` (boolean), `createdAt`, `updatedAt`.
- **Time Session** (`/users/{uid}/sessions/{sessionId}`):
  `id`, `projectId`, `categoryId`, `mode` (`starter15` | `stopwatch` | `pomodoro` | `manual`), `quality` (`stretch` | `passive`), `microGoal` (string, optional), `note` (string, optional), `startedAt` (epoch ms), `endedAt` (epoch ms), `durationSeconds`, `createdAt`, `updatedAt`.
- **Preferences** (`/users/{uid}/settings/preferences`):
  `starterMinutes` (15), `pomodoroFocusMinutes` (25), `pomodoroShortBreakMinutes` (5), `pomodoroLongBreakMinutes` (15), `pomodoroCyclesBeforeLongBreak` (4), `soundEnabled` (true), `theme` (`light` | `dark`).
- **Active Timer Draft** (client local storage + cross-tab sync):
  `status` (`idle` | `running` | `paused`), `mode` (`starter15` | `stopwatch` | `pomodoro`), `phase` (`focus` | `short_break` | `long_break`), `cycleCount`, `projectId`, `microGoal`, `segmentStartedAt`, `accumulatedMs`, `targetDurationMs`.

### Key Domain Calculations (Pure Functions)

- **Small-Area Display Rule**:
  - `progressRatio = totalLoggedMinutes / targetTotalMinutes`
  - If `progressRatio < 0.5`: display `formatHours(totalLoggedMinutes) + " banked"`
  - If `progressRatio >= 0.5`: display `formatHours(Math.max(0, targetTotalMinutes - totalLoggedMinutes)) + " remaining"`
- **Bounce-Back & Recovery Speed**:
  - Group sessions by local calendar day. Measure gaps between consecutive active days.
  - Count any return after a gap $\ge 3$ days as a **Bounce-Back**. Compute median/average gap length as **Recovery Speed**.
- **Estimated Finish Date**:
  - Compute `rollingDailyMinutes = minutesLoggedLast30Days / 30`.
  - If `rollingDailyMinutes > 0`, `daysRemaining = Math.ceil(remainingMinutes / rollingDailyMinutes)`.

### Phased Build Recommendation

- **Phase 1 (Ship Fast — Local-First Core)**: Build the UI shell, Focus Studio (`15m Starter`, `Stopwatch`, `Pomodoro`), Wrap-Up Prompt (`Stretch`/`Passive` + `Next Tiny Step`), Mastery Banks with Small-Area & 20h Sprint bars, Time Log, and local storage persistence.
- **Phase 2 (Insights & Export)**: Add the Guilt-Free Insights view (Stretch Ratio, Bounce-Backs, Milestone Ledger) and RFC-4180 CSV export.
- **Phase 3 (Cloud Sync)**: Provision Firebase Auth (Google Sign-In) and Firestore with hardened owner-only security rules and local-to-cloud migration.