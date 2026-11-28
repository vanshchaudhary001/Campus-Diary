# Demo video script (target: 2:45; not yet recorded)

Use the local demo account and synthetic bundled notices. Run with `AI_MODE=demo` for an offline fixture demo. Do not describe fixtures as live AI. No public credentials belong in the recording.

## Setup

```bash
npm run build
npm start
```

Open `http://127.0.0.1:4000` and select **Demo Sandbox**. The demo is a local synthetic workspace. Do not use `npm run seed:demo` as a reset; it only creates an optional local login.

## Target timeline and narration

### 0:00–0:20 — Problem and product

Show the landing page and brand mark.

> Campus information arrives in scattered announcements, while tasks and fixed events compete for the same hours. Campus Diary turns manually shared notices into reviewed commitments and plans study time around a student's availability.

### 0:20–1:20 — Case A: review a notice

Open **Notice inbox**, select **Offline demo**, choose **Case A — DSA assignment + IEEE meeting**, and select **Extract items**. Show the fixture label and evidence quotes; confirm the two items.

> This run uses a bundled sample, not a live model. The app extracts a deadline and meeting, shows where each field came from, and waits for confirmation before saving anything.

### 1:20–2:20 — Case B: conflict and planning

Return to Today to show overlapping fixed commitments, open **Smart planner**, and generate a preview. Point out conflict and capacity reporting. Apply only after showing the preview.

> Conflict detection and slot placement are deterministic. The plan avoids fixed events and reports work that cannot fit. Applying is a separate action, so a preview does not silently change the calendar.

### 2:20–2:45 — Close

Show saved tasks or the resulting calendar and identify the AI mode used.

> Campus Diary connects capture, review, planning, and follow-through in one workspace. This demo used offline fixtures and synthetic records; live AI, email delivery, and public hosting require separate configuration and review.

## Recording checks

- Keep the final recording under three minutes and show both cases.
- Time the actual narration; the segment timestamps are targets, not measurements.
- Use only synthetic sample content. Do not show real account details, provider keys, or student records.
- If recording a live-provider run later, use fictional input and state that notice data is sent to the configured provider.
