# Demo test cases

Use synthetic, bundled examples only. The demo sandbox is local sample data; a fixture run makes no AI call. Do not use the photos in the supplied ZIP as student records or as public screenshots: they show the submission-guideline slide and workshop QR code, not product data.

## Case A — notice to reviewed records

1. Open **Demo Sandbox** and go to **Notice inbox**.
2. Select **Offline demo**, then choose “Case A — DSA assignment + IEEE meeting.”
3. Select **Extract items**. Confirm the UI labels the result as a fixture and shows evidence for the due date, meeting time, and room.
4. Review the task and event, then select **Confirm 2 selected**.
5. Verify one task and one event were saved; open Tasks and reload to confirm persistence.

Expected: one task due 30 Nov 2026 at 18:00 IST with a 90-minute estimate, plus one IEEE meeting on 29 Nov 2026 from 16:00–17:00 IST. Repeating confirmation must not create duplicates.

## Case B — conflict and feasible plan

1. In the synthetic demo workspace, open Today and review the schedule-conflict count.
2. Open Smart planner and choose **Generate plan**.
3. Review fixed-event collisions, scheduled and unscheduled minutes, and the proposed sessions.
4. Choose **Apply to calendar** only after reviewing the preview.

Expected: conflicts are visible, every proposed block fits the configured availability and avoids fixed events, and the plan is written only after explicit apply.

## Recording note

The 2:45 duration in `DEMO_SCRIPT.md` is a target, not a measured recording. Time the actual recording and show both cases. State whether the run uses fixtures or an external live provider; do not imply fixture output is live AI.
