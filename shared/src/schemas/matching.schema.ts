import { z } from 'zod';
import {
  opportunityDTOSchema,
  universityProgramDTOSchema,
  upsertStudentProfileSchema
} from './knowledge-graph.schema.js';

export const CHAT_INTENTS = ['SCHOLARSHIPS', 'ADMISSIONS', 'BOTH'] as const;
export type ChatIntent = (typeof CHAT_INTENTS)[number];
export const chatIntentSchema = z.enum(CHAT_INTENTS);

export const criterionEvaluationResultSchema = z.object({
  field: z.string(),
  operator: z.string(),
  expectedValue: z.unknown(),
  actualValue: z.unknown(),
  isMandatory: z.boolean(),
  isMet: z.boolean(),
  label: z.string()
});

export type CriterionEvaluationResult = z.infer<typeof criterionEvaluationResultSchema>;

export const NEXT_ACTION_TYPES = [
  'UPLOAD_DOCUMENT',
  'COMPLETE_PROFILE',
  'TAKE_EXAM',
  'APPLY_EXTERNAL',
  'START_APPLICATION'
] as const;

export type NextActionType = (typeof NEXT_ACTION_TYPES)[number];

export const nextActionSchema = z.object({
  label: z.string(),
  type: z.enum(NEXT_ACTION_TYPES),
  url: z.string().optional()
});

export type NextAction = z.infer<typeof nextActionSchema>;

export const opportunityMatchResultSchema = z.object({
  opportunity: opportunityDTOSchema,
  matchPercentage: z.number().min(0).max(100),
  isFullyEligible: z.boolean(),
  metCriteria: z.array(criterionEvaluationResultSchema),
  missingCriteria: z.array(criterionEvaluationResultSchema),
  missingDocuments: z.array(z.string()),
  nextAction: nextActionSchema,
  relevanceScore: z.number().optional(),
  matchReason: z.string().optional()
});

export type OpportunityMatchResult = z.infer<typeof opportunityMatchResultSchema>;

export const chatHistoryMessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string()
});

export type ChatHistoryMessage = z.infer<typeof chatHistoryMessageSchema>;

export const scholarshipChatInputSchema = z
  .object({
    message: z.string().trim().optional().default(''),
    audioBase64: z.string().trim().optional(),
    audioMimeType: z.string().trim().optional(),
    scope: z.enum(['SCHOLARSHIPS', 'ADMISSIONS']).optional(),
    conversationHistory: z.array(chatHistoryMessageSchema).optional(),
    profileOverrides: upsertStudentProfileSchema.partial().optional(),
    attemptId: z.string().trim().optional()
  })
  .strict()
  .refine((data) => Boolean(data.message?.trim() || data.audioBase64), {
    message: 'Either message or audioBase64 is required'
  });

export type ScholarshipChatInput = z.infer<typeof scholarshipChatInputSchema>;

export const refreshLiveOpportunityInputSchema = z
  .object({
    code: z.string().trim().optional().default(''),
    title: z.string().trim().optional().default(''),
    provider: z.string().trim().optional().default(''),
    officialUrl: z.string().trim().optional().default('')
  })
  .strict()
  .refine((val) => Boolean(val.title || val.code), {
    message: 'Scholarship code or title is required to refresh details.',
    path: ['title']
  });

export const refreshLiveProgramInputSchema = z
  .object({
    programCode: z.string().trim().optional(),
    universityName: z.string().trim().min(1, 'universityName is required'),
    programName: z.string().trim().min(1, 'programName is required'),
    country: z.string().trim().min(1, 'country is required'),
    degreeLevel: z.string().trim().optional(),
    officialUrl: z.string().trim().optional()
  })
  .strict();

export const recommendedFiltersSchema = z.object({
  degree: z.string().optional(),
  field: z.string().optional(),
  country: z.string().optional(),
  examRequired: z.string().optional(),
  fundingType: z.string().optional()
});

export type RecommendedFilters = z.infer<typeof recommendedFiltersSchema>;

export const scholarshipChatResponseSchema = z.object({
  assistantMessage: z.string(),
  transcribedText: z.string().optional(),
  extractedProfile: upsertStudentProfileSchema.partial(),
  recommendedFilters: recommendedFiltersSchema.optional(),
  intent: chatIntentSchema.optional(),
  matches: z.array(opportunityMatchResultSchema),
  closeMatches: z.array(opportunityMatchResultSchema),
  matchedPrograms: z.array(universityProgramDTOSchema).optional(),
  followUpQuestion: z.string().nullable(),
  missingInfo: z.array(z.string()).optional().default([]),
  clarifyingQuestion: z.string().nullable().optional().default(null),
  needsClarification: z.boolean().optional().default(false),
  requiresParentalConsent: z.boolean().optional(),
  aiMode: z.enum(['gemini', 'rule-fallback']).optional(),
  aiFallbackReason: z.string().nullable().optional(),
  assessmentSummary: z
    .object({
      overallPercentage: z.number(),
      overallTier: z.string(),
      topStrengths: z.array(z.string())
    })
    .nullable()
    .optional()
});

export type ScholarshipChatResponse = z.infer<typeof scholarshipChatResponseSchema>;
