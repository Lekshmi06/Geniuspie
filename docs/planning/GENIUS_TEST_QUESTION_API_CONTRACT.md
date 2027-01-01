# GeniusPie — Genius Test Question & Answer API Contract (`v1` & `v2`)

> **Target Audience:** Flutter Mobile & React Web Developers  
> **Base URL:** `<API_BASE>/api/v1`  
> **Auth Header:** `Authorization: Bearer <accessToken>` (required on all assessment endpoints)

---

## 1. Capability Negotiation (`GET /api/v1/questions/candidate-session`)

### Query Parameters
- `ageGroup` (optional, default `'13-plus'`): `'7-12' | '13-plus'`
- `limit` (optional, integer `1..200`): e.g. `30`
- `questionContractVersion` (optional, default `'v1'`): `'v1' | 'v2'`
- `supportedTypes` (optional, comma-separated): e.g. `multiple_choice,image_choice,matrix_pattern,drag_drop_order,memory_sequence,audio_listening`

### Compatibility Rules
- **Legacy (`v1` without `supportedTypes`):** Returns only legacy-compatible MCQ items in `questionContent: { promptText, options }`. Interactive items are automatically excluded.
- **Polymorphic (`v2` or `supportedTypes`):** Includes `contractVersion: "v2"`, `interactionMode: "legacy_mcq_compat" | "interactive"`, and allowlisted `candidateContent` keyed by `candidateContent.type`. *(Note: `drag_drop_order` and `memory_sequence` interactive items remain gated off in production until Step 5 scoring strategies are activated.)*

---

## 2. Candidate Question JSON Examples (`v2` `candidateContent`)

### 2.1 `multiple_choice`
```json
{
  "type": "multiple_choice",
  "promptText": "All Robotics Club members learn Python. Maya is a Robotics Club member.",
  "options": [
    { "id": "opt_a", "text": "Everyone who learns Python is in the Robotics Club" },
    { "id": "opt_b", "text": "Maya learns Python" }
  ]
}
```

### 2.2 `image_choice`
```json
{
  "type": "image_choice",
  "promptText": "Select the 90-degree clockwise rotation of the target block.",
  "stimulusMedia": { "url": "https://cdn.geniuspie.com/q/target.png", "altText": "Target 3D block" },
  "options": [
    { "id": "img_1", "text": "Option A", "media": { "url": "https://cdn.geniuspie.com/q/opt1.png", "altText": "Rotated 90 deg" } },
    { "id": "img_2", "text": "Option B", "media": { "url": "https://cdn.geniuspie.com/q/opt2.png", "altText": "Mirrored" } }
  ]
}
```

### 2.3 `matrix_pattern`
```json
{
  "type": "matrix_pattern",
  "promptText": "Complete the 2x2 pattern matrix.",
  "matrix": {
    "rows": 2,
    "cols": 2,
    "cells": [
      { "row": 0, "col": 0, "label": "Circle" },
      { "row": 0, "col": 1, "label": "Square" },
      { "row": 1, "col": 0, "label": "Triangle" },
      { "row": 1, "col": 1, "isMissing": true }
    ]
  },
  "options": [
    { "id": "m1", "text": "Hexagon" },
    { "id": "m2", "text": "Pentagon" }
  ]
}
```

### 2.4 `drag_drop_order`
```json
{
  "type": "drag_drop_order",
  "promptText": "Arrange the software lifecycle phases from earliest to latest.",
  "orientation": "vertical",
  "items": [
    { "id": "i1", "text": "Design" },
    { "id": "i2", "text": "Code" },
    { "id": "i3", "text": "Test" }
  ]
}
```

### 2.5 `memory_sequence`
> **Security Note:** `stimulusItems` are sent to the client for the timed presentation phase (`presentationConfig.displayDurationMs`) and hidden locally during recall (`recallConfig`). Client-side hiding is a UX mechanism—never a cryptographic guarantee against inspecting network payloads. Expected sequences (`expectedSequence`) are **never** included.
```json
{
  "type": "memory_sequence",
  "promptText": "Recall the sequence in reverse order.",
  "stimulusItems": [
    { "id": "s1", "label": "4" },
    { "id": "s2", "label": "9" },
    { "id": "s3", "label": "2" }
  ],
  "presentationConfig": { "displayDurationMs": 2500, "itemIntervalMs": 500, "allowReplay": false },
  "recallConfig": {
    "mode": "reverse_sequence",
    "candidatePool": [
      { "id": "s1", "label": "4" },
      { "id": "s2", "label": "9" },
      { "id": "s3", "label": "2" },
      { "id": "s4", "label": "7" }
    ]
  }
}
```

### 2.6 `audio_listening`
```json
{
  "type": "audio_listening",
  "promptText": "Listen to the instructions and choose where the ruler is placed.",
  "audioMedia": { "url": "https://cdn.geniuspie.com/audio/clip.mp3", "altText": "Spoken direction clip", "durationSeconds": 12 },
  "playbackConfig": { "maxPlays": 2, "autoPlay": false },
  "options": [
    { "id": "a1", "text": "On top of the blue folder" },
    { "id": "a2", "text": "Inside the backpack" }
  ]
}
```

---

## 3. Typed Answer Payloads (`PATCH /api/v1/attempts/:attemptId/answers` & `POST /submit`)

### Legacy Format (Still Supported)
```json
{
  "answers": [
    { "questionId": "6775...", "selectedOptionId": "opt_b", "timeSpentMs": 4200 }
  ]
}
```

### Typed `answerPayload` Formats
- **Single Choice:**
```json
{ "questionId": "6775...", "answerPayload": { "responseType": "single_choice", "selectedOptionId": "opt_b" } }
```
- **Ordered Sequence (`drag_drop_order`):**
```json
{ "questionId": "6775...", "answerPayload": { "responseType": "ordered_sequence", "orderedItemIds": ["i1", "i2", "i3"] } }
```
- **Sequence Recall (`memory_sequence`):**
```json
{ "questionId": "6775...", "answerPayload": { "responseType": "sequence_recall", "recalledSequenceIds": ["s3", "s2", "s1"] } }
```

### Validation Rules
- Do **not** combine `selectedOptionId` with a non-`single_choice` `answerPayload` or with a differing `answerPayload.selectedOptionId` (`400 VALIDATION_ERROR`).
- Every `questionId` must belong to `attempt.questionIds`, and `responseType` must match the question's `interactionMode` (`400 VALIDATION_ERROR` on mismatch).


---

## 4. Step 4 Continuity, Resume & Timing Extensions (Web & Flutter)

All endpoints below require `Authorization: Bearer <token>` and enforce strict ownership (`attempt.candidateId === req.authUser.userId`).

### 4.1 Session Start & Duplicate Prevention
`GET /api/v1/questions/candidate-session` now supports:
- `startNew` (`boolean`, default `false`): When `false`, returns an existing active non-expired `in_progress` attempt matching `(candidateId, assessmentType, ageGroup, questionContractVersion)` with `resumed: true` instead of creating a duplicate attempt.
- `clientRequestId` (`string`, optional, max 120 chars): Idempotency key for network retries when starting a session.
- `timeLimitMs` (`number`, optional, `1000..14400000`): Explicitly enables `assessment_timed` mode; omitted/untimed by default.

Response includes `resumed`, `saveRevision`, `answers`, `lastVisitedQuestionIndex`, `lastVisitedQuestionId`, and `timing`.

### 4.2 Active Attempt Discovery
`GET /api/v1/attempts/active`
- Optional query params: `assessmentType`, `ageGroup` (`7-12` | `13-plus`), `questionContractVersion` (`v1` | `v2`).
- Expired timed attempts are automatically transitioned to `expired` and excluded.
- Returns `200 OK`:
  ```json
  {
    "success": true,
    "data": { "activeAttempt": { ...ResumeAttemptDTO } | null },
    "error": null
  }
  ```

### 4.3 Restore Attempt State
`GET /api/v1/attempts/:attemptId`
- Optional query param: `questionContractVersion` (`v1` | `v2`).
- Returns `404 ATTEMPT_NOT_FOUND` if the attempt does not exist or belongs to another user.
- Returns `ResumeAttemptDTO`:
  - `attemptId`, `assessmentType`, `ageGroup`, `themeVariant`, `status` (`in_progress` | `submitted` | `expired`)
  - `questionContractVersion`, `totalQuestions`
  - `questions`: Originally assigned questions in exact original order, sanitized via `toCandidateQuestionDTO` (no answer keys)
  - `answers`: Persisted `AttemptAnswerItem[]` (including `timeSpentMs` and `answerPayload`)
  - `progress`: `{ answeredCount, totalQuestions, percentage }`
  - `lastVisitedQuestionId`, `lastVisitedQuestionIndex`, `saveRevision`
  - `timing`: `{ mode, assessmentTimeLimitMs, questionTimeLimitMs, allowPause, startedAt, expiresAt, remainingMs, isExpired, serverNow }`

### 4.4 Incremental Answer Saving & Concurrency
`PATCH /api/v1/attempts/:attemptId/answers`
- Request body (`.strict()`):
  ```json
  {
    "answers": [
      {
        "questionId": "6740...",
        "selectedOptionId": "opt_a",
        "timeSpentMs": 4200,
        "clientSequence": 12
      }
    ],
    "lastVisitedQuestionId": "6740...",
    "lastVisitedQuestionIndex": 3,
    "clientSequence": 12
  }
  ```
- **Concurrency & Stale-Write Protection:** Uses optimistic concurrency (`saveRevision` retry loop) so concurrent saves for different questions never overwrite each other, and ignores stale updates for the same question when `clientSequence < existing.clientSequence`. Duplicate identical saves skip unnecessary DB writes (`answersChanged: 0`).
- **Status Guards:** Returns `409 ATTEMPT_ALREADY_SUBMITTED` if submitted, or `409 ATTEMPT_EXPIRED` if past `expiresAt + 5000ms` grace.

### 4.5 Timing & Expiration Behaviour
- Untimed assessments (`mode: "untimed"`) have `expiresAt: null`, `remainingMs: null`, and `isExpired: false`.
- Timed assessments (`mode: "assessment_timed"`) compute `expiresAt = startedAt + assessmentTimeLimitMs` on the server. `allowPause` is `false`; the clock continues during disconnects/refreshes.
- Clients must compute countdowns from `expiresAt` adjusted by `serverNow - Date.now()`, never trusting local clocks alone.
- `POST /api/v1/attempts/:attemptId/submit` allows a `15000ms` server-side network grace window past `expiresAt`; beyond that, it marks the attempt `expired` and returns `409 ATTEMPT_EXPIRED`.
