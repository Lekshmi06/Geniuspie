import { z } from 'zod';
import { ASSESSMENT_AGE_GROUPS } from './question.schema.js';

export const PROFICIENCY_TIERS = [
  'Developing',
  'Proficient',
  'Advanced',
  'Exceptional'
] as const;

export type ProficiencyTier = (typeof PROFICIENCY_TIERS)[number];

export const proficiencyTierSchema = z.enum(PROFICIENCY_TIERS);

/**
 * Transparent, deterministic proficiency tier classification:
 * - < 50%: Developing
 * - 50% - 74%: Proficient
 * - 75% - 89%: Advanced
 * - 90%+: Exceptional
 */
export function getProficiencyTier(percentage: number): ProficiencyTier {
  if (percentage >= 90) return 'Exceptional';
  if (percentage >= 75) return 'Advanced';
  if (percentage >= 50) return 'Proficient';
  return 'Developing';
}

export const attemptAnswerItemSchema = z
  .object({
    questionId: z.string().min(1, 'questionId is required'),
    selectedOptionId: z.string().min(1, 'selectedOptionId is required'),
    timeSpentMs: z.number().int().min(0).optional(),
    answeredAt: z.string().optional()
  })
  .strict();

export type AttemptAnswerItem = z.infer<typeof attemptAnswerItemSchema>;

export const testAttemptStatusSchema = z.enum(['in_progress', 'submitted']);
export type TestAttemptStatus = z.infer<typeof testAttemptStatusSchema>;

export const testAttemptSchema = z.object({
  attemptId: z.string().min(1, 'attemptId is required'),
  candidateId: z.string().optional(),
  ageGroup: z.enum(ASSESSMENT_AGE_GROUPS),
  themeVariant: z.enum(['junior', 'standard']),
  status: testAttemptStatusSchema,
  questionIds: z.array(z.string()),
  answers: z.array(attemptAnswerItemSchema),
  startedAt: z.string(),
  submittedAt: z.string().optional()
});

export type TestAttemptDTO = z.infer<typeof testAttemptSchema>;

export const saveAttemptAnswersInputSchema = z
  .object({
    answers: z.union([
      z.array(attemptAnswerItemSchema),
      attemptAnswerItemSchema
    ])
  })
  .strict();

export type SaveAttemptAnswersInput = z.infer<typeof saveAttemptAnswersInputSchema>;

export const submitAttemptInputSchema = z
  .object({
    answers: z
      .union([
        z.array(attemptAnswerItemSchema),
        z.record(z.string(), z.string().nullable().optional())
      ])
      .optional(),
    questionIds: z.array(z.string()).optional()
  })
  .strict();

export type SubmitAttemptInput = z.infer<typeof submitAttemptInputSchema>;

export const dimensionResultDetailSchema = z.object({
  dimension: z.string().min(1),
  total: z.number().int().min(0),
  attempted: z.number().int().min(0),
  correct: z.number().int().min(0),
  incorrect: z.number().int().min(0),
  unanswered: z.number().int().min(0),
  percentage: z.number().min(0).max(100),
  proficiencyTier: proficiencyTierSchema,
  insightSummary: z.string()
});

export type DimensionResultDetail = z.infer<typeof dimensionResultDetailSchema>;

export const assessmentResultSchema = z.object({
  resultId: z.string().min(1, 'resultId is required'),
  attemptId: z.string().min(1, 'attemptId is required'),
  ageGroup: z.enum(ASSESSMENT_AGE_GROUPS),
  overallPercentage: z.number().min(0).max(100),
  overallTier: proficiencyTierSchema,
  totalQuestions: z.number().int().min(0),
  attemptedCount: z.number().int().min(0),
  correctCount: z.number().int().min(0),
  incorrectCount: z.number().int().min(0),
  unansweredCount: z.number().int().min(0),
  dimensionBreakdown: z.array(dimensionResultDetailSchema),
  topStrengths: z.array(z.string()),
  growthAreas: z.array(z.string()),
  recommendedFocus: z.array(z.string()),
  isIllustrative: z.literal(false).default(false),
  generatedAt: z.string()
});

export type AssessmentResultDTO = z.infer<typeof assessmentResultSchema>;
