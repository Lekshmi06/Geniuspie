# GeniusPie — Product Architecture & System Specification

> **Document Status:** Planning & Architectural Specification  
> **Version:** 1.0.0-PROVISIONAL  
> **Date:** October 2026  
> **Target Audience:** Employer Review, System Architects, Lead Engineers  
> **Maturity / Review Level:** Pending Employer Approval  

---

## Executive Summary & Requirement Classification

This document provides the technical architecture, product specifications, and system design for **GeniusPie**, an advanced multi-age aptitude diagnostic, career exploration, and educational advisory platform.

In compliance with project evidence governance, all specifications and requirements in this document are labeled under one of four distinct maturity classifications:

* **[Confirmed]**: Explicitly verified requirements, foundational tech stack constraints, or established codebase structures in the active repository.
* **[Proposed]**: Architecturally recommended modules, modern best-practice flows, and technical designs formulated to fulfill product goals.
* **[Inferred]**: Logical deductions derived from established platform features (e.g., requiring parent consent for a 3-year-old taking a test).
* **[Pending Approval]**: Ambiguities, divergent requirements, open design choices, or provisional parameters requiring formal employer sign-off.

---

## 1. Product Overview

### 1.1 Platform Purpose
GeniusPie is designed to bridge the gap between innate cognitive abilities, academic potential, and lifelong career fulfillment. By evaluating users across multiple cognitive, creative, and psychometric dimensions, GeniusPie delivers personalized intelligence that guides students, parents, and adults through critical educational and professional milestones.

```mermaid
flowchart TD
    subgraph Users["Diverse User Base"]
        C[Young Children: Ages 3–12]
        S[School Students: Ages 13–17]
        U[College Students: Ages 18–24]
        A[Adults & Career Changers: Ages 25+]
        P[Parents & Legal Guardians]
    end

    subgraph CoreEngine["GeniusPie Core Platform"]
        AE["Age-Adaptive Assessment Engine<br/>(Text, Visual, Audio, Interactive)"]
        SE["Deterministic Scoring & Percentile Engine"]
        RG["Personalized Deep PDF Report Engine<br/>(45–60 Pages Max)"]
        AI["AI Career Counselor Gateway<br/>(Grounded Explanations & Pathing)"]
    end

    subgraph Ecosystem["Downstream Advisory Ecosystem"]
        EXP[Career Exploration Hub]
        ADM[Admissions & Strategic Roadmaps]
        SCH[Scholarships & Grants Matcher]
        CON[Accredited Human Consultations]
        LRN[Targeted Learn & Practice Drills]
    end

    Users --> AE
    AE --> SE
    SE --> RG
    SE --> AI
    AI --> Ecosystem
    RG --> Ecosystem
```

### 1.2 Core Capabilities
1. **Genius Aptitude & Cognitive Diagnostic [Confirmed Scope / Parameters Pending Approval]**: Age-differentiated assessments evaluating spatial, numerical, verbal, abstract, and psychometric traits.
2. **Personalized Diagnostic Reports [Confirmed Scope / 45–60 Page Scale Pending Approval]**: Comprehensive, graphically rich analytical dossiers detailing cognitive scores, personality traits, and tailored career pathways.
3. **Conversational AI Career Counselor [Proposed]**: A guarded, context-aware AI agent that interprets results, suggests personalized study/career trajectories, and identifies scholarship opportunities.
4. **Human Expert Advisory Consultations [Confirmed Scope]**: One-on-one booking and video advisory sessions with accredited education counselors, admissions evaluators, and industry mentors.
5. **Career & Academic Exploration Directory [Confirmed Scope]**: Curated database of academic degrees, modern career roles, growth projections, and skill prerequisites.
6. **Global Scholarships & Admissions Navigator [Confirmed Scope]**: Curated repositories and milestone roadmaps for secondary, collegiate, and post-graduate placements.
7. **Targeted Learn & Practice Center [Confirmed Scope]**: Daily cognitive drill sets and practice modules to reinforce spatial reasoning, mathematical logic, and linguistic precision.

### 1.3 Scope Boundaries & Critical Distinctions
* **Educational & Career Guidance vs. Clinical Diagnostics [Confirmed Rule]**: GeniusPie is an educational aptitude and career discovery platform. It **must not** make clinical psychiatric, neurodivergent (e.g., ADHD/Autism), or medical diagnoses. Reports and AI guidance will explicitly state: *"This assessment evaluates cognitive aptitudes and career affinity; it does not constitute clinical psychological or psychiatric evaluation."*
* **Deterministic Scoring vs. Generative AI [Confirmed Rule]**: All scoring, standardizations, percentiles, and category aggregations are executed by deterministic, testable algorithms. Generative AI is strictly restricted to narrative phrasing, context-grounded conversational explanations, and natural-language Q&A. AI **never** computes or modifies assessment scores.
* **Account Holder vs. Test Taker [Inferred / Proposed]**: An account holder (e.g., a parent or guardian) may manage multiple child sub-profiles. Test responses, progress, and reports are isolated to the specific test-taker profile, while billing and consent remain with the account holder.

---

## 2. Technical Architecture

### 2.1 Monorepo Structure & Technology Stack
GeniusPie is structured as a TypeScript monorepo preserving the existing workspace boundaries:

```
GeniusPie/
├── package.json              # Monorepo root (npm workspaces: shared, backend, frontend)
├── tsconfig.base.json        # Shared compiler flags
├── shared/                   # Common contracts, types, schemas, and scoring interfaces
│   ├── src/
│   │   ├── index.ts
│   │   ├── types/
│   │   │   ├── api.ts        # Unified API envelope & HealthCheck
│   │   │   ├── assessment.ts # Question, Attempt, Category types
│   │   │   ├── user.ts       # Auth, Profile, Guardian types
│   │   │   └── report.ts     # Report schema & generation status
│   └── package.json
├── backend/                  # Node.js, Express, TypeScript REST API
│   ├── src/
│   │   ├── index.ts          # Server entry & graceful shutdown
│   │   ├── app.ts            # Express configuration & middleware
│   │   ├── config/           # Environment, DB, S3/MinIO, AI client config
│   │   ├── routes/           # Versioned route controllers (/api/v1)
│   │   ├── services/         # Business logic (Auth, Scoring, AI, Report Jobs)
│   │   ├── models/           # Mongoose schemas & data models
│   │   └── workers/          # Background worker tasks (PDF rendering queue)
│   └── package.json
└── frontend/                 # Vite, React 18, TypeScript, Tailwind CSS
    ├── src/
    │   ├── main.tsx
    │   ├── App.tsx
    │   ├── components/       # Shared UI primitives (Card, Button, Badge, Modal)
    │   ├── views/            # Dashboard, GeniusTest, Reports, Consult, etc.
    │   ├── hooks/            # API queries, Auth context, Session timers
    │   └── services/         # Axios / Fetch client wrappers
    └── package.json
```

### 2.2 System Architecture Diagram
```mermaid
graph TB
    subgraph ClientTier["Frontend Client Tier (React 18 + Vite + Tailwind CSS)"]
        SPA["Single Page Application (SPA)"]
        Router["Client Route Controller & Protected Guards"]
        AuthCtx["Auth & Profile Context"]
        AssessmentUI["Multimodal Assessment Runner<br/>(Audio, Visual, Drag-Drop)"]
        DashUI["Personalized Service Dashboard"]
        AIChatUI["AI Counselor Conversational Drawer"]
    end

    subgraph APITier["Backend API Gateway Tier (Node.js + Express + TypeScript)"]
        Nginx["Reverse Proxy / SSL Termination"]
        RateLimiter["express-rate-limit & CORS Middleware"]
        AuthMiddleware["JWT Verification & RBAC Guard"]
        
        subgraph Controllers["REST Controllers (/api/v1)"]
            AuthCtrl["/auth & /users"]
            ProfileCtrl["/profiles & /guardians"]
            AssessCtrl["/assessments & /attempts"]
            ScoreCtrl["/scoring & /results"]
            ReportCtrl["/reports (Generation & Download)"]
            AICtrl["/counselor (AI Gateway)"]
            ServiceCtrl["/scholarships, /admissions, /consultations"]
        end
    end

    subgraph ServiceWorkers["Background Job & Compute Tier"]
        Redis["Redis (BullMQ Job Queue)"]
        PDFWorker["PDF Render Worker Pool<br/>(Headless Chromium / Puppeteer)"]
        ScoringWorker["Deterministic Scoring Engine"]
    end

    subgraph StorageTier["Persistence & Asset Tier"]
        MongoDB[(MongoDB Primary Database<br/>Users, Attempts, Questions, Results)]
        ObjectStorage[("Private Object Storage (S3 / MinIO)<br/>Rendered PDFs, Question Media, Audio")]
        VectorDB[("Optional Vector Index / Embeddings Cache<br/>(Curriculum & Career Documents)")]
    end

    subgraph ExternalServices["External Cloud & Partner Integrations"]
        LLM["AI Provider Gateway<br/>(Gemini 1.5 Pro / Claude 3.5 Sonnet)"]
        VideoProv["Consultation Video Gateway<br/>(Daily.co / Twilio Video)"]
        EmailService["Transactional Email / SMS<br/>(SendGrid / AWS SES)"]
    end

    SPA -->|HTTPS REST / JSON| Nginx
    Nginx --> RateLimiter
    RateLimiter --> AuthMiddleware
    AuthMiddleware --> Controllers

    AssessCtrl --> MongoDB
    ScoreCtrl --> ScoringWorker
    ScoringWorker --> MongoDB
    
    ReportCtrl -->|Enqueue PDF Job| Redis
    Redis --> PDFWorker
    PDFWorker -->|Fetch Scoring Results| MongoDB
    PDFWorker -->|Upload 45-60p PDF| ObjectStorage
    ReportCtrl -->|Generate Presigned Download URL| ObjectStorage

    AICtrl -->|Sanitized Prompt + Scoring Grounding| LLM
    ServiceCtrl --> MongoDB
    ServiceCtrl --> VideoProv
    AuthCtrl --> EmailService
```

### 2.3 Component Responsibilities & Module Boundaries

| Module | Core Responsibility | Internal Boundaries | External Dependencies |
| :--- | :--- | :--- | :--- |
| **Frontend SPA** | Presentation, interactive multimodal test delivery, client validation, audio playback/recording UI, responsive dashboards. | Strictly consumes `/api/v1` REST endpoints. Stores session JWT in memory / secure HttpOnly cookies. | Browser APIs (Web Audio, MediaRecorder, Canvas). |
| **Backend REST API** | Authentication, authorization, schema validation, transaction orchestration, database access, presigned URL creation. | Stateless Express route handlers and service singletons. | Node.js runtime, MongoDB driver. |
| **Shared Package** | Canonical source of truth for DTOs, Enums, Zod validation schemas, and mathematical scoring interfaces. | Zero runtime side-effects. Imported by frontend and backend. | None. Pure TypeScript definitions. |
| **Scoring Engine** | Pure algorithmic scoring of assessment attempts against immutable, versioned scoring rubrics. | Deterministic function: `(attempt, rubric) => AssessmentResult`. Never uses generative AI. | Shared schemas. |
| **PDF Worker Pool** | Asynchronous rendering of 45–60-page PDF reports with vector charts, data tables, and structured narratives. | Isolated worker process consuming BullMQ queue jobs; writes directly to private object storage. | Headless Chromium (Puppeteer), Redis, S3/MinIO SDK. |
| **AI Gateway Service** | Context curation, user prompt sanitization, role-based guardrailing, LLM invocation, streaming responses. | Never queries raw DB directly; queries sanitized scoring DTOs via AssessmentService. | Google Gemini SDK / OpenAI SDK. |
| **Object Storage** | Encrypted, private storage for generated PDF files, uploaded question audio/images, and optional audio recordings. | Accessible strictly through expiring presigned URLs (TTL: 15 minutes). | AWS S3 / MinIO / Cloudflare R2. |

---

## 3. Personalized Services & Dynamic Dashboard Architecture

### 3.1 Personalization Rules Engine
GeniusPie does not maintain separate codebase branches for different audiences. Instead, the application employs a unified, role-aware, and attribute-driven personalization engine based on:
1. **User Role**: `child`, `student`, `college_student`, `adult_learner`, `parent_guardian`, `counselor`, `admin`.
2. **Current Age & DOB**: Automatically calculated dynamically from birthdate.
3. **Assessment Status**: `not_started`, `in_progress`, `completed`, `report_generated`.
4. **Stated Purpose**: `academic_orientation`, `stream_selection` (Grade 10/11), `university_admissions`, `career_pivot`, `skills_diagnostic`.

### 3.2 Service Visibility Matrix

| Service Module | Child (3–12) | High School (13–17) | College (18–24) | Adult (25+) | Parent / Guardian | Counselor | Admin |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Genius Test** | Primary (Early Kit) | Primary (Aptitude) | Primary (Advanced) | Primary (Pivot Kit) | View Child's Test | View Assigned | Question Bank Mgr |
| **My Reports** | Parent Access Only | Full Access | Full Access | Full Access | Full Access (Child) | Access Assigned | Audit Access |
| **AI Career Counselor** | Disabled or Child Mode | Guarded Academic | Career & Skills | Executive Pathing | Family Advisor Mode | Disabled | Prompt Tuning Mgr |
| **Career Exploration** | Playful Discovery | Deep Stream Match | Industry Tracks | Corporate Transition | Advisory View | Reference Tool | Catalog Admin |
| **Scholarships** | Hidden / Junior Grants | High Visibility | High Visibility | Mid-Career Grants | Financial Aid View | Recommendation | Catalog Admin |
| **Admissions Roadmap** | Hidden | High Visibility | Graduate Programs | Executive Masters | High Visibility | Collaboration | Catalog Admin |
| **1-on-1 Consultation** | Parent-Led Booking | Student + Parent | Student Booking | Adult Booking | Full Booking/Mgmt | Session Provider | Session Monitor |
| **Learn & Practice** | Fun Cognitive Games | Exam/Aptitude Drill | Analytical Drill | Cognitive Refresh | Progress Tracking | Assign Homework | Content Admin |

### 3.3 Service Discovery for Non-Prioritized Features
When a service is not immediately relevant (e.g., scholarships for a 7-year-old child), it is not permanently blocked unless legally/ethically mandated (e.g., direct unmonitored AI chat with young children is blocked). Instead:
* **The "Explore All Services" Drawer**: Accessible via the navigation sidebar, allowing users to discover downstream capabilities.
* **Contextual Unlock Prompts**: When a high school student completes their assessment, the dashboard dynamically recommends: *"Your analytical score is in the 94th percentile — 12 matching STEM scholarships unlocked in the Opportunities tab."*
* **Parental Hub**: Parents managing a child profile can switch between the "Child's Playful Dashboard" and the "Guardian Analytics & Financial Planning Dashboard."

---

## 4. Security, Privacy, and Accessibility

### 4.1 Child Data Protection & Guardian Consent (COPPA, GDPR-K, DPDP Act 2023)
* **Parental Gate & Consent Verification [Inferred / Proposed]**: For users under the age of digital consent (under 13 in the US/COPPA; under 16/18 under GDPR-K / India DPDP):
  - Account creation must be performed or authorized by a verified parent or legal guardian.
  - Verifiable Parental Consent (VPC) must be recorded before collecting personal information or assessment responses.
  - Consent records store: Parent User ID, Child Profile ID, Consent Timestamp, Consent Version, Verification Method (email verification link / credit card authorization micro-transaction).
* **Data Minimization [Confirmed Rule]**: Young child profiles require only a display nickname, birth month/year (exact birth date is optional if month/year suffices for age bracket), and no direct contact information (no child phone number or child email).
* **Gender Data Policy [Confirmed Rule]**: Gender is strictly optional during registration. It will only be requested if an approved psychometric assessment specifically utilizes gender-normed standardizations; otherwise, it is entirely omitted from diagnostic calculations.

### 4.2 Audio Recording Governance & Privacy
If audio recording is approved by the employer (e.g., spoken answers or verbal reasoning tasks):
1. **Explicit Prior Consent**: Guardians must check a dedicated consent toggle specifically authorizing microphone capture.
2. **Local Audio Buffering**: Audio is buffered in client memory during the response; upload occurs only upon explicit user confirmation ("Submit Recording").
3. **Short-Lived Retention**: Audio files are stored in a private, encrypted bucket with an automated lifecycle policy that deletes the raw audio 30 days after scoring verification, retaining only the extracted feature vector or anonymized transcription.
4. **Accessibility Alternative**: Every audio-response question must have an alternative text or picture-selection modality for hearing/speech-impaired users or environments without microphones.

### 4.3 Report Access & Private Storage Security
* Generated 45–60-page PDF reports contain highly sensitive psychological, cognitive, and academic evaluation data.
* **Storage Location**: Reports **must never** be stored in public cloud storage or public `/dist` folders. They are stored in an S3-compatible private object store with server-side AES-256 encryption.
* **Access Control**: Downloads and previews occur exclusively via short-lived Presigned URLs generated on the backend with an expiration time of 15 minutes.
* **Authorization Check**: The `/api/v1/reports/:id/download` route enforces strict ownership checks: only the user who took the assessment, their linked guardian, or an assigned counselor with active permission may request the link.

### 4.4 Web Accessibility Standards (WCAG 2.1 Level AA)
* **High Contrast & Typography**: Minimum 4.5:1 color contrast ratio across all text and UI controls; scalable font sizes using `rem` units.
* **Keyboard Navigability**: Full keyboard tab-indexing across multimodal assessment questions, option cards, and modal dialogs.
* **Screen Reader Compatibility**: Descriptive `aria-label`, `role="radiogroup"`, and alternative text for all visual pattern matrices and diagrams.
* **Time Extension Controls**: Assessment engine supports accommodation toggles allowing 1.5x or 2.0x time multipliers for neurodiverse learners or students requiring cognitive accommodations.

---

## 5. API Boundaries & Representative Endpoints

All APIs are versioned under `/api/v1` and return responses conforming to the shared `ApiResponse<T>` envelope:

```typescript
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  timestamp: string;
}
```

### 5.1 Endpoint Surface Map

```
/api/v1
├── /auth
│   ├── POST   /register                  # Register account holder
│   ├── POST   /login                     # Authenticate and issue JWT
│   ├── POST   /refresh-token             # Rotate expired access token
│   ├── POST   /forgot-password           # Send password reset token
│   └── POST   /reset-password            # Execute password reset
├── /profiles
│   ├── GET    /                          # List profiles under account holder
│   ├── POST   /                          # Create child/student profile
│   ├── GET    /:profileId                # Get specific profile details
│   ├── PUT    /:profileId                # Update educational level / aspirations
│   └── POST   /:profileId/consent        # Record guardian consent for minor
├── /assessments
│   ├── GET    /available                 # List assessments matching age & purpose
│   ├── GET    /:assessmentId/definition  # Get instructions & section structure
│   └── POST   /:assessmentId/start       # Initialize a new attempt
├── /attempts
│   ├── GET    /:attemptId                # Get current attempt state & progress
│   ├── POST   /:attemptId/answers        # Save single or batch answer responses
│   ├── POST   /:attemptId/pause          # Pause session timer and persist state
│   ├── POST   /:attemptId/resume         # Verify session and resume timer
│   └── POST   /:attemptId/submit         # Finalize attempt and trigger scoring
├── /results
│   ├── GET    /:attemptId                # Retrieve deterministic scoring outcomes
│   └── GET    /summary/:profileId        # Historical results across assessments
├── /reports
│   ├── POST   /generate/:attemptId       # Enqueue 45-60 page PDF generation job
│   ├── GET    /jobs/:jobId               # Check report rendering status
│   ├── GET    /:reportId/preview         # Fetch structured JSON for in-app preview
│   └── GET    /:reportId/download        # Generate secure presigned S3 download URL
├── /counselor
│   ├── POST   /chat                      # Send message to AI counselor (grounded)
│   ├── GET    /history/:profileId        # Retrieve counselor dialogue history
│   └── DELETE /history/:profileId        # Clear conversational memory
├── /consultations
│   ├── GET    /mentors                   # List accredited counselors & specialties
│   ├── GET    /mentors/:id/slots         # List available 1-on-1 video slots
│   └── POST   /book                      # Reserve advisory appointment
└── /catalog
    ├── GET    /careers                   # Filter career pathways & degree links
    ├── GET    /scholarships              # Filter grants by criteria & eligibility
    ├── GET    /admissions                # Timeline roadmap & university checklists
    └── GET    /drills                    # Practice problems & cognitive workouts
```

---

## 6. Implementation Roadmap & Milestones

The proposed implementation is broken into 10 structured phases, balancing backend foundation, deterministic testing, asynchronous compute, and modern presentation.

```mermaid
gantt
    title GeniusPie Implementation Schedule (Estimated 20 Weeks)
    dateFormat  YYYY-MM-DD
    section Phase 1-3: Foundations
    Phase 1: Requirements & Architecture Sign-Off   :p1, 2026-11-01, 10d
    Phase 2: Data Model, Schemas & Shared Package   :p2, after p1, 10d
    Phase 3: Auth, RBAC & Guardian Consent Engine  :p3, after p2, 14d
    section Phase 4-6: Assessment & Reports
    Phase 4: Question Bank & Multimodal Authoring   :p4, after p2, 18d
    Phase 5: Assessment Engine & Deterministic Scoring:p5, after p4, 21d
    Phase 6: 45-60p PDF Rendering Worker & Storage :p6, after p5, 21d
    section Phase 7-10: Ecosystem & Rollout
    Phase 7: Grounded AI Career Guidance Counselor :p7, after p5, 14d
    Phase 8: Scholarships, Admissions & Explore    :p8, after p3, 14d
    Phase 9: Human Consultation & Learn/Practice   :p9, after p8, 14d
    Phase 10: Security Audit, Accessibility & Deploy:p10, after p6 p7 p9, 14d
```

### Detailed Phase Breakdown

| Phase | Milestone Name | Key Deliverables | Dependencies | Acceptance Criteria |
| :---: | :--- | :--- | :--- | :--- |
| **01** | **Requirements & Architecture Approval** | Formal employer sign-off on age bands, question counts, report scale, and Smule audio intent. | None | Employer approval document signed. |
| **02** | **Data Models & Shared Schemas** | Mongoose models, TypeScript contracts in `@geniuspie/shared`, Zod schemas. | Phase 01 | Monorepo compiles cleanly; 100% type coverage for DTOs. |
| **03** | **Auth, Roles & Guardian Consent** | JWT auth, parent-child profile management, COPPA/GDPR consent flows, route guards. | Phase 02 | Registration, login, child creation, and consent validation tested. |
| **04** | **Question Bank & Authoring** | MongoDB question store, media asset loader, support for text, visual, and audio questions. | Phase 02 | Question banks populated with validated items per age band. |
| **05** | **Assessment Engine & Scoring** | Real-time test player, auto-save, timer, deterministic scoring engine, percentile calculator. | Phase 03, 04 | Zero test response loss; deterministic scoring tests pass 100%. |
| **06** | **PDF Report Worker Pipeline** | BullMQ worker pool, Puppeteer rendering pipeline, S3/MinIO upload, presigned downloads. | Phase 05 | 45–60 page report renders in < 45 seconds without memory leaks. |
| **07** | **AI Career Counselor** | LLM gateway, system prompt guardrails, scoring data injection, parental oversight filter. | Phase 05 | Zero score hallucinations; handles out-of-scope queries safely. |
| **08** | **Scholarships, Admissions & Explore** | Curated catalog endpoints, filtering, search, eligibility matcher, bookmarking. | Phase 03 | Fast catalog queries (< 50ms) with search and category filters. |
| **09** | **Consultations & Practice Drills** | Mentor directory, video booking state machine, daily cognitive workouts, XP tracking. | Phase 03 | Slot booking works without double-booking; drills persist progress. |
| **10** | **Audit, Hardening & Deployment** | WCAG 2.1 AA accessibility audit, penetration testing, load testing, Docker/CI pipeline. | All Phases | Meets OWASP Top 10 security standards; Lighthouse score > 90. |

---

## 7. Next Steps & Recommended Action

1. **Submit Day 3 Planning Package**: Present this document alongside `geniuspie-user-journeys.md`, `geniuspie-assessment-and-report-flow.md`, `geniuspie-data-model.md`, and `geniuspie-employer-review-questions.md` to the employer.
2. **Review Priority Decisions**: Schedule a dedicated alignment session to resolve the 11 prioritized questions outlined in `geniuspie-employer-review-questions.md`.
3. **Freeze Assessment & Report Rubrics**: Secure official psychometric materials, sample PDF dossiers, and scoring tables before initiating Phase 2 schema coding.
