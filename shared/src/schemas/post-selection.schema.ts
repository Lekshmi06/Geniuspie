import { z } from 'zod';

export const POST_SELECTION_STAGE_KEYS = [
  'OFFER_FINANCES',
  'VISA_COMPLIANCE',
  'HOUSING_TRAVEL',
  'ARRIVAL_30_DAYS'
] as const;
export type PostSelectionStageKey = (typeof POST_SELECTION_STAGE_KEYS)[number];
export const postSelectionStageKeySchema = z.enum(POST_SELECTION_STAGE_KEYS);

export const MILESTONE_STATUSES = ['PENDING', 'IN_PROGRESS', 'COMPLETED'] as const;
export type MilestoneStatus = (typeof MILESTONE_STATUSES)[number];
export const milestoneStatusSchema = z.enum(MILESTONE_STATUSES);

export const DOCUMENT_STATUSES = ['PENDING', 'UPLOADED', 'VERIFIED'] as const;
export type PostSelectionDocumentStatus = (typeof DOCUMENT_STATUSES)[number];
export const documentStatusSchema = z.enum(DOCUMENT_STATUSES);

export const initPostSelectionPlanSchema = z
  .object({
    country: z
      .string()
      .trim()
      .min(2, 'country must be at least 2 characters')
      .max(60, 'country cannot exceed 60 characters'),
    intake: z
      .string()
      .trim()
      .min(2, 'intake must be at least 2 characters')
      .max(40, 'intake cannot exceed 40 characters'),
    universityName: z
      .string()
      .trim()
      .max(150, 'universityName cannot exceed 150 characters')
      .optional()
  })
  .strict();

export type InitPostSelectionPlanInput = z.infer<typeof initPostSelectionPlanSchema>;

const validIsoDateOrNullSchema = z
  .string()
  .trim()
  .refine((val) => {
    const match = val.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) return false;
    const y = Number(match[1]);
    const m = Number(match[2]);
    const d = Number(match[3]);
    if (m < 1 || m > 12 || d < 1 || d > 31) return false;
    const dt = new Date(Date.UTC(y, m - 1, d));
    return (
      dt.getUTCFullYear() === y &&
      dt.getUTCMonth() === m - 1 &&
      dt.getUTCDate() === d
    );
  }, 'targetDate must be a valid YYYY-MM-DD calendar date')
  .nullable()
  .optional();

export const updateMilestoneSchema = z
  .object({
    status: milestoneStatusSchema,
    targetDate: validIsoDateOrNullSchema,
    notes: z.string().trim().max(500, 'notes cannot exceed 500 characters').optional()
  })
  .strict();

export type UpdateMilestoneInput = z.infer<typeof updateMilestoneSchema>;

export const updateDocumentStatusSchema = z
  .object({
    status: documentStatusSchema
  })
  .strict();

export type UpdateDocumentStatusInput = z.infer<typeof updateDocumentStatusSchema>;

export interface PostSelectionOfficialLinkDTO {
  label: string;
  url: string;
}

export interface PostSelectionDocumentTemplateDTO {
  docId: string;
  label: string;
  formattingTip: string;
  templateUrl?: string;
}

export interface PostSelectionMilestoneTemplateDTO {
  milestoneId: string;
  title: string;
  description: string;
  estimatedCostLabel: string;
  processingTimeLabel: string;
  dependsOnMilestoneIds: string[];
  officialLinks: PostSelectionOfficialLinkDTO[];
  documents: PostSelectionDocumentTemplateDTO[];
}

export interface PostSelectionStageTemplateDTO {
  stageKey: PostSelectionStageKey;
  title: string;
  timelineWindow: string;
  order: number;
  milestones: PostSelectionMilestoneTemplateDTO[];
}

export interface PostSelectionCountrySummaryDTO {
  country: string;
  displayName: string;
  currency: string;
  defaultIntakes: string[];
}

export interface PostSelectionTemplateDTO extends PostSelectionCountrySummaryDTO {
  id: string;
  stages: PostSelectionStageTemplateDTO[];
}

export interface UserMilestoneProgressDTO {
  milestoneId: string;
  status: MilestoneStatus;
  targetDate?: string | null;
  notes?: string | null;
  updatedAt: string;
}

export interface UserDocumentProgressDTO {
  docId: string;
  status: PostSelectionDocumentStatus;
  updatedAt: string;
}

export interface PostSelectionNextUrgentMilestoneDTO {
  milestoneId: string;
  stageKey: PostSelectionStageKey;
  title: string;
  targetDate?: string | null;
  status: MilestoneStatus;
}

export interface PostSelectionProgressSummaryDTO {
  completedCount: number;
  inProgressCount: number;
  totalCount: number;
  completionPercent: number;
  nextUrgentMilestone: PostSelectionNextUrgentMilestoneDTO | null;
}

export interface PostSelectionPlanSummaryDTO {
  id: string;
  planId: string;
  userId: string;
  country: string;
  displayName: string;
  intake: string;
  universityName?: string | null;
  progress: PostSelectionProgressSummaryDTO;
  createdAt: string;
  updatedAt: string;
}

export interface MergedPostSelectionDocumentDTO extends PostSelectionDocumentTemplateDTO {
  status: PostSelectionDocumentStatus;
  updatedAt?: string | null;
}

export interface MergedPostSelectionMilestoneDTO
  extends Omit<PostSelectionMilestoneTemplateDTO, 'documents'> {
  status: MilestoneStatus;
  targetDate?: string | null;
  notes?: string | null;
  updatedAt?: string | null;
  isBlocked: boolean;
  blockedByTitles: string[];
  documents: MergedPostSelectionDocumentDTO[];
}

export interface MergedPostSelectionStageDTO
  extends Omit<PostSelectionStageTemplateDTO, 'milestones'> {
  completedCount: number;
  totalCount: number;
  milestones: MergedPostSelectionMilestoneDTO[];
}

export interface PostSelectionPlanDetailDTO extends PostSelectionPlanSummaryDTO {
  currency: string;
  stages: MergedPostSelectionStageDTO[];
}
