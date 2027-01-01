import { z } from 'zod';

export const SCHOLARSHIP_COURSE_CATEGORIES = [
  'SCHOLARSHIP_EXAM',
  'LANGUAGE_TEST',
  'APTITUDE_TEST',
  'APPLICATION_PREP'
] as const;

export type ScholarshipCourseCategory = (typeof SCHOLARSHIP_COURSE_CATEGORIES)[number];
export const scholarshipCourseCategorySchema = z.enum(SCHOLARSHIP_COURSE_CATEGORIES);

export const COURSE_LEVELS = ['SCHOOL', 'UG', 'PG', 'ALL'] as const;
export type CourseLevel = (typeof COURSE_LEVELS)[number];
export const courseLevelSchema = z.enum(COURSE_LEVELS);

export const courseModuleSchema = z.object({
  moduleId: z.string().trim().min(1),
  title: z.string().trim().min(1),
  summary: z.string().trim().min(1),
  durationMinutes: z.number().int().min(1),
  syllabusTopics: z.array(z.string().trim().min(1)).default([]),
  resourceUrl: z.string().trim().optional(),
  completed: z.boolean().optional()
});

export type CourseModuleDTO = z.infer<typeof courseModuleSchema>;

export const mockQuestionSchema = z.object({
  questionId: z.string().trim().min(1),
  prompt: z.string().trim().min(1),
  options: z.array(z.string().trim().min(1)).min(2),
  correctIndex: z.number().int().min(0).optional(),
  explanation: z.string().trim().optional(),
  topic: z.string().trim().min(1)
});

export type MockQuestionDTO = z.infer<typeof mockQuestionSchema>;

export const scholarshipCourseSchema = z.object({
  courseId: z.string().trim().min(1),
  title: z.string().trim().min(1),
  category: scholarshipCourseCategorySchema,
  examTag: z.string().trim().min(1),
  level: courseLevelSchema,
  country: z.string().trim().min(1),
  linkedScholarshipIds: z.array(z.string().trim().min(1)).default([]),
  description: z.string().trim().min(1),
  modules: z.array(courseModuleSchema).default([]),
  mockQuestions: z.array(mockQuestionSchema).default([])
});

export type ScholarshipCourseDTO = z.infer<typeof scholarshipCourseSchema>;

export const userCourseProgressSchema = z.object({
  userId: z.string().trim().min(1),
  courseId: z.string().trim().min(1),
  completedModuleIds: z.array(z.string()).default([]),
  bestMockScore: z.number().min(0).max(100).optional(),
  lastAttemptAt: z.string().optional()
});

export type UserCourseProgressDTO = z.infer<typeof userCourseProgressSchema>;

export interface ScholarshipCourseSummaryDTO extends ScholarshipCourseDTO {
  completedModuleIds: string[];
  bestMockScore?: number;
  lastAttemptAt?: string;
  isRecommended?: boolean;
  recommendationReason?: string;
}

export const mockSubmitAnswerSchema = z
  .object({
    questionId: z.string().trim().min(1),
    selectedIndex: z.number().int().min(-1)
  })
  .strict();

export const mockSubmitSchema = z
  .object({
    answers: z.array(mockSubmitAnswerSchema).min(1, 'At least one answer must be submitted')
  })
  .strict();

export type MockSubmitInput = z.infer<typeof mockSubmitSchema>;

export interface MockQuestionResultDTO {
  questionId: string;
  topic: string;
  selectedIndex: number;
  correctIndex: number;
  isCorrect: boolean;
  explanation: string;
}

export interface MockSubmitResponseDTO {
  courseId: string;
  score: number;
  total: number;
  percentage: number;
  bestMockScore: number;
  results: MockQuestionResultDTO[];
}
