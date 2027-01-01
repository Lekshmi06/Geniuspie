# GeniusPie — Phase 1, Step 2: Assessment Attempt Integrity Implementation Report

> **Phase / Step:** Phase 1, Step 2 (Harden Assessment Attempt Integrity)  
> **Date:** 2027-01-01  
> **Status:** Complete & Verified — Ready for Review

---

## 1. Root Cause of the Integrity Issue
In `backend/src/modules/results/result.service.ts`:
1. **`saveAttemptAnswers` (`PATCH /api/v1/attempts/:attemptId/answers`):** Validated the Zod shape (`saveAttemptAnswersInputSchema`) and attempt ownership/status, but did **not** verify that incoming `questionId`s belonged to `attempt.questionIds`, did **not** reject duplicate `questionId` entries in a single batch, and did **not** validate `selectedOptionId` against the question's `questionContent.options`.
2. **`submitAndGenerateResult` (`POST /api/v1/attempts/:attemptId/submit`):** Explicitly merged client-supplied `options.answers` keys and `options.questionIds` into `questionIdSet` and `questionIdOrder` even when `attempt` already had an authoritative `attempt.questionIds` list. A client could inject unassigned question IDs, expand/alter the scoring denominator, or submit fabricated `selectedOptionId` values. Furthermore, `attempt.save()` was not guarded by an atomic conditional `status: 'in_progress'` transition, allowing a race window on concurrent submissions.

---

## 2. Files Modified
- `backend/src/modules/results/result.service.ts`
- `backend/src/modules/results/result.controller.ts`
- `backend/tests/candidate-session.test.ts`
- `backend/tests/result-pipeline.test.ts`

*(Zero changes to `shared`, `frontend`, auth/OTP, or live question bank seed data.)*

---

## 3. Functions Modified
- **`backend/src/modules/results/result.service.ts`:**
  - Added `AssignedQuestionMissingError` (`ASSIGNED_QUESTION_NOT_FOUND`) and `getValidOptionIdSet(doc)`.
  - Hardened `saveAttemptAnswers(attemptId, rawInput, userId)`.
  - Hardened `submitAndGenerateResult(options)`.
- **`backend/src/modules/results/result.controller.ts`:**
  - Updated `handleResultControllerError(res, error)` to map `AssignedQuestionMissingError` to HTTP `404`.
- **`backend/tests/candidate-session.test.ts`:**
  - Updated `runCandidateSessionTests()` to use JWT auth (`signJwt`), approved `genius_test_v1` questions instead of obsolete `AI-GEN-20261104-` drafts, and strict DTO/attempt assertions.
- **`backend/tests/result-pipeline.test.ts`:**
  - Updated `runResultPipelineTests()` to use JWT auth for two users (`userIdA`, `userIdB`), isolated unassigned `Question` fixtures, and 9 end-to-end integrity/concurrency/IDOR tests.

---

## 4. Validation Rules Introduced
All validations run **before** any MongoDB write (`attempt.save()`, `findOneAndUpdate`, or `AssessmentResult` upsert):
1. **Authoritative Question Membership (`saveAttemptAnswers` & `submitAndGenerateResult`):**
   - Every `questionId` in `answers` and in `options.questionIds` must exist in `attempt.questionIds`. Any unassigned ID throws `QuestionValidationError` (`400 VALIDATION_ERROR` with exact field path, e.g. `answers.0.questionId` or `questionIds.10`).
   - `attempt.questionIds` order is strictly preserved as `questionIdOrder`; client `questionIds` can never expand or replace it.
2. **Duplicate Batch Entry Rejection:**
   - Duplicate `questionId` entries within a single `PATCH /answers` batch or `POST /submit` array payload are rejected with `400 VALIDATION_ERROR`. Updating an answer across separate `PATCH /answers` calls while `in_progress` remains supported.
3. **Option ID Validation (`getValidOptionIdSet`):**
   - Loads the assigned `Question` records and verifies each non-empty `selectedOptionId` (case-insensitive) exists in `questionContent.options`. Fabricated option IDs return `400 VALIDATION_ERROR` without exposing valid option IDs or `expectedResponse`.
4. **Missing Assigned Question Guard:**
   - If any ID in `attempt.questionIds` is missing from the `Question` collection, throws `AssignedQuestionMissingError` (`404 ASSIGNED_QUESTION_NOT_FOUND`) instead of silently altering the scoring denominator.

---

## 5. Attempt Lifecycle Protections
- **Ownership (IDOR):** Enforced via `attempt.candidateId !== userId` → `404 ATTEMPT_NOT_FOUND`.
- **Immutability After Submit:** `saveAttemptAnswers` rejects `status === 'submitted'` with `409 ATTEMPT_ALREADY_SUBMITTED`.
- **Idempotent Retry & Concurrency Lock:** `submitAndGenerateResult` transitions `TestAttempt` atomically via `TestAttempt.findOneAndUpdate({ attemptId, status: 'in_progress' }, { $set: { status: 'submitted', ... } })`. If a concurrent request loses the atomic lock, it polls briefly (up to `500ms`) for the winning request's `AssessmentResult` and returns the identical `resultId` (`200 OK`) with only 1 `AssessmentResult` document persisted.
- **No Partial Mutations:** Invalid `PATCH /answers` or `POST /submit` payloads fail prior to DB writes, leaving `attempt.answers` and `attempt.status` untouched.

---

## 6. API Compatibility Assessment
- **100% Backward-Compatible:**
  - `GET /api/v1/questions/candidate-session`, `PATCH /api/v1/attempts/:attemptId/answers`, `POST /api/v1/attempts/:attemptId/submit`, `GET /api/v1/results/latest|history|:attemptId`, and `GET /api/v1/reports/diagnostic*` keep identical URLs, HTTP methods, request shapes (including optional `questionIds` on submit), and `{ success, data, error }` response envelopes.
  - Existing React `GeniusTestView.tsx` and documented Flutter clients require **no changes**.

---

## 7. Regression Tests Added
- **`backend/tests/candidate-session.test.ts` (6 tests):**
  - `toCandidateQuestionDTO` sanitization (no `expectedResponse`, `scoringReference`, `reviewNotes`, `status`, or `explanation`)
  - Blueprint assembly (`13-plus` and `7-12`, 30 items, no duplicates)
  - `NODE_ENV=production` draft-preview block (`403 DraftAccessForbiddenError`)
  - `401 UNAUTHORIZED` without JWT
  - Authenticated `200` session creation & `TestAttempt` persistence (`13-plus` and `7-12`)
- **`backend/tests/result-pipeline.test.ts` (9 tests):**
  1. Valid `PATCH /answers` save and update during active attempt (`200`)
  2. Unauthorized question injection during `PATCH /answers` (`400`, zero partial DB mutation)
  3. Invalid `selectedOptionId` on `PATCH /answers` (`400`, no key leak)
  4. Duplicate `questionId` in single `PATCH /answers` batch (`400`)
  5. Cross-user IDOR on `PATCH /answers` and `POST /submit` (`404`)
  6. Client attempt to inject/expand `questionIds`, inject unassigned answers, or submit invalid option on `POST /submit` (`400`, status stays `in_progress`)
  7. Legitimate partial submission & deterministic scoring across all 10 assigned questions (`200`)
  8. Completed attempt rejects `PATCH /answers` (`409`) and repeated `POST /submit` is idempotent (`1` result doc)
  9. Concurrent `POST /submit` requests produce a single consistent `AssessmentResult` (`200`, identical `resultId`)

---

## 8. Exact Test and Build Results
- `npm run build --workspace=shared`: **Passed** (`tsc`)
- `npm run build --workspace=backend`: **Passed** (`tsc`)
- `npm run build --workspace=frontend`: **Passed** (`tsc && vite build`)
- `npm run test:shared`: **Passed** (14 User + 18 Question + 6 AI Generation + `matching.schema.test.ts`)
- `npm run test:frontend`: **Passed** (`8/8` journey + `4/4` unified-os)
- `npx --workspace=backend tsx tests/validation-error.unit.test.ts`: **Passed** (all 13 checks)
- `npx --workspace=backend tsx tests/candidate-session.test.ts`: **6 passed, 0 failed**
- `npx --workspace=backend tsx tests/result-pipeline.test.ts`: **9 passed, 0 failed**

*(All integration tests used isolated timestamped test user IDs/fixtures and cleaned up their records in `finally` without modifying or reseeding the live question bank.)*

---

## 9. Remaining Limitations / Unresolved Issues
- Question content and answer format remain single-choice MCQ (`promptText` + `options` + `selectedOptionId`) — scheduled for Step 3.
- Incremental auto-save (`PATCH /answers`), session resume (`GET /attempts/:attemptId`), and server-enforced attempt expiration (`expiresAt`) are not yet wired in `GeniusTestView.tsx` — scheduled for Step 4.
- Legacy `evaluateTestSubmission` (`POST /api/v1/questions/submit-session`) still allows direct scoring when called without an `attemptId`/`sessionId` (intended for legacy stateless calls); when `attemptId`/`sessionId` is provided, it routes through `submitAndGenerateResult` with full membership and option checks.

---

## 10. Ready for Review?
**Yes.** Phase 1, Step 2 is complete, verified, and ready for review before proceeding to Step 3.
