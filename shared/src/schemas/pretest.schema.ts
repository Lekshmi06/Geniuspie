import { z } from 'zod';

export const CANDIDATE_SITUATIONS = [
  'SCHOOL_STUDENT',
  'COLLEGE_STUDENT',
  'WORKING_PROFESSIONAL',
  'ENTREPRENEUR',
  'JOB_SEEKER',
  'TAKING_A_BREAK',
  'OTHER'
] as const;

export type CandidateSituation = (typeof CANDIDATE_SITUATIONS)[number];
export const candidateSituationSchema = z.enum(CANDIDATE_SITUATIONS);

export const preTestProfileSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required').max(80),
  lastName: z.string().trim().min(1, 'Last name is required').max(80),
  dateOfBirth: z.string().trim().min(1, 'Date of birth is required'),
  age: z.number().int().min(3).max(100),
  gender: z.string().trim().min(1, 'Gender is required').max(40),
  bloodGroup: z.string().trim().max(15).optional(),
  ethnicity: z.string().trim().max(100).optional(),
  email: z.string().trim().email('Valid email address is required').toLowerCase(),
  phone: z.string().trim().max(30).optional()
});

export const preTestSituationDetailsSchema = z.object({
  institutionOrOrg: z.string().trim().max(180).optional(),
  programOrRole: z.string().trim().max(180).optional(),
  yearOrExperience: z.string().trim().max(80).optional(),
  specialization: z.string().trim().max(180).optional()
});

export const preTestPreferencesSchema = z.object({
  takenBefore: z.enum(['YES', 'NO', 'NOT_SURE']).default('NO'),
  lastTaken: z.string().trim().max(80).optional(),
  preferredLanguage: z.string().trim().min(1).max(60).default('English'),
  comfortableTimed: z.enum(['YES', 'NO', 'NOT_SURE']).default('YES'),
  accessibilityNeeds: z.string().trim().max(180).default('No assistance required')
});

export const preTestConsentSchema = z.object({
  processingConsent: z.literal(true, {
    message: 'Assessment Processing & Scoring Consent is required to proceed.'
  }),
  mediaConsent: z.boolean().default(false),
  institutionalShareConsent: z.boolean().default(false),
  consentedAt: z.string().trim().min(1)
});

export const createPreTestIntakeSchema = z.object({
  assessmentId: z.literal('genius_test_v1').default('genius_test_v1'),
  ageGroup: z.enum(['7-12', '13-plus']).default('13-plus'),
  profile: preTestProfileSchema,
  goals: z.array(z.string().trim().min(1)).default([]),
  situation: candidateSituationSchema,
  situationDetails: preTestSituationDetailsSchema.optional(),
  preferences: preTestPreferencesSchema,
  consent: preTestConsentSchema
});

export type CreatePreTestIntakeInput = z.infer<typeof createPreTestIntakeSchema>;

export interface PreTestIntakeDTO extends CreatePreTestIntakeInput {
  intakeId: string;
  userId: string;
  attemptId?: string;
  updatedAt: string;
}
