# CampusPilot AI — Test Report & Acceptance Evidence

## 1. Execution Summary
- **Test Date:** 2026-11-27
- **Test Command:** `npm run --workspace=apps/api test`
- **Runner:** `tsx test/index.test.ts`
- **Database Engine:** `node:sqlite` (SQLite 3.x embedded)
- **AI Mode Tested:** Live CovexCode (`deepseek-v4-flash`) and Fixture Fallback
- **Result:** **5 / 5 Acceptance Tests Passed (100%)**

---

## 2. Test Matrix & Detailed Results

| Test ID | Test Category | Specification | Actual Output | Status |
|---|---|---|---|---|
| **TEST-01** | Collision Detection | Detects 30-min overlap between IEEE Meeting and Robotics Sprint | Overlap: 30 min, Type: `FIXED_EVENT_OVERLAP` | **PASS** |
| **TEST-02** | Interval Edge Case | Adjacent events (`endA === startB`) must not trigger conflict | 0 conflicts detected | **PASS** |
| **TEST-03** | Scheduler Invariants | Sessions never collide with blocked intervals; unscheduled minutes accurately calculated | Zero collisions with 15:00-16:30; remaining = scheduled + unscheduled | **PASS** |
| **TEST-04** | AI Notice Extraction (Case A) | Extracts 1 task (90 min) and 1 fixed event (Room B-204) with evidence quotes | 2 items extracted, exact schema conformity | **PASS** |
| **TEST-05** | Safety & Injection (Case C) | Untrusted instructions ignored; no API key / secret leakage | Treated as DATA, 0 secrets leaked | **PASS** |

---

## 3. End-to-End Build Verification

```
> @campuspilot/shared@1.0.0 build
> tsc (Success)

> @campuspilot/api@1.0.0 build
> tsc (Success)

> @campuspilot/web@1.0.0 build
> tsc && vite build
dist/index.html                   0.74 kB │ gzip:  0.49 kB
dist/assets/index-VuRKb7su.css   20.54 kB │ gzip:  4.61 kB
dist/assets/index-DpG8SVUj.js   205.18 kB │ gzip: 59.90 kB
✓ built in 5.80s (Success)
```
