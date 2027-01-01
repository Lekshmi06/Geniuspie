# GeniusPie — Technical Handover & Architecture Audit

> **Audit Date:** 2027-01-01  
> **Scope:** Read-only comprehensive audit of `E:\GeniusPie` (`shared`, `backend`, `frontend`, `docs`, and deployment configuration).  
> **Governance Reference:** `GEMINI.md`, `ARCHITECTURE.md`, `docs/planning/*`.

---

## 1. Project Overview

### Product Purpose & Objectives
**GeniusPie** is a unified education and career guidance platform combining:
1. **Non-Clinical Cognitive & Aptitude Diagnostics (`Genius Test`)**: Deterministic raw/percentage accuracy scoring across core cognitive domains (`logical_deduction`, `visual_spatial`, `quantitative_reasoning`, `working_memory`, `verbal_auditory`), a 5-step Pre-Test Intake wizard, past test history, and a 12-page A4 printable HTML/SVG diagnostic report.
2. **Scholarship Discovery, Matching & Tracking**: Knowledge-graph eligibility matching, live Gemini Search Grounding discovery, AI Scholarship Counselor, scholarship-focused LMS & Coaching, and an application Kanban tracker.
3. **Domestic & Abroad Admissions Hub**: University/college program discovery (Domestic India/Kerala vs. Abroad), 3-step narrowing funnel, AI Admissions Counselor, and Post-Selection 4-stage onboarding roadmap.
4. **Counselling Suite**: Multi-turn AI Counselling (enriched with real `AssessmentResult` + `CareerQuizResult` scores), Expert Counselling (catalog, promo validation, booking/reschedule/cancel, saved experts), and a 6-Trait Career Guidance Quiz with printable HTML/SVG report.

### Technology Stack & Dependencies
- **Monorepo:** NPM Workspaces (`shared`, `backend`, `frontend`) — `package.json` (`concurrently ^9.2.5`).
- **Shared (`@geniuspie/shared`):** TypeScript `^5.7.3`, Zod `^4.6.7`.
- **Backend (`backend`):** Node.js + Express `^4.21.2`, TypeScript `^5.7.3`, Mongoose `^9.11.4`, `helmet ^8.3.1`, `cors ^2.8.5`, `express-rate-limit ^8.7.6`, `dotenv ^16.4.7`, `tsx ^4.19.2`.
  - *Note:* Native Node `crypto` is used for HMAC-SHA256 JWT signing/verification (`backend/src/modules/auth/jwt.util.ts`) and `fetch` is used for Gemini REST calls (`backend/src/modules/ai-generation/gemini.client.ts`); no Puppeteer/PDFKit or email/SMS SDK is installed.
- **Frontend (`frontend`):** React `^18.3.1`, React DOM `^18.3.1`, Vite `^6.1.1`, Tailwind CSS `^4.0.9` (`@tailwindcss/vite`), `lucide-react ^0.475.0`, TypeScript `^5.7.3`.

### Repository & Folder Structure
```
E:\GeniusPie/
├── GEMINI.md                     # Architectural & security invariants
├── ARCHITECTURE.md / README.md   # High-level project documentation
├── render.yaml                   # Render free-tier web service config (backend)
├── package.json                  # Workspace scripts (dev:all, build, test:*)
├── docs/planning/                # Architecture, data model, user journeys, review docs
├── shared/src/
│   ├── constants/                # Question/domain constants
│   ├── schemas/                  # Single source of truth Zod schemas & DTOs
│   └── types/                    # Shared TypeScript types
├── backend/src/
│   ├── app.ts                    # Express app, CORS, helmet, rate limits, route mounts
│   ├── index.ts                  # Server bootstrap & graceful shutdown
│   ├── config/                   # env.ts, database.ts
│   ├── middleware/               # rate-limit.ts
│   ├── routes/health.route.ts    # GET /api/v1/health
│   ├── scripts/                  # seed-questions.ts, seed-iq-questions.ts, seed-lms.ts, seed-opportunities.ts, run-ingestion.ts
│   └── modules/                  # 15 domain modules (see Section 4)
└── frontend/src/
    ├── App.tsx                   # AuthGate (login | register | otp | onboarding | app)
    ├── api/                      # unified-os.api.ts, counselling.api.ts, post-selection.api.ts
    ├── context/AuthContext.tsx   # JWT session, user state, auth screen routing
    ├── config/navigation.ts      # 17-route sidebar configuration across 6 categories
    ├── components/               # layout/, auth/, assessment/, admissions/, counselling/, ui/
    ├── views/                    # Page views + views/auth/
    ├── data/                     # mockCounselling.ts, mockTestResults.ts
    └── tests/                    # journey.test.ts, unified-os.test.ts
```

### Current Architecture
- **Envelope Contract:** Every `/api/v1/*` endpoint (except `/health` and HTML report downloads) returns `{ success: boolean, data: T | null, error: { code, message, details? } | null }`.
- **Single-Source Validation:** Request payloads and DTOs are defined in `@geniuspie/shared` using `.strict()` Zod schemas and formatted via `formatZodError()` (`backend/src/modules/questions/response.helper.ts`).
- **Frontend State:** React state + `AuthContext` (`localStorage` key for JWT token) with typed `apiRequest()` wrapper in `frontend/src/api/unified-os.api.ts`. There is no React Router URL routing; `AppShell.tsx` switches views via `activeView: NavItemKey`.

---

## 2. Module-wise Implementation Status

| Module | Status | Implementation Details | Key File Paths |
| :--- | :--- | :--- | :--- |
| **Auth, OTP & Onboarding** | **Functional (Staging OTP)** | Register, Login (`rememberMe` 30d vs 24h), `GET /me`, `POST /onboarding` are live in MongoDB. OTP uses temporary fixed `'123456'` + `EXPOSE_DEV_OTP=true` because no email/SMS provider is wired. No refresh tokens exist. | `backend/src/modules/auth/*`, `frontend/src/views/auth/*`, `frontend/src/context/AuthContext.tsx` |
| **Genius Test & Pre-Test Intake** | **Fully Functional** | 5-step Pre-Test Intake wizard (`pretest_intakes` + `StudentProfile` sync), `60` approved `genius_test_v1` questions seeded (`IQ-BANK-*`, `GP-BANK-*`), candidate session assembly (`7-12` & `13-plus`), attempt save/submit, IDOR-protected results. | `backend/src/modules/pretest/*`, `backend/src/modules/questions/*`, `backend/src/modules/results/*`, `frontend/src/views/GeniusTestView.tsx`, `frontend/src/components/assessment/PreTestWizard.tsx` |
| **Diagnostic Reports & History** | **Fully Functional** | 12-page A4 printable HTML + inline SVG diagnostic report (`GET /api/v1/reports/diagnostic/download`) and history view (`GET /api/v1/results/history`, `GET /api/v1/counselling/career-quiz/history`). Uses browser `window.print()` (no server-side binary PDF). | `backend/src/modules/reports/*`, `frontend/src/views/GeniusTestResultsView.tsx`, `frontend/src/views/MyReportsView.tsx` |
| **Scholarships & AI Counselor** | **Functional** | MongoDB `Opportunity` matching, live Gemini Search Grounding + knowledge fallback, audio/text AI chat, detail page, and `POST /live/refresh` snapshot re-verification. | `backend/src/modules/matching/*`, `backend/src/modules/ai-counselor/*`, `frontend/src/views/ScholarshipsHubView.tsx`, `CareerScholarshipsView.tsx`, `AiCounselorView.tsx`, `ScholarshipDetailView.tsx` |
| **Admissions Hub (Domestic/Abroad)** | **Functional** | MongoDB `UniversityProgram` + live Gemini discovery, Domestic (Kerala/Outside Kerala) & Abroad portal, 3-step narrowing funnel, detail page, `POST /programs/live/refresh`. | `backend/src/modules/matching/*`, `frontend/src/views/AdmissionsHubView.tsx`, `AdmissionsPortalView.tsx`, `AdmissionsView.tsx`, `ProgramDetailView.tsx`, `frontend/src/components/admissions/AdmissionsFunnelSection.tsx` |
| **Application Tracker** | **Functional** | MongoDB `ApplicationTracker` supporting `SCHOLARSHIP` and `ADMISSION` items, snapshots for `LIVE-*` items, and mandatory-document validation on `SUBMITTED` transition. | `backend/src/modules/knowledge-graph/*`, `frontend/src/views/TrackerView.tsx` |
| **LMS & Coaching** | **Functional** | MongoDB `ScholarshipCourse` + `UserCourseProgress`, module completion toggles, and scored mock tests (`mock-submit`). | `backend/src/modules/lms/*`, `frontend/src/views/LearnPracticeView.tsx` |
| **Post-Selection Hub** | **Functional** | 4-stage country-specific roadmap (`Germany`, `UK`, `USA`, `Canada`) linked to `/api/v1/tracker` offers, milestones, and document statuses. *(Supersedes older `/api/v1/concierge/*` backend module.)* | `backend/src/modules/post-selection/*`, `frontend/src/views/ConciergeView.tsx`, `frontend/src/api/post-selection.api.ts` |
| **Counselling: AI & Career Quiz** | **Functional** | Multi-turn MongoDB AI Counselling enriched with user's latest `AssessmentResult` + `CareerQuizResult`; 6-Trait Career Quiz with dynamic scoring and printable HTML/SVG report. | `backend/src/modules/counselling/ai-counselling.service.ts`, `career-quiz.service.ts`, `career-quiz-report.builder.ts`, `frontend/src/views/ConsultationView.tsx` |
| **Counselling: Expert Booking** | **Mostly Functional (1 Mock)** | Expert catalog, promo validation, booking/reschedule/cancel, and saved experts are live in MongoDB. **Mock:** Post-session analytics report preview still uses `buildMockPostSessionReport` from `mockCounselling.ts`. | `backend/src/modules/counselling/counselling.service.ts`, `frontend/src/components/counselling/*`, `frontend/src/data/mockCounselling.ts` |
| **Admin Governance & Ingestion** | **Implemented (Admin-Gated)** | `SourceRegistry`, multi-connector ingestion (`scholarship-api`, `university-api`, `official-portal`), `RawOpportunityStaging` review/promote/bulk-approve, expiry sweep, dead-link verification. | `backend/src/modules/admin/*`, `backend/src/modules/governance/*`, `frontend/src/views/AdminIngestionView.tsx` |
| **AI Question Generation** | **Implemented (Admin/PoC)** | Admin endpoint `POST /api/v1/ai/generate-questions` generates draft questions via Gemini; `GET /api/v1/ai/poc-info`. | `backend/src/modules/ai-generation/*` |

---

## 3. Frontend

### Navigation & Routes (`frontend/src/config/navigation.ts` & `AppShell.tsx`)
State-driven navigation (`NavItemKey` in `frontend/src/types/navigation.ts`) across **6 categories** (**17 routes**):
1. **My Profile:** `dashboard` (`DashboardView`)
2. **Genius Test:** `genius-test` (`GeniusTestView`), `my-reports` (`MyReportsView`)
3. **Discover & Apply (Scholarships):** `career-scholarships` (`ScholarshipsHubView`), `tracker` (`TrackerView`), `ai-counselor` (`AiCounselorView`), `learn-practice` (`LearnPracticeView`)
4. **Admissions:** `admissions` (`AdmissionsHubView`), `admissions-tracker` (`TrackerView`), `admissions-ai-counselor` (`AiCounselorView`), `concierge` (`ConciergeView` -> Post-Selection Hub)
5. **Counselling:** `counselling-ai`, `counselling-expert`, `counselling-career` (all render `ConsultationView` with `initialMode`)
6. **System:** `profile` (`ProfileSettingsView`), `help-support` (`HelpSupportView`), `admin-data-ops` (`AdminIngestionView`, visible when `user?.role === 'ADMIN'`)

### Authentication, Registration & Onboarding Flows
- Managed by `AuthContext.tsx` and `AuthGate` in `App.tsx`:
  - `LoginView.tsx`: Centered single-column login card (identifier + password + `rememberMe`; Google button is a visual placeholder showing a non-configured notice).
  - `RegisterView.tsx`: Full Name, Email, Mobile (`+91`), Password + Confirm Password with live complexity checklist; **no Date of Birth field** (moved to `ProfileSettingsView.tsx`).
  - `OtpVerificationView.tsx`: 6-digit OTP boxes; displays **Dev Verification Preview** + **Auto-fill** button whenever `devOtpPreview` is returned by the backend.
  - `OnboardingView.tsx`: 4 personas (`school_student`, `college_student`, `recent_graduate`, `parent_guardian`) adjusting Section 02 labels/placeholders for `institutionName` and `degreeOrFocus`, plus shared `expectedYear`, `academicPercentage`, `learningGoals`, and `preferredLanguage`.

### Genius Test, Pre-Assessment, Question Types & Reports
- **Pre-Assessment (`PreTestWizard.tsx`):** 5-step stepper (`Introduction`, `Candidate Profile`, `Pre-Assessment`, `Consent & Privacy`, `Instructions`), scroll-reset on every step, saves to `POST /api/v1/pretest/intake` before launching.
- **Test Runner (`GeniusTestView.tsx`):** Calls `GET /api/v1/questions/candidate-session?ageGroup=<7-12|13-plus>&limit=30`, renders `A`/`B`/`C`/`D` option bubbles (`String.fromCharCode(65 + idx)`), deduplicated dimension/category badges, and submits `{ answers, questionIds }` to `POST /api/v1/attempts/:attemptId/submit`.
- **Question Types Supported in Bank:** `multiple_choice`, `drag_drop_order`, `image_choice`, `matrix_pattern`, `memory_sequence`, `audio_listening` (rendered uniformly via `promptText` + `options[]` in `GeniusTestView.tsx`).
- **Results & Reports:** `GeniusTestResultsView.tsx` (empty-state retake card when unhydrated; no default mock fallback) + `MyReportsView.tsx` (tabs for **Genius Tests**, **Career Quizzes**, and **LMS Mock Tests**), opening printable 12-page HTML/SVG reports (`openDiagnosticReportHtml()`, `openCareerQuizReportHtml()`).

### UI Theme & Reusable Components
- Light white/lavender/purple palette (`bg-white`, `bg-violet-50/70`, `text-indigo-950`, `bg-violet-700`).
- Reusable primitives in `frontend/src/components/ui/`: `Badge.tsx`, `Button.tsx`, `Card.tsx`, `Input.tsx`, `Select.tsx`.

---

## 4. Backend

### Middleware & Security (`backend/src/app.ts`)
- `helmet()` security headers, strict `cors()` allowlist (`FRONTEND_URL`, plus localhost:5173 in non-prod), `express.json({ limit: '1mb' })`.
- Tiered rate limiting (`backend/src/middleware/rate-limit.ts`): `generalApiLimiter` on `/api/v1`, `aiRateLimiter` on `/api/v1/ai`, `liveSearchAiRateLimiter` on `/opportunities`, `/admissions`, and `/counselling/ai/chat`, plus `authRateLimiter` / `strictAuthRateLimiter` on `/auth`.
- `optionalAuthMiddleware` extracts `req.authUser` from `Authorization: Bearer <jwt>`; protected routes enforce `requireAuth` (`401 UNAUTHORIZED`), and admin routes enforce `requireAdminRole` (`403 FORBIDDEN`).
- Global 4-arg Express error handler returns `400 INVALID_JSON`, `403 CORS_NOT_ALLOWED`, or `500 INTERNAL_ERROR` without leaking stack traces.

### Database Models (`backend/src/modules/*/*.model.ts`)
- `AuthAccount` (`auth-account.model.ts`)
- `StudentProfile`, `Opportunity`, `UniversityProgram`, `ApplicationTracker`, `RawOpportunityStaging` (`knowledge-graph/*`)
- `SourceRegistry`, `RawScrapeJob` (`governance/*`)
- `Question` (`questions/question.model.ts`), `PreTestIntake` (`pretest/pretest-intake.model.ts`)
- `TestAttempt` (`results/attempt.model.ts`), `AssessmentResult` (`results/result.model.ts`) — linked via `attemptId` (`TestAttempt.candidateId` owns the attempt).
- `ScholarshipCourse`, `UserCourseProgress` (`lms/*`)
- `ExpertCounselor`, `CounsellingBooking`, `SavedExpert`, `AiCounsellingSession`, `CareerQuizResult` (`counselling/counselling.model.ts`)
- `PostSelectionTemplate`, `PostSelectionPlan` (`post-selection/post-selection.model.ts`)
- `ConciergeCase` (`concierge/concierge-case.model.ts` — legacy)

### Key API Route Groups (`backend/src/app.ts`)
- `/api/v1/health`: `GET /`
- `/api/v1/auth`: `POST /register`, `POST /login`, `POST /otp/request`, `POST /otp/verify`, `GET /me`, `POST /onboarding`
- `/api/v1/profiles`: `GET /me`, `PUT /me`
- `/api/v1/tracker`: `GET /`, `POST /`, `PATCH /:trackerId/status`
- `/api/v1/questions`: `GET /candidate-session` (`requireAuth`), `POST /submit-session` (`requireAuth`), `GET /`, `GET /:id`, `POST /`, `PUT /:id`, `PATCH /:id/status` (`requireAdminRole`)
- `/api/v1/attempts`: `PATCH /:attemptId/answers`, `POST /:attemptId/submit` (`requireAuth` + ownership check)
- `/api/v1/results`: `GET /history`, `GET /latest`, `GET /:attemptId` (`requireAuth` + ownership check)
- `/api/v1/pretest`: `GET /intake`, `POST /intake` (`requireAuth`)
- `/api/v1/reports`: `GET /diagnostic`, `GET /diagnostic/download` (`requireAuth`)
- `/api/v1/opportunities`: `GET /match`, `POST /live/refresh` (`requireAuth`), `GET /:id`
- `/api/v1/admissions`: `GET /programs`, `POST /programs/live/refresh` (`requireAuth`), `GET /programs/:id`
- `/api/v1/ai`: `POST /scholarship-chat`, `POST /generate-questions` (`requireAdminRole`), `GET /poc-info`
- `/api/v1/lms`: `GET /courses`, `GET /courses/:courseId`, `POST /courses/:courseId/modules/:moduleId/toggle`, `POST /courses/:courseId/mock-submit` (`requireAuth`)
- `/api/v1/counselling`: `GET /experts`, `GET /experts/:expertId`, `POST /promos/validate`, `GET/POST /bookings`, `PATCH /bookings/:id/reschedule|cancel`, `GET/POST /saved-experts`, `DELETE /saved-experts/:expertId`, `GET /ai/sessions`, `GET /ai/sessions/:sessionId`, `POST /ai/chat`, `GET /career-quiz/questions`, `POST /career-quiz/submit`, `GET /career-quiz/latest`, `GET /career-quiz/history`, `GET /career-quiz/report/download`
- `/api/v1/post-selection`: `GET /countries`, `GET /templates/:country`, `GET/POST /plans`, `GET /plans/:planId`, `PATCH /plans/:planId/milestones/:milestoneId`, `PATCH /plans/:planId/documents/:docId`
- `/api/v1/admin`: staging review, promote/reject, sources, ingestion run, expiry sweep, link verification, bulk approve (`requireAdminRole`)
- `/api/v1/concierge`: legacy case endpoints (`requireAuth`)

### AI Integrations
- `LiveGeminiClient` (`backend/src/modules/ai-generation/gemini.client.ts`): Supports `generateBatch`, `generateGroundedWebJson` (`googleSearch` tool), and standard `generateJson` fallback (used when Free-Tier keys reject Grounding). Controlled via `GEMINI_API_KEY`, `GEMINI_MODEL`, and `DISABLE_LIVE_GEMINI_WEB=true` in tests.

---

## 5. Mobile Application
- **Mobile codebase unavailable in this repository.** There is no Flutter/React Native/iOS/Android directory in `E:\GeniusPie`. A separate Flutter client is integrating against the backend API (documented in `mobile_api_handoff_part1.md` in conversation artifacts).

---

## 6. Recent Development Progress
- **Latest Git Commits (`git log -n 10 --oneline`):**
  - `858a765` `feat: implement JWT utilities and password hashing functions`
  - `1545188` `feat: implement core authentication service with registration and OTP handling`
  - `1ecd4a0` `feat: implement authentication service, onboarding flow, and frontend views`
  - `7c240ea` `feat: implement AI counselling service and assessment modules`
  - `9f835b2` `feat: implement AI counselling, post-selection, and matching modules with schemas and UI views`
  - Working tree (`git status -s`): Clean prior to this handover file, with recent uncommitted/local-session work covering:
    - Assessment & Quiz security/IDOR/`.strict()` Zod fixes (`questions`, `results`, `lms`, `counselling`).
    - 12-page A4 HTML/SVG diagnostic report refactor + Career Quiz HTML/SVG report + N-axis radar chart.
    - Enriching `/api/v1/counselling/ai/chat` with `AssessmentResult` + `CareerQuizResult`.
    - `MyReportsView.tsx` ("Past Tests & Results") + `/results/history` + `/counselling/career-quiz/history`.
    - Seeding 60 approved `genius_test_v1` questions (`seed-questions.ts`), fixing `previewDrafts` dev bug and submit payload strictness in `GeniusTestView.tsx`.
    - Removing `Sparkles` icons & AI buzzwords, centering `LoginView.tsx`, cleaning `onboardingProfileSchema` defaults, and enabling `EXPOSE_DEV_OTP=true` + fixed `'123456'` staging OTP.

---

## 7. Technical Issues, Debt & Security Notes
1. **Temporary Staging OTP & Email/SMS Gap:** `generateSixDigitOtp()` (`backend/src/modules/auth/jwt.util.ts`) currently returns fixed `'123456'` and no email/SMS provider is wired; `EXPOSE_DEV_OTP=true` exposes `devOtpPreview` even in `NODE_ENV=production`. **Must be reverted/wired before real production launch.**
2. **No JWT Refresh Tokens:** Access tokens expire in `24h` (default login), `30d` (`rememberMe: true`), or `7d` (register/OTP); `401` forces re-login.
3. **HTML Print-to-PDF vs. Binary PDF:** Reports return `text/html` using browser `window.print()`. Flutter cannot download a binary `application/pdf` directly from `/reports/diagnostic/download` or `/career-quiz/report/download` without a WebView or server-side PDF renderer.
4. **Dev-Auth Fallbacks in `profile-tracker.routes.ts` & `matching.routes.ts`:** `requireAuthInProduction` allows unauthenticated fallback (`demo-student`) when `NODE_ENV !== 'production'`.
5. **Post-Session Expert Report Mock:** `buildMockPostSessionReport` in `frontend/src/data/mockCounselling.ts` is still used for the Expert Counselling post-session analytics preview in `ConsultationView.tsx`.
6. **Obsolete / Superseded Files:**
   - Frontend legacy views (unused by `AppShell.tsx`): `AdminDataOpsView.tsx`, `ExploreView.tsx`, `ProfileSetupView.tsx`, `ProfileView.tsx`, `WelcomeView.tsx`.
   - Backend legacy modules: `backend/src/modules/concierge/*` (superseded by `post-selection`), `backend/src/modules/questions/seed.ts` (superseded by `seed-questions.ts`).
7. **Legacy Test Suite Drift:** `backend/tests/candidate-session.test.ts` and `result-pipeline.test.ts` have not been updated to send Bearer JWT headers since `requireAuth` was added to `/questions/*`, `/attempts/*`, and `/results/*`, and `candidate-session.test.ts` expects `AI-GEN-20261104-` draft questions.
8. **Build & Type-Check Status:** `shared`, `backend`, and `frontend` `tsc` / `vite build` pass cleanly; targeted test suites (`test:shared`, `test:frontend`, `auth-and-onboarding.test.ts`, `counselling.test.ts`, `pretest.test.ts`, `reports.test.ts`, `validation-error.unit.test.ts`) pass.

---

## 8. Development Roadmap (Recommended Priority Order)
1. **Production Auth Hardening:** Wire a real email/SMS OTP provider (Resend/SendGrid/Twilio), revert `generateSixDigitOtp()` to `crypto.randomInt(100000, 999999)`, disable `EXPOSE_DEV_OTP`, and add JWT refresh token rotation (`/api/v1/auth/refresh`) for web & Flutter.
2. **Replace Remaining Mock & Legacy Artifacts:** Replace `buildMockPostSessionReport` with persisted post-session counselor notes/analytics; remove or archive unused legacy views (`ExploreView`, `ProfileView`, `ProfileSetupView`, `WelcomeView`, `AdminDataOpsView`) and the superseded `concierge` backend module.
3. **Update Legacy Assessment Tests:** Add JWT auth headers to `backend/tests/candidate-session.test.ts` and `result-pipeline.test.ts` so `npm test` passes end-to-end.
4. **Optional Binary PDF Export for Flutter:** Add a lightweight server-side PDF option or confirm Flutter WebView print handling for the 12-page Diagnostic and Career Quiz reports.
5. **Bundle Code-Splitting:** Split the 644 kB frontend Vite chunk (`dist/assets/index-*.js`) using dynamic `import()` for heavy views.

---

## 9. Project Execution

### Installation & Build
```bash
npm install
npm run build --workspace=shared
npm run build --workspace=backend
npm run build --workspace=frontend
```

### Run Commands
```bash
npm run dev:all        # Starts backend (port 5000) + frontend (Vite port 5173)
npm run dev:backend    # Backend only
npm run dev:frontend   # Frontend only
```

### Required & Optional Environment Variables (Names Only)
- **Backend (`backend/.env`):**
  - Required: `MONGODB_URI`, `JWT_SECRET` (required in production, min 16 chars)
  - Server/CORS: `NODE_ENV`, `PORT` (default `5000`), `FRONTEND_URL`, `EXPOSE_DEV_OTP` (`true` for staging OTP preview)
  - AI & Connectors: `GEMINI_API_KEY`, `GEMINI_MODEL`, `DISABLE_LIVE_GEMINI_WEB`, `ENABLE_INGESTION_SCHEDULER`, `SCHOLARSHIP_API_KEY`, `API_NINJAS_KEY`
- **Frontend (`frontend/.env`):**
  - `VITE_API_URL` (defaults to `http://localhost:5000/api/v1`)

### Database Setup & Safe Seeding
- Connects to MongoDB Atlas via `MONGODB_URI` (`backend/src/config/database.ts`).
- **Question Bank Seed (Idempotent):** `npm run seed:questions` (or `npx --workspace=backend tsx src/scripts/seed-questions.ts`).
- **Caution (`GEMINI.md`):** Do **not** run `seed:opportunities` automatically against live Atlas during test runs.

### Testing Commands
```bash
npm run test:shared
npm run test:frontend
npx --workspace=backend tsx tests/auth-and-onboarding.test.ts
npx --workspace=backend tsx tests/counselling.test.ts
npx --workspace=backend tsx tests/pretest.test.ts
npx --workspace=backend tsx tests/reports.test.ts
npx --workspace=backend tsx tests/validation-error.unit.test.ts
```

---

## 10. Final Status Summary

- **Fully Implemented & Verified:**
  - Auth, JWT, Onboarding (`onboardingProfileSchema` cleaned of defaults), `GET /auth/me`
  - 5-Step Pre-Test Intake, 60-Question Bank (`13-plus` & `7-12`), Deterministic Genius Test Scoring & IDOR Protection
  - 12-Page A4 HTML/SVG Diagnostic Report, Career Quiz HTML/SVG Report, Past Tests & Results (`MyReportsView`)
  - Counselling Hub (AI Counselling with real score context, 6-Trait Career Quiz, Expert Catalog/Bookings/Saved Experts)
  - Strict Zod `400 VALIDATION_ERROR` formatting across auth, assessment, LMS, counselling, tracker, and admissions
- **Implemented (Code & Builds Verified; Depends on External Keys / Admin Data at Runtime):**
  - Live Gemini Search Grounding for Scholarships & Admissions (`GEMINI_API_KEY`)
  - Admin Governance, Ingestion Connectors & Staging Review (`AdminIngestionView`)
  - LMS & Coaching (`LearnPracticeView`), Post-Selection Hub (`ConciergeView`), Application Tracker (`TrackerView`)
- **Mock / Demo Implementation:**
  - Expert Counselling Post-Session Analytics Preview (`buildMockPostSessionReport` in `mockCounselling.ts`)
  - Staging OTP (`'123456'` + `EXPOSE_DEV_OTP=true`) and Google Sign-In placeholder button (`LoginView.tsx` / `RegisterView.tsx`)
  - Legacy `mockTestResults.ts` (used only by unit test `journey.test.ts`)
- **Planned / Not Implemented:**
  - Real Email/SMS OTP delivery provider (SMTP/Resend/Twilio)
  - JWT Refresh Token endpoint & rotation (`/api/v1/auth/refresh`)
  - Server-side binary `.pdf` generation (if needed for mobile)
  - Mobile application codebase (unavailable in this repo)
