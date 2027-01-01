import { z } from 'zod';
import {
  QUESTION_DIFFICULTIES,
  QUESTION_INTERACTION_TYPES,
  QUESTION_STATUSES,
  QUESTION_TYPES,
  QuestionType
} from '../constants/question.js';

export const questionDifficultySchema = z.enum(QUESTION_DIFFICULTIES);
export const questionInteractionTypeSchema = z.enum(QUESTION_INTERACTION_TYPES);
export const questionTypeSchema = z.enum(QUESTION_TYPES);
export const questionStatusSchema = z.enum(QUESTION_STATUSES);

export const supportedAgeGroupSchema = z
  .object({
    minAge: z
      .number()
      .int('minAge must be an integer')
      .min(0, 'minAge must be at least 0'),
    maxAge: z
      .number()
      .int('maxAge must be an integer')
      .min(0, 'maxAge must be at least 0'),
    label: z.string().trim().optional()
  })
  .refine((data) => data.maxAge >= data.minAge, {
    message: 'maxAge must be greater than or equal to minAge',
    path: ['maxAge']
  });

export type SupportedAgeGroup = z.infer<typeof supportedAgeGroupSchema>;

export const questionCodeSchema = z
  .string()
  .trim()
  .min(2, 'questionCode must be at least 2 characters')
  .max(64, 'questionCode cannot exceed 64 characters')
  .regex(
    /^[A-Za-z0-9_-]+$/,
    'questionCode may only contain alphanumeric characters, underscores, and hyphens'
  );

export const questionTitleSchema = z
  .string()
  .trim()
  .min(2, 'title must be at least 2 characters')
  .max(200, 'title cannot exceed 200 characters');

export const questionInstructionsSchema = z
  .string()
  .trim()
  .min(1, 'instructions are required');

export const questionContentSchema = z
  .record(z.string(), z.unknown())
  .refine(
    (val) => val !== null && Object.keys(val).length > 0,
    'questionContent must be a non-empty structured object'
  );

export const createQuestionSchema = z.object({
  questionCode: questionCodeSchema,
  title: questionTitleSchema,
  instructions: questionInstructionsSchema,
  assessmentType: z
    .string()
    .trim()
    .min(2, 'assessmentType must be at least 2 characters')
    .max(100, 'assessmentType cannot exceed 100 characters'),
  category: z
    .string()
    .trim()
    .min(2, 'category must be at least 2 characters')
    .max(100, 'category cannot exceed 100 characters'),
  dimension: z
    .string()
    .trim()
    .min(2, 'dimension must be at least 2 characters')
    .max(100, 'dimension cannot exceed 100 characters'),
  supportedAgeGroups: z
    .array(supportedAgeGroupSchema)
    .min(1, 'At least one supported age group is required'),
  difficulty: questionDifficultySchema,
  interactionType: questionInteractionTypeSchema,
  questionType: questionTypeSchema.optional(),
  questionContent: questionContentSchema,
  expectedResponse: z.unknown().optional(),
  scoringReference: z.string().trim().max(100).optional(),
  status: questionStatusSchema.default('draft'),
  version: z.number().int().min(1).default(1),
  reviewNotes: z.string().trim().max(1000).optional()
});

export const updateQuestionSchema = z
  .object({
    questionCode: questionCodeSchema.optional(),
    title: questionTitleSchema.optional(),
    instructions: questionInstructionsSchema.optional(),
    assessmentType: z.string().trim().min(2).max(100).optional(),
    category: z.string().trim().min(2).max(100).optional(),
    dimension: z.string().trim().min(2).max(100).optional(),
    supportedAgeGroups: z.array(supportedAgeGroupSchema).min(1).optional(),
    difficulty: questionDifficultySchema.optional(),
    interactionType: questionInteractionTypeSchema.optional(),
    questionType: questionTypeSchema.optional(),
    questionContent: questionContentSchema.optional(),
    expectedResponse: z.unknown().optional(),
    scoringReference: z.string().trim().max(100).optional(),
    status: questionStatusSchema.optional(),
    version: z.number().int().min(1).optional(),
    reviewNotes: z.string().trim().max(1000).optional()
  })
  .refine(
    (data) => Object.keys(data).length > 0,
    'At least one field must be provided for update'
  );

export const updateQuestionStatusSchema = z.object({
  status: questionStatusSchema,
  reviewNotes: z.string().trim().max(1000).optional()
});

export const questionFilterSchema = z.object({
  assessmentType: z.string().trim().optional(),
  category: z.string().trim().optional(),
  dimension: z.string().trim().optional(),
  age: z.coerce.number().int().min(0).max(120).optional(),
  difficulty: questionDifficultySchema.optional(),
  interactionType: questionInteractionTypeSchema.optional(),
  status: questionStatusSchema.optional(),
  approvedOnly: z
    .preprocess((val) => {
      if (typeof val === 'string') {
        const lower = val.trim().toLowerCase();
        return lower === 'true' || lower === '1';
      }
      return Boolean(val);
    }, z.boolean())
    .optional(),
  search: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10)
});

export const questionSchema = z.object({
  id: z.string().min(1, 'Question ID is required'),
  questionCode: z.string(),
  title: z.string(),
  instructions: z.string(),
  assessmentType: z.string(),
  category: z.string(),
  dimension: z.string(),
  supportedAgeGroups: z.array(supportedAgeGroupSchema),
  difficulty: questionDifficultySchema,
  interactionType: questionInteractionTypeSchema,
  questionType: questionTypeSchema.optional(),
  questionContent: z.record(z.string(), z.unknown()),
  expectedResponse: z.unknown().optional(),
  scoringReference: z.string().optional(),
  status: questionStatusSchema,
  version: z.number().int(),
  reviewNotes: z.string().optional(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date()
});

export type CreateQuestionInput = z.infer<typeof createQuestionSchema>;
export type UpdateQuestionInput = z.infer<typeof updateQuestionSchema>;
export type UpdateQuestionStatusInput = z.infer<typeof updateQuestionStatusSchema>;
export type QuestionFilterQuery = z.infer<typeof questionFilterSchema>;
export type QuestionDTO = z.infer<typeof questionSchema>;

export const QUESTION_CONTRACT_VERSIONS = ['v1', 'v2'] as const;
export type QuestionContractVersion = (typeof QUESTION_CONTRACT_VERSIONS)[number];

export const mediaReferenceSchema = z.object({
  url: z
    .string()
    .trim()
    .min(1, 'Media URL is required')
    .refine(
      (val) => /^(https?:\/\/|\/|data:image\/)/i.test(val),
      'Media URL must be an http(s) URL, relative / path, or image data URI'
    ),
  altText: z.string().trim().min(1, 'Accessibility altText is required').max(300),
  mimeType: z.string().trim().max(100).optional(),
  durationSeconds: z.number().positive().max(600).optional()
});

export type MediaReference = z.infer<typeof mediaReferenceSchema>;

export const candidateQuestionOptionSchema = z.object({
  id: z.string().trim().min(1),
  text: z.string().trim().min(1)
});

function hasUniqueNormalizedIds(items: Array<{ id: string }>): boolean {
  const seen = new Set<string>();
  for (const item of items) {
    const key = item.id.trim().toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
  }
  return true;
}

function hasUniqueStrings(values: string[]): boolean {
  const seen = new Set<string>();
  for (const val of values) {
    const key = val.trim().toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
  }
  return true;
}

export const multipleChoiceContentSchema = z.object({
  promptText: z.string().trim().min(1),
  options: z
    .array(candidateQuestionOptionSchema)
    .min(2)
    .refine(hasUniqueNormalizedIds, 'Option IDs must be unique')
});

export const imageOptionSchema = z.object({
  id: z.string().trim().min(1),
  text: z.string().trim().optional(),
  label: z.string().trim().optional(),
  media: mediaReferenceSchema
});

export const imageChoiceContentSchema = z.object({
  promptText: z.string().trim().min(1),
  stimulusMedia: mediaReferenceSchema.optional(),
  options: z
    .array(imageOptionSchema)
    .min(2)
    .refine(hasUniqueNormalizedIds, 'Image option IDs must be unique')
});

export const matrixCellSchema = z.object({
  row: z.number().int().min(0).max(5),
  col: z.number().int().min(0).max(5),
  label: z.string().trim().optional(),
  media: mediaReferenceSchema.optional(),
  isMissing: z.boolean().optional()
});

export const matrixOptionSchema = z
  .object({
    id: z.string().trim().min(1),
    text: z.string().trim().optional(),
    media: mediaReferenceSchema.optional()
  })
  .refine((opt) => Boolean(opt.text || opt.media), 'Matrix option must include text or media');

export const matrixPatternContentSchema = z.object({
  promptText: z.string().trim().min(1),
  matrix: z
    .object({
      rows: z.number().int().min(2).max(6),
      cols: z.number().int().min(2).max(6),
      cells: z.array(matrixCellSchema).min(2)
    })
    .optional(),
  stimulusMedia: mediaReferenceSchema.optional(),
  options: z
    .array(matrixOptionSchema)
    .min(2)
    .refine(hasUniqueNormalizedIds, 'Matrix option IDs must be unique')
});

export const dragDropItemSchema = z.object({
  id: z.string().trim().min(1),
  text: z.string().trim().min(1),
  media: mediaReferenceSchema.optional()
});

export const dragDropOrderContentSchema = z.object({
  promptText: z.string().trim().min(1),
  items: z
    .array(dragDropItemSchema)
    .min(2)
    .refine(hasUniqueNormalizedIds, 'Drag-and-drop item IDs must be unique'),
  orientation: z.enum(['vertical', 'horizontal']).default('vertical')
});

export const memoryStimulusItemSchema = z.object({
  id: z.string().trim().min(1),
  label: z.string().trim().min(1),
  media: mediaReferenceSchema.optional()
});

export const memorySequenceContentSchema = z.object({
  promptText: z.string().trim().min(1),
  stimulusItems: z
    .array(memoryStimulusItemSchema)
    .min(2)
    .refine(hasUniqueNormalizedIds, 'Stimulus item IDs must be unique'),
  presentationConfig: z.object({
    displayDurationMs: z.number().int().min(500).max(30000),
    itemIntervalMs: z.number().int().min(100).max(5000).optional(),
    allowReplay: z.boolean().default(false)
  }),
  recallConfig: z.object({
    mode: z.enum(['ordered_sequence', 'reverse_sequence']),
    candidatePool: z
      .array(memoryStimulusItemSchema)
      .min(2)
      .refine(hasUniqueNormalizedIds, 'Candidate pool IDs must be unique')
  })
});

export const audioListeningContentSchema = z.object({
  promptText: z.string().trim().min(1),
  audioMedia: mediaReferenceSchema,
  playbackConfig: z
    .object({
      maxPlays: z.number().int().min(1).max(10).default(2),
      autoPlay: z.boolean().default(false)
    })
    .default({ maxPlays: 2, autoPlay: false }),
  options: z
    .array(candidateQuestionOptionSchema)
    .min(2)
    .refine(hasUniqueNormalizedIds, 'Option IDs must be unique')
});

export const singleChoiceExpectedResponseSchema = z.object({
  correctOptionId: z.string().trim().min(1),
  explanation: z.string().trim().optional()
});

export const orderedSequenceExpectedResponseSchema = z.object({
  expectedOrder: z
    .array(z.string().trim().min(1))
    .min(2)
    .refine(hasUniqueStrings, 'expectedOrder cannot contain duplicate item IDs'),
  explanation: z.string().trim().optional()
});

export const memoryRecallExpectedResponseSchema = z.object({
  expectedSequence: z
    .array(z.string().trim().min(1))
    .min(2)
    .refine(hasUniqueStrings, 'expectedSequence cannot contain duplicate item IDs'),
  explanation: z.string().trim().optional()
});

export const candidateTypedContentSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('multiple_choice'),
    promptText: z.string(),
    options: z.array(candidateQuestionOptionSchema)
  }),
  z.object({
    type: z.literal('image_choice'),
    promptText: z.string(),
    stimulusMedia: mediaReferenceSchema.optional(),
    options: z.array(imageOptionSchema)
  }),
  z.object({
    type: z.literal('matrix_pattern'),
    promptText: z.string(),
    matrix: matrixPatternContentSchema.shape.matrix,
    stimulusMedia: mediaReferenceSchema.optional(),
    options: z.array(matrixOptionSchema)
  }),
  z.object({
    type: z.literal('drag_drop_order'),
    promptText: z.string(),
    items: z.array(dragDropItemSchema),
    orientation: z.enum(['vertical', 'horizontal'])
  }),
  z.object({
    type: z.literal('memory_sequence'),
    promptText: z.string(),
    stimulusItems: z.array(memoryStimulusItemSchema),
    presentationConfig: memorySequenceContentSchema.shape.presentationConfig,
    recallConfig: memorySequenceContentSchema.shape.recallConfig
  }),
  z.object({
    type: z.literal('audio_listening'),
    promptText: z.string(),
    audioMedia: mediaReferenceSchema,
    playbackConfig: z.object({
      maxPlays: z.number().int().min(1).max(10),
      autoPlay: z.boolean()
    }),
    options: z.array(candidateQuestionOptionSchema)
  })
]);

export type CandidateTypedContent = z.infer<typeof candidateTypedContentSchema>;

export function isInteractiveQuestionContent(
  questionType: string | undefined,
  content: Record<string, unknown>
): boolean {
  if (!content || typeof content !== 'object') return false;
  if (questionType === 'drag_drop_order' && Array.isArray(content.items)) return true;
  if (
    questionType === 'memory_sequence' &&
    Array.isArray(content.stimulusItems) &&
    Boolean(content.presentationConfig)
  ) {
    return true;
  }
  if (questionType === 'audio_listening' && Boolean(content.audioMedia)) return true;
  if (
    questionType === 'image_choice' &&
    Array.isArray(content.options) &&
    content.options.some((o) => Boolean((o as { media?: unknown })?.media))
  ) {
    return true;
  }
  if (questionType === 'matrix_pattern' && Boolean(content.matrix)) return true;
  return false;
}

export function validateTypedQuestionPayload(
  questionType: QuestionType | undefined,
  questionContent: Record<string, unknown>,
  expectedResponse?: unknown
): {
  valid: boolean;
  isInteractive: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  const effectiveType: QuestionType = questionType || 'multiple_choice';
  const isInteractive = isInteractiveQuestionContent(effectiveType, questionContent);

  if (!isInteractive) {
    const mcqParsed = multipleChoiceContentSchema.safeParse(questionContent);
    if (!mcqParsed.success) {
      return {
        valid: false,
        isInteractive: false,
        errors: mcqParsed.error.issues.map((i) => `${i.path.join('.') || 'questionContent'}: ${i.message}`)
      };
    }
    if (expectedResponse !== undefined) {
      const expParsed = singleChoiceExpectedResponseSchema.safeParse(expectedResponse);
      if (!expParsed.success) {
        errors.push(...expParsed.error.issues.map((i) => `expectedResponse.${i.path.join('.')}: ${i.message}`));
      } else {
        const optIds = new Set(mcqParsed.data.options.map((o) => o.id.toLowerCase()));
        if (!optIds.has(expParsed.data.correctOptionId.toLowerCase())) {
          errors.push('expectedResponse.correctOptionId must match one of questionContent.options[].id');
        }
      }
    }
    return { valid: errors.length === 0, isInteractive: false, errors };
  }

  switch (effectiveType) {
    case 'image_choice': {
      const p = imageChoiceContentSchema.safeParse(questionContent);
      if (!p.success) {
        errors.push(...p.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`));
        break;
      }
      if (expectedResponse !== undefined) {
        const e = singleChoiceExpectedResponseSchema.safeParse(expectedResponse);
        if (!e.success) errors.push(...e.error.issues.map((i) => i.message));
        else if (!p.data.options.some((o) => o.id.toLowerCase() === e.data.correctOptionId.toLowerCase())) {
          errors.push('expectedResponse.correctOptionId must match one of questionContent.options[].id');
        }
      }
      break;
    }
    case 'matrix_pattern': {
      const p = matrixPatternContentSchema.safeParse(questionContent);
      if (!p.success) {
        errors.push(...p.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`));
        break;
      }
      if (expectedResponse !== undefined) {
        const e = singleChoiceExpectedResponseSchema.safeParse(expectedResponse);
        if (!e.success) errors.push(...e.error.issues.map((i) => i.message));
        else if (!p.data.options.some((o) => o.id.toLowerCase() === e.data.correctOptionId.toLowerCase())) {
          errors.push('expectedResponse.correctOptionId must match one of questionContent.options[].id');
        }
      }
      break;
    }
    case 'drag_drop_order': {
      const p = dragDropOrderContentSchema.safeParse(questionContent);
      if (!p.success) {
        errors.push(...p.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`));
        break;
      }
      if (expectedResponse !== undefined) {
        const e = orderedSequenceExpectedResponseSchema.safeParse(expectedResponse);
        if (!e.success) {
          errors.push(...e.error.issues.map((i) => i.message));
        } else {
          const itemIds = new Set(p.data.items.map((it) => it.id.toLowerCase()));
          if (
            e.data.expectedOrder.length !== itemIds.size ||
            e.data.expectedOrder.some((id) => !itemIds.has(id.toLowerCase()))
          ) {
            errors.push('expectedResponse.expectedOrder must match the exact set of questionContent.items[].id');
          }
        }
      }
      break;
    }
    case 'memory_sequence': {
      const p = memorySequenceContentSchema.safeParse(questionContent);
      if (!p.success) {
        errors.push(...p.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`));
        break;
      }
      if (expectedResponse !== undefined) {
        const e = memoryRecallExpectedResponseSchema.safeParse(expectedResponse);
        if (!e.success) {
          errors.push(...e.error.issues.map((i) => i.message));
        } else {
          const poolIds = new Set(p.data.recallConfig.candidatePool.map((it) => it.id.toLowerCase()));
          if (e.data.expectedSequence.some((id) => !poolIds.has(id.toLowerCase()))) {
            errors.push('expectedResponse.expectedSequence IDs must exist in recallConfig.candidatePool');
          }
        }
      }
      break;
    }
    case 'audio_listening': {
      const p = audioListeningContentSchema.safeParse(questionContent);
      if (!p.success) {
        errors.push(...p.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`));
        break;
      }
      if (expectedResponse !== undefined) {
        const e = singleChoiceExpectedResponseSchema.safeParse(expectedResponse);
        if (!e.success) errors.push(...e.error.issues.map((i) => i.message));
        else if (!p.data.options.some((o) => o.id.toLowerCase() === e.data.correctOptionId.toLowerCase())) {
          errors.push('expectedResponse.correctOptionId must match one of questionContent.options[].id');
        }
      }
      break;
    }
    default:
      break;
  }

  return { valid: errors.length === 0, isInteractive: true, errors };
}

export const candidateQuestionContentSchema = z.object({
  promptText: z.string().min(1),
  options: z.array(candidateQuestionOptionSchema).min(2)
});

export const candidateQuestionSchema = z.object({
  id: z.string().min(1, 'Question ID is required'),
  questionCode: z.string(),
  title: z.string(),
  instructions: z.string(),
  assessmentType: z.string(),
  category: z.string(),
  dimension: z.string(),
  difficulty: questionDifficultySchema,
  interactionType: questionInteractionTypeSchema,
  questionType: questionTypeSchema.optional(),
  questionContent: candidateQuestionContentSchema,
  contractVersion: z.enum(QUESTION_CONTRACT_VERSIONS).optional(),
  interactionMode: z.enum(['legacy_mcq_compat', 'interactive']).optional(),
  candidateContent: candidateTypedContentSchema.optional(),
  supportedAgeGroups: z.array(supportedAgeGroupSchema).optional()
});

export type CandidateQuestionDTO = z.infer<typeof candidateQuestionSchema>;

export const ASSESSMENT_AGE_GROUPS = ['7-12', '13-plus'] as const;
export type AssessmentAgeGroup = (typeof ASSESSMENT_AGE_GROUPS)[number];

export interface BlueprintSlot {
  dimension: string;
  category?: string;
  questionTypes: QuestionType[];
  count: number;
}

export interface AgeGroupBlueprintConfig {
  targetCount: number;
  themeVariant: 'junior' | 'standard';
  minAge: number;
  maxAge: number;
  slots: BlueprintSlot[];
}

export const AGE_GROUP_BLUEPRINTS: Record<AssessmentAgeGroup, AgeGroupBlueprintConfig> = {
  '7-12': {
    targetCount: 40,
    themeVariant: 'junior',
    minAge: 7,
    maxAge: 12,
    slots: [
      {
        dimension: 'visual_spatial',
        questionTypes: ['image_choice', 'matrix_pattern'],
        count: 12
      },
      {
        dimension: 'logical_deduction',
        questionTypes: ['drag_drop_order'],
        count: 10
      },
      {
        dimension: 'working_memory',
        questionTypes: ['memory_sequence'],
        count: 10
      },
      {
        dimension: 'verbal_auditory',
        questionTypes: ['multiple_choice', 'audio_listening'],
        count: 8
      }
    ]
  },
  '13-plus': {
    targetCount: 100,
    themeVariant: 'standard',
    minAge: 13,
    maxAge: 99,
    slots: [
      {
        dimension: 'logical_deduction',
        questionTypes: ['multiple_choice', 'drag_drop_order'],
        count: 25
      },
      {
        dimension: 'visual_spatial',
        questionTypes: ['matrix_pattern', 'image_choice', 'drag_drop_order'],
        count: 25
      },
      {
        dimension: 'quantitative_reasoning',
        questionTypes: ['multiple_choice', 'matrix_pattern'],
        count: 25
      },
      {
        dimension: 'working_memory',
        questionTypes: ['memory_sequence', 'multiple_choice'],
        count: 25
      }
    ]
  }
};

export const candidateSessionQuerySchema = z.object({
  ageGroup: z.enum(ASSESSMENT_AGE_GROUPS).default('13-plus'),
  previewDrafts: z
    .preprocess((val) => {
      if (typeof val === 'string') return val.trim().toLowerCase() === 'true' || val === '1';
      return Boolean(val);
    }, z.boolean())
    .optional(),
  codePrefix: z.string().trim().optional(),
  assessmentType: z.string().trim().default('genius_test_v1'),
  limit: z.coerce.number().int().min(1).max(200).optional(),
  startNew: z
    .preprocess((val) => {
      if (val === 'true' || val === true) return true;
      if (val === 'false' || val === false) return false;
      return undefined;
    }, z.boolean())
    .optional(),
  clientRequestId: z.string().trim().min(1).max(120).optional(),
  timeLimitMs: z.coerce.number().int().min(1000).max(14400000).optional(),
  questionContractVersion: z.enum(QUESTION_CONTRACT_VERSIONS).default('v1'),
  supportedTypes: z
    .preprocess((val) => {
      if (typeof val === 'string') {
        return val
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
      }
      if (Array.isArray(val)) {
        return val.map((v) => String(v).trim()).filter(Boolean);
      }
      return undefined;
    }, z.array(questionTypeSchema).min(1).optional())
    .optional()
});

export type CandidateSessionQuery = z.infer<typeof candidateSessionQuerySchema>;

export const blueprintSlotBreakdownSchema = z.object({
  dimension: z.string(),
  questionTypes: z.array(z.string()),
  targetCount: z.number().int(),
  servedCount: z.number().int()
});

export type BlueprintSlotBreakdown = z.infer<typeof blueprintSlotBreakdownSchema>;

export const candidateSessionDataSchema = z.object({
  attemptId: z.string().optional(),
  ageGroup: z.enum(ASSESSMENT_AGE_GROUPS),
  themeVariant: z.enum(['junior', 'standard']),
  totalQuestions: z.number().int(),
  questions: z.array(candidateQuestionSchema),
  blueprintBreakdown: z.array(blueprintSlotBreakdownSchema).optional(),
  isPreviewMode: z.boolean().optional()
});

export type CandidateSessionData = z.infer<typeof candidateSessionDataSchema>;

export const candidateSubmittedAnswerSchema = z.object({
  questionId: z.string().min(1),
  selectedOptionId: z.string().nullable().optional(),
  timeSpentMs: z.number().int().min(0).optional()
});

export type CandidateSubmittedAnswer = z.infer<typeof candidateSubmittedAnswerSchema>;

export const deterministicDimensionScoreSchema = z.object({
  dimension: z.string(),
  total: z.number().int(),
  attempted: z.number().int(),
  correct: z.number().int(),
  incorrect: z.number().int(),
  unanswered: z.number().int(),
  percentage: z.number().min(0).max(100)
});

export type DeterministicDimensionScore = z.infer<typeof deterministicDimensionScoreSchema>;

export const testSubmissionInputSchema = z
  .object({
    sessionId: z.string().optional(),
    ageGroup: z.enum(ASSESSMENT_AGE_GROUPS).optional(),
    answers: z.union([
      z.array(candidateSubmittedAnswerSchema),
      z.record(z.string(), z.string().nullable().optional())
    ]),
    questionIds: z.array(z.string()).optional(),
    isQaReviewMode: z.boolean().default(false)
  })
  .strict();

export type TestSubmissionInput = z.infer<typeof testSubmissionInputSchema>;

export const questionReviewItemSchema = z.object({
  questionId: z.string(),
  questionCode: z.string(),
  title: z.string(),
  category: z.string(),
  difficulty: questionDifficultySchema,
  promptText: z.string(),
  options: z.array(candidateQuestionOptionSchema),
  selectedOptionId: z.string().nullable(),
  correctOptionId: z.string(),
  isCorrect: z.boolean(),
  explanation: z.string()
});

export type QuestionReviewItem = z.infer<typeof questionReviewItemSchema>;

export const testReviewSummarySchema = z.object({
  sessionId: z.string().optional(),
  ageGroup: z.enum(ASSESSMENT_AGE_GROUPS).optional(),
  totalQuestions: z.number().int(),
  attemptedCount: z.number().int(),
  unansweredCount: z.number().int(),
  correctCount: z.number().int(),
  incorrectCount: z.number().int().default(0),
  overallPercentage: z.number().min(0).max(100).default(0),
  isIllustrative: z.boolean().default(false),
  dimensionBreakdown: z.array(deterministicDimensionScoreSchema).default([]),
  isQaReviewMode: z.boolean(),
  items: z.array(questionReviewItemSchema).optional()
});

export type TestReviewSummary = z.infer<typeof testReviewSummarySchema>;

