# GeniusPie — Prioritized Employer Review & Strategic Decision Register

> **Document Status:** Planning & Architectural Specification  
> **Version:** 1.0.0-PROVISIONAL  
> **Date:** October 2026  
> **Target Audience:** Employer, Product Leadership, Psychometric Advisors, Technical Steering Committee  
> **Review Objective:** Formal approval and clarification of critical product, psychometric, and architectural decisions before engineering execution commences.  

---

## Executive Summary

During the Day 3 product architecture and workflow analysis, our engineering team inspected the active codebase (`frontend`, `backend`, and `shared`), reviewed the project parameters, and identified several structural discrepancies, open product questions, and technical decision points.

To ensure rapid alignment and prevent rework, this register prioritizes **11 critical decision blocks** into three impact tiers:
* **Tier 1 (Blocking Architecture & Psychometrics)**: Items 1 to 4 must be decided before database schemas and scoring pipelines are frozen.
* **Tier 2 (Core User Experience & Cloud Services)**: Items 5 to 8 dictate infrastructure scaling, third-party vendor selection, and licensing costs.
* **Tier 3 (Commercialization & Compliance)**: Items 9 to 11 define legal consent, monetization, and Phase 1 MVP release boundaries.

---

## Tier 1: Blocking Architecture & Psychometric Decisions

### Decision 1: Age Bands, Question Item Counts & Prototype Discrepancy
* **Classification**: **[Pending Approval / Contradiction Recorded]**
* **Context & Discrepancy**:
  - The Day 3 Prompt specifies:
    - **Ages 3–12**: 50 questions
    - **Other Age Groups (13+)**: 100 questions
  - The existing Day 2 frontend prototype (`GeniusTestView.tsx`) configures **70 questions** (20 Cognitive/Spatial + 15 STEM + 15 Verbal + 20 Personality) with a 50-minute timer.
* **Engineering Impact**: Determining item counts governs test-taking fatigue (especially for 3–5 year olds), database indexing, test duration timers, and scoring normalization curves.
* **Questions for Employer**:
  1. *Should we officially adopt the 50/100 item split, or should we retain the 70-item structure currently visible in the UI prototype?*
  2. *For ages 3–6, is 50 questions too demanding for young attention spans? Should this band be subdivided (e.g., 25–30 visual items for ages 3–6, and 50 items for ages 7–12)?*
* **Architectural Recommendation**: Structure `AssessmentDefinition` in MongoDB with dynamic section item counts so parameters remain configurable via admin without code refactoring.

---

### Decision 2: Clarification of the "Smule-Like" Audio Requirement
* **Classification**: **[Pending Approval / Ambiguity Recorded]**
* **Context**:
  - The project brief mentions an *audio or voice-based experience, possibly similar to Smule*.
  - Smule is a consumer karaoke/pitch-matching and social singing app. In an educational/cognitive diagnostic context, this requirement is highly ambiguous.
* **Potential Options Analyzed**:
  - **Option A (Auditory & Musical Aptitude)**: Gamified pitch discrimination, rhythm repetition, or auditory memory tasks using browser Web Audio API FFT analysis.
  - **Option B (Audio-Guided Narration & Visual Cues)**: High-production voiceover narration and character audio reading questions aloud for young children (ages 3–8) who cannot read fluently.
  - **Option C (Spoken Oral Response & Phonics Assessment)**: Child speaks an answer into the microphone; evaluated via Speech-to-Text (STT) for vocabulary and articulation.
  - **Option D (Social Karaoke / Singing App)**: A recreational music feature.
* **Questions for Employer**:
  1. *What specific capability or user experience was intended by the "Smule-like" audio comparison?*
  2. *Is this intended as a diagnostic tool (evaluating musical/phonetic aptitude) or as an accessibility/narration enhancement for young learners?*
  3. *Are we authorized to capture and store children's microphone audio recordings given COPPA/GDPR-K voice privacy restrictions?*
* **Architectural Recommendation**: Implement **Option B (Audio-Guided Voiceovers)** immediately for children ages 3–8. Defer spoken microphone recording until privacy policies and evaluation rubrics are formally approved.

---

### Decision 3: Source Materials for Assessment Categories & Psychometric Norm Tables
* **Classification**: **[Pending Approval / Missing Material Recorded]**
* **Context**:
  - The prototype outlines 4 provisional categories: *Cognitive & Spatial Reasoning*, *STEM & Numerical*, *Creativity & Verbal*, and *Personality & Work Values*.
  - To compute valid percentiles, stanines, or career matches, the system requires validated item banks, correct answers, item weights, and normative mean/deviation tables ($\mu, \sigma$) by age group.
* **Engineering Impact**: Without authoritative psychometric tables, any computed score is purely illustrative and cannot be presented as a validated diagnostic.
* **Questions for Employer**:
  1. *Will the employer provide a licensed or validated psychometric test syllabus and scoring rubric, or should we develop an illustrative, mock test bank for staging demonstration?*
  2. *Are there specific clinical or academic frameworks preferred (e.g., Holland RIASEC for careers, Cattell-Horn-Carroll [CHC] for cognitive abilities, Big Five for personality)?*
* **Architectural Recommendation**: Deliver a deterministic, versioned scoring engine with seed mock items, ready to ingest the official question banks and norm tables via JSON import once provided.

---

### Decision 4: 45–60 Page Comprehensive PDF Report Scale & Sample Dossiers
* **Classification**: **[Pending Approval / Technical Challenge Recorded]**
* **Context**:
  - The requirement calls for a **45–60-page maximum personalized diagnostic report**.
  - A 60-page report requires substantial, high-density analytical content to prevent repetitive visual padding. Furthermore, rendering a 60-page vector-heavy document takes 15–45 seconds and significant memory.
* **Questions for Employer**:
  1. *Are there existing sample reports from legacy or partner programs that we should model? (None were found in the current workspace).*
  2. *Should young children (ages 3–8) also receive a 45–60 page report, or should their report be a condensed 15–25 page "Early Developmental & Parenting Guide"?*
  3. *What specific sections must appear in the 60-page dossier?*
* **Architectural Recommendation**: Adopt the 7-section modular report structure detailed in `geniuspie-assessment-and-report-flow.md`. Implement asynchronous rendering using BullMQ workers and Puppeteer to prevent API blocking.

---

## Tier 2: Core User Experience & Cloud Services

### Decision 5: AI Career Guidance Counselor Scope & Guardrails
* **Classification**: **[Proposed / Pending Approval]**
* **Context**:
  - The AI Counselor must explain assessment results, answer questions about careers, and recommend next steps without making unsupported life predictions or medical claims.
* **Questions for Employer**:
  1. *Which LLM provider is preferred for the AI gateway (Google Gemini 1.5 Pro, Anthropic Claude 3.5 Sonnet, or OpenAI GPT-4o)?*
  2. *Should direct AI conversation be completely blocked for children under 13, routing interactions exclusively through a parent-facing "Family Developmental Advisor"?*
  3. *What monthly token expenditure or user query rate limit is budgeted for conversational advisory sessions?*
* **Architectural Recommendation**: Enforce Google Gemini 1.5 Pro with structured system prompts, strict context injection, and complete conversational lockdown for users under 13 unless supervised via parental mode.

---

### Decision 6: Data Sourcing for Scholarships, Admissions & Careers
* **Classification**: **[Pending Approval]**
* **Context**:
  - The frontend features directories for international scholarships, university admissions timelines, and emerging careers.
* **Questions for Employer**:
  1. *Will scholarship and university admissions data be curated manually by an internal operations team via an admin CMS, or are there external API subscriptions (e.g., CollegeBoard, Peterson's, Fastweb) to integrate?*
  2. *What geographic regions should be prioritized (e.g., North America, UK/Europe, India/Asia-Pacific)?*
* **Architectural Recommendation**: Build an internal MongoDB-backed catalog with rich filtering, seeded with high-quality curated opportunities, and provide admin CRUD endpoints for ongoing catalog expansion.

---

### Decision 7: 1-on-1 Human Consultation & Video Provider Integration
* **Classification**: **[Pending Approval]**
* **Context**:
  - Users can browse accredited mentors and book 45-minute 1-on-1 HD video advisory sessions.
* **Questions for Employer**:
  1. *Is the video consultation conducted directly inside the GeniusPie platform (e.g., via Daily.co or Twilio WebRTC), or via external meeting links (Zoom/Google Meet)?*
  2. *Are consultations included in the assessment fee, or are they billed separately as premium add-ons?*
* **Architectural Recommendation**: Design the data model to support both embedded WebRTC rooms and external meeting URLs, keeping video provider credentials configurable via environment variables.

---

### Decision 8: Practice Drills & Gamification Structure
* **Classification**: **[Proposed / Pending Approval]**
* **Context**:
  - The "Learn & Practice" center offers daily spatial, quantitative, and verbal workouts with XP and progress tracking.
* **Questions for Employer**:
  1. *Should practice drills be open to all users before taking the Genius Test, or unlocked specifically to target weak areas identified in the assessment report?*
  2. *Is there an XP/gamification reward system planned (e.g., badges, certificates, streak counters)?*
* **Architectural Recommendation**: Allow basic drill practice immediately for onboarding engagement, while generating custom "Personalized Recommended Drills" upon assessment completion.

---

## Tier 3: Commercialization, Compliance & MVP Release

### Decision 9: Child Privacy & Verifiable Parental Consent Mechanism
* **Classification**: **[Inferred Legal Requirement / Pending Approval]**
* **Context**:
  - Operating an assessment platform evaluating children ages 3–12 engages COPPA (US), GDPR-K (Europe), and the Digital Personal Data Protection Act (DPDP Act, India).
* **Questions for Employer**:
  1. *What method of Verifiable Parental Consent (VPC) is mandated by your legal counsel (e.g., email verification loop, government ID upload, or nominal credit card transaction)?*
  2. *Are school-based group administrations planned, where schools provide parental consent in loco parentis?*
* **Architectural Recommendation**: Implement an email verification loop for MVP stage, storing immutable consent records (`GuardianConsent`) with timestamp, IP address, and scope.

---

### Decision 10: Monetization & Payment Gateway Integration
* **Classification**: **[Pending Approval]**
* **Context**:
  - Assessment packages, 60-page PDF dossiers, and mentor video sessions represent primary monetization opportunities.
* **Questions for Employer**:
  1. *Which payment gateways should be supported (Stripe for international, Razorpay for India/South Asia)?*
  2. *What is the commercial pricing tier structure (e.g., Free diagnostic preview vs. Paid full report; individual purchases vs. annual family subscriptions)?*
* **Architectural Recommendation**: Build billing-ready user records with placeholder subscription status fields, deferring payment gateway webhook integration to Phase 8.

---

### Decision 11: MVP Scope vs. Phase 2 Scope Boundaries
* **Classification**: **[Pending Approval]**
* **Context**:
  - Delivering all 10 modules simultaneously across all age groups and multimodal question types represents a significant development timeline.
* **Questions for Employer**:
  1. *Which single age group and workflow constitutes the core MVP for initial stakeholder demonstration? (Recommendation: High School Students ages 13–17 seeking stream selection).*
  2. *Can spoken voice recording and deep musical pitch analysis be deferred to Phase 2, focusing Phase 1 on visual, text, and audio-prompt testing?*

---

## Summary Matrix of Required Approvals

| # | Decision Item | Urgency | Impacted Component | Recommended Default Path |
| :-: | :--- | :---: | :--- | :--- |
| **01** | Item Counts (50/100 vs. 70) | **High** | Database Schemas & Timers | Dynamic configuration in MongoDB definition. |
| **02** | "Smule-like" Audio Meaning | **High** | Media Pipeline & Privacy | Audio voiceovers for kids; defer voice recording. |
| **03** | Psychometric Rubrics & Tables | **High** | Scoring Engine & Norming | Deterministic engine with seed mock rubrics. |
| **04** | 45–60 Page Report Specs | **High** | BullMQ & Puppeteer Worker | Modular 7-section layout; age-tailored scale. |
| **05** | AI Counselor Provider & Scope | Medium | AI Gateway & Cost Control | Gemini 1.5 Pro; parental gate for minors. |
| **06** | Catalog Sourcing Strategy | Medium | MongoDB Catalog Collections | Curated internal catalog with Admin CMS. |
| **07** | Video Consultation Mode | Medium | Consultation Booking Logic | Daily.co embedded room or external meeting URL. |
| **08** | Learn & Practice Rules | Low | Progress Tracking | Unlocked drills + report-recommended paths. |
| **09** | Parental Consent Method | **High** | Auth & Registration Flow | Double opt-in email loop with audit trail. |
| **10** | Payment Gateway Choice | Low | Checkout & Invoicing | Stripe / Razorpay modular webhook adapter. |
| **11** | MVP Scope Agreement | **High** | Sprint Planning & Roadmap | High School Stream Selection (Ages 13–17). |
