# Upgrade audit — Campus Diary

Audited: 2026-11-27. The repository is the source of truth. Every claim below was checked by
reading files, running the app, or calling the running API.

## 1. What was actually there

The workspace contained a working React + Express + SQLite application built in a previous
session, with all of that session's fixes still **uncommitted in the working tree** (39
tests passing, 31 smoke checks passing). Preserved as-is; nothing was reset.

Verified baseline before this upgrade:

```
npm run build   → exit 0
npm test        → 39 passed, 0 failed
node scripts/smoke.mjs → 31 checks passed
GET /api/health → {"status":"ok","database":"connected","ai":{"provider":"gemini","liveConfigured":false}}
```

Sound foundations that were **kept, not rewritten**:

- The deterministic scheduler (`services/schedulerService.ts`) with timezone-correct local-day
  maths, daily-cap accumulation, locked-session preservation, revision fingerprinting and
  self-checked invariants.
- The extraction provider abstraction (prompt versioning, Gemini adapter, strict fixture
  adapter, per-field normalisation, image magic-byte validation).
- Conflict detection, duplicate heuristics, owner-parameterised service methods.
- The SQLite schema and its additive-migration helper.

## 2. Deficiencies found (the real cause of the reported symptoms)

The owner reported "looks AI-generated, no logo, no login, hard to use". Those were symptoms;
these are the causes.

| # | Severity | Finding | Evidence |
| --- | --- | --- | --- |
| 1 | Blocker | **No authentication at all.** One hardcoded profile id served every request. No users table, no sessions, no ownership boundary. | `grep DEFAULT_PROFILE` → 70 hits across 13 route files; `db/migrations.ts` has no users/sessions tables |
| 2 | Blocker | **No public surface.** The app booted straight into the signed-in dashboard; there was no landing page, no sign-in, no registration, no recovery. | `App.tsx` renders the shell unconditionally |
| 3 | Blocker | **No brand identity.** The "logo" was a `CP` letter tile rendered in HTML; favicon was an inline generic chevron; no wordmark, no brand docs, no icon set. | `Sidebar.tsx`, `apps/web/index.html` |
| 4 | High | **Generic template smell.** Navy/teal palette was fine but applied as ~40 identical `rounded-xl border shadow-sm` cards; gradients on 4 panels; emoji-free but badge-heavy. | `DashboardView.tsx`, `PlannerView.tsx`, `AnalyticsView.tsx` |
| 5 | High | **No routing.** Tabs lived in `useState` with a `?tab=` workaround; no deep links, no back/forward, no 404, no guards. | `App.tsx` |
| 6 | High | **No onboarding, no settings for theme, no dark mode, no global search, no keyboard shortcuts.** | absent |
| 7 | Medium | **No account lifecycle** — profile/preferences were editable but there was no password, no session management, no data export, no account deletion. | `routes/preferences.ts` |
| 8 | Medium | **Local data had no owner column**, so isolation was structurally impossible. | `profiles` table schema |
| 9 | Medium | Single-file CSS with a token block that duplicated `tailwind.config.js` values by hand. | `index.css` |
| 10 | Low | No lint config, no browser-automation suite. | `package.json` |

## 3. What had to be preserved

Business logic worth keeping (per the spec's "refactor in place" rule): the scheduler, the
extraction pipeline and its honesty guarantees, conflict/dedupe services, the 39-test suite,
and seeded synthetic demo data (kept in a shared local demo profile; existing databases still
need operator inspection before exposure or migration).

## 4. Priorities chosen

R0 first (the three blockers above), then R1 polish, then stop. Rationale: a beautiful
landing page in front of an unauthenticated single-tenant API would be worse than what
existed, because it would invite public use of a system with no isolation.

Order: auth + isolation → brand system → public pages → shell/routes → design system pass →
R1 features with real backends → tests → browser verification.

## 5. Follow-up verification and issues found — 2026-11-28

The initial audit is a historical snapshot. During implementation, review found that the first
auth pass still allowed an unauthenticated fallback profile and did not protect every private
router. Both paths were corrected: private routers now require a session, caller-supplied profile
headers are ignored, and unsafe cross-origin requests are rejected by origin/fetch metadata
checks. Password reset now revokes existing sessions. Tests now exercise anonymous access,
forged profile headers, reset behavior, and cross-account access for tasks, events, notices,
plans, and calendar export.

The first browser walkthrough also found a first-visit landing route that attempted private data
loads, and a demo profile availability shape that could break scheduling. Both were fixed. The
web walkthrough then confirmed fixture review/confirmation, task persistence after reload, and
plan preview/apply. The UI defaults to fixtures even when a live provider is configured; this
verification made no external AI request.

Current results: `npm test` — 47 passed; `npm run build` — passed; a fresh local database with
`AI_MODE=demo` — 30 smoke checks passed. These are local checks, not a production/security audit.
Mobile-specific viewport verification, email delivery, live provider calls, backup/restore,
formal accessibility/performance review, and deployment were not performed.

An important data migration risk remains: older databases may contain records on the prior
default profile, and that identity is reused by the synthetic demo. No automatic legacy adoption
or reassignment tool was added. Inspect a copy of the real database and confirm every row is
synthetic before treating it as demo data or exposing the service. Do not overwrite it with a
seed operation.
