# GEMINI.md — GeniusPie Unified Education OS Governance

> **Scope:** Authoritative architectural & engineering invariants for all contributors and AI coding agents working in `E:\GeniusPie`.

---

## 1. Monorepo Architecture
GeniusPie is a TypeScript NPM-workspaces monorepo:
- **`shared` (`@geniuspie/shared`)**: Single source of truth for Zod schemas, domain constants, and DTOs. Both `backend` and `frontend` must import domain types and validation schemas from `@geniuspie/shared`.
- **`backend` (`backend`)**: Express + TypeScript + Mongoose REST API (`/api/v1/*`) connected to MongoDB (`geniuspie`).
- **`frontend` (`frontend`)**: React + Vite + TypeScript + Tailwind CSS + Lucide icons.

## 2. API & Security Invariants
1. **Standard Mobile-Friendly Response Envelope:**
   All `/api/v1/*` endpoints (excluding `/health`) must return:
   ```json
   { "success": boolean, "data": T | null, "error": { "code": string, "message": string } | null }
   ```
2. **Candidate Question DTO Sanitization:**
   `CandidateQuestionDTO` must NEVER expose `expectedResponse`, `scoringReference`, `reviewNotes`, or explanations to candidates. Draft questions (`status !== 'approved'`) must never be served when `NODE_ENV === 'production'`.
3. **Non-Clinical Assessment Framing:**
   Genius Test outputs (`AssessmentResult`) use transparent, deterministic raw/percentage accuracy and proficiency tiers (`Developing`, `Proficient`, `Advanced`, `Exceptional`). Never fabricate clinical IQ scores, normed percentiles, or psychological diagnoses.
4. **Under-18 Guardian Consent:**
   Minor profiles (`age < 18` or `7-12` bracket) must track `parentalConsentVerified` on `StudentProfile` before downstream personalization or external application tracking is enabled.
5. **Lightweight Dev Auth / RBAC Guard:**
   Admin and profile routes use header-based role/identity checks (`x-user-role`, `x-user-id`, with safe development defaults) until full JWT authentication is wired. Never leave `/api/v1/admin/*` unguarded in production.

## 3. Knowledge Graph & Data Lineage Rules
1. **Schema Versioning & Lineage:**
   Every production `Opportunity` and `UniversityProgram` must carry `schemaVersion` (default `1`), `source` (e.g., `"Pareeksha Bhavan"`, `"MEXT Official"`), and `lastVerifiedAt`.
2. **Human-in-the-Loop Staging Isolation:**
   Scraped, AI-extracted, or external-feed records MUST enter `RawOpportunityStaging` first—never directly into production `Opportunity`.
   - Records with `confidenceScore < 0.85` or missing critical fields (e.g., `deadline`) are automatically flagged for verification (`VERIFICATION_REQUIRED`).
   - Promotion to production `Opportunity` happens strictly through the explicit Admin Promotion workflow (`/api/v1/admin/promote/:stagingId`), recording `verifiedBy` and `lastVerifiedAt`.

## 4. Testing & Non-Regression Policy
- Never break existing passing tests (`shared`, `backend`, `frontend`).
- Legacy question files (`backend/src/models/question.model.ts`, `backend/src/services/question.service.ts`) remain untouched until explicitly deprecated.
- Every new vertical slice must compile cleanly (`npm run build` across `shared`, `backend`, `frontend`) and pass its integration tests.
