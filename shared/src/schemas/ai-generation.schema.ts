import { z } from 'zod';
import {
  questionInteractionTypeSchema,
  supportedAgeGroupSchema
} from './question.schema.js';

export const aiQuestionDimensionSpecSchema = z.object({
  dimension: z.string().trim().min(2, 'Dimension name must be at least 2 characters'),
  category: z.string().trim().min(2, 'Category name must be at least 2 characters'),
  count: z.number().int().min(1, 'Count must be at least 1').default(6)
});

export type AIQuestionDimensionSpec = z.infer<typeof aiQuestionDimensionSpecSchema>;

export const DEFAULT_AI_GENERATION_DIMENSIONS: AIQuestionDimensionSpec[] = [
  { dimension: 'logical_reasoning', category: 'logic', count: 6 },
  { dimension: 'numerical_reasoning', category: 'quantitative', count: 6 },
  { dimension: 'verbal_reasoning', category: 'verbal', count: 6 },
  { dimension: 'spatial_reasoning', category: 'spatial', count: 6 },
  { dimension: 'memory', category: 'cognitive', count: 6 }
];

export const aiQuestionGenerationConfigSchema = z.object({
  assessmentType: z.string().trim().min(2).default('genius_test_v1'),
  targetAgeRange: supportedAgeGroupSchema.default({
    minAge: 10,
    maxAge: 14,
    label: 'Middle School (Ages 10-14)'
  }),
  totalQuestionCount: z.number().int().min(1).max(100).default(30),
  dimensions: z
    .array(aiQuestionDimensionSpecSchema)
    .min(1, 'At least one dimension is required')
    .default(DEFAULT_AI_GENERATION_DIMENSIONS),
  difficultyDistribution: z
    .object({
      easy: z.number().int().min(0).default(10),
      medium: z.number().int().min(0).default(15),
      hard: z.number().int().min(0).default(5)
    })
    .default({ easy: 10, medium: 15, hard: 5 }),
  permittedInteractionTypes: z
    .array(questionInteractionTypeSchema)
    .min(1)
    .default(['multiple_choice', 'sequence_recall', 'image_selection']),
  language: z.string().trim().min(2).default('en'),
  saveToDb: z.boolean().default(true),
  mockMode: z.boolean().optional(),
  codePrefix: z.string().trim().optional()
});

export type AIQuestionGenerationConfig = z.infer<typeof aiQuestionGenerationConfigSchema>;

export const aiQuestionValidationItemReportSchema = z.object({
  questionCode: z.string(),
  dimension: z.string(),
  isValid: z.boolean(),
  errors: z.array(z.string()),
  warnings: z.array(z.string()),
  qualityFlags: z.array(z.string()),
  similarityScore: z.number().optional()
});

export type AIQuestionValidationItemReport = z.infer<typeof aiQuestionValidationItemReportSchema>;

export const aiBatchGenerationResultSchema = z.object({
  batchIndex: z.number().int(),
  dimension: z.string(),
  category: z.string(),
  requested: z.number().int(),
  generated: z.number().int(),
  valid: z.number().int(),
  rejected: z.number().int(),
  durationMs: z.number(),
  errors: z.array(z.string()).default([])
});

export type AIBatchGenerationResult = z.infer<typeof aiBatchGenerationResultSchema>;

export const aiQuestionGenerationSummarySchema = z.object({
  requestedQuestionCount: z.number().int(),
  generatedQuestionCount: z.number().int(),
  validQuestionCount: z.number().int(),
  rejectedQuestionCount: z.number().int(),
  savedToDbCount: z.number().int(),
  totalDurationMs: z.number(),
  modelUsed: z.string(),
  batches: z.array(aiBatchGenerationResultSchema),
  validationReport: z.array(aiQuestionValidationItemReportSchema),
  disclaimer: z.string()
});

export type AIQuestionGenerationSummary = z.infer<typeof aiQuestionGenerationSummarySchema>;
