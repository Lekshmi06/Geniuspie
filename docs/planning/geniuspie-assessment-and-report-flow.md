# GeniusPie — Assessment Engine, Multimodal Interaction & PDF Report Architecture

> **Document Status:** Planning & Architectural Specification  
> **Version:** 1.0.0-PROVISIONAL  
> **Date:** October 2026  
> **Target Audience:** Psychometric Advisors, Assessment Engineers, Backend Architects  
> **Maturity / Review Level:** Pending Employer Approval  

---

## 1. Requirement Classification & Integrity Mandate

In accordance with system design principles, all assessment mechanics, scoring algorithms, and report generation workflows are explicitly labeled:

* **[Confirmed]**: Architectural constraints confirmed in project scope (e.g., deterministic scoring, asynchronous PDF generation, MERN stack integration).
* **[Proposed]**: Engineering designs, queue architectures, data schemas, and worker pipelines formulated to achieve product goals.
* **[Inferred]**: Technical prerequisites (e.g., rendering a 60-page graphical PDF requires background worker isolation and Redis queuing).
* **[Pending Approval]**: Unverified age brackets, provisional question item counts, psychometric categories, scoring rubrics, and audio recording requirements.

> [!IMPORTANT]
> **Psychometric Evidence Notice**:  
> GeniusPie does **not** invent psychometric validity, scoring weights, or clinical interpretations. In the absence of employer-provided standardized test norm tables and validated psychometric item banks, all item distributions and category names in this document are presented as **provisional engineering models** designed to validate the technical delivery pipeline.

---

## 2. Age-Based Assessment Engine

### 2.1 Age Bands & Assessment Versions

```mermaid
flowchart TD
    subgraph AssessmentRouting["Age & Purpose Calibration"]
        DOB[User / Child Date of Birth] --> CalcAge[Deterministic Age Calculation]
        Goal[Stated Educational / Career Goal] --> Matrix[Assessment Routing Matrix]
        CalcAge --> Matrix
    end

    subgraph Versions["Versioned Assessment Kits"]
        Matrix -->|Age 3–6| V1["Early Explorer Kit (Level 1)<br/>50 Items • Audio Voiceover • Visual Patterns"]
        Matrix -->|Age 7–12| V2["Junior Aptitude Kit (Level 2)<br/>50 Items • Interactive Matching • Basic Logic"]
        Matrix -->|Age 13–17| V3["Secondary Stream Kit (Level 3)<br/>100 Items • STEM / Humanities / Spatial"]
        Matrix -->|Age 18–24| V4["Higher Ed Specialist Kit (Level 4)<br/>100 Items • Quantitative / Analytical / Work Values"]
        Matrix -->|Age 25+| V5["Adult Career Pivot Kit (Level 5)<br/>100 Items • Strategic Logic / Adaptability"]
    end

    subgraph StateMachine["Session State Machine"]
        V1 & V2 & V3 & V4 & V5 --> Start["POST /attempts/start"]
        Start --> InProgress["In-Progress (Auto-save every item)"]
        InProgress -->|Network Drop / User Pause| Paused["Paused (Timer Frozen, TTL 72h)"]
        Paused -->|User Resumes| InProgress
        InProgress -->|Final Answer / Timeout| FinalSubmit["POST /attempts/submit"]
    end

    subgraph Scoring["Scoring Pipeline"]
        FinalSubmit --> Validate["Integrity & Completeness Check"]
        Validate --> DeterministicScore["Deterministic Rubric Scoring Engine"]
        DeterministicScore --> Standardize["Percentile & Stanine Calculation"]
        Standardize --> StoreResults[("Save to MongoDB & Trigger Report")]
    end
```

### 2.2 Question Item Counts & Known Discrepancies
* **Stated Employer Requirement [Provisional / Pending Approval]**:
  - **Ages 3–12**: 50 questions
  - **Other Age Groups (13+)**: 100 questions
* **Existing Codebase Baseline**: In `frontend/src/views/GeniusTestView.tsx`, the prototype UI lists **70 questions** (20 Cognitive/Spatial + 15 STEM/Numerical + 15 Creativity/Verbal + 20 Personality/Work Values) with a 50-minute duration.
* **Architectural Strategy**: The question-selection engine reads dynamic rules from `AssessmentDefinition.sections[].itemCount` in MongoDB. The platform does not hardcode question counts, allowing the employer to adjust counts to 50, 70, or 100 without code refactoring.

### 2.3 Provisional Assessment Categories & Question Distribution

| Module Code | Category Name | Target Cognitive Dimension | 50-Item Distribution (Ages 3–12) | 100-Item Distribution (Ages 13+) | Measurement Methodology |
| :---: | :--- | :--- | :---: | :---: | :--- |
| **COG-SPAT** | Cognitive & Spatial Reasoning | Mental rotation, 2D/3D matrices, pattern completion. | 16 Items | 25 Items | Raven-style progressive matrices, folding tasks. |
| **STEM-NUM** | Quantitative & Computational Logic | Numerical sequencing, mathematical deduction, algorithmic flow. | 12 Items | 25 Items | Arithmetic logic, graph interpretation, logic grids. |
| **VERB-CR** | Verbal Synthesis & Abstract Reasoning | Analogies, lexical context, categorical classification. | 12 Items | 25 Items | Verbal analogies, sentence logic, odd-one-out. |
| **PSY-VAL** | Behavioral Drivers & Work Orientation | Career interests, collaborative style, problem-solving habits. | 10 Items | 25 Items | Likert-scale preference statements, scenario dilemmas. |
| **TOTAL** | — | — | **50 Items** | **100 Items** | — |

*Note: Item weights, subcategory hierarchies, and norming curves must be validated against licensed psychometric materials.*

### 2.4 Question Selection, Difficulty & Progression Rules
1. **Fixed Standardized Sequence vs. Computerized Adaptive Testing (CAT)**:
   - For initial deployment (MVP / Phase 5), assessments utilize a **pre-calibrated, fixed-order standardized form** to guarantee deterministic reproducibility across all test takers.
   - Dynamic adaptive testing (Item Response Theory / IRT) is planned for future phases upon empirical calibration of item difficulty parameters ($a, b, c$ parameters).
2. **Session Persistence & State Handling**:
   - Each answer selection emits an optimistic auto-save payload to `POST /attempts/:id/answers`.
   - Timer counts down on both frontend and backend. The backend enforces an anti-tamper server timestamp: $\text{serverExpiry} = \text{startTime} + \text{durationSec} + 120\text{s grace period}$.
   - Pause/Resume: Users may pause up to 3 times for a maximum accumulated pause duration of 72 hours before the attempt is flagged expired.

---

## 3. Multimodal Question Types & Voice/Audio Analysis

### 3.1 Supported Multimodal Interaction Types

```mermaid
classDiagram
    class BaseQuestion {
        +string id
        +string code
        +string category
        +int ageMin
        +int ageMax
        +string promptText
        +string promptAudioUrl
        +string promptImageUrl
        +string questionType
        +int timeLimitSec
        +AccessibilityOptions accessibility
    }

    class MultipleChoiceQuestion {
        +List~Option~ options
        +string correctOptionId
        +int points
    }

    class MatrixPatternQuestion {
        +string matrixGridImageUrl
        +List~Option~ candidatePieces
        +string correctPieceId
    }

    class DragDropOrderQuestion {
        +List~DraggableItem~ items
        +List~string~ correctSequence
    }

    class PictureMatchQuestion {
        +List~PictureTarget~ targets
        +List~PictureSource~ sources
        +Map correctPairs
    }

    class AudioListeningQuestion {
        +string audioTrackUrl
        +int maxReplaysAllowed
        +List~Option~ comprehensionOptions
    }

    class SpokenVoiceQuestion {
        +int maxRecordingSec
        +string promptAudioScript
        +EvaluationCriteria rubrics
    }

    BaseQuestion <|-- MultipleChoiceQuestion
    BaseQuestion <|-- MatrixPatternQuestion
    BaseQuestion <|-- DragDropOrderQuestion
    BaseQuestion <|-- PictureMatchQuestion
    BaseQuestion <|-- AudioListeningQuestion
    BaseQuestion <|-- SpokenVoiceQuestion
```

### 3.2 Multimodal Specifications Matrix

| Question Type | Data Structure & Media | User Response Action | Scoring Method | Accessibility Alternative | Age Suitability |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Standard Multiple Choice** | Text prompt + 4 text/image option objects. | Radio button click / Keyboard 1–4. | Exact string match with `correctOptionId`. Binary (0 or 1). | Full screen-reader support via ARIA radiogroup. | Ages 7 to Adult. |
| **Visual Matrix / Spatial Pattern** | 3x3 matrix image (PNG/SVG) + 6 candidate fill pieces. | Click candidate piece to populate missing matrix slot. | Exact match with target piece ID. Binary (0 or 1). | Textual description of pattern logic for visually impaired users. | Ages 5 to Adult. |
| **Audio Playback & Listening** | High-fidelity MP3/AAC audio clip + comprehension question. | Listen via in-app player (max 2 replays); click option. | Exact match on comprehension item. | Full synchronous text transcript provided. | Ages 3 to Adult. |
| **Picture Matching & Ordering** | 4 to 6 draggable illustrated cards with visual scenes. | Touch/mouse drag-and-drop into chronological order. | Levenshtein sequence distance or exact positional match. | Keyboard number ordering (e.g., inputting "1, 3, 2, 4"). | Ages 3 to 12. |
| **Interactive Logic Grid** | 2D relational grid with deductive clues. | Toggle checkmark / cross on intersection cells. | 100% matrix truth-table match. | Relational bullet-point statements with drop-down selectors. | Ages 13 to Adult. |
| **Spoken Voice Response [Pending Approval]** | Audio prompt + microphone recorder widget. | Record 15–45 second spoken answer; preview and submit. | Speech-to-text transcription + keyword semantic matching OR human scoring. | Text area submission allowing typed responses. | Pending Employer Review. |

### 3.3 Deep Analysis: The "Smule-Like" Audio Requirement [Pending Clarification]
The employer's briefing referenced an **audio or voice-based experience, possibly similar to Smule**. Because Smule is primarily a social karaoke and pitch-correction singing platform, this reference is highly ambiguous in an educational aptitude context.

#### Potential Architectural Interpretations & Risk Assessment:

```mermaid
flowchart TD
    SmuleMention["Briefing Mention: 'Audio / Voice similar to Smule'"] --> Analysis{Potential Interpretations}
    
    Analysis --> Opt1["Interpretation A: Gamified Pitch, Melody & Rhythm Aptitude<br/>(Musical & Auditory Cognition)"]
    Analysis --> Opt2["Interpretation B: Interactive Audio Prompts with Dynamic Voiceover<br/>(Audiobook / Duolingo-style Narration)"]
    Analysis --> Opt3["Interpretation C: Spoken Oral Fluency & Pronunciation Assessment<br/>(Language Proficiency & Phonics for Kids)"]
    Analysis --> Opt4["Interpretation D: Social Audio Karaoke / Singing Feature<br/>(Recreational Community Feature)"]

    Opt1 --> Eval1["Feasible via Web Audio API FFT pitch analysis.<br/>Requires psychometric basis for musical aptitude."]
    Opt2 --> Eval2["Highly Recommended & Low Risk.<br/>Greatly aids young children (ages 3-8) who cannot read yet."]
    Opt3 --> Eval3["Technically feasible via Whisper STT.<br/>Significant COPPA/GDPR child voice privacy compliance hurdles."]
    Opt4 --> Eval4["Contradicts core cognitive/career guidance mission.<br/>High complexity; not recommended for MVP."]
```

* **Architectural Recommendation**: Treat **Interpretation B (Interactive Voice Prompts & Audio-guided Tests)** as the immediate baseline for children ages 3–8. Treat **Interpretation A (Auditory/Pitch Aptitude)** as an optional module if the employer has a musical curriculum. Flag this explicitly in `geniuspie-employer-review-questions.md` as **Decision Item 2**.

---

## 4. Deterministic Scoring & Results Architecture

### 4.1 Scoring Engine Pipeline
To ensure scientific integrity and legal defensibility, the scoring engine operates as a **pure, side-effect-free mathematical calculation**:

$$\text{Raw Category Score} (C) = \sum_{i \in C} \text{Points}(i) \times \text{Weight}(i)$$

$$\text{Category Percentage} (C) = \left( \frac{\text{Raw Category Score} (C)}{\text{Max Category Score} (C)} \right) \times 100$$

$$\text{Standardized Percentile} (P) = \Phi\left( \frac{\text{Raw Score} - \mu_{\text{age}}}{\sigma_{\text{age}}} \right) \times 100$$

*(Where $\mu_{\text{age}}$ and $\sigma_{\text{age}}$ represent validated normative means and standard deviations from approved psychometric tables).*

```mermaid
flowchart LR
    Attempt[Completed Assessment Attempt] --> AntiCheat{Integrity Validation}
    AntiCheat -- Pass --> CalcRaw[Calculate Raw Scores per Category]
    AntiCheat -- Fail --> AuditFlag[Flag for Manual Review]
    
    CalcRaw --> ApplyRubric[Apply Immutable Scoring Rubric vX.Y]
    ApplyRubric --> NormTables[Look Up Age Norm Tables]
    NormTables --> Percentiles[Compute Percentiles & Stanines]
    
    Percentiles --> Consistency[Calculate Reliability Index]
    Consistency --> ResultRecord[Create Immutable AssessmentResult]
    ResultRecord --> DB[(Persist in MongoDB)]
```

### 4.2 Response Validation & Anti-Gaming Checks
Before an attempt is scored, the backend executes three deterministic integrity checks:
1. **Minimum Response Latency**: Flags questions answered in $< 1.2$ seconds (indicative of rapid random clicking). If $> 30\%$ of items fail this check, the result reliability index is downgraded to `"Low / Invalid"`.
2. **Completeness Check**: Verifies that 100% of mandatory items have recorded responses.
3. **Session Invariance**: Confirms that item IDs submitted match the exact item list originally issued in the attempt payload.

---

## 5. Personalized PDF Report Generation (45–60 Page Scale)

### 5.1 The 45–60 Page Scale Challenge & Section Architecture
The employer has specified a **45–60-page maximum comprehensive personalized report**. Generating a document of this magnitude dynamically without padding requires a deeply structured modular dossier:

```mermaid
flowchart TD
    subgraph ReportSections["Comprehensive 45–60 Page Report Structure"]
        S1["Section 1: Executive Dossier & Cognitive Profile (Pages 1–5)<br/>Cover, Executive Summary, Composite Score Wheel, Stanine Grid"]
        S2["Section 2: Deep Cognitive Dimension Breakdown (Pages 6–18)<br/>Spatial Reasoning, Quantitative Logic, Verbal Synthesis, Working Memory"]
        S3["Section 3: Behavioral Drivers & Psychometric Profile (Pages 19–28)<br/>Holland RIASEC Clusters, Collaboration Indices, Leadership Tendencies"]
        S4["Section 4: Primary & Secondary Career Clusters (Pages 29–42)<br/>Top 5 Matched Fields, Emerging Tech Tracks, Global Market Outlook"]
        S5["Section 5: Academic & University Roadmaps (Pages 43–52)<br/>Recommended Degrees, Target Institutions, High School Course Map"]
        S6["Section 6: Action Plan & Skill Growth Playbook (Pages 53–58)<br/>Daily Cognitive Exercises, Reading Lists, Recommended Extracurriculars"]
        S7["Section 7: Psychometric Methodology & Disclaimers (Pages 59–60)<br/>Scoring Rubrics, Standard Error of Measurement, Legal Disclaimers"]
    end
```

### 5.2 Age-Differentiated Report Variations
1. **Young Child Report (Ages 3–12 / 20–30 Pages Proposed)**: Targeted at parents. Focuses on learning styles, visual vs. auditory strengths, curiosity fostering, and playful extracurricular recommendations. *(Note: 60 pages for a 4-year-old would produce artificial padding; a 20–30 page dossier is architecturally recommended for early childhood).*
2. **High School Student Report (Ages 13–17 / 45–55 Pages)**: Emphasizes academic stream selection (STEM vs. Arts vs. Commerce), college entrance exams, target universities, and scholarship opportunities.
3. **College Student & Adult Report (Ages 18+ / 50–60 Pages)**: Comprehensive industry career matching, postgraduate specializations, salary bands, and strategic skill-gap analyses.

### 5.3 Asynchronous PDF Rendering Architecture (BullMQ + Puppeteer)

Rendering a 60-page vector-heavy document with high-DPI charts takes between 15 and 45 seconds and consumes 250MB–600MB of RAM. **It must never run synchronously on the main Express API thread.**

```mermaid
sequenceDiagram
    autonumber
    actor User as User / Guardian
    participant API as Backend API (/api/v1)
    participant Redis as Redis (BullMQ Queue)
    participant Worker as PDF Worker Pool (Puppeteer)
    participant S3 as Private Object Storage (S3/MinIO)
    participant DB as MongoDB
    
    User->>API: POST /reports/generate/:attemptId
    API->>DB: Check attempt status & verify completion
    API->>DB: Create ReportJob (status: "queued")
    API->>Redis: Enqueue Job { jobId, attemptId, templateVersion: "v1.0" }
    API-->>User: 202 Accepted { jobId, status: "queued", estimatedTimeSec: 30 }
    
    Redis->>Worker: Dequeue Job
    Worker->>DB: Fetch AssessmentResult + Profile details
    Worker->>Worker: Render HTML/React Template with Chart.js / SVG
    Worker->>Worker: Puppeteer headless Chrome: page.pdf({ format: 'A4', printBackground: true })
    Worker->>S3: Upload PDF stream to private bucket /reports/:reportId.pdf
    Worker->>DB: Update ReportJob (status: "completed", s3Key: "...")
    Worker-->>Redis: Job Done
    
    User->>API: GET /reports/jobs/:jobId (or via WebSocket notification)
    API-->>User: { status: "completed", reportId: "REP-2026-X" }
    User->>API: GET /reports/:reportId/download
    API->>S3: Generate Presigned URL (15-min TTL)
    API-->>User: { downloadUrl: "https://s3.../signed-params" }
```

### 5.4 Grounded AI Narrative Generation & Hallucination Prevention
To fill personalized narrative sections without human ghostwriters, the PDF worker incorporates an AI Narrative Pipeline with **strict architectural guardrails**:

```
Raw Scores (e.g., Spatial: 92%, Verbal: 68%) 
        ↓ 
Deterministic Rule Engine (Maps scores to archetype: "Spatial-System Architect")
        ↓
Strict System Prompt (Supplies ONLY structured JSON facts; forbids inventing data)
        ↓
LLM Narrative Synthesis (Generates explanatory prose explaining the archetype)
        ↓
Regex & Schema Output Validator (Validates against banned phrases and medical claims)
        ↓
Injected into HTML Template for PDF Compilation
```

* **Strict Prompt Rule**: *"You are an educational reporting agent. You will be provided with deterministic scores in JSON format. You are strictly forbidden from altering numerical scores, diagnosing medical or psychological conditions, or claiming definitive life outcomes. Your sole task is to explain the stated strengths in encouraging, actionable language."*

---

## 6. Conversational AI Career Guidance Counselor

### 6.1 System Gateway & Grounding Architecture

```mermaid
flowchart TD
    UserQuery[User Question / Query] --> APIGateway["POST /api/v1/counselor/chat"]
    APIGateway --> GuardFilter{Safety & Age Guardrail}
    
    GuardFilter -- Flagged Inappropriate --> SafeReply["Pre-scripted Safe Rejection"]
    GuardFilter -- Passed --> ContextBuilder["Context Assembler Engine"]
    
    subgraph ContextAssembly["Context Assembler"]
        ProfileData["Profile Details (Age, Grade, Target Major)"]
        ScoreResults["Deterministic Assessment Result (Scores, Top Streams)"]
        CatalogData["Curated Careers, Scholarships & Admissions DB"]
        History["Last 6 Turns of Chat History"]
    end
    
    ContextAssembly --> ContextBuilder
    ContextBuilder --> SanitizedPrompt["Constructed System + User Prompt"]
    
    SanitizedPrompt --> LLMProvider["AI Provider (Google Gemini 1.5 Pro / Claude Sonnet)"]
    LLMProvider --> StreamResponse["Streamed Response Parser"]
    StreamResponse --> FactCheck{Hallucination & Disclaimer Check}
    
    FactCheck -- Appends Disclaimer --> ReturnUI["Render in Frontend Chat Drawer"]
```

### 6.2 Core Capabilities & Guardrails

| Capability | Architectural Implementation | Guardrail / Constraint |
| :--- | :--- | :--- |
| **Explain Assessment Scores** | Injects user's verified `AssessmentResult` into system context. | Must never contradict report percentiles; explains terms like "Stanine" or "Spatial Acuity" simply. |
| **Suggest Career Paths** | Matches top score clusters against GeniusPie's curated Career Catalog. | Must present paths as options to explore, never as destiny: *"Based on your strengths, here are 3 exciting areas to investigate..."* |
| **Recommend Courses & Skills** | Pulls from curated Learn & Practice modules and recognized university degrees. | Forbids recommending unaccredited paid third-party courses unless listed in approved catalog. |
| **Scholarship & Admissions Search** | Vector/keyword search against internal scholarship database. | Verifies eligibility criteria (grade, region) before suggesting a grant. |
| **Uncertainty Communication** | Prompt instructs agent to express epistemic humility. | Injects: *"Every individual has multifaceted talents that tests only partially measure. Exploring hands-on projects is the best test of fit."* |
| **Human Escalation Trigger** | Detects high emotional distress, complex financial aid questions, or parental anxiety. | Prompts: *"This sounds like an important crossroad. Would you like to schedule a 1-on-1 session with our accredited counselor Dr. Aris Thorne?"* |

### 6.3 Child Safety & Parental Oversight Mode
* **Under 13 Years**: Direct, open-ended conversational AI chat is **disabled by default**.
* **Family Mode**: The AI Counselor interacts with the parent, framing all suggestions around child developmental activities: *"Here are 3 creative building games that help develop your 8-year-old's spatial-visual instincts."*
* **Ages 13–17**: Interacts in "Student Advisor Mode" with a persistent disclaimer and session transcripts visible to the linked parent.
