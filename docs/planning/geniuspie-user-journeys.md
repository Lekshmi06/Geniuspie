# GeniusPie — User Types, Use Cases & Registration Workflows

> **Document Status:** Planning & Architectural Specification  
> **Version:** 1.0.0-PROVISIONAL  
> **Date:** October 2026  
> **Target Audience:** Product Management, UX Design, Backend Engineering  
> **Maturity / Review Level:** Pending Employer Approval  

---

## 1. Requirement Classification & Core Principles

In alignment with GeniusPie's architecture standards, all user experience patterns and persona definitions are explicitly classified:

* **[Confirmed]**: Target personas and core service categories verified in project briefs and active frontend views (`frontend/src/views`).
* **[Proposed]**: Recommended journey patterns, state transitions, and guardian-child profile management architectures.
* **[Inferred]**: Essential legal and behavioral deductions (e.g., young children cannot legally contract or hold independent financial accounts).
* **[Pending Approval]**: Specific age thresholds, consent mechanisms, and role-based permissions requiring employer sign-off.

### Core Architecture Principle: Account Holder vs. Test Taker [Inferred / Proposed]
A foundational design requirement of GeniusPie is the strict separation between the **Account Holder** (the legal entity responsible for credentials, billing, consent, and subscription management) and the **Test Taker** (the individual whose cognitive aptitudes, responses, and traits are evaluated).

* For an adult, university student, or independent adolescent (above the age of digital consent), the Account Holder and Test Taker are the same individual.
* For a child (under 13 in the US/COPPA; under 16/18 under GDPR-K / India DPDP Act), the Account Holder is a verified Parent or Legal Guardian, while the Test Taker is a Child Profile linked under that guardian account.

---

## 2. Comprehensive User Persona Profiles

### 2.1 Persona 1: Young Child (Ages 3–12) [Confirmed Target / Parameters Pending Approval]
* **Account Relationship**: Sub-profile created and managed by an authenticated Parent/Guardian. The child does not hold independent login credentials or an email address.
* **Primary Objectives**: Participate in an engaging, gamified cognitive exploration; complete age-calibrated visual, auditory, and pattern-matching activities without anxiety.
* **Permissions**:
  - `assessment:take_assigned` (can take or resume a test initiated by guardian).
  - `practice:play_games` (can access age-appropriate practice drills).
  - **Restricted**: Cannot purchase services, book human consultations, configure account settings, view billing, or participate in open-ended AI chat without parental gate.
* **Dashboard Experience**: Playful, vibrant, friendly UI (accessible high-contrast buttons, audio voiceover prompts, avatar selection, simplified progress indicators like "star counters" instead of complex percentiles).
* **Available Services**: Genius Diagnostic (Early Childhood / Middle Childhood kit), Play & Practice drills.
* **Services Intentionally Excluded**: Career job market analytics, university scholarship databases, formal college application trackers.
* **Complete End-to-End Journey**:
  1. Parent logs into the parent portal and selects the child's profile.
  2. Parent launches the "Genius Early Discovery Assessment" in child mode.
  3. The child completes interactive visual/audio pattern tasks with audio-guided instructions.
  4. Upon completion, a celebratory completion screen appears with fun rewards (e.g., "Explorer Badge").
  5. The child is redirected to playful practice games; the child cannot view complex numerical diagnostic tables.
  6. The detailed 45–60-page PDF report and diagnostic metrics are delivered exclusively to the Parent's dashboard.

---

### 2.2 Persona 2: School Student (Ages 13–17 / Secondary & High School) [Confirmed Target]
* **Account Relationship**: Direct student account, with an optional or mandatory linked Guardian email depending on local legal age of consent (e.g., 13–16).
* **Primary Objectives**: Discover innate cognitive strengths; resolve high-school stream dilemmas (e.g., Science vs. Commerce vs. Humanities; STEM vs. Arts); explore university degree requirements.
* **Permissions**:
  - `assessment:take`, `assessment:view_own_reports`.
  - `ai_counselor:interact` (curated high-school academic mode).
  - `scholarships:search_and_bookmark`, `admissions:view_roadmap`.
  - `consultation:request_slot` (booking confirmation may require parent email approval for minors).
* **Dashboard Experience**: Sleek, inspiring academic dashboard emphasizing stream choices, cognitive percentiles, target majors, and upcoming admission preparation milestones.
* **Available Services**: Genius Aptitude Test, Full Diagnostic Report, AI Career Counselor (academic focus), Admissions Roadmap, Scholarships Directory, Human Mentorship, Practice Lab.
* **Complete End-to-End Journey**:
  1. Student registers, provides Date of Birth, and selects educational level ("Grade 10").
  2. Selects primary objective: *"Choosing the right academic stream for Grade 11/12."*
  3. Assessment engine assigns the 100-question High School Diagnostic version.
  4. Student takes the test (can pause and resume within a 72-hour window).
  5. Deterministic scoring calculates spatial, numerical, verbal, and abstract indices.
  6. PDF report is generated; student reviews their cognitive strengths and top-fit streams.
  7. Student interacts with the AI Counselor: *"Why is Robotics recommended over Pure Mathematics for my profile?"*
  8. AI Counselor explains the result using grounded report data and suggests 3 reach universities and relevant scholarship deadlines.

---

### 2.3 Persona 3: College / University Student (Ages 18–24) [Confirmed Target]
* **Account Relationship**: Fully independent adult account holder.
* **Primary Objectives**: Validate current major; identify specialized post-graduate disciplines or career tracks; find master’s degree scholarships; map out corporate or research internships.
* **Permissions**:
  - Full access to all assessment, report, career exploration, scholarship application, and consultation booking capabilities.
* **Dashboard Experience**: Professional, career-forward interface emphasizing industry growth rates, corporate salary benchmarks, graduate school roadmaps, and 1-on-1 industry mentor slots.
* **Available Services**: Genius Diagnostic (College/Young Adult edition), Diagnostic PDF Report, AI Career Guidance Counselor (Industry/Grad School mode), Scholarships, Admissions (Graduate/Postgraduate), 1-on-1 Expert Mentorship, Cognitive Drills.
* **Services Not Prioritized**: Secondary school stream selection, high-school standardized testing (SAT/ACT).
* **Complete End-to-End Journey**:
  1. Student signs up, inputs DOB (e.g., Age 20), selects *"Undergraduate Year 2 – Computer Science"*.
  2. Assessment purpose: *"Specialization selection and master's degree planning."*
  3. Completes assessment with an emphasis on advanced logic, algorithmic intuition, and work value orientation.
  4. Scoring identifies high quantitative modeling aptitude paired with high autonomy preferences.
  5. Report suggests *Quantitative Systems Architecture* and *Computational Finance*.
  6. Student books a 45-minute 1-on-1 video consultation with a verified Quant Systems Director via the platform.

---

### 2.4 Persona 4: Working Adult & Career Changer (Ages 25+) [Confirmed Target]
* **Account Relationship**: Fully independent adult account holder.
* **Primary Objectives**: Re-evaluate professional trajectories; assess cognitive adaptability for career switching; discover cross-disciplinary industries; identify professional certifications.
* **Permissions**:
  - Full self-service access across all adult diagnostic and career tools.
* **Dashboard Experience**: Executive, clean, and strategic interface emphasizing transferable skills, salary trends, executive education, and mid-career grants.
* **Available Services**: Genius Diagnostic (Adult Career Transition edition), Comprehensive Report, AI Career Guidance Counselor (Executive Coaching mode), Human Executive Mentorship, Career Directory.
* **Services Excluded / De-prioritized**: Undergraduate admissions roadmaps, youth scholarship alerts.
* **Complete End-to-End Journey**:
  1. Professional registers, enters DOB (Age 34), current field: *"Traditional Marketing Operations"*.
  2. Purpose: *"Pivot to AI Product Management or Tech Operations."*
  3. Assessment evaluates strategic reasoning, pattern synthesis, and risk tolerance.
  4. Results reveal high spatial-systems thinking and creative synthesis.
  5. AI Counselor maps out a 6-month reskilling bridge (specific certification credentials, portfolio projects).
  6. User downloads their 50-page personalized diagnostic dossier to discuss with an executive career coach.

---

### 2.5 Persona 5: Parent / Legal Guardian [Confirmed Target / Proposed Architecture]
* **Account Relationship**: Primary Account Holder with authority over one or more dependent child profiles.
* **Primary Objectives**: Safely supervise their child's educational assessment; understand their child's innate learning styles and potential; explore long-term schooling options, financial planning, and mentorship.
* **Permissions**:
  - `profile:create_child`, `profile:manage_child`, `consent:grant_or_revoke`.
  - `billing:manage`, `reports:view_and_download_for_child`.
  - `consultation:book_and_attend_with_child`.
* **Dashboard Experience**: Multi-profile family hub. Toggle effortlessly between individual child analytics, comparative family overviews, and developmental resources.
* **Available Services**: Multi-Child Profile Manager, Diagnostic Reports Archive, Parental Advice Guides, 1-on-1 Consultation Booking, Scholarship & Educational Financial Aid Planner.
* **Complete End-to-End Journey**:
  1. Parent registers account, provides parent DOB and verifies email.
  2. Dashboard prompts: *"Add a Learner Profile."*
  3. Parent creates profile for daughter (Age 8, Grade 3) and son (Age 15, Grade 10).
  4. System prompts verifiable parental consent for the 8-year-old before assessment unlock.
  5. Parent sits with the 8-year-old to complete the interactive test.
  6. Upon completion, the comprehensive diagnostic dossier is compiled.
  7. Parent reads the psychological and cognitive breakdown explaining the child's high spatial-visual aptitude and recommended extracurricular enrichment activities.
  8. Parent uses the "Family Advisor" AI mode to ask: *"What weekend robotics or art clubs match an 8-year-old with these spatial scores in our region?"*

---

### 2.6 Persona 6: Professional Counselor / Mentor [Confirmed Target]
* **Account Relationship**: Verified practitioner account (subject to administrative credential review and accreditation approval).
* **Primary Objectives**: Review assigned or booked student diagnostic dossiers prior to 1-on-1 video sessions; record confidential session notes; assign targeted action plans and practice modules.
* **Permissions**:
  - `mentor:manage_calendar_slots`, `consultation:conduct_video_session`.
  - `reports:view_assigned_student_dossier` (strictly for clients who have booked an active session).
  - `action_plan:assign_to_student`.
  - **Restricted**: Cannot access student billing details, private passwords, or unassigned student data.
* **Dashboard Experience**: Practitioner clinical/advisory portal with calendar management, upcoming appointment roster, student file quick-view, and action-plan editor.
* **Available Services**: Calendar Integration, HD Video Consultation Gateway, Student Dossier Inspector, Action Plan Builder.
* **Complete End-to-End Journey**:
  1. Counselor logs in, configures available 45-minute consultation slots for the week.
  2. Receives email and push notification: a high-school student has booked a session.
  3. Counselor opens the student's 55-page diagnostic PDF dossier within the secure viewer 24 hours prior to the call.
  4. Conducts 1-on-1 HD video session directly on the GeniusPie platform.
  5. Enters post-session action items (e.g., *"Focus on AP Calculus BC; apply for Turing-Euler Fellowship by Nov 20"*).
  6. Student's dashboard updates immediately with the counselor's customized action items.

---

### 2.7 Persona 7: Administrator [Confirmed Target]
* **Account Relationship**: Internal platform operations account with role-based security clearance.
* **Primary Objectives**: Maintain question bank items and versioning; audit scoring rules; oversee user accounts and child safety compliance; monitor report rendering queues and AI gateway costs.
* **Permissions**:
  - `admin:question_bank_crud`, `admin:scoring_rules_versioning`.
  - `admin:user_management`, `admin:audit_logs_view`.
  - `admin:worker_queue_monitor`, `admin:counselor_accreditation`.
* **Dashboard Experience**: Enterprise operations console with real-time health metrics, worker queue latencies, AI API expenditure meters, user growth analytics, and audit logs.
* **Available Services**: Question Bank CMS, System Health & Queue Inspector, User Directory & Compliance Audit, Mentor Approval Desk.

---

## 3. Registration, Authentication & Profile Flow

### 3.1 Step-by-Step Registration & Age Routing Pipeline

```mermaid
sequenceDiagram
    autonumber
    actor User as User / Guardian
    participant Frontend as Frontend SPA
    participant Backend as Backend API (/api/v1)
    participant DB as MongoDB
    
    User->>Frontend: Enters Email & Master Password
    Frontend->>Backend: POST /auth/register { email, password }
    Backend->>DB: Check uniqueness & hash password (bcrypt 12 rounds)
    Backend-->>Frontend: Account Created { userId, accessToken, refreshToken }
    
    Note over Frontend,User: Step 2: Account Holder Onboarding
    User->>Frontend: Inputs Full Name, DOB, and User Type (Parent vs Self)
    Frontend->>Backend: POST /profiles/onboard { fullName, dob, userType }
    
    alt User is Parent / Guardian
        Backend->>DB: Flag Account as Guardian
        Frontend->>User: Prompts: "Add your child / student profile"
        User->>Frontend: Child Name/Nickname, Child DOB, Current Grade
        Frontend->>User: Display Verifiable Parental Consent (COPPA/GDPR-K)
        User->>Frontend: Accepts Consent Terms
        Frontend->>Backend: POST /profiles/child { parentId, childName, childDob, consentGranted: true }
        Backend->>DB: Save ChildProfile & AuditLog Consent Event
        Backend-->>Frontend: Profile Created (ProfileId)
    else User is Independent Student / Adult
        Backend->>Backend: Calculate Exact Age = floor((now - dob) / 365.25)
        Backend->>DB: Save Profile with calculated AgeBracket
        Backend-->>Frontend: Profile Initialized
    end

    Note over Frontend,User: Step 3: Assessment Calibration
    Frontend->>Backend: GET /assessments/available?profileId=X
    Backend->>Backend: Evaluate Age + Educational Level + Stated Goal
    Backend-->>Frontend: Recommended Assessment Version Assigned
```

### 3.2 Age Calculation & Dynamic Assessment Routing Rules
* **Birthdate Precision**: Registration collects Day, Month, and Year. For minor children where parents seek data minimization, Month and Year are mandatory, with Day defaulting to the 1st of the month.
* **Deterministic Age Formula**:
  $$\text{Age} = \left\lfloor \frac{\text{Current Date} - \text{Date of Birth}}{365.2425 \times 24 \times 3600 \times 1000} \right\rfloor$$
* **Provisional Assessment Assignment Matrix [Pending Approval]**:

| Calculated Age | Educational Milestone | Assigned Assessment Kit | Item Count [Provisional] | Focus Areas |
| :---: | :--- | :--- | :---: | :--- |
| **3–6 Years** | Early Childhood / Kindergarten | Early Genius Explorer I | 50 Questions | Visual patterns, picture matching, audio voice instructions, animal analogies. |
| **7–9 Years** | Primary / Elementary (Grades 1–4) | Early Genius Explorer II | 50 Questions | Spatial rotation, basic quantitative intuition, auditory recall, creative sequencing. |
| **10–12 Years** | Upper Elementary / Middle (Grades 5–7) | Junior Aptitude Diagnostic | 50 Questions | Abstract logic, mathematical problem solving, verbal relations, curiosity profiling. |
| **13–15 Years** | Early High School (Grades 8–10) | Secondary Stream Diagnostic | 100 Questions | Deductive logic, STEM affinity, spatial geometry, verbal synthesis, work values. |
| **16–17 Years** | Senior High School (Grades 11–12) | College Stream & Career Kit | 100 Questions | Advanced reasoning, quantitative calculus intuition, linguistic nuances, career drivers. |
| **18–24 Years** | Undergraduate / Young Adult | Higher Ed & Industry Specialist | 100 Questions | Critical thinking, algorithmic intuition, professional situational judgment, career fit. |
| **25+ Years** | Professional / Mid-Career | Adult Career Transition Diagnostic | 100 Questions | Strategic thinking, adaptive cognitive flexibility, leadership styles, pivot mapping. |

> **Contradiction Note & Quality Record**:  
> In the Day 2 frontend mock (`GeniusTestView.tsx`), the assessment is configured with **70 questions** (20 Cognitive + 15 STEM + 15 Verbal + 20 Personality) with a 50-minute timer.  
> However, the Day 3 Employer Prompt states:  
> - **Ages 3–12**: 50 questions  
> - **Other age groups**: 100 questions  
> **Resolution Status**: Flagged in `geniuspie-employer-review-questions.md` as **Decision Item 1**. The architecture supports dynamic question count configuration per version in the database without code restructuring.

### 3.3 Security, Route Protection & Role-Based Access Control (RBAC)

```mermaid
flowchart TD
    Req[Incoming HTTP Request / Route Navigation] --> AuthCheck{Valid JWT Access Token?}
    
    AuthCheck -- No --> LoginRedirect[Redirect to /login with ReturnUrl]
    AuthCheck -- Yes --> TokenExp{Token Expired?}
    
    TokenExp -- Yes --> RefreshCheck{Valid HttpOnly Refresh Token?}
    RefreshCheck -- Yes --> IssueToken[Rotate Tokens & Re-issue Access JWT]
    RefreshCheck -- No --> LoginRedirect
    
    TokenExp -- No --> RoleCheck{Role Authorized for Target Route?}
    IssueToken --> RoleCheck
    
    RoleCheck -- No --> Forbidden[Return 403 Forbidden / Redirect to Dashboard]
    RoleCheck -- Yes --> GuardianGate{Targeting Child Resource?}
    
    GuardianGate -- No --> GrantAccess[Allow Route / Execute Controller]
    GuardianGate -- Yes --> ConsentCheck{Active Parent Consent on File?}
    
    ConsentCheck -- Yes --> GrantAccess
    ConsentCheck -- No --> RequireConsent[Redirect to /guardian/consent-modal]
```

#### Protected Routes Structure:
* `/dashboard`: Accessible to all authenticated users; renders role-tailored view.
* `/genius-test`: Accessible to authenticated profiles with active assessment assignment.
* `/my-reports`: Requires `report:view` permission for the specific user/child.
* `/counselor`: Guarded by age policy (adults/high schoolers direct; children locked or in family mode).
* `/consultation/book`: Open to adult users or parents on behalf of children.
* `/admin/*`: Strictly restricted to `user.role === 'admin'` with IP whitelisting / 2FA.

### 3.4 Password Recovery & Session Lifecycle
* **Authentication Storage**:
  - Access Token (Short-lived JWT: 15-minute expiration) kept in memory or client state.
  - Refresh Token (Long-lived: 7 days) stored in a secure, `HttpOnly`, `SameSite=Strict`, `Secure` cookie.
* **Password Reset Workflow**:
  1. User enters registered email at `/forgot-password`.
  2. Backend generates a cryptographically secure random token (using Node.js `crypto.randomBytes(32)`), hashes it with SHA-256, and stores it in MongoDB with a 30-minute expiration TTL.
  3. A password reset link with the unhashed token is sent to the verified email address.
  4. User clicks link, enters new password conforming to security policy (minimum 10 characters, mixed case, number, special symbol).
  5. Backend updates password hash (bcrypt with work factor 12) and invalidates all existing active refresh tokens for that user account across all devices.
