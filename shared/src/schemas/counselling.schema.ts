import { z } from 'zod';

export const COUNSELLING_MODES = ['AUDIO', 'VIDEO'] as const;
export type CounsellingConsultMode = (typeof COUNSELLING_MODES)[number];
export const counsellingModeSchema = z.enum(COUNSELLING_MODES);

export const BOOKING_STATUSES = ['CONFIRMED', 'RESCHEDULED', 'CANCELLED'] as const;
export type CounsellingBookingStatus = (typeof BOOKING_STATUSES)[number];
export const bookingStatusSchema = z.enum(BOOKING_STATUSES);

export const EXPERT_CATEGORIES = ['admissions', 'career'] as const;
export type ExpertCategory = (typeof EXPERT_CATEGORIES)[number];

export const slotDateSchema = z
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
    if (
      dt.getUTCFullYear() !== y ||
      dt.getUTCMonth() !== m - 1 ||
      dt.getUTCDate() !== d
    ) {
      return false;
    }
    const now = new Date();
    const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    return dt.getTime() >= todayUtc;
  }, 'slotDate must be a valid YYYY-MM-DD date and cannot be in the past');

export const createBookingSchema = z
  .object({
    expertId: z.string().trim().min(1, 'expertId is required'),
    slotDate: slotDateSchema,
    slotTime: z.string().trim().min(1, 'slotTime is required'),
    mode: counsellingModeSchema,
    topic: z.string().trim().max(300, 'topic cannot exceed 300 characters').optional(),
    notes: z.string().trim().max(1000, 'notes cannot exceed 1000 characters').optional(),
    promoCode: z
      .string()
      .trim()
      .max(30, 'promoCode cannot exceed 30 characters')
      .transform((v) => v.toUpperCase())
      .optional()
  })
  .strict();

export type CreateBookingInput = z.infer<typeof createBookingSchema>;

export const rescheduleBookingSchema = z
  .object({
    slotDate: slotDateSchema,
    slotTime: z.string().trim().min(1, 'slotTime is required'),
    mode: counsellingModeSchema.optional()
  })
  .strict();

export type RescheduleBookingInput = z.infer<typeof rescheduleBookingSchema>;

export const validatePromoSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(1, 'Promo code is required')
      .max(30, 'Promo code cannot exceed 30 characters')
      .transform((v) => v.toUpperCase()),
    expertId: z.string().trim().min(1, 'expertId is required')
  })
  .strict();

export type ValidatePromoInput = z.infer<typeof validatePromoSchema>;

export const saveExpertSchema = z
  .object({
    expertId: z.string().trim().min(1, 'expertId is required')
  })
  .strict();

export type SaveExpertInput = z.infer<typeof saveExpertSchema>;

export interface ExpertCounselorDTO {
  id: string;
  expertId: string;
  category: ExpertCategory;
  name: string;
  title: string;
  credential: string;
  affiliation: string;
  specializations: string[];
  languages: string[];
  rating: number;
  ratingPercent: number;
  reviewCount: number;
  consultCount: number;
  mrpInr: number;
  feeInr: number;
  discountPercent: number;
  experienceYears: number;
  nextAvailable: string;
  bio: string;
  avatarUrl?: string | null;
  avatarBg?: string;
  availableSlots: string[];
  isActive: boolean;
}

export interface PromoValidationDTO {
  code: string;
  expertId: string;
  originalFeeInr: number;
  discountInr: number;
  finalFeeInr: number;
  label: string;
}

export interface CounsellingBookingDTO {
  id: string;
  bookingId: string;
  userId: string;
  expertId: string;
  expertName: string;
  expertRole: string;
  category: ExpertCategory;
  slotDate: string;
  slotTime: string;
  mode: CounsellingConsultMode;
  status: CounsellingBookingStatus;
  originalFeeInr: number;
  discountInr: number;
  finalFeeInr: number;
  promoCodeApplied?: string | null;
  topic?: string | null;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SavedExpertDTO {
  id: string;
  userId: string;
  expertId: string;
  createdAt: string;
}

export const AI_COUNSELLING_FOCUS_AREAS = [
  'ADMISSIONS',
  'SCHOLARSHIPS',
  'CAREER',
  'GENERAL'
] as const;
export type AiCounsellingFocusArea = (typeof AI_COUNSELLING_FOCUS_AREAS)[number];
export const aiCounsellingFocusAreaSchema = z.enum(AI_COUNSELLING_FOCUS_AREAS);

export const aiCounsellingChatInputSchema = z
  .object({
    sessionId: z.string().trim().min(1, 'sessionId cannot be empty').optional(),
    message: z
      .string()
      .trim()
      .min(1, 'message is required')
      .max(2000, 'message cannot exceed 2000 characters'),
    focusArea: aiCounsellingFocusAreaSchema.optional()
  })
  .strict();

export type AiCounsellingChatInput = z.infer<typeof aiCounsellingChatInputSchema>;

export interface AiCounsellingMessageDTO {
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface AiCounsellingSessionSummaryDTO {
  sessionId: string;
  focusArea: AiCounsellingFocusArea;
  lastMessagePreview: string;
  messageCount: number;
  lastHandoffSuggestedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AiCounsellingSessionDetailDTO {
  sessionId: string;
  focusArea: AiCounsellingFocusArea;
  messages: AiCounsellingMessageDTO[];
  lastHandoffSuggestedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AiCounsellingResponseDTO {
  sessionId: string;
  reply: string;
  shouldHandoffToExpert: boolean;
  handoffReason?: string;
  suggestedExperts: ExpertCounselorDTO[];
  summaryForBooking?: string;
}

export const CAREER_QUIZ_TRAITS = [
  'Analytical',
  'Creative',
  'Technical',
  'Business',
  'Healthcare',
  'Social'
] as const;
export type CareerQuizTrait = (typeof CAREER_QUIZ_TRAITS)[number];
export const careerQuizTraitSchema = z.enum(CAREER_QUIZ_TRAITS);

export const careerQuizAnswerItemSchema = z
  .object({
    questionId: z.string().trim().min(1, 'questionId is required'),
    value: z.number().min(1, 'value must be >= 1').max(100, 'value must be <= 100')
  })
  .strict();

export const submitCareerQuizSchema = z
  .object({
    answers: z.union([
      z.array(careerQuizAnswerItemSchema).min(1, 'At least one answer is required'),
      z.record(
        z.string(),
        z.number().min(1, 'value must be >= 1').max(100, 'value must be <= 100')
      )
    ])
  })
  .strict();

export type SubmitCareerQuizInput = z.infer<typeof submitCareerQuizSchema>;

export interface CareerQuizQuestionDTO {
  id: string;
  trait: CareerQuizTrait;
  prompt: string;
  options: Array<{ label: string; score: number }>;
}

export interface CareerQuizPathDTO {
  title: string;
  fitScore: number;
  skillGapScore: number;
  salaryDomestic: string;
  salaryAbroad: string;
  degreePathway: string;
  admissionsQuery: string;
  summary: string;
}

export interface CareerQuizReportDTO {
  id: string;
  userId: string;
  traits: Array<{ trait: CareerQuizTrait; score: number }>;
  topPaths: CareerQuizPathDTO[];
  uniformProfileNote?: string | null;
  createdAt: string;
}
