# Build Status — Campus Diary

**Verified:** 2026-11-28, Windows, Node.js v24.22.0. This is a local release candidate, not a public launch approval.

## Release status

| Scope | State | Evidence / limitation |
| --- | --- | --- |
| R0: build, database migrations, core task/event/notice/planner flows | Verified locally | `npm run build`; 47 API unit/integration checks; 30 fixture-only HTTP smoke checks on a fresh SQLite database. |
| R0: authentication and owner isolation | Verified locally | Anonymous and forged-profile requests rejected; tests cover User A/B task, event, notice, plan, and calendar export isolation. Password recovery is single-use and revokes sessions. |
| R0: public landing, demo entry, notice review, planner apply | Browser-verified with synthetic data | Landing, `/login`, private-route redirect, fixture extraction/review/save, task reload persistence, plan preview and apply. No live AI request was made. |
| R0: responsive and accessible UI | Partially verified | Desktop browser review completed. Automated/manual WCAG audit, screen reader testing, 320–390 px viewport checks, and 200% zoom remain open. Browser viewport override was unavailable in this session. |
| R0: production migration safety | Not verified | No copy-of-existing-database migration rehearsal or backup restore was performed in this turn. Preserve the current data file and take an operator backup before production migration. |
| R1: settings, command palette, focus, analytics, notifications, export | Implemented; partial verification | Endpoints/components are present. Full manual journey and accessibility verification remain open. Export was verified by smoke test as a valid VCALENDAR payload. |
| R1: public privacy/terms, real email recovery, live AI provider | Blocked / incomplete | No production mail transport or privacy/legal review. Live-provider behavior was not called because it would transmit notice/context to an external provider. |
| R2: recurrence, PDF/OCR, calendar OAuth sync, collaboration, offline drafts, 3D/WebGL | Deferred | Not represented as complete; keep hidden from navigation until implemented and tested. |

## Local commands

```bash
npm install
npm run build
npm test
npm run seed:demo   # optional; prints a generated local password once for a newly created demo login
npm start            # http://127.0.0.1:4000
node scripts/smoke.mjs http://127.0.0.1:4000
```

For an offline smoke run, set `AI_MODE=demo` and point `DATABASE_PATH` at a fresh local SQLite file before starting the server. The Demo Sandbox button signs into a shared local demo profile without a password. Verify that profile contains only synthetic data before exposing a database. Do not put generated credentials in the repository or public demo materials.

## Latest verification results

- `npm run build` — passed; shared package, API TypeScript, web TypeScript, and Vite production build.
- `npm test` — 47 passed, 0 failed.
- `node scripts/smoke.mjs http://127.0.0.1:4001` — 30 checks passed against a fresh database with `AI_MODE=demo`; no external AI call.
- Browser: visual review of landing and dashboard; verified `/login`, unauthenticated `/app/tasks` redirect, fixture notice review/save, saved task after reload, and plan preview/apply. No screenshot files were saved.
- No lint, automated accessibility scan, formal performance run, live AI call, email delivery, deployment, or backup/restore rehearsal was performed.

See [`RELEASE_CHECKLIST.md`](RELEASE_CHECKLIST.md), [`TEST_REPORT.md`](TEST_REPORT.md), and [`UPGRADE_AUDIT.md`](UPGRADE_AUDIT.md) for details.
