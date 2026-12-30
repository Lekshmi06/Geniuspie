import { z } from 'zod';

export const OPPORTUNITY_STATUSES = [
  'ACTIVE',
  'CLOSED',
  'EXPIRED',
  'UPCOMING',
  'VERIFICATION_REQUIRED'
] as const;
export type OpportunityStatus = (typeof OPPORTUNITY_STATUSES)[number];
export const opportunityStatusSchema = z.enum(OPPORTUNITY_STATUSES);

export const OPPORTUNITY_LEVELS = [
  'SCHOOL',
  'UG',
  'PG',
  'PHD',
  'FELLOWSHIP'
] as const;
export type OpportunityLevel = (typeof OPPORTUNITY_LEVELS)[number];
export const opportunityLevelSchema = z.enum(OPPORTUNITY_LEVELS);

export const OPPORTUNITY_TYPES = [
  'SCHOLARSHIP',
  'GRANT',
  'FELLOWSHIP',
  'ADMISSION'
] as const;
export type OpportunityType = (typeof OPPORTUNITY_TYPES)[number];
export const opportunityTypeSchema = z.enum(OPPORTUNITY_TYPES);

export const CRITERION_OPERATORS = [
  'lt',
  'lte',
  'gt',
  'gte',
  'eq',
  'neq',
  'in',
  'contains'
] as const;
export type CriterionOperator = (typeof CRITERION_OPERATORS)[number];

export const eligibilityCriterionSchema = z.object({
  field: z.string().min(1, 'Criterion field is required'),
  operator: z.enum(CRITERION_OPERATORS),
  value: z.union([z.string(), z.number(), z.boolean(), z.array(z.string())]),
  isMandatory: z.boolean().default(true),
  label: z.string().optional()
});
export type EligibilityCriterion = z.infer<typeof eligibilityCriterionSchema>;

export const examRequirementSchema = z.object({
  examName: z.string().min(1, 'Exam name is required'),
  minScore: z.string().optional(),
  isMandatory: z.boolean().default(true)
});
export type ExamRequirement = z.infer<typeof examRequirementSchema>;

export const documentRequirementSchema = z.object({
  documentName: z.string().min(1, 'Document name is required'),
  isMandatory: z.boolean().default(true),
  notes: z.string().optional()
});
export type DocumentRequirement = z.infer<typeof documentRequirementSchema>;

export const applicationStepSchema = z.object({
  stepNumber: z.number().int().min(1),
  title: z.string().min(1, 'Step title is required'),
  description: z.string().optional()
});
export type ApplicationStep = z.infer<typeof applicationStepSchema>;

export const opportunityBenefitsSchema = z.object({
  summary: z.string().min(1, 'Benefits summary is required'),
  amountText: z.string().optional(),
  currency: z.string().optional(),
  coversTuition: z.boolean().optional(),
  stipendMonthly: z.number().min(0).optional(),
  tuitionCovered: z.string().optional(),
  stipend: z.string().optional(),
  travelAllowance: z.string().optional(),
  otherBenefits: z.array(z.string()).optional()
});
export type OpportunityBenefits = z.infer<typeof opportunityBenefitsSchema>;

export const PROVIDER_TYPES = [
  'GOVERNMENT',
  'UNIVERSITY',
  'FOUNDATION',
  'CORPORATE',
  'OTHER'
] as const;
export type ProviderType = (typeof PROVIDER_TYPES)[number];

export const providerDetailsSchema = z.object({
  name: z.string().trim().min(1),
  type: z.enum(PROVIDER_TYPES).optional(),
  description: z.string().trim().optional(),
  website: z.string().trim().optional()
});
export type ProviderDetails = z.infer<typeof providerDetailsSchema>;

export const examDetailsSchema = z.object({
  examName: z.string().trim().optional(),
  pattern: z.string().trim().optional(),
  syllabusSummary: z.string().trim().optional(),
  examDate: z.string().trim().optional()
});
export type ExamDetails = z.infer<typeof examDetailsSchema>;

export const structuredEligibilitySchema = z.object({
  nationality: z.string().trim().optional(),
  ageLimit: z.string().trim().optional(),
  minAcademicScore: z.string().trim().optional(),
  incomeLimit: z.string().trim().optional(),
  degreeLevels: z.array(z.string()).optional(),
  fieldsOfStudy: z.array(z.string()).optional(),
  languageRequirements: z.string().trim().optional()
});
export type StructuredEligibility = z.infer<typeof structuredEligibilitySchema>;

export const opportunityTimelineSchema = z.object({
  openDate: z.string().trim().optional(),
  deadline: z.string().trim().optional(),
  examDate: z.string().trim().optional(),
  resultDate: z.string().trim().optional()
});
export type OpportunityTimeline = z.infer<typeof opportunityTimelineSchema>;

export const createOpportunitySchema = z.object({
  schemaVersion: z.number().int().min(1).default(1),
  code: z.string().trim().min(2).max(80),
  source: z.string().trim().min(1, 'Source is required'),
  lastVerifiedAt: z.string().optional(),
  verifiedBy: z.string().optional(),
  status: opportunityStatusSchema.default('ACTIVE'),
  level: opportunityLevelSchema,
  type: opportunityTypeSchema,
  title: z.string().trim().min(3, 'Title must be at least 3 characters'),
  provider: z.string().trim().min(2, 'Provider is required'),
  country: z.string().trim().min(2, 'Country is required'),
  state: z.string().trim().optional(),
  deadline: z.string().trim().optional(),
  applicationUrl: z.string().trim().optional(),
  benefits: opportunityBenefitsSchema,
  eligibilityCriteria: z.array(eligibilityCriterionSchema).default([]),
  examRequirements: z.array(examRequirementSchema).default([]),
  documentRequirements: z.array(documentRequirementSchema).default([]),
  applicationSteps: z.array(applicationStepSchema).default([]),
  tags: z.array(z.string()).default([]),
  providerDetails: providerDetailsSchema.optional(),
  vacancies: z.union([z.string(), z.number()]).nullable().optional(),
  examRequired: z.boolean().optional(),
  examDetails: examDetailsSchema.optional(),
  selectionProcess: z.array(z.string()).optional(),
  eligibility: structuredEligibilitySchema.optional(),
  requiredDocuments: z.array(z.string()).optional(),
  timeline: opportunityTimelineSchema.optional(),
  sourcePortalName: z.string().trim().optional(),
  officialUrl: z.string().trim().optional(),
  needsReview: z.boolean().optional()
});

export type CreateOpportunityInput = z.infer<typeof createOpportunitySchema>;

export const opportunityDTOSchema = createOpportunitySchema.extend({
  id: z.string(),
  lastVerifiedAt: z.string(),
  createdAt: z.string(),
  updatedAt: z.string()
});
export type OpportunityDTO = z.infer<typeof opportunityDTOSchema>;

// UniversityProgram
export const tuitionFeeSchema = z.object({
  amount: z.number().min(0),
  currency: z.string().min(1),
  period: z.enum(['per_year', 'per_semester', 'total']).default('per_year')
});

export const STUDY_MODES = ['ON_CAMPUS', 'HYBRID', 'ONLINE'] as const;
export type StudyMode = (typeof STUDY_MODES)[number];
export const studyModeSchema = z.enum(STUDY_MODES);

export const createUniversityProgramSchema = z.object({
  schemaVersion: z.number().int().min(1).default(1),
  programCode: z.string().trim().min(2).max(80),
  source: z.string().trim().min(1, 'Source is required'),
  lastVerifiedAt: z.string().optional(),
  verifiedBy: z.string().optional(),
  status: opportunityStatusSchema.default('ACTIVE'),
  universityName: z.string().trim().min(2, 'University name is required'),
  programName: z.string().trim().min(2, 'Program name is required'),
  country: z.string().trim().min(2, 'Country is required'),
  state: z.string().trim().optional(),
  degreeLevel: opportunityLevelSchema,
  nriQuotaAvailable: z.boolean().default(false),
  intakeMonths: z.array(z.string()).default([]),
  tuitionFee: tuitionFeeSchema,
  duration: z.string().trim().nullable().optional(),
  studyMode: studyModeSchema.nullable().optional(),
  languageOfInstruction: z.string().trim().nullable().optional(),
  applicationFee: z
    .object({
      amount: z.number().min(0),
      currency: z.string().min(1)
    })
    .nullable()
    .optional(),
  qsRanking: z.union([z.number(), z.string()]).nullable().optional(),
  nirfRank: z.number().nullable().optional(),
  overallRank: z.union([z.string(), z.number()]).nullable().optional(),
  courseRank: z.string().trim().nullable().optional(),
  institutionType: z.string().trim().nullable().optional(),
  accreditationLabel: z.string().trim().nullable().optional(),
  naacGrade: z.string().trim().nullable().optional(),
  hostelAvailable: z.boolean().nullable().optional(),
  stream: z.string().trim().nullable().optional(),
  placementStats: z
    .object({
      avgPackage: z.string().trim().optional(),
      placementRate: z.string().trim().optional(),
      topRecruiters: z.array(z.string()).optional()
    })
    .nullable()
    .optional(),
  meritVsManagement: z
    .object({
      meritFee: z.string().trim().optional(),
      managementFee: z.string().trim().optional(),
      entranceExam: z.string().trim().optional()
    })
    .nullable()
    .optional(),
  scholarshipOdds: z.enum(['High', 'Medium', 'Low']).nullable().optional(),
  acceptanceRate: z.string().trim().nullable().optional(),
  estimatedLivingCost: z
    .object({
      amount: z.number().min(0),
      currency: z.string().min(1),
      period: z.string().min(1)
    })
    .nullable()
    .optional(),
  postStudyWorkVisa: z.string().trim().nullable().optional(),
  scholarshipsAvailable: z.boolean().optional(),
  applicationUrl: z.string().trim().optional(),
  officialUrl: z.string().trim().optional(),
  sourcePortalName: z.string().trim().optional(),
  deadline: z.string().trim().optional(),
  needsReview: z.boolean().optional(),
  eligibilityCriteria: z.array(eligibilityCriterionSchema).default([]),
  examRequirements: z.array(examRequirementSchema).default([]),
  documentRequirements: z.array(documentRequirementSchema).default([])
});

export type CreateUniversityProgramInput = z.infer<typeof createUniversityProgramSchema>;

export const universityProgramDTOSchema = createUniversityProgramSchema.extend({
  id: z.string(),
  lastVerifiedAt: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
  relevanceScore: z.number().optional(),
  matchReason: z.string().optional()
});
export type UniversityProgramDTO = z.infer<typeof universityProgramDTOSchema>;

// StudentProfile
export const upsertStudentProfileSchema = z
  .object({
    userId: z.string().trim().min(1, 'userId is required'),
    attemptId: z.string().trim().optional(),
    fullName: z.string().trim().optional(),
    dateOfBirth: z
      .string()
      .trim()
      .refine((val) => {
        if (!val) return true;
        const match = val.match(/^(\d{4})-(\d{2})-(\d{2})$/);
        if (!match) return false;
        const y = Number(match[1]);
        const m = Number(match[2]);
        const d = Number(match[3]);
        if (y < 1900 || m < 1 || m > 12 || d < 1 || d > 31) return false;
        const dt = new Date(Date.UTC(y, m - 1, d));
        if (
          dt.getUTCFullYear() !== y ||
          dt.getUTCMonth() !== m - 1 ||
          dt.getUTCDate() !== d
        ) {
          return false;
        }
        const now = new Date();
        const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
        return dt.getTime() <= todayUtc;
      }, 'dateOfBirth must be a valid past YYYY-MM-DD calendar date')
      .optional(),
    age: z.number().int().min(3).max(100).optional(),
    educationLevel: opportunityLevelSchema.default('SCHOOL'),
    stream: z.string().trim().optional(),
    academicPercentage: z.number().min(0).max(100).optional(),
    familyIncome: z.number().min(0).optional(),
    nationality: z.string().trim().default('India'),
    state: z.string().trim().optional(),
    targetCountries: z.array(z.string()).default([]),
    targetLevel: opportunityLevelSchema.optional(),
    uploadedDocuments: z.array(z.string()).default([]),
    parentalConsentVerified: z.boolean().default(false),
    persona: z.string().trim().optional(),
    institutionName: z.string().trim().optional(),
    degreeOrFocus: z.string().trim().optional(),
    expectedYear: z.string().trim().optional(),
    learningGoals: z.array(z.string()).optional(),
    preferredLanguage: z.string().trim().optional()
  })
  .strict();

export type UpsertStudentProfileInput = z.infer<typeof upsertStudentProfileSchema>;

export const studentProfileDTOSchema = upsertStudentProfileSchema.extend({
  id: z.string(),
  createdAt: z.string(),
  updatedAt: z.string()
});
export type StudentProfileDTO = z.infer<typeof studentProfileDTOSchema>;

// RawOpportunityStaging
export const STAGING_REVIEW_STATUSES = ['PENDING', 'APPROVED', 'REJECTED'] as const;
export type StagingReviewStatus = (typeof STAGING_REVIEW_STATUSES)[number];
export const stagingReviewStatusSchema = z.enum(STAGING_REVIEW_STATUSES);

export const submitStagingOpportunitySchema = z.object({
  sourceName: z.string().trim().min(1, 'sourceName is required'),
  sourceUrl: z.string().trim().optional(),
  rawPayload: z.record(z.string(), z.unknown()).default({}),
  extractedOpportunity: createOpportunitySchema.partial().extend({
    title: z.string().trim().min(2),
    provider: z.string().trim().optional(),
    country: z.string().trim().optional()
  }),
  confidenceScore: z.number().min(0).max(1),
  missingFields: z.array(z.string()).optional()
});

export type SubmitStagingOpportunityInput = z.infer<typeof submitStagingOpportunitySchema>;

export const rawOpportunityStagingDTOSchema = z.object({
  id: z.string(),
  sourceName: z.string(),
  sourceUrl: z.string().optional(),
  rawPayload: z.record(z.string(), z.unknown()),
  extractedOpportunity: z.record(z.string(), z.unknown()),
  confidenceScore: z.number(),
  missingFields: z.array(z.string()),
  reviewStatus: stagingReviewStatusSchema,
  rejectionReason: z.string().optional(),
  reviewedBy: z.string().optional(),
  reviewedAt: z.string().optional(),
  promotedOpportunityId: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string()
});
export type RawOpportunityStagingDTO = z.infer<typeof rawOpportunityStagingDTOSchema>;

// ApplicationTracker
export const TRACKER_ITEM_TYPES = ['SCHOLARSHIP', 'ADMISSION'] as const;
export type TrackerItemType = (typeof TRACKER_ITEM_TYPES)[number];
export const trackerItemTypeSchema = z.enum(TRACKER_ITEM_TYPES);

export const TRACKER_STATUSES = [
  'SAVED',
  'DRAFTING',
  'SUBMITTED',
  'INTERVIEW',
  'OFFERED'
] as const;
export type TrackerStatus = (typeof TRACKER_STATUSES)[number];
export const trackerStatusSchema = z.enum(TRACKER_STATUSES);

export const trackerHistoryItemSchema = z.object({
  status: trackerStatusSchema,
  changedAt: z.string(),
  note: z.string().optional()
});
export type TrackerHistoryItem = z.infer<typeof trackerHistoryItemSchema>;

export const createApplicationTrackerSchema = z
  .object({
    userId: z.string().trim().min(1, 'userId is required'),
    itemType: trackerItemTypeSchema.default('SCHOLARSHIP'),
    opportunityId: z.string().trim().optional(),
    programId: z.string().trim().optional(),
    status: trackerStatusSchema.default('SAVED'),
    notes: z.string().optional(),
    opportunitySnapshot: z.record(z.string(), z.unknown()).optional(),
    programSnapshot: z.record(z.string(), z.unknown()).optional(),
    opportunityData: z.record(z.string(), z.unknown()).optional(),
    programData: z.record(z.string(), z.unknown()).optional()
  })
  .strict()
  .refine((data) => Boolean(data.opportunityId || data.programId), {
    message: 'Either opportunityId or programId is required'
  });
export type CreateApplicationTrackerInput = z.infer<typeof createApplicationTrackerSchema>;

export const applicationTrackerDTOSchema = z.object({
  id: z.string(),
  userId: z.string(),
  itemType: trackerItemTypeSchema.default('SCHOLARSHIP'),
  opportunityId: z.string().optional(),
  programId: z.string().optional(),
  status: trackerStatusSchema,
  notes: z.string().optional(),
  opportunitySnapshot: z.record(z.string(), z.unknown()).optional(),
  programSnapshot: z.record(z.string(), z.unknown()).optional(),
  history: z.array(trackerHistoryItemSchema),
  createdAt: z.string(),
  updatedAt: z.string()
});
export type ApplicationTrackerDTO = z.infer<typeof applicationTrackerDTOSchema>;
