# GeniusPie — Phase 1, Step 3 Implementation Report: Polymorphic Question & Answer Architecture

**Date:** 2027-01-01  
**Scope:** Phase 1, Step 3 (`shared` and `backend` only; no frontend redesign, no scoring formula changes, no live DB reseeding)  
**Companion Contract:** [GENIUS_TEST_QUESTION_API_CONTRACT.md](file:///E:/GeniusPie/docs/planning/GENIUS_TEST_QUESTION_API_CONTRACT.md)

---

## 1. Executive Summary

Phase 1, Step 3 extends the Genius Test engine from a single generic MCQ structure into a **backward-compatible, type-driven polymorphic question and answer architecture** across `@geniuspie/shared` and `backend`.

Key outcomes:
1. **Preliminary Step 2 Hardening:** Identified and fixed two concurrency and mid-flight recovery gaps in `backend/src/modules/results/result.service.ts` before starting Step 3.
2. **Polymorphic Question Schemas:** Defined strict, type-specific Zod content and private expected-response schemas for all 6 `QUESTION_TYPES` (`multiple_choice`, `image_choice`, `matrix_pattern`, `drag_drop_order`, `memory_sequence`, `audio_listening`).
3. **Typed Answer Payloads:** Introduced `typedAnswerPayloadSchema` (`single_choice`, `ordered_sequence`, `sequence_recall`) with conflict detection and backward-compatible normalization from legacy `selectedOptionId`.
4. **Candidate DTO Sanitization & Capability Negotiation:** Updated `toCandidateQuestionDTO` and `GET /api/v1/questions/candidate-session` to support `questionContractVersion: 'v1' | 'v2'` and `supportedTypes`, allowlisting candidate-safe fields and gating unactivated interactive scoring types in production.
5. **Verified Quality Gate:** All workspace builds (`shared`, `backend`, `frontend`) and unit/integration test suites passed with zero failures.

---

## 2. Preliminary Step 2 Verification & Fixes

Before implementing Step 3, we audited `backend/src/modules/results/result.service.ts` for two Step 2 edge cases:

### 2.1 Concurrent `PATCH /answers` vs. `POST /submit`
- **Finding:** `saveAttemptAnswers` previously mutated the Mongoose document in memory and called `attempt.save()`, which lacked an atomic `status: 'in_progress'` predicate on the write. A concurrent `PATCH /answers` arriving right as `POST /submit` transitioned `status` to `'submitted'` could overwrite `answers` after submission.
- **Fix (`backend/src/modules/results/result.service.ts`):** Replaced `attempt.save()` with an atomic conditional update:
  ```ts
  TestAttempt.findOneAndUpdate(
    { attemptId, status: 'in_progress' },
    { $set: { answers: mergedAnswers } },
    { returnDocument: 'after' }
  )
  ```
  If the update returns `null` because the attempt was concurrently submitted, `saveAttemptAnswers` now returns `409 ATTEMPT_ALREADY_SUBMITTED`.

### 2.2 Mid-Flight Failure Recovery (`TestAttempt` Locked Without `AssessmentResult`)
- **Finding:** `submitAndGenerateResult` atomically transitions `TestAttempt.status` from `'in_progress'` to `'submitted'` before writing `AssessmentResult`. Previously, if a transient DB failure occurred after locking `TestAttempt` and before `AssessmentResult` was created, a retry would see `attempt.status === 'submitted'` with `existingResult === null` and throw `409 ATTEMPT_ALREADY_SUBMITTED`—leaving the candidate stuck without a result.
- **Fix (`backend/src/modules/results/result.service.ts`):** When `attempt.status === 'submitted'` and `existingResult === null`, `submitAndGenerateResult` now proceeds to compute and persist `AssessmentResult` instead of throwing `409`.

---

## 3. Architecture Decisions

1. **Backward-Compatible `v1` Default:** `GET /api/v1/questions/candidate-session` defaults `questionContractVersion` to `'v1'`. Existing React and Flutter clients continue receiving flat `options` without `candidateContent`, and interactive-only question types (`drag_drop_order`, `memory_sequence`) are automatically filtered out for `v1` clients.
2. **Allowlisted Candidate Sanitization (`buildAllowlistedCandidateContent`):** Rather than blacklisting secret keys, `toCandidateQuestionDTO` constructs `candidateContent` using an explicit per-type allowlist so `expectedResponse`, `scoringReference`, `reviewNotes`, `explanation`, and `expectedSequence` can never leak to candidates.
3. **Production Interactive Scoring Gate:** Interactive sequence/recall scoring (`drag_drop_order` / `ordered_sequence` and `memory_sequence` / `sequence_recall`) is validated structurally at schema and service boundaries, while production candidate sessions continue gating off unactivated interactive scoring items until Step 4/5 scoring rules are activated.
4. **Dual Answer Input Normalization:** `attemptAnswerItemSchema` accepts legacy `selectedOptionId`, typed `answerPayload`, or both (provided they agree), rejecting conflicting values with `400 VALIDATION_ERROR` via `.superRefine`.

---

## 4. Files & Schemas Modified / Created

| Package | File | Summary of Changes |
| :--- | :--- | :--- |
| `shared` | `shared/src/schemas/question.schema.ts` | Added `QUESTION_CONTRACT_VERSIONS`, `mediaReferenceSchema`, 6 type-specific content schemas, 3 private expected-response schemas, `candidateTypedContentSchema`, `isInteractiveQuestionContent`, `validateTypedQuestionPayload`; extended `candidateQuestionSchema` and `candidateSessionQuerySchema`. |
| `shared` | `shared/src/schemas/result.schema.ts` | Added `typedAnswerPayloadSchema`, extended `attemptAnswerItemSchema` with optional `answerPayload` and `.superRefine` validation, exported `normalizeAttemptAnswer`. |
| `backend` | `backend/src/modules/results/attempt.model.ts` | Made `selectedOptionId` optional on `attemptAnswerItemMongooseSchema` and added `answerPayload: { type: Schema.Types.Mixed }`. |
| `backend` | `backend/src/modules/questions/question.service.ts` | Added `validateTypedQuestionPayload` enforcement in `createQuestion`; added `buildAllowlistedCandidateContent`, `v1`/`v2` contract support in `toCandidateQuestionDTO`, and `isClientCompatible` filtering in `getCandidateSessionQuestions`. |
| `backend` | `backend/src/modules/results/result.service.ts` | Fixed `saveAttemptAnswers` atomic lock and `submitAndGenerateResult` mid-flight recovery; updated both to normalize `answerPayload`, validate response type against question type, and reject unactivated interactive scoring (`400 VALIDATION_ERROR`). |
| `shared` | `shared/tests/polymorphic-question.test.ts` | Added 4 unit test suites covering polymorphic question schemas, typed answer payloads, conflict rejection, and `normalizeAttemptAnswer`. |
| `shared` | `shared/tests/run-all.ts` | Wired `polymorphic-question.test.ts` into the shared test runner. |
| `backend` | `backend/tests/candidate-session.test.ts` | Added capability negotiation (`v1` vs `v2` & `supportedTypes`) integration test. |
| `backend` | `backend/tests/result-pipeline.test.ts` | Added Test 10 covering typed `answerPayload` persistence, conflict rejection, and scoring. |
| `docs` | `docs/planning/GENIUS_TEST_QUESTION_API_CONTRACT.md` | Documented full `v1`/`v2` candidate question and answer API contract for Web and Flutter clients. |
| `docs` | `docs/planning/GENIUS_TEST_STEP_3_IMPLEMENTATION_REPORT.md` | This implementation report. |

---

## 5. Common + Type-Specific Question Schemas

Common metadata (`questionCode`, `assessmentType`, `questionType`, `cognitiveDomain`, `ageGroup`, `difficulty`, `status`, `prompt`, `stimulus`, `media`, `options`, `expectedResponse`) remains unified at the top level for indexing and blueprint filtering.

Type-specific `content` and private `expectedResponse` schemas in `shared/src/schemas/question.schema.ts`:

| `questionType` | Content Schema | Expected Response Schema (Server-Only) |
| :--- | :--- | :--- |
| `multiple_choice` | `multipleChoiceContentSchema` | `singleChoiceExpectedResponseSchema` (`correctOptionId`) |
| `image_choice` | `imageChoiceContentSchema` | `singleChoiceExpectedResponseSchema` (`correctOptionId`) |
| `matrix_pattern` | `matrixPatternContentSchema` | `singleChoiceExpectedResponseSchema` (`correctOptionId`) |
| `drag_drop_order` | `dragDropOrderContentSchema` | `orderedSequenceExpectedResponseSchema` (`expectedOrder: string[]`) |
| `memory_sequence` | `memorySequenceContentSchema` | `memoryRecallExpectedResponseSchema` (`expectedSequence: string[]`) |
| `audio_listening` | `audioListeningContentSchema` | `singleChoiceExpectedResponseSchema` (`correctOptionId`) |

Shared media references use `mediaReferenceSchema` (`url`, `mimeType`, `altText`, `caption`, `durationMs`).

---

## 6. Candidate JSON Examples (`v2` Contract)

When `questionContractVersion=v2` is requested, `toCandidateQuestionDTO` attaches `contractVersion: 'v2'`, `interactionMode`, and allowlisted `candidateContent` without exposing answer keys.

### 6.1 Single-Choice (`multiple_choice` / `image_choice` / `matrix_pattern` / `audio_listening`)
```json
{
  "questionCode": "Q-MAT-104",
  "assessmentType": "standard",
  "questionType": "matrix_pattern",
  "cognitiveDomain": "spatial_reasoning",
  "contractVersion": "v2",
  "interactionMode": "single_choice",
  "prompt": "Which tile completes the 3x3 pattern?",
  "options": [
    { "id": "opt_a", "label": "A", "text": "Rotated triangle" },
    { "id": "opt_b", "label": "B", "text": "Inverted square" }
  ],
  "candidateContent": {
    "type": "matrix_pattern",
    "gridRows": 3,
    "gridCols": 3,
    "cells": [{ "row": 0, "col": 0, "label": "Circle" }],
    "options": [
      { "id": "opt_a", "label": "A", "text": "Rotated triangle" },
      { "id": "opt_b", "label": "B", "text": "Inverted square" }
    ]
  }
}
```

### 6.2 Interactive (`drag_drop_order` & `memory_sequence`)
- `drag_drop_order` returns `candidateContent: { type: "drag_drop_order", items: [...], instruction? }` with `expectedOrder` stripped.
- `memory_sequence` returns `candidateContent: { type: "memory_sequence", stimulusItems: [...], presentationConfig: { displayDurationMs, ... }, responseOptions?: [...] }` with `expectedSequence` stripped.

---

## 7. Typed Answer Payloads (`PATCH /answers` & `POST /submit`)

`typedAnswerPayloadSchema` supports three discriminated `responseType` variants:
1. **`single_choice`**: `{ responseType: "single_choice", selectedOptionId: "opt_a" }`
2. **`ordered_sequence`**: `{ responseType: "ordered_sequence", orderedItemIds: ["item_2", "item_1", "item_3"] }`
3. **`sequence_recall`**: `{ responseType: "sequence_recall", recalledItemIds: ["mem_1", "mem_3"] }`

Backward compatibility & validation rules:
- Legacy clients may send `{ questionId, selectedOptionId }` without `answerPayload`; `normalizeAttemptAnswer` synthesizes `{ responseType: "single_choice", selectedOptionId }`.
- Sending both `selectedOptionId` and `answerPayload` with mismatching values (or `selectedOptionId` alongside a non-`single_choice` payload) fails validation with `400 VALIDATION_ERROR`.
- Sending a payload whose `responseType` does not match the question's `questionType` fails validation with `400 VALIDATION_ERROR`.

---

## 8. `v1` / `v2` Compatibility & Client Negotiation

- `GET /api/v1/questions/candidate-session` accepts:
  - `questionContractVersion`: `'v1'` (default) | `'v2'`
  - `supportedTypes`: optional comma-separated or repeated query parameter of `QUESTION_TYPES`
- **Behavior:**
  - `v1` clients receive legacy `CandidateQuestionDTO` without `candidateContent` and automatically exclude interactive types (`drag_drop_order`, `memory_sequence`).
  - `v2` clients receive `contractVersion: 'v2'`, `interactionMode`, and `candidateContent`, filtered by `supportedTypes` if provided.
  - In production (`NODE_ENV === 'production'`), unactivated interactive scoring types (`drag_drop_order`, `memory_sequence`) remain gated off from live candidate sessions until their deterministic scoring rubrics are activated.

---

## 9. Database & Migration Notes

- **Non-Breaking Schema Evolution:** `attemptAnswerItemMongooseSchema` in `backend/src/modules/results/attempt.model.ts` now marks `selectedOptionId` as optional and adds `answerPayload: { type: Schema.Types.Mixed }`.
- **Existing Documents:** Existing `Question`, `TestAttempt`, and `AssessmentResult` documents in MongoDB require **no destructive migration**; legacy questions without structured `content` continue operating under `v1` and `single_choice`, and existing `TestAttempt` records with `selectedOptionId` remain valid.

---

## 10. Verified Build & Test Results

All builds and tests below were executed and observed passing (exit code `0`):

| Check | Command | Result |
| :--- | :--- | :--- |
| Shared build | `npm run build --workspace=shared` | Passed (`tsc`) |
| Backend build | `npm run build --workspace=backend` | Passed (`tsc`) |
| Frontend build | `npm run build --workspace=frontend` | Passed (`tsc && vite build`, `1636 modules`) |
| Shared test suite | `npm run test:shared` | Passed (14 User + 18 Question + 6 AI Generation + `matching.schema.test.ts` + 4 Polymorphic Question & Typed Answer tests) |
| Frontend test suite | `npm run test:frontend` | Passed (`8/8` journey + `4/4` unified-os) |
| Validation error unit tests | `npx --workspace=backend tsx tests/validation-error.unit.test.ts` | Passed (13/13 checks) |
| Candidate session tests | `npx --workspace=backend tsx tests/candidate-session.test.ts` | Passed (`7 passed, 0 failed`, including `v1`/`v2` capability negotiation) |
| Result pipeline tests | `npx --workspace=backend tsx tests/result-pipeline.test.ts` | Passed (`10 passed, 0 failed`, including Test 10 typed `answerPayload` & conflict rejection) |

---

## 11. Remaining Limitations

1. **Memory-Sequence Client Visibility:** Sending `stimulusItems` to the client for timed display (`presentationConfig.displayDurationMs`) and hiding them during the recall phase is a UX constraint, not a cryptographic guarantee against inspecting network payloads; `expectedSequence` is never transmitted.
2. **Interactive Scoring Deferred:** Deterministic partial-credit / exact-order scoring for `drag_drop_order` and `memory_sequence` is intentionally gated off in production sessions until Step 4.
3. **Frontend Renderer Unchanged:** The React `GeniusTestView` continues using the `v1` contract until the frontend `QuestionRenderer` upgrade is scheduled.

---

## 12. Recommendations for Step 4

1. **Deterministic Interactive Scoring Engine:** Implement exact-order and positional/Kendall-tau partial-credit scoring for `ordered_sequence` and `sequence_recall` before lifting the production interactive gate.
2. **Frontend & Flutter `v2` `QuestionRenderer`:** Pass `questionContractVersion=v2&supportedTypes=...` once each client implements interactive UI components for `image_choice`, `matrix_pattern`, `audio_listening`, `drag_drop_order`, and `memory_sequence`.
3. **Media Asset Pipeline:** Wire authenticated CDN/object-storage URL signing or validation for `mediaReferenceSchema` assets (`image_choice`, `audio_listening`).
