# Campus Diary — implementation status and remaining work

This plan records the current state after the 2026-11-28 implementation pass. Verified behavior
and remaining release work are separated so the submission does not imply unfinished work is
complete. See `BUILD_STATUS.md` and `TEST_REPORT.md` for verification evidence.

## Completed and locally verified

- Password hashing, session authentication, account lifecycle endpoints, and private API router
  protection. Anonymous requests and forged profile headers are rejected; tests cover isolation
  across tasks, events, notices, plans, and calendar export.
- Public landing entry, sign-in/register/recovery modal routes, private route redirect, and browser
  navigation for the application sections.
- Demo Sandbox using synthetic data, plus fixture-first notice extraction with review/confirm.
- Deterministic plan preview and apply; generated task persistence survives reload.
- Dynamic AI provider/model labels and a visible distinction between fixture and live modes.
- Brand SVG assets, design tokens, reduced-motion handling, and supporting project/security docs.
- API integration suite: 47 passed. Fresh offline fixture smoke: 30 checks passed. Production
  bundle build: passed. See the test report for conditions and boundaries.

## Incomplete release gates

- Add login throttling and a durable/distributed rate limit. The current AI request limiter is
  process-local and is not sufficient for a multi-instance public deployment.
- Review the existing database before any migration or demo-account adoption. A legacy default
  profile may already contain data and shares the demo identity; automatic adoption is not
  implemented. Do not expose that database publicly until synthetic ownership is verified.
- Configure and verify production mail for recovery, origin allowlists, cookie/TLS settings,
  backups and restore, monitoring, and production database operations.
- Independently review live AI provider/model settings, privacy/data-processing terms, costs,
  and user consent. No live provider request was made during this pass.
- Complete mobile-width, keyboard/accessibility, performance, and formal security reviews.
- Fill team details and obtain required privacy/legal review before submission or public release.
- Raster 192/512 and Apple touch icons are not present yet; current brand marks are SVG.
- Inspect repository history and rotate any credential that was previously committed in
  `.env.example` before making the repository public. The working copy was not rewritten.

## Deliberate product boundaries

The app currently supports text and image notice extraction, human review, tasks/events,
deterministic study planning, focus tracking, and `.ics` export. It does not provide LMS or
calendar OAuth synchronization, production email, multi-user collaboration, or a verified
production deployment. Keep those claims out of demos until implemented and independently
verified.
