# Originality and attribution declaration

## 1. What this project is

Campus Diary was built as an entry for a university AI buildathon. It is an original
product design and implementation: the workflow (capture → AI extraction → human review →
persistence → deterministic conflict detection → constraint-based planning → tracking), the
data model, the scheduler, the validation layer and the interface were designed for this
project.

## 2. How it was produced — stated plainly

This repository was largely written with the assistance of an AI coding agent, driven by a
detailed written specification. We are declaring that rather than implying the code was
typed by hand.

- **AI-assisted implementation:** yes — an AI coding assistant generated and edited much of
  the source, the tests and the documentation under human direction.
- **Human review:** the team is responsible for reviewing, running and standing behind the
  code, and for the claims in the submission.

Team members should confirm the statements below before submitting.

## 3. Third-party services

| Service | Role | Notes |
| --- | --- | --- |
| Google Gemini API | Optional live notice extraction, including image input | Server-side only. Used when configured and a user explicitly selects Live AI. No live request was made during the current verification. |
| CovexCode OpenAI-compatible endpoint | Optional live text extraction and AI phrasing adapters | Legacy provider support is present in code and is only used when configured. The current smoke and browser checks used local fixtures; no request was made. |
| — | No LMS, WhatsApp, calendar OAuth, push, or analytics vendor integration | Students provide notice content manually. |

## 4. Third-party libraries

| Package | Licence | Use |
| --- | --- | --- |
| React, React DOM | MIT | UI |
| Vite | MIT | Build tooling |
| Tailwind CSS, PostCSS, Autoprefixer | MIT | Styling |
| Express | MIT | HTTP server |
| Zod | MIT | Schema validation |
| cors, dotenv | MIT | Middleware / config |
| lucide-react | ISC | Icons |
| TypeScript, tsx, concurrently | Apache-2.0 / MIT | Toolchain |

SQLite is used through Node's built-in `node:sqlite` module — no separate database driver or
native dependency. No UI component library, template or admin theme was copied in; the
layout was written for this project.

## 5. Assets and data

- All notices in `fixtures/notices/` are **fictional**, written for this demo. They contain
  no real student data, phone numbers, student IDs or real university announcements.
- Seeded demo data (courses, meetings, rooms) is fictional.
- Icons come from Lucide. The favicon is an inline SVG authored for this project.
- The landing hero illustration was generated with an image-generation tool for this project and placed in `apps/web/public/images/`; it does not depict a real student, campus, or school.
- No screenshots of real chats, portals or university branding are included.

## 6. Pre-existing code

The repository was scaffolded fresh for the buildathon. No code was copied from another
project. If any fragment was adapted from documentation or a public example, it should be
listed here before submission:

- _(add any such item here, or state "none")_

## 7. Claims we are deliberately not making

- We do not claim measured improvements in grades, stress, missed deadlines or hours saved.
  Expected benefits are described as expectations only.
- We do not claim the live AI path is verified in this repository; no live request was made
  in the current verification (see `docs/TEST_REPORT.md`).
- We do not claim production readiness, security certification or WCAG conformance. Contrast
  was checked with a calculator against AA thresholds; that is not an audit.
- We do not claim a rubric score.

## 8. Sign-off

| Field | Value |
| --- | --- |
| Team name | _(fill in)_ |
| Reviewed by | _(names)_ |
| Date | _(fill in)_ |
| Declaration accurate to the best of our knowledge | ☐ |
