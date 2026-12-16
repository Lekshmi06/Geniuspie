# GeniusPie — Enterprise Data Model & Persistence Architecture

> **Document Status:** Planning & Architectural Specification  
> **Version:** 1.0.0-PROVISIONAL  
> **Date:** October 2026  
> **Target Audience:** Database Architects, Backend Engineers, Security Officers  
> **Maturity / Review Level:** Pending Employer Approval  

---

## 1. Storage Partitioning Strategy: MongoDB vs. Private Object Storage

GeniusPie employs a hybrid persistence tier, cleanly separating relational/document metadata from heavy binary blobs to optimize database throughput, memory utilization, and backup performance:

```mermaid
flowchart LR
    subgraph MongoDBTier["Primary Database: MongoDB (Document Store)"]
        Users[Users & Guardian Profiles]
        Assessments[Assessments & Question Banks]
        Attempts[Attempts & Raw Responses]
        Results[Deterministic Scoring Results]
        Catalog[Careers, Scholarships & Admissions]
        Consultations[Mentor Slots & Bookings]
        Audit[System Audit Logs & Consent Records]
    end

    subgraph ObjectStorageTier["Private Object Storage: S3 / MinIO (Encrypted Blobs)"]
        PDFs[Rendered 45–60p Diagnostic PDFs]
        QuestionMedia[Audio Voiceovers, High-Res Images & SVGs]
        VoiceRecordings[User Spoken Audio Submissions - 30d TTL]
        Assets[Static Platform Branding & Certificates]
    end

    Users -.->|References| Attempts
    Attempts -->|Computes| Results
    Results -->|Triggers Render| PDFs
    Assessments -->|Contains S3 Keys| QuestionMedia
    Attempts -->|Contains S3 Keys| VoiceRecordings
```

| Storage Engine | Stored Entities | Justification | Access Control & Security |
| :--- | :--- | :--- | :--- |
| **MongoDB** (Primary Cluster) | Users, Profiles, Attempts, Item Responses, Scoring Outcomes, Question Banks, Catalog Items, Audit Trails. | Rich JSON document schema, fast indexed queries, atomic updates for test session states. | Network-isolated VPC; TLS in transit; AES-256 field-level encryption for sensitive PII. |
| **Private Object Storage** (AWS S3 / MinIO) | Rendered 45–60-page PDF reports, question audio clips, vector diagrams, and temporary user audio recordings. | Storing 50-page PDFs (5MB–25MB each) in MongoDB would cause document bloat, exceed BSON 16MB limits, and degrade cache efficiency. | Blocked from public read; short-lived Presigned URLs (15-min TTL) issued strictly to authorized callers. |

---

## 2. Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    USER ||--o{ PROFILE : owns_or_manages
    USER ||--o{ GUARDIAN_CONSENT : grants
    USER ||--o{ CONSULTATION_BOOKING : schedules
    PROFILE ||--o{ ASSESSMENT_ATTEMPT : undertakes
    PROFILE ||--o{ REPORT_RECORD : receives
    PROFILE ||--o{ USER_PROGRESS : tracks
    
    ASSESSMENT_DEFINITION ||--|{ ASSESSMENT_VERSION : publishes
    ASSESSMENT_VERSION ||--|{ QUESTION_BANK : includes
    QUESTION_BANK ||--o{ QUESTION_MEDIA : references
    
    ASSESSMENT_ATTEMPT ||--|{ ATTEMPT_RESPONSE : records
    ASSESSMENT_ATTEMPT ||--|| ASSESSMENT_RESULT : produces
    
    ASSESSMENT_RESULT ||--|| REPORT_JOB : enqueues
    REPORT_JOB ||--|| REPORT_RECORD : compiles
    
    CAREER_PROFILE ||--o{ SCHOLARSHIP : links_to
    CAREER_PROFILE ||--o{ ADMISSION_REQUIREMENT : specifies
    
    MENTOR_PROFILE ||--o{ CONSULTATION_SLOT : offers
    CONSULTATION_SLOT ||--o| CONSULTATION_BOOKING : reserves
    
    USER {
        ObjectId _id PK
        string email UK
        string passwordHash
        string role
        string status
        Date createdAt
    }

    PROFILE {
        ObjectId _id PK
        ObjectId userId FK
        string fullName
        Date dateOfBirth
        int calculatedAge
        string educationalLevel
        string targetDegree
        boolean isChildProfile
    }

    GUARDIAN_CONSENT {
        ObjectId _id PK
        ObjectId parentUserId FK
        ObjectId childProfileId FK
        string consentVersion
        boolean consentGranted
        string verificationMethod
        Date grantedAt
    }

    ASSESSMENT_DEFINITION {
        ObjectId _id PK
        string code UK
        string title
        int targetAgeMin
        int targetAgeMax
        int totalQuestions
        string status
    }

    ASSESSMENT_VERSION {
        ObjectId _id PK
        ObjectId assessmentDefinitionId FK
        int versionNumber
        string scoringRubricVersion
        json sectionConfigs
        boolean isActive
    }

    QUESTION_BANK {
        ObjectId _id PK
        ObjectId assessmentVersionId FK
        string itemCode UK
        string category
        string questionType
        string promptText
        json options
        string correctOptionId
        int points
    }

    ASSESSMENT_ATTEMPT {
        ObjectId _id PK
        ObjectId profileId FK
        ObjectId assessmentVersionId FK
        string status
        Date startedAt
        Date submittedAt
        int totalTimeSpentSec
    }

    ATTEMPT_RESPONSE {
        ObjectId _id PK
        ObjectId attemptId FK
        ObjectId questionId FK
        string selectedOptionId
        string textOrAudioResponseRef
        int latencyMs
        boolean isFlagged
    }

    ASSESSMENT_RESULT {
        ObjectId _id PK
        ObjectId attemptId FK
        ObjectId profileId FK
        json categoryScores
        json staninePercentiles
        json topMatchedCareers
        string reliabilityIndex
    }

    REPORT_RECORD {
        ObjectId _id PK
        ObjectId resultId FK
        ObjectId profileId FK
        string s3Key
        int pageCount
        string status
        Date generatedAt
    }
```

---

## 3. Detailed Data Models & Field Specifications

### 3.1 Identity & User Hierarchy

#### `User` (Account Holder)
```typescript
interface IUser {
  _id: Types.ObjectId;
  email: string;                      // Unique, normalized lower-case
  passwordHash: string;               // Bcrypt hash (work factor 12)
  role: 'student' | 'parent_guardian' | 'college_student' | 'adult_learner' | 'counselor' | 'admin';
  status: 'active' | 'pending_verification' | 'suspended';
  emailVerified: boolean;
  verificationToken?: string;
  resetPasswordToken?: string;
  resetPasswordExpires?: Date;
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}
```

#### `Profile` (Test Taker Persona)
```typescript
interface IProfile {
  _id: Types.ObjectId;
  userId: Types.ObjectId;             // Linked account holder
  fullName: string;
  dateOfBirth: Date;                  // Used to derive age dynamically
  calculatedAge: number;              // Materialized for query convenience
  isChildProfile: boolean;            // True if under age of digital consent
  guardianConsentRef?: Types.ObjectId; // Pointer to verified consent record
  gender?: 'male' | 'female' | 'non_binary' | 'prefer_not_to_say'; // Optional
  educationalLevel: string;           // e.g., 'Grade 10', 'Undergraduate Year 1'
  primaryTargetDegree?: string;
  preferredStudyDestination?: string;
  notificationPreferences: {
    emailAlerts: boolean;
    scholarshipReminders: boolean;
    anonymizedAnalyticsConsent: boolean;
  };
  createdAt: Date;
  updatedAt: Date;
}
```

#### `GuardianConsent` (Audit-Grade Child Safety Record)
```typescript
interface IGuardianConsent {
  _id: Types.ObjectId;
  parentUserId: Types.ObjectId;       // Verified parent
  childProfileId: Types.ObjectId;     // Child beneficiary
  consentVersion: string;             // e.g., 'COPPA-2026-V1'
  consentGranted: boolean;
  scope: string[];                    // ['cognitive_assessment', 'anonymized_reporting', 'voice_capture']
  verificationMethod: 'email_activation_loop' | 'credit_card_charge_auth';
  ipAddress: string;
  userAgent: string;
  grantedAt: Date;
  revokedAt?: Date;
}
```

---

### 3.2 Assessment Engine, Items & Rubrics

#### `AssessmentDefinition` & `AssessmentVersion`
```typescript
interface IAssessmentDefinition {
  _id: Types.ObjectId;
  code: string;                       // e.g., 'GENIUS-EARLY-3-6', 'GENIUS-HIGH-13-17'
  title: string;
  description: string;
  targetAgeMin: number;               // Lower age bound
  targetAgeMax: number;               // Upper age bound
  targetItemCount: number;            // 50 (for 3-12) or 100 (for 13+) [Provisional]
  totalDurationMinutes: number;
  status: 'draft' | 'active' | 'deprecated';
}

interface IAssessmentVersion {
  _id: Types.ObjectId;
  definitionId: Types.ObjectId;
  versionNumber: number;              // Sequential integer (1, 2, 3...)
  scoringRubricVersion: string;       // e.g., 'RUBRIC-2026-A'
  sections: Array<{
    categoryCode: 'COG-SPAT' | 'STEM-NUM' | 'VERB-CR' | 'PSY-VAL';
    title: string;
    itemCount: number;
    timeAllocationMinutes: number;
    difficultyBand: 'adaptive' | 'standard' | 'psychometric';
  }>;
  isActive: boolean;
  publishedAt: Date;
}
```

#### `QuestionBank` (Multimodal Item Bank)
```typescript
interface IQuestionBank {
  _id: Types.ObjectId;
  versionId: Types.ObjectId;
  itemCode: string;                   // Unique SKU: 'COG-SPAT-ROT-042'
  category: 'COG-SPAT' | 'STEM-NUM' | 'VERB-CR' | 'PSY-VAL';
  subCategory: string;                // e.g., '3D-Mental-Rotation'
  questionType: 'multiple_choice' | 'matrix_pattern' | 'picture_match' | 'drag_drop_order' | 'audio_listen' | 'spoken_voice';
  prompt: {
    text: string;
    audioUrl?: string;                // S3 reference for audio playback
    imageUrl?: string;                // S3 reference for matrix or illustration
  };
  options: Array<{
    optionId: string;
    text?: string;
    mediaUrl?: string;
  }>;
  correctAnswer: {
    optionId?: string;                // For deterministic matching
    sequence?: string[];              // For order-matching items
  };
  points: number;
  timeLimitSec?: number;
  accessibility: {
    screenReaderAltText: string;
    transcriptText?: string;
  };
}
```

---

### 3.3 Attempts, Scoring & Report Compilation

#### `AssessmentAttempt` & `AttemptResponse`
```typescript
interface IAssessmentAttempt {
  _id: Types.ObjectId;
  profileId: Types.ObjectId;
  versionId: Types.ObjectId;
  status: 'in_progress' | 'paused' | 'submitted' | 'expired' | 'scored';
  pauseCount: number;
  accumulatedPauseMs: number;
  startedAt: Date;
  submittedAt?: Date;
  expiresAt: Date;                    // Server-enforced cutoff timestamp
}

interface IAttemptResponse {
  _id: Types.ObjectId;
  attemptId: Types.ObjectId;
  questionId: Types.ObjectId;
  selectedOptionId?: string;
  audioRecordingS3Key?: string;       // Present only if voice question
  recordedLatencyMs: number;          // Time taken to answer item
  answeredAt: Date;
  integrityFlags: {
    suspiciouslyFast: boolean;        // Latency < 1.2 seconds
  };
}
```

#### `AssessmentResult` (Deterministic Scoring Outcome)
```typescript
interface IAssessmentResult {
  _id: Types.ObjectId;
  attemptId: Types.ObjectId;
  profileId: Types.ObjectId;
  versionId: Types.ObjectId;
  rubricVersionUsed: string;
  rawScores: Record<string, number>;  // { 'COG-SPAT': 23, 'STEM-NUM': 25, ... }
  percentageScores: Record<string, number>; // { 'COG-SPAT': 92, 'STEM-NUM': 89, ... }
  normPercentiles: Record<string, number>;  // Stanine/Percentile against age cohort
  compositeIndices: {
    generalCognitiveAptitude: number;
    stemAffinityIndex: number;
    verbalSynthesisIndex: number;
    consistencyScore: number;
  };
  topCareerFits: Array<{
    careerCode: string;
    title: string;
    matchPercentage: number;
  }>;
  reliabilityStatus: 'verified' | 'low_confidence_rapid_clicking';
  scoredAt: Date;
}
```

#### `ReportJob` & `ReportRecord` (45–60 Page PDF Pipeline)
```typescript
interface IReportJob {
  _id: Types.ObjectId;
  attemptId: Types.ObjectId;
  profileId: Types.ObjectId;
  status: 'queued' | 'rendering' | 'completed' | 'failed';
  workerId?: string;
  attemptsMade: number;
  maxRetries: number;
  errorLog?: string;
  renderDurationMs?: number;
  createdAt: Date;
  completedAt?: Date;
}

interface IReportRecord {
  _id: Types.ObjectId;
  reportCode: string;                 // e.g., 'REP-2026-081'
  resultId: Types.ObjectId;
  profileId: Types.ObjectId;
  title: string;
  version: string;
  pageCount: number;                  // 45 to 60 pages
  s3Bucket: string;
  s3Key: string;                      // Private storage key
  fileSizeBytes: number;
  checksumSha256: string;             // Document integrity hash
  generatedAt: Date;
}
```

---

### 3.4 Downstream Advisory & Mentorship Services

#### `CareerProfile` & `Scholarship`
```typescript
interface ICareerProfile {
  _id: Types.ObjectId;
  careerCode: string;                 // e.g., 'CAR-AI-ROBOTICS'
  title: string;
  industryDomain: 'tech' | 'bio' | 'business' | 'design' | 'humanities';
  projectedGrowth: string;            // e.g., '+32% Growth'
  recommendedDegrees: string[];
  keyPrerequisiteSkills: string[];
  cognitiveTraitAffinities: Record<string, number>; // Target cognitive match weights
}

interface IScholarship {
  _id: Types.ObjectId;
  title: string;
  grantorName: string;
  fundingAmount: string;              // e.g., '$20,000 / Year'
  category: 'Merit-Based' | 'Diversity & Merit' | 'Academic Honor' | 'Need-Based';
  targetRegions: string[];
  eligibilityDescription: string;
  applicationDeadline: Date;
  externalApplicationUrl: string;
  isActive: boolean;
}
```

#### `ConsultationMentor` & `ConsultationBooking`
```typescript
interface IConsultationMentor {
  _id: Types.ObjectId;
  fullName: string;
  professionalTitle: string;
  accreditationCredentials: string;
  specialties: string[];
  ratingAverage: number;
  reviewCount: number;
  isVerified: boolean;
}

interface IConsultationBooking {
  _id: Types.ObjectId;
  mentorId: Types.ObjectId;
  userId: Types.ObjectId;             // Account holder who booked
  studentProfileId: Types.ObjectId;   // Learner attending
  scheduledStartTime: Date;
  scheduledEndTime: Date;
  sessionStatus: 'confirmed' | 'in_progress' | 'completed' | 'cancelled' | 'rescheduled';
  videoRoomId: string;                // Secure Daily.co / Twilio token
  postSessionNotes?: string;
  actionItemsAssigned?: string[];
}
```

---

## 4. Data Retention, Versioning & Audit Policies

1. **Audit Logs & Consent Records**: Retained for **7 years** in compliance with educational data standards and digital consent accountability regulations.
2. **Raw Audio Recordings**: If spoken voice recording is approved, the raw audio binary in S3 is subject to an automated lifecycle deletion rule after **30 days** post-evaluation.
3. **Assessment Results & PDF Reports**: Retained indefinitely as the permanent academic portfolio of the test taker, unless an explicit "Right to be Forgotten" deletion request is initiated under GDPR/DPDP.
4. **Soft Deletion Policy**: Profiles, attempts, and reports implement soft-deletion via `deletedAt: Date` timestamps to prevent accidental deletion and maintain historical auditability.
