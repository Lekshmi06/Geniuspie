import { z } from 'zod';

export const CONCIERGE_STAGES = [
  'OFFER_ACCEPTED',
  'DOCUMENT_VERIFICATION',
  'VISA_APPLICATION',
  'ACCOMMODATION',
  'TICKETING',
  'COMPLETED'
] as const;

export type ConciergeStage = (typeof CONCIERGE_STAGES)[number];
export const conciergeStageSchema = z.enum(CONCIERGE_STAGES);

export const conciergeChecklistItemSchema = z.object({
  itemId: z.string().trim().min(1),
  stage: conciergeStageSchema,
  title: z.string().trim().min(1),
  description: z.string().trim().min(1),
  required: z.boolean().default(true),
  completed: z.boolean().default(false),
  notes: z.string().trim().optional()
});

export type ConciergeChecklistItemDTO = z.infer<typeof conciergeChecklistItemSchema>;

export const conciergeCaseSchema = z.object({
  caseId: z.string().trim().min(1),
  userId: z.string().trim().min(1),
  trackerItemId: z.string().trim().optional(),
  institutionName: z.string().trim().min(1),
  programTitle: z.string().trim().min(1),
  country: z.string().trim().min(1),
  intake: z.string().trim().optional(),
  currentStage: conciergeStageSchema,
  checklist: z.array(conciergeChecklistItemSchema).default([]),
  updatedAt: z.string()
});

export type ConciergeCaseDTO = z.infer<typeof conciergeCaseSchema>;

export const createConciergeCaseSchema = z.object({
  trackerItemId: z.string().trim().optional(),
  institutionName: z.string().trim().min(2, 'Institution name is required').max(180),
  programTitle: z.string().trim().min(2, 'Program or scholarship title is required').max(180),
  country: z.string().trim().min(2, 'Destination country is required').max(100),
  intake: z.string().trim().max(80).optional()
});

export type CreateConciergeCaseRequest = z.infer<typeof createConciergeCaseSchema>;

export const updateConciergeStageSchema = z.object({
  stage: conciergeStageSchema
});

export type UpdateConciergeStageRequest = z.infer<typeof updateConciergeStageSchema>;
