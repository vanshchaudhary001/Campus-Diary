# CampusPilot AI — Architecture & System Design

## 1. System Overview & Component Diagram

CampusPilot AI is engineered as a clean, modular monolith with strict separation of concerns between unstructured AI interpretation and deterministic constraint scheduling.

```mermaid
flowchart TD
    subgraph UI ["Client Layer (React + Vite + Tailwind)"]
        DASH[Dashboard / Today]
        INBOX[Notice Inbox Scanner]
        TASKS[Tasks & Deadlines]
        CAL[Week Calendar & Conflicts]
        PLAN[Smart Planner]
        COPILOT[Campus AI Copilot]
    end

    subgraph API ["Backend Layer (Node.js + Express)"]
        EXT_SVC[Extraction Service]
        SCHED_SVC[Scheduler Service]
        CONF_SVC[Conflict Engine]
        COP_SVC[Copilot Service]
        DASH_SVC[Dashboard Service]
    end

    subgraph AI ["AI & Model Providers"]
        COVEX[CovexCode / DeepSeek V4 Flash]
        GEMINI[Google Gemini API]
        FIXTURE[Offline Fixture Engine]
    end

    subgraph DB ["Persistence (node:sqlite)"]
        PROFILES[(Profiles)]
        TASK_TBL[(Tasks)]
        EVENT_TBL[(Events)]
        NOTICE_TBL[(Notices & Items)]
        PLAN_TBL[(Plans & Sessions)]
    end

    INBOX --> EXT_SVC
    EXT_SVC --> COVEX
    EXT_SVC --> FIXTURE
    EXT_SVC --> GEMINI

    EXT_SVC --> NOTICE_TBL
    NOTICE_TBL -->|Human Confirmation| TASK_TBL
    NOTICE_TBL -->|Human Confirmation| EVENT_TBL

    PLAN --> SCHED_SVC
    SCHED_SVC --> CONF_SVC
    SCHED_SVC --> TASK_TBL
    SCHED_SVC --> EVENT_TBL
    SCHED_SVC --> PLAN_TBL

    CAL --> EVENT_TBL
    CAL --> PLAN_TBL
    CAL --> CONF_SVC

    COPILOT --> COP_SVC
    COP_SVC --> COVEX
    COP_SVC -.Grounded Context.- TASK_TBL
    COP_SVC -.Grounded Context.- EVENT_TBL

    DASH --> DASH_SVC
    DASH_SVC --> DB
```

---

## 2. Core Architectural Pillars

### A. Modular Monolith vs Microservices
For a university builderthon and real-world student productivity, a lightweight modular monolith is chosen:
- Zero distributed network failures between services.
- Single command bootstrap and instant zero-config evaluation for judges.
- Transactional integrity: Notice confirmation and plan application execute inside ACID transactions.

### B. Pure Deterministic Scheduling (Why Not LLMs for Scheduling?)
LLMs struggle with discrete interval arithmetic, boundary conditions, and minute-level collision detection. 
In CampusPilot:
1. **The LLM has one single job:** Translate messy student text/images into structured JSON with confidence and evidence.
2. **The Deterministic Engine schedules:** An interval algorithm computes free windows, clips to daily focus caps, enforces break buffers, and allocates chunks before deadlines.

### C. Half-Open Interval Representation `[start, end)`
All event, window, and focus session intervals are treated as half-open:
- An event from `10:00` to `11:00` followed by a meeting from `11:00` to `12:00` is recognized as **adjacent**, not conflicting (`endA === startB`).
- Overlapping minutes between interval $A$ and interval $B$ are calculated as:
  $$\text{Overlap} = \max\Big(0, \min(end_A, end_B) - \max(start_A, start_B)\Big)$$

---

## 3. Database Schema & Persistence
Using Node.js built-in `node:sqlite` (`DatabaseSync`):

```mermaid
erDiagram
    PROFILES ||--o{ TASKS : owns
    PROFILES ||--o{ EVENTS : attends
    PROFILES ||--o{ NOTICES : scans
    PROFILES ||--o{ PLANS : generates
    NOTICES ||--o{ TASKS : creates
    NOTICES ||--o{ EVENTS : creates
    PLANS ||--o{ PLAN_SESSIONS : contains
    TASKS ||--o{ PLAN_SESSIONS : allocates

    PROFILES {
        string id PK
        string displayName
        string timezone
        string availabilityJson
        int maxDailyFocusedMinutes
    }

    TASKS {
        string id PK
        string profileId FK
        string title
        string category
        string priority
        string status
        string dueAt
        int estimatedMinutes
        int completedMinutes
    }

    EVENTS {
        string id PK
        string profileId FK
        string title
        string category
        string startAt
        string endAt
        string location
        int locked
    }

    NOTICES {
        string id PK
        string profileId FK
        string rawText
        string contentHash
        string extractionMode
        string state
    }

    PLAN_SESSIONS {
        string id PK
        string planId FK
        string taskId FK
        string startAt
        string endAt
        int minutes
        string status
    }
```
