# GeniusPie — Phase 1, Step 1: Assessment Architecture Audit

> **Audit Type:** Read-Only Technical Audit (`E:\GeniusPie`)  
> **Date:** 2027-01-01  
> **Governance Checked:** `GEMINI.md`, `ARCHITECTURE.md`, `docs/planning/geniuspie-assessment-and-report-flow.md`  
> **Note:** All findings below distinguish **verified codebase/seed facts** from **planning proposals** and **assumptions**. No source files, schemas, or database records were modified.

---

## 1. Question Data Architecture

### Existing Question Schema (`question.model.ts` & `shared/src/schemas/question.schema.ts`)
| Field | Type | Required | Constraints / Notes |
| :--- | :--- | :--- | :--- |
| `_id` / `id` | `ObjectId` / `string` | Auto | Transformed to `id` in `toJSON()` |
| `questionCode` | `string` | **Yes** | Unique, uppercase, trimmed, `^[A-Za-z0-9_-]+$` (2–64 chars) |
| `title` | `string` | **Yes** | Trimmed, 2–200 chars |
| `instructions` | `string` | **Yes** | Trimmed, min 1 char |
| `assessmentType` | `string` | **Yes** | Indexed, 2–100 chars (active bank uses `'genius_test_v1'`) |
| `category` | `string` | **Yes** | Indexed, 2–100 chars |
| `dimension` | `string` | **Yes** | Indexed, 2–100 chars |
| `supportedAgeGroups` | `SupportedAgeGroup[]` | **Yes** | Min 1 item: `{ minAge: int >= 0, maxAge: int >= minAge, label?: string }` |
| `difficulty` | `QuestionDifficulty` | **Yes** | Enum: `'easy' \| 'medium' \| 'hard'` |
| `interactionType` | `QuestionInteractionType` | **Yes** | 12-value enum (see below) |
| `questionType` | `QuestionType` | Optional | 6-value enum (see below); indexed |
| `questionContent` | `Record<string, unknown>` | **Yes** | `Schema.Types.Mixed`, non-empty object |
| `expectedResponse` | `unknown` | Optional | `Schema.Types.Mixed` (stores `correctOptionId` + `explanation`) |
| `scoringReference` | `string` | Optional | Max 100 chars |
| `status` | `QuestionStatus` | Default `'draft'` | `'draft' \| 'under_review' \| 'approved' \| 'archived'` |
| `version` | `number` | Default `1` | Integer `>= 1` |
| `reviewNotes` | `string` | Optional | Max 1000 chars |
| `createdAt` / `updatedAt` | `Date` | Auto | Mongoose timestamps |

### Supported Types, Domains, Age Groups & Workflow
- **Assessment Types:** Schema allows arbitrary strings; active blueprint & pretest flow use `'genius_test_v1'`.
- **Question Types (`QUESTION_TYPES` in `shared/src/constants/question.ts`):** `multiple_choice`, `image_choice`, `matrix_pattern`, `drag_drop_order`, `memory_sequence`, `audio_listening`.
- **Interaction Types (`QUESTION_INTERACTION_TYPES`):** Adds 6 unimplemented/legacy types (`image_selection`, `audio_response`, `text_response`, `sequence_recall`, `tracing`, `interactive_activity`) not mapped in `QUESTION_TYPES` or `AGE_GROUP_BLUEPRINTS`.
- **Cognitive Domains (`AGE_GROUP_BLUEPRINTS` & `getDimensionVariants`):** `logical_deduction`, `visual_spatial`, `quantitative_reasoning`, `working_memory`, `verbal_auditory`.
- **Age Groups (`ASSESSMENT_AGE_GROUPS`):** `'7-12'` (`themeVariant: 'junior'`, `targetCount: 40`) and `'13-plus'` (`themeVariant: 'standard'`, `targetCount: 100`).
- **Approval Workflow:** `draft` → `under_review` → `approved` → `archived` (`PATCH /api/v1/questions/:id/status`, admin-gated). Candidate sessions only serve `status === 'approved'` (unless `previewDrafts=true` in non-production).
- **Options, Correct Answers & Media:**
  - All active questions share a single generic `questionContent: { promptText, options: [{ id, text }] }` shape and `expectedResponse: { correctOptionId, explanation }`.
  - **No dedicated content schemas** exist per question type, and **`toCandidateQuestionDTO` (`question.service.ts:390-425`) strips everything except `promptText` and `options`**—meaning `stimulusSvg`, `imageUrl`, `audioUrl`, grids, or drag/drawing payloads are never delivered to candidates today.
- **Versioning:** `version: number` exists on `Question`, but `updateQuestion` does not auto-increment it, and `TestAttempt` stores `questionIds` only (no pinned question version or content snapshot).

### Representative Question JSON Examples (Verified in Seed Files)
1. **`multiple_choice` (`IQ-BANK-001`):** `{ questionContent: { promptText: "All Robotics Club members...", options: [{ id: "opt_a", text: "..." }, ...] }, expectedResponse: { correctOptionId: "opt_b", explanation: "..." } }`
2. **`drag_drop_order` (`IQ-BANK-003` / `GP-BANK-025`):** Uses `{ promptText: "... What is the order from first to last?", options: [{ id: "opt_a", text: "Art, Math, Science, History" }, ...] }` (stored and answered as a 4-option MCQ, not a draggable array).
3. **`image_choice` (`GP-BANK-033`):** Uses text-only `{ promptText: "On a grid starting at (0,0)...", options: [{ id: "opt_a", text: "(2, 4)" }, ...] }` (no `imageUrl` or SVG sent to candidate).
4. **`matrix_pattern` (`GP-BANK-035`):** Uses text-only `{ promptText: "Sequence of tiles: [Triangle - Solid]...", options: [...] }`.
5. **`memory_sequence` (`GP-BANK-049`):** Uses text-only `{ promptText: "Read the digit sequence: 4 - 9 - 2 - 7 - 5. What is this exact sequence in REVERSE order?", options: [...] }` (sequence stays visible on screen).
6. **`audio_listening` (`GP-BANK-057`):** Uses text-only `{ promptText: "Prompt: \"First place the blue folder...\"", options: [...] }` (no `audioUrl` or TTS playback).

---

## 2. Question Bank Analysis (Seed Files vs. Live DB)

### Seed-File Distribution (`seed-iq-questions.ts` + `seed-questions.ts`, verified)
- **Total Active Seed Questions:** `60` (`24` `IQ-BANK-*` + `36` `GP-BANK-*`), `0` duplicate `questionCode`s. *(Legacy `backend/src/modules/questions/seed.ts` has separate `[DEMO]` items not used by `seed-questions.ts`.)*
- **By Age Group:** `Junior (7–12)`: **44** eligible | `Standard (13+)`: **60** eligible.
- **By Cognitive Domain:** `logical_deduction`: 14, `visual_spatial`: 15, `quantitative_reasoning`: 14, `working_memory`: 14, `verbal_auditory`: 3.
- **By Question Type:** `multiple_choice`: 24, `matrix_pattern`: 10, `image_choice`: 9, `memory_sequence`: 9, `drag_drop_order`: 7, `audio_listening`: 1.
- **By Difficulty:** `easy`: 27, `medium`: 25, `hard`: 8.
- **Live MongoDB Atlas:** Verified in prior session (`seed-questions.ts` output): `60` approved `genius_test_v1` questions present, returning `30` questions for `13-plus` and `30` for `7-12` when `limit=30` is passed.
- **Type-vs-Content Mismatches:** All `drag_drop_order`, `image_choice`, `matrix_pattern`, `memory_sequence`, and `audio_listening` items are actually authored as 4-option text MCQs because `CandidateQuestionDTO` only supports `{ promptText, options }`.
- **Blueprint Sufficiency:** Sufficient for `limit=30` sessions, but **insufficient for `AGE_GROUP_BLUEPRINTS['13-plus'].targetCount` (`100`)** (only 60 total) and short on `verbal_auditory` (3 vs. 8 target) and `drag_drop_order` (6 vs. 10 target) in `7-12`, forcing backfill.

---

## 3. Assessment Session Lifecycle

```mermaid
flowchart LR
    PT["1. Pre-Test Intake<br/>POST /api/v1/pretest/intake"] --> CS["2. Candidate Session<br/>GET /api/v1/questions/candidate-session"]
    CS --> AT["3. TestAttempt Created<br/>status: in_progress, questionIds[]"]
    AT --> AS["4. Auto-Save (Unused in Web UI)<br/>PATCH /api/v1/attempts/:id/answers"]
    AT --> SB["5. Submit Attempt<br/>POST /api/v1/attempts/:id/submit"]
    AS --> SB
    SB --> SC["6. Deterministic Scoring<br/>AssessmentResult upserted"]
    SC --> SP["7. Link StudentProfile.attemptId"]
    SP --> RP["8. 12-Page HTML/SVG Report<br/>GET /api/v1/reports/diagnostic/download"]
```

- **Attempt ID Generation:** `att_${Date.now()}_${Math.random().toString(36).substring(2, 9)}` (`result.service.ts:96`).
- **Question Selection:** Iterates `AGE_GROUP_BLUEPRINTS[ageGroup].slots`, queries `status: 'approved'` + age overlap + dimension variants + questionTypes, shuffles via Fisher-Yates (`shuffleArray`), takes up to slot quota, and backfills shortfalls from other eligible questions (`question.service.ts:560-660`).
- **Persistence & Order:** Assigned `questionIds` are saved in order on `TestAttempt.questionIds`; **no resume endpoint exists** (`GET /candidate-session` always creates a new `TestAttempt`).
- **Ownership:** `TestAttempt.candidateId` is set from `req.authUser.userId`; `saveAttemptAnswers`, `submitAndGenerateResult`, and `getAssessmentResultByAttemptId` verify `attempt.candidateId === userId` (`404` on mismatch).
- **Incomplete Attempts, Timing & Duplicate Submissions:** No expiration TTL or server-side timer enforcement exists; `in_progress` attempts remain indefinitely. Duplicate `PATCH /answers` throws `AttemptAlreadySubmittedError` (`400`), and duplicate `POST /submit` returns the existing `AssessmentResult` idempotently.
- **Mid-Attempt Mutation Risk:** `Question` documents are queried live at submission time; edits to `Question.expectedResponse` or `dimension` during an active attempt change scoring retroactively.

---

## 4. Answer and Response Architecture
- **Supported Today:** **Single-choice (`selectedOptionId: string`) only** across all 6 question types (`attemptAnswerItemSchema` in `shared/src/schemas/result.schema.ts`).
- **Not Supported:** Multi-select arrays, ordered sequence arrays, drag-and-drop coordinates/mappings, matching pairs, hidden-stimulus memory recall, numeric inputs, free-text responses, audio uploads, canvas/tracing paths, or interactive grid state.
- **Auto-Save (`PATCH /api/v1/attempts/:attemptId/answers`):**
  - Request: `{ "answers": [{ "questionId": "...", "selectedOptionId": "opt_a", "timeSpentMs": 4200 }] }` (`.strict()`)
  - Response (`200`): `{ "success": true, "data": { "attemptId": "att_...", "answersSaved": 1, "status": "in_progress", "answers": [...] }, "error": null }`
- **Submit (`POST /api/v1/attempts/:attemptId/submit`):**
  - Request: `{ "answers": { "<questionId>": "opt_a" }, "questionIds": ["..."] }` (`.strict()`; also accepts `AttemptAnswerItem[]`)
  - Response (`200`): `{ "success": true, "data": AssessmentResultDTO, "error": null }`

---

## 5. Assessment Security and Integrity

| Check | Classification | Evidence |
| :--- | :--- | :--- |
| Answer key & explanation stripping | **Correctly Implemented** | `toCandidateQuestionDTO` (`question.service.ts:390`) strips `expectedResponse`, `scoringReference`, `reviewNotes`, explanations. |
| Auth & Cross-user IDOR protection | **Correctly Implemented** | `requireAuth` on `/candidate-session`, `/submit-session`, `/attempts/*`, `/results/*`; ownership checked via `attempt.candidateId === userId` (`result.service.ts`). |
| Submitted attempt immutability & idempotency | **Correctly Implemented** | `saveAttemptAnswers` rejects `status === 'submitted'` (`400`); `submitAndGenerateResult` returns existing `AssessmentResult` if already submitted. |
| Draft & QA mode production guard | **Correctly Implemented** | `previewDrafts` and `isQaReviewMode` throw `DraftAccessForbiddenError` when `NODE_ENV === 'production'`; `result.controller.ts` hardcodes `isQaReviewMode: false`. |
| **Unassigned `questionIds` / `answers` injection** | **Confirmed Issue** | `submitAndGenerateResult` (`result.service.ts:256-286`) **merges** client-supplied `options.answers` and `options.questionIds` into `questionIdSet` instead of restricting scoring to `attempt.questionIds`. `saveAttemptAnswers` (`result.service.ts:129-160`) also does not check `attempt.questionIds.includes(ans.questionId)`. |
| **Invalid `selectedOptionId` acceptance** | **Potential Risk** | Neither `saveAttemptAnswers` nor `submitAndGenerateResult` validates that `selectedOptionId` exists in the question's `questionContent.options`. |
| **Live `Question` mutation during attempt** | **Potential Risk** | No `questionVersion` or answer-key snapshot is stored on `TestAttempt`. |

---

## 6. Scoring Engine (`backend/src/modules/results/result.service.ts`)
- **Individual Scoring:** Binary case-insensitive string equality (`selectedOptionId.toLowerCase() === correctOptionId.toLowerCase()`). Unanswered (`null`/empty) counts toward `totalQuestions` and `unansweredCount` (effectively 0 points).
- **Partial Scoring / Weights / Difficulty / Question-Type Strategies:** None implemented; every item has equal weight `1`.
- **Actual Formulas:**
  - `overallPercentage = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0` (clamped `0..100`)
  - `dimension.percentage = stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0`
  - `getProficiencyTier(pct)`: `>= 90` → `'Exceptional'`, `>= 75` → `'Advanced'`, `>= 50` → `'Proficient'`, `< 50` → `'Developing'` (`shared/src/schemas/result.schema.ts:22-27`).
- **Persistence & Reproducibility:** Saved in `AssessmentResult` (`result.model.ts`). No `scoringVersion` field exists; historical results are preserved as snapshots, though re-scoring would depend on current `Question` documents.
- **Clinical / IQ Framing Compliance:** Fully compliant with `GEMINI.md` — non-clinical raw/percentage proficiency tiers only; no fabricated IQ scores or normed percentiles.

---

## 7. Frontend Assessment Implementation
- **Runner (`GeniusTestView.tsx`):** Monolithic component (`~997` lines) managing `intro` → `pretest` (`PreTestWizard`) → `assessment` → `completed` (`GeniusTestResultsView`).
- **Rendering:** Single hardcoded MCQ renderer (`currentQuestion.questionContent.options.map(...)`) with `A`/`B`/`C`/`D` circles (`String.fromCharCode(65 + idx)`). No type-specific renderers for drag-drop, images, matrices, timed memory flash, or audio.
- **State, Persistence & Recovery:** `answers` are stored **only in React `useState`**; `PATCH /api/v1/attempts/:attemptId/answers` (`saveAttemptAnswers`) is **never called** by the frontend. Refreshing the browser discards answers and starts a new attempt.
- **Timer:** **Not implemented** (no countdown UI, no `timeSpentMs` tracking).
- **Result Hydration:** `GeniusTestResultsView.tsx` renders from `persistedResult` (or fetches `/results/latest`), with an empty/retake state when unhydrated. `MyReportsView.tsx` displays `/results/history` + `/counselling/career-quiz/history` + LMS best mock scores.
- **Reusable Components for Dynamic Rendering:** `PreTestWizard.tsx`, `GeniusTestResultsView.tsx`, `MyReportsView.tsx`, and `components/ui/*` (`Card`, `Badge`, `Button`) can be reused directly; the question-card body inside `GeniusTestView.tsx` should be extracted into a `<QuestionRenderer />` registry.

---

## 8. Flutter API Compatibility
- **Assessment Endpoints Inventory:**
  - `GET /api/v1/pretest/intake` & `POST /api/v1/pretest/intake` (`requireAuth`)
  - `GET /api/v1/questions/candidate-session?ageGroup=7-12|13-plus&limit=30` (`requireAuth`)
  - `POST /api/v1/questions/submit-session` (`requireAuth`)
  - `PATCH /api/v1/attempts/:attemptId/answers` (`requireAuth` + ownership)
  - `POST /api/v1/attempts/:attemptId/submit` (`requireAuth` + ownership)
  - `GET /api/v1/results/history`, `GET /api/v1/results/latest`, `GET /api/v1/results/:attemptId` (`requireAuth` + ownership)
  - `GET /api/v1/reports/diagnostic`, `GET /api/v1/reports/diagnostic/download` (`requireAuth`, HTML)
- **Dynamic Rendering & Breaking-Change Guardrails:**
  - Flutter currently relies on `{ success, data, error }` and `CandidateQuestionDTO` (`promptText`, `options: [{ id, text }]`).
  - **Backward-compatibility rule:** Extending `questionContent` (e.g., adding optional `mediaUrl`, `stimulusSvg`, `grid`, `sequenceConfig`, `payload`) and introducing polymorphic `answerPayload` in `AttemptAnswerItem` must keep `promptText`, `options`, and `selectedOptionId` working for existing clients, or gate new question types behind a capability/version query param (e.g., `supportedTypes` or `apiVersion`) so older Flutter builds never crash on unknown render payloads.

---

## 9. Assessment Tests (`backend/tests/`)
- **Active & Passing (Verified in Recent Sessions):** `pretest.test.ts` (6 tests), `reports.test.ts` (4 tests), `counselling.test.ts` (includes Test 11 IDOR `404` on `/attempts/:id/answers` & `/results/:id`, Test 13 `/results/history` `401` & isolation), `validation-error.unit.test.ts` (includes `401` on all `/questions/*`, `/attempts/*`, `/results/*` routes and `.strict()` schema checks).
- **Outdated / Broken Tests:** `candidate-session.test.ts` and `result-pipeline.test.ts` do **not** send Bearer JWT headers (failing with `401` since `requireAuth` was added), and `candidate-session.test.ts` fails looking for legacy `AI-GEN-20261104-` draft questions.
- **Missing Coverage:** Unassigned `questionId` injection test on `PATCH /answers` & `POST /submit`, invalid `selectedOptionId` validation test, timer/expiration enforcement, and polymorphic answer-type scoring tests.

---

## 10. Findings & Recommendations

### Critical Issues
1. **Unassigned Question Injection on Submit & Save**
   - **Location:** `backend/src/modules/results/result.service.ts` (`submitAndGenerateResult` lines 254–286; `saveAttemptAnswers` lines 129–160)
   - **Evidence:** Client-supplied `options.questionIds` and `options.answers` keys are merged into `questionIdSet` even when `attempt` exists with a fixed `attempt.questionIds` list.
   - **Impact:** A malicious client can submit/score arbitrary approved questions from MongoDB instead of their assigned session items.
   - **Recommendation:** When `attempt` exists, reject or ignore any `questionId` not present in `attempt.questionIds`, and reject client `questionIds` overrides.
   - **Flutter Impact:** None for normal clients (they already submit assigned IDs).
   - **Priority:** **P0**

### Functional Limitations
2. **All Question Types Restricted to Text MCQ & `toCandidateQuestionDTO` Strips Media**
   - **Location:** `shared/src/schemas/question.schema.ts` (`candidateQuestionContentSchema`), `backend/src/modules/questions/question.service.ts` (`toCandidateQuestionDTO`), `frontend/src/views/GeniusTestView.tsx`
   - **Evidence:** `toCandidateQuestionDTO` drops all `questionContent` fields except `promptText` and `options`; `attemptAnswerItemSchema` only accepts `selectedOptionId: string`.
   - **Impact:** True interactive drag-drop, memory flash, audio playback, visual SVG/image stimuli, and numeric/text items cannot function.
   - **Recommendation:** Introduce per-type `questionContent` schemas + polymorphic `response` union while keeping `selectedOptionId` backward-compatible.
   - **Flutter Impact:** Requires versioned opt-in (`supportedTypes` query param) so older Flutter clients only receive MCQ-compatible items until updated.
   - **Priority:** **P1**

3. **No Frontend Auto-Save, Session Resume, or Timer Enforcement**
   - **Location:** `frontend/src/views/GeniusTestView.tsx`, `backend/src/modules/results/attempt.model.ts`
   - **Evidence:** `PATCH /api/v1/attempts/:id/answers` is never called by `GeniusTestView.tsx`; no `GET /api/v1/attempts/active` or `expiresAt` exists.
   - **Impact:** Browser refresh loses all progress; `timeSpentMs` is always unset.
   - **Recommendation:** Wire debounced `saveAttemptAnswers` on option select, add `GET /api/v1/attempts/:attemptId` (or `/active`) for resume, and add optional `expiresAt` tracking.
   - **Flutter Impact:** Additive endpoints only (zero breaking changes).
   - **Priority:** **P1**

### Architectural Limitations & Technical Debt
4. **Blueprint Target Count vs. Seeded Bank (`100` vs `60`) & Frontend Hardcoded `limit: 30`** (`question.schema.ts`, `GeniusTestView.tsx:96`) — **Priority: P2**
5. **Outdated `candidate-session.test.ts` & `result-pipeline.test.ts` Missing JWT Auth** (`backend/tests/`) — **Priority: P1**
6. **Question Versioning Not Enforced on Update / Attempt Snapshot** (`question.service.ts`, `attempt.model.ts`) — **Priority: P2**
7. **Legacy `backend/src/modules/questions/seed.ts` & `mockTestResults.ts`** — Keep `mockTestResults.ts` for `journey.test.ts` or migrate test fixtures; deprecate old demo seed — **Priority: P3**

### Correctly Implemented Functionality to Preserve
- `toCandidateQuestionDTO` sanitization (strips `expectedResponse`, `scoringReference`, `reviewNotes`).
- `requireAuth` + JWT `userId` binding + IDOR `404` checks across `/questions/*`, `/attempts/*`, `/results/*`, `/pretest/*`, `/reports/*`.
- Deterministic non-clinical `getProficiencyTier()` scoring and 12-page A4 HTML/SVG report generation.
- `.strict()` Zod schemas + `formatZodError()` `error.details` envelope.
