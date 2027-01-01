import { z } from 'zod';
import type { AssessmentResultDTO } from './result.schema.js';
import type { PreTestIntakeDTO } from './pretest.schema.js';
import type { CareerQuizReportDTO } from './counselling.schema.js';

export const reportSectionSchema = z.object({
  sectionNumber: z.number().int().min(1),
  title: z.string(),
  chapter: z.string(),
  startPage: z.number().int().min(1),
  endPage: z.number().int().min(1),
  summary: z.string()
});

export type ReportSectionDTO = z.infer<typeof reportSectionSchema>;

export interface ReportCareerPathway {
  domain: string;
  fitLabel: string;
  rationale: string;
  sampleRoles: string[];
  keyDimensions: string[];
}

export interface ReportWeeklyHabit {
  weekRange: string;
  focusArea: string;
  habitTitle: string;
  actionItems: string[];
}

export interface ReportQuestionTypeStat {
  questionType: string;
  label: string;
  total: number;
  attempted: number;
  correct: number;
  percentage: number;
}

export interface ReportItemReviewDTO {
  questionId: string;
  title: string;
  dimension: string;
  questionType: string;
  yourAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
  explanation: string;
}

export interface DiagnosticReportDTO {
  reportId: string;
  generatedAt: string;
  pageCount: 12;
  user: {
    userId: string;
    fullName: string;
    email?: string;
    age?: number;
    situationLabel: string;
    institutionOrOrg?: string;
    programOrRole?: string;
    preferredLanguage: string;
  };
  preTestIntake?: PreTestIntakeDTO;
  assessment: AssessmentResultDTO;
  careerQuiz?: CareerQuizReportDTO | null;
  questionTypeBreakdown?: ReportQuestionTypeStat[];
  itemReviews?: ReportItemReviewDTO[];
  careerPathways: ReportCareerPathway[];
  weeklyHabits: ReportWeeklyHabit[];
  tableOfContents: ReportSectionDTO[];
}
