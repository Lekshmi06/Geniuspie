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

function hasUniqueResponseIds(ids: string[]): boolean {
  const seen = new Set<string>();
  for (const id of ids) {
    const key = id.trim().toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
  }
  return true;
}

export const typedAnswerPayloadSchema = z.discriminatedUnion('responseType', [
  z
    .object({
      responseType: z.literal('single_choice'),
      selectedOptionId: z.string().trim().min(1, 'selectedOptionId is required')
    })
    .strict(),
  z
    .object({
      responseType: z.literal('ordered_sequence'),
      orderedItemIds: z
        .array(z.string().trim().min(1))
        .min(2, 'orderedItemIds must contain at least 2 items')
        .refine(hasUniqueResponseIds, 'orderedItemIds cannot contain duplicates')
    })
    .strict(),
  z
    .object({
      responseType: z.literal('sequence_recall'),
      recalledSequenceIds: z
        .array(z.string().trim().min(1))
        .min(2, 'recalledSequenceIds must contain at least 2 items')
        .refine(hasUniqueResponseIds, 'recalledSequenceIds cannot contain duplicates')
    })
    .strict()
]);

export type TypedAnswerPayload = z.infer<typeof typedAnswerPayloadSchema>;

export const attemptAnswerItemSchema = z
  .object({
    questionId: z.string().min(1, 'questionId is required'),
    selectedOptionId: z.string().trim().min(1, 'selectedOptionId cannot be empty').optional(),
    answerPayload: typedAnswerPayloadSchema.optional(),
    timeSpentMs: z.number().int().min(0).max(86400000).optional(),
    clientSequence: z.number().int().min(0).optional(),
    answeredAt: z.string().optional()
  })
  .strict()
  .superRefine((data, ctx) => {
    if (!data.selectedOptionId && !data.answerPayload) {
      ctx.addIssue({
        code: 'custom',
        path: ['selectedOptionId'],
        message: 'Either selectedOptionId or answerPayload is required'
      });
      return;
    }

    if (data.selectedOptionId && data.answerPayload) {
      if (data.answerPayload.responseType !== 'single_choice') {
        ctx.addIssue({
          code: 'custom',
          path: ['answerPayload'],
          message: 'Conflicting response formats: selectedOptionId cannot be combined with non-single_choice answerPayload'
        });
        return;
      }
      if (
        data.selectedOptionId.trim().toLowerCase() !==
        data.answerPayload.selectedOptionId.trim().toLowerCase()
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['answerPayload', 'selectedOptionId'],
          message: 'Conflicting response values between selectedOptionId and answerPayload.selectedOptionId'
        });
      }
    }
  });

export type AttemptAnswerItem = z.infer<typeof attemptAnswerItemSchema>;

export function normalizeAttemptAnswer(item: AttemptAnswerItem): {
  responseType: TypedAnswerPayload['responseType'];
  selectedOptionId: string | null;
  orderedItemIds?: string[];
  recalledSequenceIds?: string[];
} {
  if (item.answerPayload) {
    if (item.answerPayload.responseType === 'single_choice') {
      return {
        responseType: 'single_choice',
        selectedOptionId: item.answerPayload.selectedOptionId.trim()
      };
    }
    if (item.answerPayload.responseType === 'ordered_sequence') {
      return {
        responseType: 'ordered_sequence',
        selectedOptionId: null,
        orderedItemIds: item.answerPayload.orderedItemIds
      };
    }
    return {
      responseType: 'sequence_recall',
      selectedOptionId: null,
      recalledSequenceIds: item.answerPayload.recalledSequenceIds
    };
  }
  return {
    responseType: 'single_choice',
    selectedOptionId: item.selectedOptionId?.trim() || null
  };
}

export const testAttemptStatusSchema = z.enum(['in_progress', 'submitted', 'expired']);
export type TestAttemptStatus = z.infer<typeof testAttemptStatusSchema>;

export const ATTEMPT_TIMING_MODES = ['untimed', 'assessment_timed'] as const;
export type AttemptTimingMode = (typeof ATTEMPT_TIMING_MODES)[number];

export const attemptTimingConfigSchema = z.object({
  mode: z.enum(ATTEMPT_TIMING_MODES).default('untimed'),
  assessmentTimeLimitMs: z.number().int().min(1000).max(14400000).nullable().default(null),
  questionTimeLimitMs: z.number().int().min(1000).max(3600000).nullable().default(null),
  allowPause: z.boolean().default(false)
});

export type AttemptTimingConfig = z.infer<typeof attemptTimingConfigSchema>;

export const attemptTimingStateSchema = z.object({
  mode: z.enum(ATTEMPT_TIMING_MODES),
  assessmentTimeLimitMs: z.number().int().nullable(),
  questionTimeLimitMs: z.number().int().nullable(),
  allowPause: z.boolean(),
  startedAt: z.string(),
  expiresAt: z.string().nullable(),
  remainingMs: z.number().int().min(0).nullable(),
  isExpired: z.boolean(),
  serverNow: z.string()
});

export type AttemptTimingState = z.infer<typeof attemptTimingStateSchema>;

export const testAttemptSchema = z.object({
  attemptId: z.string().min(1, 'attemptId is required'),
  candidateId: z.string().optional(),
  assessmentType: z.string().default('genius_test_v1'),
  ageGroup: z.enum(ASSESSMENT_AGE_GROUPS),
  themeVariant: z.enum(['junior', 'standard']),
  status: testAttemptStatusSchema,
  questionContractVersion: z.enum(['v1', 'v2']).default('v1'),
  questionIds: z.array(z.string()),
  answers: z.array(attemptAnswerItemSchema),
  saveRevision: z.number().int().min(0).default(0),
  lastVisitedQuestionId: z.string().optional(),
  lastVisitedQuestionIndex: z.number().int().min(0).optional(),
  timingConfig: attemptTimingConfigSchema.optional(),
  startedAt: z.string(),
  expiresAt: z.string().optional(),
  submittedAt: z.string().optional(),
  expiredAt: z.string().optional()
});

export type TestAttemptDTO = z.infer<typeof testAttemptSchema>;

export const saveAttemptAnswersInputSchema = z
  .object({
    answers: z
      .union([z.array(attemptAnswerItemSchema), attemptAnswerItemSchema])
      .optional(),
    lastVisitedQuestionId: z.string().trim().min(1).optional(),
    lastVisitedQuestionIndex: z.number().int().min(0).optional(),
    expectedRevision: z.number().int().min(0).optional(),
    clientSequence: z.number().int().min(0).optional()
  })
  .strict()
  .superRefine((data, ctx) => {
    const hasAnswers = Array.isArray(data.answers)
      ? data.answers.length > 0
      : Boolean(data.answers);
    const hasNav =
      data.lastVisitedQuestionId !== undefined ||
      data.lastVisitedQuestionIndex !== undefined;
    if (!hasAnswers && !hasNav) {
      ctx.addIssue({
        code: 'custom',
        path: ['answers'],
        message: 'At least one answer or navigation position update is required'
      });
    }
  });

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

export interface AttemptProgressDTO {
  answeredCount: number;
  totalQuestions: number;
  percentage: number;
}

export interface SaveAttemptAnswersResponseDTO {
  attemptId: string;
  answersSaved: number;
  answersChanged: number;
  status: TestAttemptStatus;
  saveRevision: number;
  lastVisitedQuestionId?: string;
  lastVisitedQuestionIndex?: number;
  timing: AttemptTimingState;
  answers: AttemptAnswerItem[];
}

export interface ResumeAttemptDTO {
  attemptId: string;
  assessmentType: string;
  ageGroup: (typeof ASSESSMENT_AGE_GROUPS)[number];
  themeVariant: 'junior' | 'standard';
  status: TestAttemptStatus;
  questionContractVersion: 'v1' | 'v2';
  totalQuestions: number;
  questions: import('./question.schema.js').CandidateQuestionDTO[];
  answers: AttemptAnswerItem[];
  progress: AttemptProgressDTO;
  lastVisitedQuestionId?: string;
  lastVisitedQuestionIndex?: number;
  saveRevision: number;
  timing: AttemptTimingState;
  startedAt: string;
  submittedAt?: string;
  expiredAt?: string;
}
