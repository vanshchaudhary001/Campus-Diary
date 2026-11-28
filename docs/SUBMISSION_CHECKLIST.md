# Builderthon submission checklist

Status reflects the current local repository. Do not tick unverified items before submission.

## Required deliverables

| Item | Status | Notes |
| --- | --- | --- |
| Team details | ☐ | `docs/TEAM_DETAILS.md` contains placeholders; team must provide and verify names/contact details. |
| Project description | ☑ | `docs/PROJECT_DESCRIPTION.md`; current state and limitations are stated. |
| Accessible repository | ☐ | Local Git workspace only. Do not publish without team authorization; review Git history for secrets first. |
| README and setup | ☑ | `README.md`; commands were reviewed, though a clean-checkout install was not performed in this verification. |
| AI details | ☑ | `docs/AI_INTEGRATION.md`; fixture and live provider behavior are distinguished. |
| Originality declaration | ☐ | `docs/ORIGINALITY_DECLARATION.md` is a draft and requires team review/sign-off. |
| Demo video, ≤3 minutes, ≥2 cases | ☐ | `docs/DEMO_SCRIPT.md` and `docs/DEMO_TEST_CASES.md` are targets/guides; no video was recorded. |
| Judge-reviewable demo | ☑ | Local demo was browser-verified at `http://127.0.0.1:4000` with synthetic data. No public hosting exists. |

## Before making the repository public

- [ ] Review the full Git history for previously committed credentials. An earlier tracked `.env.example` contained a live-looking credential; the current working copy removed it. Do not rewrite history automatically. Confirm and rotate any exposed credential, then follow the team's repository publication process.
- [ ] Confirm no `.env`, database, generated credential, log, or real student record is tracked or included in screenshots.
- [ ] Review all code and documentation claims, package licenses, and the originality declaration with the team.
- [ ] Run clean-checkout install, build, tests, and fixture smoke checks.
- [ ] Complete a migration/backup rehearsal, security review, mobile/a11y review, privacy/terms review, and staging verification.

## Rubric evidence (not scores)

| Criterion | Evidence |
| --- | --- |
| Usefulness | Workflow and audience in `docs/PROJECT_DESCRIPTION.md`; synthetic notice demo. |
| Functionality | 47 API tests and 30 fixture-only smoke checks; details in `docs/TEST_REPORT.md`. |
| Usability | Branded landing and local browser walkthrough; mobile and screen-reader review remain open. |
| Originality / execution | Evidence-based review gate and deterministic planning; see architecture and decisions docs. |

No judging score is claimed. The judging panel assigns marks.

## Known launch gaps

- Live AI, production email, public hosting, TLS, and domain are unverified/unconfigured.
- Existing local default-profile records have not been migrated to individually owned accounts. Confirm they are synthetic before exposing the demo or carrying that database forward.
- Login throttling, distributed rate limiting, formal security review, WCAG audit, and privacy/legal review are incomplete.
- No screenshot files or demo video were saved; actual browser screens were reviewed during this implementation.
