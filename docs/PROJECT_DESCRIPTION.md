# Project description

## Problem

University students receive assignments, exam notices, class changes, club messages and
project deadlines through group chats, portals, email and notice boards. Important dates are
buried in screenshots and forwarded messages. Retyping each one into a calendar is slow
enough that most students skip it, so deadlines slip. When students do commit to club
events and workshops, nothing checks those against mandatory classes until it is too late.
And ordinary to-do apps do not know when the student is in class, so "study tonight" quietly
becomes a plan to study across a lecture.

## Target audience

Undergraduate students balancing coursework, exams, assignments, campus clubs, sports and
project teams — primarily students who already coordinate their life through messaging
apps and would never maintain a task database by hand.

Secondary audience: anyone evaluating the project who needs to understand the value in
under a minute.

## Solution

Campus Diary closes the loop between reading a notice and doing the work.

1. **Capture** — paste a notice or attach a screenshot. No account connection, no access to
   private messages.
2. **AI extraction** — a language model turns the text into structured tasks and fixed
   events, separating *work to do* from *things that happen at a scheduled time*. Every
   field carries a source quote, a basis (`stated` / `inferred` / `suggested` / `missing`)
   and a certainty label.
3. **Human review** — the student edits, deselects or discards each proposed item. Nothing
   is written to the database before confirmation.
4. **Deterministic validation** — an event with no stated start and end time cannot be
   saved. A date-only deadline stays a date-only deadline.
5. **Conflict detection** — overlapping commitments are found by an interval sweep, with
   the overlap duration in minutes.
6. **Planning** — a deterministic scheduler places remaining work into the student's
   availability, around fixed commitments and locked sessions, respecting daily focus caps,
   session chunk sizes and break buffers. Where work cannot fit, it says so, with the exact
   number of unscheduled minutes and a reason.
7. **Act and track** — apply the plan, complete blocks, and watch remaining effort and
   deadlines update.

## What makes it different

- **The AI is not the scheduler.** Language models read and structure; interval arithmetic
  decides feasibility. Same input, same plan, every time.
- **Evidence, not confidence theatre.** No invented "98% confidence" scores. Each field
  points back at the sentence it came from.
- **It refuses rather than guesses.** No deadline stated → undated task. No event time →
  cannot be saved. Offline mode given unknown text → an explicit refusal, not canned output.
- **Honest labels everywhere.** The interface says whether a result came from live AI,
  bundled fixtures or deterministic rules.
- **Preserved commitments.** Locked blocks survive regeneration; the planner will not move
  your class to make its maths work.

## Expected impact

Stated as expectations, not measured results:

- Less manual re-entry when a notice arrives, because dates and rooms come out of the text.
- Fewer unnoticed collisions, because overlaps are surfaced before the student commits.
- More realistic plans, because sessions are placed around actual commitments and capped per
  day instead of being an unbounded backlog.
- Less silent failure, because unplannable work is reported with a reason and a suggested
  action.

No claim is made that this raises grades or reduces stress; that would require a study we
have not run.

## Implemented vs. proposed

**Implemented and verified locally:** fixture notice extraction and review/confirmation,
duplicate protection, task CRUD, event list/calendar, deterministic planning with conflict
and capacity reporting, stale-plan rejection, session status/effort updates, dashboard,
analytics, in-app alerts, iCalendar export, preferences, and demo reset. The API suite also
verifies authenticated owner isolation across tasks, events, notice sources, plans, and
calendar export.

**Implemented but not fully verified:** account registration/login/recovery, branded public
routes, command search, settings, focus timer, notifications, and live AI provider adapters.
The local browser walkthrough covered landing/login, notice fixture review/save, reload
persistence, and planner preview/apply. No live model request, mail send, screen-reader
session, mobile viewport review, or production migration rehearsal was performed.

**Not built / deferred:** production email delivery, public hosting, privacy/terms review,
PDF/OCR capture, recurring schedules, calendar OAuth sync, collaboration, offline drafts,
additional languages, and native mobile apps. They are release gates or roadmap items, not
claims about shipped behavior.
