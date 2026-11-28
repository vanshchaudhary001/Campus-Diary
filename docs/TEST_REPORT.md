# Test and Verification Report

**Run date:** 2026-11-28 (Asia/Kolkata)  
**Runtime:** Node.js v24.22.0 on Windows  
**Database:** disposable SQLite file for tests; separate synthetic SQLite file for smoke checks.

## Commands and results

| Command | Result |
| --- | --- |
| `npm run build` | Passed: shared TypeScript, API TypeScript, web TypeScript, Vite production bundle. |
| `npm test` | 47 passed, 0 failed. Includes unit tests and HTTP integration tests with a temporary database. |
| `node scripts/smoke.mjs http://127.0.0.1:4001` | 30 checks passed against a fresh isolated database with `AI_MODE=demo`. |

## Covered behavior

- Conflict intervals, adjacent events, deterministic scheduling, due dates, capacity and locked sessions.
- Fixture extraction honesty, ambiguous input, prompt-injection-as-data, normalisation, and item/input caps.
- Notice review gate, confirmation idempotency, planner staleness/apply idempotency, and focus completion accounting.
- Anonymous/private route rejection, caller-controlled profile-header rejection, cross-site write rejection, registration/login, reset-token replay rejection, production reset-token hiding, and session revocation after password reset.
- User A/B isolation for task IDs, event IDs, notice sources, plan reads, and ICS export.
- Browser: unauthenticated landing, direct login, private-route redirect, demo sign-in, bundled fixture extraction with evidence, explicit confirm, task persistence after refresh, and deterministic planner preview/apply.

## Not tested

- Live Gemini or CovexCode calls. The browser review used bundled fixtures; the smoke server ran with `AI_MODE=demo`. The running development environment may have live credentials configured, but no notice or private workspace context was sent to an external model.
- Production mail delivery, TLS/cookie settings behind a real reverse proxy, deployment, backup/restore, migration on a database copy, or account deletion lifecycle.
- WCAG conformance, screen-reader operation, mobile widths of 320/390 px, 200% zoom, dark-mode visual review, or a performance lab run.
- The Copilot's configured live-provider path and AI privacy disclosure end to end.

No screenshots were saved as files. Actual local app screens were visually inspected in the browser.
