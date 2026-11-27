# CampusPilot AI — 3-Minute Video Demonstration Script

> **Target Duration:** 2 minutes 45 seconds (Strictly <= 180 seconds)  
> **Structure:** Problem (18s) $\rightarrow$ Test Case A (50s) $\rightarrow$ Test Case B (57s) $\rightarrow$ Uniqueness (30s) $\rightarrow$ Wrap-up (10s)

---

### [0:00 - 0:18] Scene 1: The Problem & Dashboard Overview
- **Visual:** Open [http://localhost:4000](http://localhost:4000) showing the clean CampusPilot Dashboard.
- **Narrator:**
  > *"Every semester, university students miss critical assignments because announcements are scattered across WhatsApp chats, portal screenshots, and emails. Existing apps force you to manually type every deadline, and standard to-do lists don't know when your classes happen. Meet CampusPilot AI — an intelligent campus operating system that turns messy notices into verified deadlines, detects schedule collisions, and builds a realistic action plan."*

---

### [0:18 - 1:08] Scene 2: Test Case A — Multi-Item AI Notice Extraction
- **Visual:** Click **"Notice Inbox"** in the sidebar. Click the preset button **"Load Case A: Multi-Item (DSA & IEEE Meeting)"**.
- **Narrator:**
  > *"Here's a typical campus notice: 'DSA Assignment 5 must be submitted by 30 Nov, 6 PM. Estimated work: 90 minutes. IEEE project review on 29 Nov, 4 to 5 PM in Room B-204.' Instead of typing this manually, we click 'Extract with AI'.*
  > *In seconds, DeepSeek AI extracts both obligations separately. Notice that it correctly identifies DSA Assignment 5 as an actionable task with 90 minutes estimated work, and the IEEE Review as a fixed event in Room B-204.*
  > *Crucially, we preserve source evidence quotes for human-in-the-loop verification. We click 'Confirm & Save Selected Items' — and both are transactionally persisted into our schedule without manual typing."*

---

### [1:08 - 2:05] Scene 3: Test Case B — Conflict Detection & Deterministic Smart Planner
- **Visual:** Click **"Week Calendar"** in the sidebar. Highlight the red collision warning. Then navigate to **"Smart Planner"**.
- **Narrator:**
  > *"Now let's look at scheduling. In Week Calendar, CampusPilot's collision engine immediately flags that our IEEE Core Meeting overlaps with the Robotics Club Hardware Sprint by 30 minutes.*
  > *Next, we open Smart Planner. Unlike chatbots that hallucinate schedules, CampusPilot runs a pure deterministic interval scheduling algorithm. We select our planning horizon and click 'Generate Plan'.*
  > *The engine blocks out the union of fixed classes and meetings, enforces 10-minute break buffers, and allocates focus sessions before deadlines.*
  > *When requested work exceeds available capacity, it doesn't fail silently — it explicitly explains the exact bottleneck and unscheduled minutes. We click 'Apply Plan', and our study blocks are locked into our calendar."*

---

### [2:05 - 2:35] Scene 4: Grounded AI Copilot & Technical Differentiator
- **Visual:** Click **"Campus AI Copilot"**. Click the quick prompt *"What should I prioritize today?"*.
- **Narrator:**
  > *"Finally, our Campus AI Copilot is strictly grounded in the student's actual database records. Asking 'What should I prioritize today?' returns real, actionable advice based on upcoming assignment weights and class times without hallucinating non-existent courses."*

---

### [2:35 - 2:45] Scene 5: Conclusion & Repository Readiness
- **Visual:** Return to the Dashboard showing updated schedule and 0 conflicts.
- **Narrator:**
  > *"CampusPilot AI is fully functional, backed by 100% passing automated tests, SQLite persistence, and ready for campus deployment. Thank you!"*
