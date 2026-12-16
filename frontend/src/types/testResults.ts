/**
 * Types and interfaces for the Genius Test Results Screen.
 * Kept separate from UI components so it can later be populated from a backend API response.
 */

export type PerformanceTier = 'Advanced' | 'Proficient' | 'Developing';

export interface CognitiveDimensionScore {
  id: string;
  name: string;
  score: number;
  maxScore: number;
  level: PerformanceTier;
  description: string;
}

export interface AssessmentPerformanceSummary {
  totalQuestions: number;
  attempted: number;
  correct: number;
  incorrect: number;
  unanswered: number;
  attemptedRate: number; // percentage (0-100)
  accuracyRate: number; // percentage (0-100)
}

export interface StrengthItem {
  id: string;
  title: string;
  context: string;
}

export interface ImprovementItem {
  id: string;
  title: string;
  action: string;
}

export interface RecommendationActivity {
  id: string;
  activity: string;
  focusArea: string;
  description: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
}

export interface CareerAlignmentPath {
  domain: string;
  explorationCategory: string;
  sampleRoles: string[];
}

export interface StaticTestResultsData {
  assessmentName: string;
  assessmentVersion: string;
  completionDate: string;
  candidateName: string;
  overallScore: number;
  maxScore: number;
  performanceLabel: string;
  performanceSummary: AssessmentPerformanceSummary;
  dimensions: CognitiveDimensionScore[];
  strengths: StrengthItem[];
  areasForImprovement: ImprovementItem[];
  recommendations: RecommendationActivity[];
  careerAlignments: CareerAlignmentPath[];
  disclaimer: string;
}

