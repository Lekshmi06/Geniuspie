# ARCHITECTURE.md — GeniusPie Unified Education Operating System

## 1. System Overview
GeniusPie evolves from an assessment-first prototype into a **Unified Education Operating System** powered by two connected cores:
1. **Assessment & Scoring Core (Existing):** Age-group blueprints (`7-12`, `13-plus`), slot-based multi-type question delivery, incremental `TestAttempt` auto-save, and deterministic `AssessmentResult` proficiency-tier scoring.
2. **Education Knowledge Graph & Matching Core (New):** Structured `Opportunity` (scholarships, grants, fellowships, admissions) and `UniversityProgram` entities, populated via human-approved `RawOpportunityStaging`, matched deterministically against `StudentProfile` + `AssessmentResult`, and tracked via `ApplicationTracker`.

## 2. End-to-End Architecture Flow

```mermaid
flowchart TB
    subgraph Client["Frontend (React + Vite) & Mobile Clients"]
        GT["Genius Test & Results UI"]
        MatcherUI["Scholarships & Admissions Matcher"]
        TrackerUI["Application Kanban Tracker"]
        AdminUI["Admin Data Ops Console"]
    end

    subgraph API["Backend Express API (/api/v1)"]
        QRoutes["/questions & /attempts & /results"]
        AdminRoutes["/admin/staging, /promote, /reject"]
        MatchRoutes["/profiles & /matching & /tracker"]
        AiMatcher["Conversational AI Scholarship Matcher"]
    end

    subgraph DB["MongoDB (geniuspie)"]
        QBank[("Question / TestAttempt / AssessmentResult")]
        Staging[("RawOpportunityStaging")]
        KG[("Opportunity / UniversityProgram")]
        Profiles[("StudentProfile / ApplicationTracker")]
    end

    GT --> QRoutes --> QBank
    AdminUI --> AdminRoutes --> Staging
    AdminRoutes -->|"Approve & Promote (verifiedBy, lastVerifiedAt)"| KG
    MatcherUI --> MatchRoutes
    MatchRoutes --> Profiles
    MatchRoutes --> KG
    AiMatcher -->|"Reads Result + Profile + KG"| KG
    AiMatcher --> QBank
    TrackerUI --> MatchRoutes
```

## 3. Module Boundaries (`backend/src/modules/`)
| Module | Responsibility |
| :--- | :--- |
| `questions/` | Candidate session blueprint assembly, DTO sanitization, question bank CRUD |
| `results/` | `TestAttempt` auto-save, deterministic scoring, `AssessmentResult` persistence |
| `ai-generation/` | Gemini question generation POC with `QualityChecker` |
| `knowledge-graph/` | Mongoose models & indexes for `Opportunity`, `UniversityProgram`, `StudentProfile`, `RawOpportunityStaging`, `ApplicationTracker` |
| `admin/` | Staging ingestion, confidence flagging (`< 0.85`), human-approved promotion & rejection |
| `matching/` *(Phase 3)* | Deterministic eligibility evaluation, missing-document detection, conversational matcher |
| `tracker/` *(Phase 3)* | Application Kanban lifecycle (`SAVED` → `DRAFTING` → `SUBMITTED` → `INTERVIEW` → `OFFERED`) |
