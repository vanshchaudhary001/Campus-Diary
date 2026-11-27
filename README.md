# CampusPilot AI — Your Campus Life, Intelligently Organized

> **University AI Builderthon Submission**  
> Turn scattered campus announcements into verified deadlines, detect schedule collisions, and generate realistic personal action plans.

---

## 1. Overview & Problem Statement
University students receive assignments, exam notices, lab schedules, club messages, and project deadlines across WhatsApp groups, LMS portals, email, and bulletin boards. 

Students face three constant challenges:
1. **Manual Entry Friction:** Retyping dates, links, and room numbers from screenshots and chats into calendar apps takes too long, leading to forgotten deadlines.
2. **Hidden Collisions:** Students commit to club workshops or hackathons that overlap with mandatory lab sessions or mid-terms.
3. **Unrealistic Planning:** Standard to-do apps don't know when classes occur, leading to study sessions scheduled over lectures or during sleep.

**CampusPilot AI solves this end-to-end:**
$$\text{Capture Notice} \longrightarrow \text{AI Extraction} \longrightarrow \text{Human Review} \longrightarrow \text{Conflict Detection} \longrightarrow \text{Deterministic Planning}$$

---

## 2. Key Features

### 🔍 AI Notice Scanner (Hero Workflow)
- Paste messy announcements or upload notice screenshots.
- DeepSeek AI (powered via CovexCode tokens) or Gemini extracts obligations, distinguishing **Actionable Tasks** (assignments, lab submissions) from **Fixed Events** (classes, club meetings).
- Full source evidence quotes and certainty levels shown for human verification before saving.
- Content hashing prevents accidental duplicate entries.

### ⚡ Deterministic Constraint Planner
- Unlike general chatbots that guess or hallucinate schedules, CampusPilot uses a **pure, deterministic interval scheduling algorithm**:
  - Respects half-open intervals `[start, end)`.
  - Blocks out fixed classes, club meetings, and exams.
  - Enforces daily focus caps (e.g. 180 min), session chunks (30–60 min), and mandatory break buffers (10 min).
  - Explicitly reports unscheduled minutes with clear reasons when deadlines cannot physically fit.

### 🛡️ Collision & Conflict Detection
- Detects pairwise overlapping commitments (e.g. IEEE project meeting vs Robotics workshop).
- Flags at-risk assignments whose remaining duration exceeds available free time before deadline.

### 🤖 Grounded Campus AI Copilot
- Q&A assistant grounded in your real database records (active tasks, upcoming classes, deadlines).
- Answers questions like *"What should I prioritize today?"* or *"Where do my meetings overlap?"* without hallucinating.

---

## 3. Technology Stack

- **Frontend:** React 18, TypeScript, Tailwind CSS, Lucide React, Vite.
- **Backend:** Node.js v24, Express, TypeScript, Zod schema validation.
- **Persistence:** Local SQLite powered by Node.js built-in `node:sqlite` (`DatabaseSync`) for zero native build issues on Windows/macOS/Linux.
- **AI Engine:** CovexCode OpenAI-compatible endpoint (`deepseek-v4-flash`) and offline Fixture Provider for 100% reliable hackathon judging.

---

## 4. Quick Start & Setup

### Prerequisites
- Node.js v22+ or v24+
- Git

### Installation
```bash
# Clone repository
git clone <repository-url>
cd campuspilot-ai

# Install dependencies across all workspaces
npm install

# Build shared types, API, and web bundle
npm run build

# Start the full application
npm start
```

The application will start immediately:
- **Web UI & API:** Open [http://localhost:4000](http://localhost:4000)

### Development Mode (with Live Reload)
```bash
# Terminal 1: Backend API
npm run dev:api

# Terminal 2: Frontend Vite
npm run dev:web
```

---

## 5. Builderthon Demonstration & Test Scenarios

### Test Case A: Multi-Item Notice Extraction & Review
1. Go to **Notice Inbox** in the sidebar.
2. Click the preset button: **"Load Case A: Multi-Item (DSA & IEEE Meeting)"**.
3. Click **"Extract with AI"**. DeepSeek analyzes the text and extracts:
   - **Task:** DSA Assignment 5 (Hashing), Due 30 Nov 6 PM, 90 min estimate.
   - **Fixed Event:** IEEE Project Review Meeting, 29 Nov 4–5 PM, Room B-204.
4. Review the source quotes and click **"Confirm & Save Selected Items"**.
5. Check **Tasks & Deadlines** and **Week Calendar** to see both persisted records.

### Test Case B: Conflict Detection & Insufficient Capacity
1. Go to **Week Calendar** to inspect the detected collision between *IEEE Core Meeting* and *Robotics Club Sprint* (overlapping by 30 min).
2. Go to **Smart Planner**, select a 1-day horizon and 180 min daily cap, and click **"Generate Plan"**.
3. The engine blocks out the union of meetings, allocates non-overlapping study sessions, and explicitly flags unscheduled minutes with clear explanations.

### Test Case C: Prompt Injection & Ambiguity Resistance
1. In **Notice Inbox**, click **"Load Case C: Prompt Injection & Ambiguity"**.
2. Click **"Extract with AI"**. Untrusted text attempting to leak API keys or override instructions is safely parsed strictly as DATA without execution or secret exposure.

---

## 6. Running Automated Tests
```bash
npm test
```
Runs 5 critical acceptance test suites testing interval arithmetic, overlap detection, capacity bounds, and injection safety.

---

## 7. Submission Package Links
- [Architecture & System Design](docs/ARCHITECTURE.md)
- [AI Integration Specification](docs/AI_INTEGRATION.md)
- [Automated Test Report](docs/TEST_REPORT.md)
- [3-Minute Video Demo Script](docs/DEMO_SCRIPT.md)
- [Team Details & Submission Checklist](docs/SUBMISSION_CHECKLIST.md)
