# CampusPilot AI — Architecture & Build Plan

## Executive Summary
CampusPilot AI is an AI-powered student operating system that turns unstructured campus announcements (text, WhatsApp messages, notices) into verified deadlines, detects scheduling conflicts with classes and club commitments, and deterministically allocates feasible focus work sessions.

## Core Architectural Decisions
1. **Modular Monolith Architecture**:
   - `apps/web`: React 18+ / Vite / TypeScript / Tailwind CSS / Lucide Icons. Single-Page Application with responsive desktop and mobile support.
   - `apps/api`: Node.js / Express / TypeScript. Clean service-repository pattern.
   - `packages/shared`: Shared TypeScript types, Zod schemas, scheduling contracts, and date-time validation invariants.
2. **Deterministic Scheduling Engine**:
   - Half-open intervals `[start, end)`.
   - Discrete minute arithmetic with timezone normalization (`Asia/Kolkata` default).
   - Absolute separation: AI extracts information; deterministic algorithms enforce temporal constraints, availability windows, daily focus caps, and break buffers.
3. **Multi-Mode AI Extraction Pipeline**:
   - **CovexCode / DeepSeek Provider**: OpenAI-compatible format using `COVEXCODE_ENDPOINT` and `COVEXCODE_API_KEY`.
   - **Google Gemini Provider**: Multimodal JSON structured output via `@google/genai` or standard endpoint.
   - **Deterministic Fixture Provider**: Bundled synthetic test fixtures allowing 100% offline judging and testing with zero external API dependencies.
4. **Local-First SQLite Persistence**:
   - Built on Node.js built-in `node:sqlite` (`DatabaseSync`) for lightning-fast, zero-dependency, transactional relational persistence with zero native build hurdles on Windows/Linux/macOS.

## Implementation Roadmap
- [x] Phase 0: Workspace inspection, initial structure, Git repo, and build plan.
- [ ] Phase 1: Shared contracts, SQLite database schema, migrations, seed data, and CRUD APIs.
- [ ] Phase 2: Deterministic interval scheduling, conflict detection engine, and invariant tests.
- [ ] Phase 3: AI extraction pipeline (CovexCode DeepSeek, Gemini, and synthetic fixtures) with provenance evidence and deduplication.
- [ ] Phase 4: Modern React frontend with Tailwind CSS (Dashboard, Tasks, Notice Inbox, Calendar, Planner, Copilot).
- [ ] Phase 5: End-to-end integration, browser verification, and automated test suite (Unit, Integration, E2E).
- [ ] Phase 6: Submission deliverables (README, Architecture, AI Integration, Test Report, Demo Script, Originality Declaration).
