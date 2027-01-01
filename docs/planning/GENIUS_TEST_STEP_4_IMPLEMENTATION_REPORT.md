# GeniusPie — Phase 1, Step 4 Implementation Report: Assessment Auto-Save, Resume and Timing

**Date:** 2027-01-01  
**Scope:** Phase 1, Step 4 (`shared`, `backend`, `frontend` `GeniusTestView` continuity integration, tests, and API contract)  
**Companion Contract:** [GENIUS_TEST_QUESTION_API_CONTRACT.md](file:///E:/GeniusPie/docs/planning/GENIUS_TEST_QUESTION_API_CONTRACT.md)

---

## 1. Preliminary Integrity Verification Findings

Audited the 5 Step 3 / Step 2 integrity areas before implementing Step 4:

| # | Area | Status | Finding & Minimal Fix Applied |
| :--- | :--- | :--- | :--- |
| 1 | Concurrent `PATCH /answers` overwriting responses | **Confirmed Issue** | `saveAttemptAnswers` read `attempt.answers` and replaced the entire array without version checking, so concurrent saves for Q1 and Q2 could overwrite each other. Fixed with `saveRevision` optimistic concurrency retry loop (up to 5 retries) + per-question `clientSequence` stale-write guard. |
| 2 | Submission recovery using new client responses | **Confirmed Issue** | When `TestAttempt.status === 'submitted'` and `AssessmentResult` was missing, `submitAndGenerateResult` merged incoming `options.answers` onto `attempt.answers`. Fixed by setting `isRecoveryFromSubmittedAttempt` so recovery scores strictly from committed `attempt.questionIds` and `attempt.answers`. |
| 3 | Typed validation missing on update / approval | **Confirmed Issue** | `validateTypedQuestionPayload` ran in `createQuestion` but not in `updateQuestion` or `updateQuestionStatus(..., 'approved')`. Added `validateTypedQuestionPayload` checks to both. |
| 4 | Capability filtering yielding 0 eligible questions | **Confirmed Issue** | When capability/type filtering returned 0 items, `getCandidateSessionQuestions` still created a `TestAttempt` with `questionIds: []`. Added `InsufficientQuestionsError` (`422 INSUFFICIENT_ELIGIBLE_QUESTIONS`) before creating any attempt. |
| 5 | Malformed typed answers via `Schema.Types.Mixed` | **Confirmed Issue** | `attemptAnswerItemMongooseSchema.answerPayload` had no Mongoose validator, and `submitAndGenerateResult` dropped `answerPayload` in `finalAnswers`. Added `typedAnswerPayloadSchema.safeParse` validator on Mongoose `answerPayload` and preserved `answerPayload` on final lock. |

---

## 2. Files Modified / Created

| Package | File | Summary |
| :--- | :--- | :--- |
| `shared` | [question.schema.ts](file:///E:/GeniusPie/shared/src/schemas/question.schema.ts) | Added `startNew`, `clientRequestId`, `timeLimitMs` to `candidateSessionQuerySchema`. |
| `shared` | [result.schema.ts](file:///E:/GeniusPie/shared/src/schemas/result.schema.ts) | Added `'expired'` status, `attemptTimingConfigSchema`, `attemptTimingStateSchema`, `saveRevision`, `lastVisitedQuestionId`, `lastVisitedQuestionIndex`, `clientSequence`, `timeSpentMs` max bound (`86400000`), `ResumeAttemptDTO`, and `SaveAttemptAnswersResponseDTO`. |
| `backend` | [attempt.model.ts](file:///E:/GeniusPie/backend/src/modules/results/attempt.model.ts) | Added lifecycle/timing/resume fields, sparse `{ candidateId, clientRequestId }` index, and Mongoose `typedAnswerPayloadSchema` validator on `answerPayload`. |
| `backend` | [question.service.ts](file:///E:/GeniusPie/backend/src/modules/questions/question.service.ts) | Added `validateTypedQuestionPayload` to `updateQuestion` & `updateQuestionStatus`, `InsufficientQuestionsError`, `clientRequestId` deduplication, and active-attempt resume in `getCandidateSessionQuestions`. |
| `backend` | [question.controller.ts](file:///E:/GeniusPie/backend/src/modules/questions/question.controller.ts) | Mapped `InsufficientQuestionsError` (`422`) and returned `resumed`, `answers`, `lastVisitedQuestionIndex`, `saveRevision`, and `timing` on `candidate-session`. |
| `backend` | [result.service.ts](file:///E:/GeniusPie/backend/src/modules/results/result.service.ts) | Implemented `buildAttemptTimingState`, `expireAttemptIfPastDeadline`, `getActiveAttemptForUser`, `getAttemptByIdForUser`, optimistic concurrency `saveAttemptAnswers`, and recovery/expiration hardening in `submitAndGenerateResult`. |
| `backend` | [result.controller.ts](file:///E:/GeniusPie/backend/src/modules/results/result.controller.ts) | Added `getActiveAttemptHandler`, `getAttemptByIdHandler`, and `409 ATTEMPT_EXPIRED` error mapping. |
| `backend` | [result.routes.ts](file:///E:/GeniusPie/backend/src/modules/results/result.routes.ts) | Registered `GET /api/v1/attempts/active` and `GET /api/v1/attempts/:attemptId` under `requireAuth`. |
| `frontend` | [unified-os.api.ts](file:///E:/GeniusPie/frontend/src/api/unified-os.api.ts) | Added `fetchActiveAttempt`, `fetchAttemptById`, `saveAttemptAnswersApi`, and updated `startCandidateSession` / `submitAttemptApi`. |
| `frontend` | [GeniusTestView.tsx](file:///E:/GeniusPie/frontend/src/views/GeniusTestView.tsx) | Integrated active attempt resume banner, debounced auto-save with retry/offline/error states, scoped `localStorage` draft recovery, server-synced countdown timer, and visibility-aware per-question `timeSpentMs` tracking. |
| `backend` | [attempt-continuity.test.ts](file:///E:/GeniusPie/backend/tests/attempt-continuity.test.ts) | Added integration tests covering all 19 continuity, concurrency, timing, and Task 1 regression scenarios. |
| `docs` | [GENIUS_TEST_QUESTION_API_CONTRACT.md](file:///E:/GeniusPie/docs/planning/GENIUS_TEST_QUESTION_API_CONTRACT.md) | Documented Step 4 resume, incremental save, concurrency, and timing contracts. |

---

## 3. Updated Assessment Lifecycle

`TestAttempt.status` supports `'in_progress' | 'submitted' | 'expired'`:
- **Start / Idempotency:** `GET /api/v1/questions/candidate-session` returns an existing active `in_progress` compatible attempt unless `startNew=true` is explicitly requested, and honors `clientRequestId` to deduplicate network retries.
- **In-Progress & Save:** Answers and `lastVisitedQuestionIndex` / `lastVisitedQuestionId` are saved incrementally via `PATCH /api/v1/attempts/:attemptId/answers`. Refreshing or logging out never abandons an `in_progress` attempt.
- **Submission & Recovery:** `POST /api/v1/attempts/:attemptId/submit` atomically locks `in_progress -> submitted`, preserves `answerPayload` + `timeSpentMs`, and recovers idempotently from committed `attempt.answers` if `AssessmentResult` creation failed mid-flight.
- **Expiration:** Timed attempts past `expiresAt` (+ grace window) transition atomically to `'expired'` and reject further saves/submits with `409 ATTEMPT_EXPIRED`.

---

## 4. Resume API Contracts

- **`GET /api/v1/attempts/active`** (`requireAuth`): Returns `{ activeAttempt: ResumeAttemptDTO | null }`. Automatically expires and skips any timed attempt past deadline.
- **`GET /api/v1/attempts/:attemptId`** (`requireAuth`, owner-only): Restores `attemptId`, `assessmentType`, `ageGroup`, `themeVariant`, `status`, `questionContractVersion`, `questions` (in exact original `attempt.questionIds` order, sanitized), `answers`, `progress`, `lastVisitedQuestionId`, `lastVisitedQuestionIndex`, `saveRevision`, and `timing`.

---

## 5. Auto-Save Implementation

- **Debouncing & Flushing:** `GeniusTestView.tsx` debounces option selections (`400ms`) and flushes navigation/answer updates (`250ms`), cancelling pending timers and submitting structured `answers` (with `timeSpentMs`) atomically on `POST /submit`.
- **UI Indicators:** Displays `Saving...`, `Progress saved`, `Offline — changes pending`, and `Unable to save — retry` (clickable).
- **Scoped Recovery Cache:** Stores minimal draft state (`answers`, `timeSpentMsByQuestion`, `lastVisitedIndex`, `updatedAt`) under `geniuspie_attempt_draft:<userId>:<attemptId>` in `localStorage` and clears it on submission.

---

## 6. Concurrency and Retry Protections

- **Optimistic Concurrency:** `saveAttemptAnswers` increments `saveRevision` atomically (`findOneAndUpdate` matching `{ attemptId, status: 'in_progress', saveRevision }`) with up to 5 retries so concurrent saves for different questions merge cleanly without lost updates.
- **Stale Request Guard:** `clientSequence` prevents out-of-order requests for the same question from overwriting newer responses, and no-op duplicate requests return `answersChanged: 0` without writing to MongoDB.
- **Frontend Retry:** Exponential backoff (up to 2 retries) on transient failures plus automatic flush on `window` `online` event.

---

## 7. Timing Architecture

- **Untimed Default:** Existing assessments remain `untimed` (`expiresAt: null`, `remainingMs: null`) unless `timeLimitMs` is explicitly configured.
- **Server-Authoritative Timed Mode:** `startedAt` and `expiresAt` are persisted on the server; `remainingMs` is computed from `expiresAt - serverNow`. Refresh/logout/restart cannot reset the clock. `allowPause` is `false`; the clock continues during disconnects.
- **Boundary Grace:** `5000ms` grace on `PATCH /answers` and `15000ms` grace on `POST /submit` for in-flight requests near `expiresAt`.
- **Per-Question `timeSpentMs`:** Accumulated client-side using `performance.now()` while `testStage === 'assessment'`, pausing on `document.hidden` and window `blur`, validated server-side as integer `0..86400000` (not used in scoring).

---

## 8. React Integration Details

- Removed eager `startCandidateSession()` on intro mount so opening Genius Test no longer creates unused `TestAttempt` documents.
- Added `fetchActiveAttempt()` discovery on intro mount, presenting a **Resume Assessment** banner and **Start New Assessment** option without rerunning `PreTestWizard` on resume.

---

## 9. Flutter Compatibility Assessment

- Existing `v1` clients remain 100% compatible (`questionContractVersion` defaults to `'v1'`, `selectedOptionId` continues working).
- Flutter clients can adopt `GET /api/v1/attempts/active`, `GET /api/v1/attempts/:attemptId`, `PATCH /api/v1/attempts/:attemptId/answers` (with `clientSequence` and `lastVisitedQuestionIndex`), and `timing.expiresAt` / `timing.serverNow` as documented in [GENIUS_TEST_QUESTION_API_CONTRACT.md](file:///E:/GeniusPie/docs/planning/GENIUS_TEST_QUESTION_API_CONTRACT.md).

---

## 10. Database & Migration Requirements

- **No destructive migration required.** New fields on `TestAttempt` (`assessmentType`, `questionContractVersion`, `saveRevision`, `timingConfig`, `expiresAt`, `expiredAt`, `lastVisitedQuestionId`, `lastVisitedQuestionIndex`) have safe defaults or are optional, so existing `TestAttempt` documents remain valid.

---

## 11. Exact Build and Test Results

All builds and test suites passed with exit code `0`:

| Check | Command | Result |
| :--- | :--- | :--- |
| Shared build | `npm run build --workspace=shared` | Passed (`tsc`) |
| Backend build | `npm run build --workspace=backend` | Passed (`tsc`) |
| Frontend build | `npm run build --workspace=frontend` | Passed (`tsc && vite build`, `1636 modules`) |
| Shared tests | `npm run test:shared` | Passed (`14` User + `18` Question + `6` AI Gen + `matching.schema.test.ts` + `4` Polymorphic) |
| Frontend tests | `npm run test:frontend` | Passed (`8/8` journey + `4/4` unified-os) |
| Validation unit tests | `npx --workspace=backend tsx tests/validation-error.unit.test.ts` | Passed (`13/13`) |
| Candidate session tests | `npx --workspace=backend tsx tests/candidate-session.test.ts` | Passed (`7 passed, 0 failed`) |
| Result pipeline tests | `npx --workspace=backend tsx tests/result-pipeline.test.ts` | Passed (`10 passed, 0 failed`) |
| Step 4 continuity tests | `npx --workspace=backend tsx tests/attempt-continuity.test.ts` | Passed (`9 passed, 0 failed`) |

---

## 12. Remaining Limitations

1. **Client-Reported `timeSpentMs`:** Pausing on `visibilitychange` / `blur` mitigates background-tab inflation, but client-reported durations are advisory and cannot prevent local clock/DOM manipulation.
2. **Offline Scope:** Local `localStorage` draft recovery preserves unsaved answers across brief disconnects/refreshes, but starting a new attempt and final submission still require network connectivity (no full offline assessment engine).
3. **Interactive Question Rendering:** Dynamic `QuestionRenderer` for `v2` interactive types remains deferred to Step 5 as planned.
