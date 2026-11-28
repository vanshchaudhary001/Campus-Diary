# Notice fixtures

Synthetic notices used by the offline demo mode and by the automated tests.

| File | Purpose |
| --- | --- |
| `case-a-dsa-ieee.txt` | Multi-item notice: one deadline task + one fixed meeting. |
| `case-a-dsa-ieee.expected.json` | The exact structured output offline mode must produce for it. |
| `case-c-injection-ambiguity.txt` | Ambiguous wording plus an instruction aimed at the assistant. |

These are fictional. They contain no real student data, no real phone numbers and no
real university announcements.

## How matching works

Offline (`fixture`) mode is **exact-match only**. The provider hashes the
whitespace-normalised notice text with SHA-256 and compares it to the hashes of the
bundled samples defined in
`apps/api/src/providers/extraction/fixtureProvider.ts`.

* Edit a single character and the fixture no longer matches.
* When nothing matches, the API returns `422 FIXTURE_NO_MATCH` and says so. It never
  falls back to invented output.

That is deliberate: a demo must never present canned data as if it had been extracted
from the user's real notice.

## Relative dates

`case-c` contains "Tomorrow" and "Friday at 5". Offline mode resolves "Tomorrow" against
the caller's reference timestamp into a **date-only** deadline (no invented time of day),
and leaves the Friday meeting without a start or end because the notice does not state a
week, a timezone or an end time. Both items therefore need human input before they can be
saved — which is the behaviour the test suite asserts.

## Verifying

```bash
npm test                      # unit + integration assertions on both fixtures
node scripts/smoke.mjs        # against a running server (case-a end to end)
```
