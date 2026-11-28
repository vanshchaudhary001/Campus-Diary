# Release checklist

Status is specific to the local release candidate verified on 2026-11-28. A checked local item is not a production certification.

## Local R0

- [x] Existing repository preserved; no public deployment or commit performed.
- [x] `npm run build` succeeds.
- [x] `npm test`: 47 passed, 0 failed.
- [x] Fresh-database fixture smoke: 30 passed with `AI_MODE=demo`.
- [x] Auth required for private routers; forged profile headers rejected.
- [x] User isolation covers task, event, notice, plan, and calendar export reads.
- [x] Reset token is hidden in production responses, single-use, and revokes sessions.
- [x] Browser check: landing, `/login`, private-route redirect, synthetic notice review/save, reload persistence, planner preview/apply.
- [ ] Migration rehearsal and backup restore on a copy of existing data.
- [ ] Manual responsive review at 320, 390, 768, 1024, and 1440 px; browser viewport override was unavailable during this review.
- [ ] Keyboard-only and screen-reader review; automated accessibility scan and manual follow-up.
- [ ] Dark-mode and reduced-motion review across the principal routes.
- [ ] Save actual app screenshots using synthetic data to a repository artifact folder.

## External gates before public launch

- [ ] Choose and configure an authorized AI provider; verify provider/model, timeout, quota, and data-processing terms. Do not test with real student notices.
- [ ] Configure transactional mail, then test reset and verification delivery, expiry, replay, and account enumeration behavior.
- [ ] Review auth/session/cookie/CSRF controls behind the actual production reverse proxy and TLS endpoint.
- [ ] Review privacy notice, retention, export/deletion behavior, applicable law, and institution policy with the operator.
- [ ] Configure persistent storage, backups, restore process, monitoring, and incident response.
- [ ] Run IDOR/security tests and clean-checkout E2E tests against an isolated staging database.
- [ ] Obtain explicit deployment permission before publishing.

## Deferred R2

Recurrence, PDF/OCR capture, calendar OAuth sync, collaboration, offline drafts, additional languages, and advanced 3D are not release features. Keep them out of navigation until built and verified.
