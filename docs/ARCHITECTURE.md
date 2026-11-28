# Architecture

## 1. Shape of the system

A modular monolith. One Node process serves the API and the built frontend from one origin;
one SQLite file holds the data. That is the right size for a single-user student app and for
a hackathon demo that must start with `npm start`.

```mermaid
flowchart LR
  subgraph Browser
    UI[React SPA]
  end

  subgraph "Node process (apps/api)"
    API[Express routes]
    EXT[ExtractionService]
    SCH[SchedulerService]
    CON[ConflictService]
    DED[dedupeService]
    ADV[Advisor / Copilot / Analytics]
    REPO[Task/Event services]
  end

  DB[(SQLite\nnode:sqlite)]
  GEM[Google Gemini]
  FIX[Bundled fixtures]

  UI -->|fetch /api/v1| API
  API --> EXT
  API --> SCH
  API --> CON
  API --> DED
  API --> ADV
  API --> REPO
  REPO --> DB
  EXT -->|live| GEM
  EXT -->|demo| FIX
  SCH --> DB
```

## 2. Capture → plan data flow

```mermaid
sequenceDiagram
  participant S as Student
  participant UI as React
  participant API as Express
  participant EX as ExtractionService
  participant DB as SQLite
  participant PL as Scheduler

  S->>UI: paste notice / attach image
  UI->>API: POST /notices/extract
  API->>EX: extract(text, refDate, tz, mode)
  EX-->>API: items + evidence + warnings + provider
  API->>DB: INSERT notice (state=draft)
  API-->>UI: noticeId + items (enriched with duplicate flags)
  S->>UI: edit fields, deselect, confirm
  UI->>API: POST /notices/:id/confirm
  API->>DB: BEGIN IMMEDIATE → tasks/events → notice confirmed
  API-->>UI: savedTask/savedEvent ids
  S->>UI: open planner, generate
  UI->>API: POST /plans/preview
  API->>PL: generatePlan(inputs, preserved, horizon, now)
  PL-->>API: sessions + summaries + conflicts + revision
  API->>DB: INSERT plan (state=preview, sessionsJson)
  S->>UI: apply
  UI->>API: POST /plans/apply {planId, inputRevision}
  API->>API: recompute revision → 409 if stale
  API->>DB: archive old, delete future unlocked, insert sessions
```

## 3. Data model

```mermaid
erDiagram
  profiles ||--o{ tasks : owns
  profiles ||--o{ events : owns
  profiles ||--o{ notices : owns
  profiles ||--o{ plans : owns
  notices ||--o{ tasks : "source of"
  notices ||--o{ events : "source of"
  plans ||--o{ plan_sessions : contains
  tasks ||--o{ plan_sessions : "scheduled as"
  profiles ||--o{ focus_sessions : logs
```

Key decisions:

- **IDs** are UUIDs; nothing is guessable or sequential.
- **Instants are stored as UTC ISO strings**, rendered in `Asia/Kolkata`.
- **Date-only deadlines** keep `dueLocalDate` plus `duePrecision='date'`. For planning they
  resolve to the **end of that local day**, and the UI labels them "time not specified".
  A time is never invented from a date.
- **Durations** are integer minutes; `remaining = estimatedMinutes − completedMinutes`.
- **Deletion**: `tasks`/`events` cascade from `profiles`; `plan_sessions` cascade from
  `tasks` and `plans`, so deleting a task cannot leave orphaned calendar cards.
- **Schema evolution** uses `addColumnIfMissing` (`PRAGMA table_info` + `ALTER TABLE`)
  because `CREATE TABLE IF NOT EXISTS` does not evolve an existing file.

## 4. Scheduling algorithm (as implemented)

Deterministic, greedy, earliest-deadline-first. Complexity is
`O(days × windows × tasks × chunks)` after an `O(n log n)` event sort — trivial at this
data size, and deliberately simple enough to explain in a demo.

1. **Normalise time.** Convert wall-clock availability into absolute instants with
   `Intl`-based helpers (`services/timezone.ts`): `getZonedParts`, `zonedTimeToUtc`,
   `startOfLocalDayPlus`. Node's `Date` only knows the host timezone, so nothing relies on
   the machine's `TZ`.
2. **Horizon.** `[now, start of local day + N)`. Minimum of 1 day, maximum 14.
3. **Block** fixed events inside the horizon, then **merge** overlapping intervals so the
   same minute is never subtracted twice.
4. **Preserve** locked planned sessions from the applied plan: they block their interval,
   are credited to their task, and count against that day's cap. A lock that clashes with
   a fixed event is *reported*, never moved.
5. **Free windows** per local day = availability − blocks − preserved, clipped to
   `[max(now, dayStart), dayEnd)`. Windows whose end is at or before their start are treated
   as crossing midnight.
6. **Order tasks** by effective deadline, then priority weight, then task id.
7. **Allocate**: for each window, take
   `min(maxChunk, needed, dayCapLeft, windowRemaining, deadlineRemaining)`; require
   `>= minChunk` unless the block finishes the task; advance the window cursor by
   `duration + breakMinutes`.
8. **Classify**: `fully_scheduled`, `partially_scheduled`, `unscheduled`, or `overdue`
   (deadline already passed). Risk codes: `INSUFFICIENT_CAPACITY_BEFORE_DUE`,
   `HORIZON_LIMITED`, `DEADLINE_PASSED`, `NO_AVAILABILITY`,
   `LOCKED_SESSION_CONFLICT`, `FIXED_EVENT_OVERLAP`.
9. **Assert invariants** before returning: positive duration, `minutes` matches the
   interval, no overlap with a block or a lock, no two new sessions overlapping, and
   per-day `scheduled + preserved <= cap`. A violation throws
   `SchedulerInvariantError` and the route returns an error instead of storing a bad plan.
10. **Conservation** is enforced per task:
    `remaining = preserved + scheduled + unscheduled`.

Overdue work is never quietly scheduled after its deadline. Work due beyond the horizon is
reported as `HORIZON_LIMITED` rather than claimed infeasible.

### Plan identity and staleness

`inputRevision` is a SHA-256 over a canonical form of tasks (id, status, estimate,
completion, due, priority), events (id, times, status), preferences, horizon, the local
start date, and the preserved session set.

- Preview stores it; apply requires the client to echo it.
- Apply **recomputes** it from current data. A mismatch is `409 PLAN_STALE`.
- Re-applying an applied plan returns `alreadyApplied` — no duplicate sessions.
- Only future, unlocked, still-`planned` sessions are replaced; history and locks survive.

## 5. Trust boundaries

| Boundary | Control |
| --- | --- |
| Notice text → model | Delimited data part; injection-resistant prompt; no tools; output schema-validated |
| Model output → database | Zod validation, field normalisation, explicit confirmation, no auto-save |
| Browser → API | Same-origin CORS allowlist, size limits, Zod at every route, prepared statements |
| Uploads | Magic-byte type detection, 8 MB cap, no disk persistence |
| Secrets | `.env` only; never in the bundle; health reports booleans, never values |

There is no authentication, so the trust boundary ends at localhost. A public deployment
would need real auth and per-user authorization before anything else.

## 6. Tradeoffs

| Choice | Why | Cost |
| --- | --- | --- |
| `node:sqlite` over `better-sqlite3` | No native build; works on Windows immediately | Requires Node ≥ 22.5; not a drop-in for other drivers |
| Deterministic scheduler, no solver | Explainable, testable, instant | Not optimal; a greedy order can leave gaps a solver would fill |
| Server-side apply of stored preview | Client cannot inject rows | Preview must be persisted (extra columns) |
| Fixtures instead of a fake-model fallback | A demo must not lie about its source | Arbitrary text cannot be extracted offline |
| Hash-only routing, no router library | Small, no dependency | No nested routes or deep link params beyond `?tab=` |
| Rule-based copilot fallback | Works without a key, and is honest about it | Less fluent than a model |

## 7. Repository map

```
apps/web/src/            components/, lib/datetime.ts, api.ts, App.tsx
apps/api/src/
  providers/extraction/  prompt, gemini, fixture, normalize, imageGuard
  providers/geminiClient.ts
  services/              scheduler, timezone, conflicts, dedupe, advisor, copilot, analytics, calendarExport
  routes/                tasks, events, notices, plans, conflicts, dashboard, copilot, analytics, focus, notifications, preferences, demo, health
  db/                    connection, migrations, seed
packages/shared/src/     schemas.ts (Zod), types.ts
fixtures/notices/        synthetic inputs + expected output
scripts/smoke.mjs        live end-to-end checks
```
