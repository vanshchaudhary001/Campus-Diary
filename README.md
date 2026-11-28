# Campus Diary

<p align="center">
  <img src="apps/web/public/brand/mark.svg" width="64" height="64" alt="Campus Diary Logo" />
</p>

<h3 align="center">Your campus life, intelligently organized.</h3>

<p align="center">
  <strong>University AI Builderthon submission</strong>
</p>

---

## 1. Executive Summary

University students juggle academic lectures, lab exams, assignments, society meetings, hackathons, and personal study time across scattered WhatsApp group chats, course portals, and email announcements. 

Retyping these announcements manually into calendars is slow, deadlines get overlooked, schedule collisions go unnoticed until it is too late, and generic to-do apps schedule study time across lecture blocks.

**Campus Diary** is a student planning app that closes this loop:

```
ANNOUNCEMENT → GROUNDED EXTRACTION → HUMAN REVIEW → PERSISTENCE → CONFLICT DETECTION → DETERMINISTIC PLANNER → FOCUS EXECUTION → CALENDAR EXPORT
```

---

## 2. Key Capabilities & 2.0 Upgrades

- **Visual Brand System**: Custom geometric vector mark (`mark.svg`), favicons, monochrome marks, and responsive wordmarks in `apps/web/public/brand/`.
- **Public Landing Page with 3D Perspective**: Interactive hero card with smooth cursor-reactive 3D tilt (3-4 degree perspective, with `prefers-reduced-motion` accessibility).
- **Authentication & Account Isolation**: Built with Node.js native `scrypt` password hashing, cryptographically random session tokens, SHA-256 session token hashing, HttpOnly cookies, and owner-scoped API access.
- **1-Click Demo Sandbox**: Evaluators can instantly enter a shared local sandbox with synthetic university coursework:
  - Use **Demo Sandbox** on the landing page for one-click access to synthetic sample data.
  - `npm run seed:demo` creates local demo login credentials and prints the generated password once.
- **Command Palette (`Cmd/Ctrl+K`)**: Keyboard-first instant fuzzy search across all tasks, events, notices, navigation tabs, and quick actions.
- **Notice Scanner with Review Gate**: Paste announcement text or upload an image. Extracted items show supporting evidence for review, and nothing is committed until the student confirms. Fixture mode is available without an AI key; live extraction requires explicit selection and sends submitted content to the configured provider.
- **Deterministic Conflict Engine**: Pure mathematical interval arithmetic `[start, end)` detects overlapping classes, meetings, and impending capacity crunches.
- **Smart Study Planner**: Generates realistic focus chunks (30–60 mins) respecting availability, quiet hours (sleep protection), daily focus caps (3 hours), and locked sessions.
- **Integrated Pomodoro Focus Timer**: Real-time study timer recording minutes to SQLite and incrementing task progress.
- **Calendar Export (.ICS)**: Export calendar data as `.ics` for import into compatible calendar apps. This is export, not automatic calendar synchronization.

---

## 3. Quick Start & Setup

### Prerequisites
- Node.js v20+ (Tested on Node.js v24.22.0)
- npm v10+

### Step 1: Install Dependencies
```bash
npm install
```

### Step 2: Build the Application
```bash
npm run build
```
*Builds the shared types, API backend, and web client.*

### Step 3: Seed a Local Demo Login (Optional)
```bash
npm run seed:demo
```
*Creates a local demo login and prints its generated password once if the account is new. Save it locally. The landing page's Demo Sandbox button does not require credentials.*

### Step 4: Run the Server
```bash
npm start
```
*Starts the production server at [http://localhost:4000](http://localhost:4000).*

### Step 5: Verify the Test Suite
```bash
npm test
```
*Runs the shared-package checks and API unit/integration suite.*

```bash
node scripts/smoke.mjs http://127.0.0.1:4000
```
*Runs fixture-only HTTP smoke checks against the demo workspace. For a clean offline run, use a fresh local `DATABASE_PATH` and set `AI_MODE=demo`.*

---

## 4. Architecture Overview

Campus Diary is designed as a clean TypeScript Modular Monolith:

- `packages/shared`: Type definitions, Zod schemas, interval math, and validation contracts shared between client and server.
- `apps/api`: Express backend utilizing Node.js built-in `node:sqlite` (`DatabaseSync`), scrypt authentication, session management, and dual-mode AI extraction.
- `apps/web`: React 18, Tailwind CSS, Lucide icons, Vite, responsive UI, Command Palette, and 3D perspective hero card.

For full architectural documentation, refer to:
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)
- [`docs/SECURITY.md`](docs/SECURITY.md)
- [`docs/BRAND.md`](docs/BRAND.md)
- [`docs/AI_INTEGRATION.md`](docs/AI_INTEGRATION.md)
- [`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md)
- [`docs/QUICK_START.md`](docs/QUICK_START.md)
- [`docs/TEST_REPORT.md`](docs/TEST_REPORT.md)
- [`docs/BUILD_STATUS.md`](docs/BUILD_STATUS.md)
- [`docs/UPGRADE_PLAN.md`](docs/UPGRADE_PLAN.md)
- [`docs/RELEASE_CHECKLIST.md`](docs/RELEASE_CHECKLIST.md)
- [`docs/ORIGINALITY_DECLARATION.md`](docs/ORIGINALITY_DECLARATION.md)

---

## 5. Live Demonstration & Test Cases

The application includes two distinct test cases bundled into the UI:

1. **Test Case A (Notice Extraction & Review Gate)**:
   - Input: Unstructured WhatsApp notice with a DSA assignment deadline and an IEEE meeting.
   - Outcome: Extracts items with exact evidence quotes, flags lack of direct task writing, confirms into the calendar idempotently.
2. **Test Case B (Schedule Collision & Feasible Planning)**:
   - Input: Overlapping IEEE meeting and Robotics Hackathon sprint with 3 tight assignments.
   - Outcome: Pairwise conflict engine flags collision; deterministic planner schedules focus blocks, respects the 3-hour focus cap, protects sleep hours, and reports unscheduled minutes honestly.

---

## 6. Originality Declaration

All core application logic, deterministic interval scheduling algorithms, conflict collision detectors, database schemas, and brand design assets were authored specifically for the 2026 AI Builderthon. See [`docs/ORIGINALITY_DECLARATION.md`](docs/ORIGINALITY_DECLARATION.md).
