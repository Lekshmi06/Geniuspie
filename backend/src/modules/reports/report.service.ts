import crypto from 'crypto';
import { Types } from 'mongoose';
import type {
  AssessmentResultDTO,
  CandidateSituation,
  DiagnosticReportDTO,
  PreTestIntakeDTO,
  ReportCareerPathway,
  ReportQuestionTypeStat,
  ReportSectionDTO,
  ReportWeeklyHabit
} from '@geniuspie/shared';
import { AuthAccount } from '../auth/auth-account.model';
import { StudentProfile } from '../knowledge-graph/student-profile.model';
import { PreTestIntake } from '../pretest/pretest-intake.model';
import { Question } from '../questions/question.model';
import { TestAttempt } from '../results/attempt.model';
import { getLatestAssessmentResultForUser } from '../results/result.service';

export class ReportServiceError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.name = 'ReportServiceError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

const SITUATION_LABELS: Record<CandidateSituation, string> = {
  SCHOOL_STUDENT: 'School Student',
  COLLEGE_STUDENT: 'College / University Student',
  WORKING_PROFESSIONAL: 'Working Professional',
  ENTREPRENEUR: 'Entrepreneur / Founder',
  JOB_SEEKER: 'Job Seeker / Career Transitioner',
  TAKING_A_BREAK: 'Independent Learner on a Break',
  OTHER: 'Independent Candidate'
};

const QUESTION_TYPE_LABELS: Record<string, string> = {
  multiple_choice: 'Multiple Choice (MCQ)',
  matrix_pattern: 'Pattern Matrix',
  drag_drop_order: 'Logic Sequence / Ordering',
  memory_sequence: 'Working Memory Sequence',
  image_choice: 'Visual / Spatial Choice',
  audio_listening: 'Auditory Comprehension'
};

async function computeQuestionTypeBreakdown(
  attemptId: string
): Promise<ReportQuestionTypeStat[]> {
  const attempt = await TestAttempt.findOne({ attemptId }).lean().catch(() => null);
  if (!attempt || !Array.isArray(attempt.questionIds) || attempt.questionIds.length === 0) {
    return [];
  }

  const validIds = attempt.questionIds.filter((id) => Types.ObjectId.isValid(id));
  if (validIds.length === 0) return [];

  const questions = await Question.find(
    { _id: { $in: validIds } },
    'questionType interactionType expectedResponse'
  )
    .lean()
    .catch(() => []);

  const answerMap = new Map<string, string>();
  for (const ans of attempt.answers || []) {
    if (ans.questionId && ans.selectedOptionId) {
      answerMap.set(ans.questionId, ans.selectedOptionId.trim());
    }
  }

  const statsMap = new Map<
    string,
    { questionType: string; total: number; attempted: number; correct: number }
  >();

  for (const q of questions) {
    const qId = q._id.toString();
    const rawType = String(q.questionType || q.interactionType || 'multiple_choice').trim();
    let entry = statsMap.get(rawType);
    if (!entry) {
      entry = { questionType: rawType, total: 0, attempted: 0, correct: 0 };
      statsMap.set(rawType, entry);
    }
    entry.total += 1;

    const selected = answerMap.get(qId);
    if (selected) {
      entry.attempted += 1;
      const expected = (q.expectedResponse || {}) as Record<string, unknown>;
      const correctOpt = String(
        expected.correctOptionId || expected.optionId || expected.correctOption || ''
      ).trim();
      if (correctOpt && selected.toLowerCase() === correctOpt.toLowerCase()) {
        entry.correct += 1;
      }
    }
  }

  return Array.from(statsMap.values()).map((s) => ({
    questionType: s.questionType,
    label: QUESTION_TYPE_LABELS[s.questionType] || s.questionType.replace(/_/g, ' '),
    total: s.total,
    attempted: s.attempted,
    correct: s.correct,
    percentage: s.total > 0 ? Math.round((s.correct / s.total) * 100) : 0
  }));
}

function buildCareerPathways(assessment: AssessmentResultDTO): ReportCareerPathway[] {
  const sorted = [...assessment.dimensionBreakdown].sort((a, b) => b.percentage - a.percentage);
  const topDim = sorted[0]?.dimension.toLowerCase() || 'logical_deduction';

  return [
    {
      domain: 'Systems Architecture, Analytics & Strategy',
      fitLabel:
        topDim.includes('logic') || topDim.includes('quant')
          ? 'Primary Exploratory Alignment'
          : 'Complementary Alignment',
      rationale:
        'Builds on structured deduction, rule evaluation, and multi-step pattern analysis.',
      sampleRoles: [
        'Systems Analyst',
        'Product Strategist',
        'Operations Researcher',
        'Data Scientist'
      ],
      keyDimensions: ['Logical Deduction', 'Quantitative & Number Logic']
    },
    {
      domain: 'Spatial Design, Engineering & Modeling',
      fitLabel: topDim.includes('spatial')
        ? 'Primary Exploratory Alignment'
        : 'Complementary Alignment',
      rationale:
        'Applies mental rotation, visual-matrix synthesis, and structural spatial reasoning.',
      sampleRoles: [
        'Industrial Designer',
        'UX / Interaction Architect',
        'CAD & Simulation Engineer',
        'GIS Specialist'
      ],
      keyDimensions: ['Visual & Spatial Reasoning', 'Logical Deduction']
    },
    {
      domain: 'Executive Communication, Research & Synthesis',
      fitLabel:
        topDim.includes('verbal') || topDim.includes('memory')
          ? 'Primary Exploratory Alignment'
          : 'Complementary Alignment',
      rationale:
        'Leverages working-memory recall, verbal clarity, and rapid information synthesis.',
      sampleRoles: [
        'Management Consultant',
        'Policy & Market Researcher',
        'Technical Writer',
        'Program Lead'
      ],
      keyDimensions: ['Working Memory & Verbal', 'Logical Deduction']
    }
  ];
}

function buildWeeklyHabits(assessment: AssessmentResultDTO): ReportWeeklyHabit[] {
  const focus = assessment.recommendedFocus;
  return [
    {
      weekRange: 'Weeks 1–4',
      focusArea: assessment.growthAreas[0] || 'Core Deductive Accuracy',
      habitTitle: 'Foundation: Daily 15-Minute Pattern & Rule Calibration',
      actionItems: [
        focus[0] || 'Solve 5 timed multi-step logic puzzles without guessing.',
        'Keep a brief error log noting whether misses came from haste or misread constraints.'
      ]
    },
    {
      weekRange: 'Weeks 5–8',
      focusArea: assessment.growthAreas[1] || 'Spatial & Sequence Recall',
      habitTitle: 'Expansion: Visual Rotation & Working Memory Sprints',
      actionItems: [
        focus[1] ||
          'Practice 10 minutes of mental rotation and reverse-sequence recall 4 days a week.',
        'Summarize complex paragraphs or diagrams in 3 bullet points from memory.'
      ]
    },
    {
      weekRange: 'Weeks 9–12',
      focusArea: 'Cross-Domain Synthesis & Pacing',
      habitTitle: 'Consolidation: Mixed-Domain Timed Checkpoints',
      actionItems: [
        'Complete one 25-minute mixed reasoning set each weekend under calm, distraction-free conditions.',
        'Compare retake accuracy against this baseline dossier.'
      ]
    }
  ];
}

function buildTableOfContents(): ReportSectionDTO[] {
  return [
    {
      sectionNumber: 1,
      title: 'Cover, Orientation & Interactive Index',
      chapter: 'Part I',
      startPage: 1,
      endPage: 3,
      summary: 'Branded cover, non-clinical score interpretation guide, and clickable Master Index.'
    },
    {
      sectionNumber: 2,
      title: 'Executive Diagnostic Dashboard',
      chapter: 'Part II',
      startPage: 4,
      endPage: 10,
      summary: 'Accuracy gauge, Dimension Matrix, Cognitive Radar Chart, Response Donut & Pacing.'
    },
    {
      sectionNumber: 3,
      title: 'Cognitive Dimension Deep-Dives (7 Pages × 4 Domains)',
      chapter: 'Part III',
      startPage: 11,
      endPage: 38,
      summary: 'Logical Deduction, Visual & Spatial, Quantitative & Number Logic, Working Memory & Verbal.'
    },
    {
      sectionNumber: 4,
      title: 'Cross-Dimension Synergy & Learning Style',
      chapter: 'Part IV',
      startPage: 39,
      endPage: 46,
      summary: 'Cognitive synergy map, study/problem-solving playbooks, and communication style.'
    },
    {
      sectionNumber: 5,
      title: 'Goal-Aligned Exploration Roadmap',
      chapter: 'Part V',
      startPage: 47,
      endPage: 54,
      summary: 'Exploratory domains, skill clusters, and role archetypes tailored to your goals & situation.'
    },
    {
      sectionNumber: 6,
      title: 'Interactive 90-Day Action Workbook',
      chapter: 'Part VI',
      startPage: 55,
      endPage: 62,
      summary: '12-week skill-building checklists, habit trackers, milestone sign-offs & coaching guide.'
    },
    {
      sectionNumber: 7,
      title: 'Methodology, Question-Type Log & Disclaimers',
      chapter: 'Part VII',
      startPage: 63,
      endPage: 65,
      summary: 'Question-type breakdown chart, assessment scope, and ethical governance disclaimers.'
    }
  ];
}

export async function buildDiagnosticReport(userId: string): Promise<DiagnosticReportDTO> {
  const [assessment, account, profile, intakeDoc] = await Promise.all([
    getLatestAssessmentResultForUser(userId),
    AuthAccount.findById(userId).catch(() => null),
    StudentProfile.findOne({ userId }).lean().catch(() => null),
    PreTestIntake.findOne({ userId }).sort({ updatedAt: -1 }).lean().catch(() => null)
  ]);

  if (!assessment) {
    throw new ReportServiceError(
      404,
      'ASSESSMENT_RESULT_NOT_FOUND',
      'No completed Genius Test assessment result was found. Please complete the assessment first.'
    );
  }

  const questionTypeBreakdown = await computeQuestionTypeBreakdown(assessment.attemptId);

  const preTestIntake: PreTestIntakeDTO | undefined = intakeDoc
    ? {
        intakeId: intakeDoc.intakeId,
        userId: intakeDoc.userId,
        attemptId: intakeDoc.attemptId,
        assessmentId: intakeDoc.assessmentId,
        ageGroup: intakeDoc.ageGroup,
        profile: intakeDoc.profile,
        goals: intakeDoc.goals,
        situation: intakeDoc.situation,
        situationDetails: intakeDoc.situationDetails,
        preferences: intakeDoc.preferences,
        consent: intakeDoc.consent,
        updatedAt: intakeDoc.updatedAt.toISOString()
      }
    : undefined;

  const fullName =
    (preTestIntake
      ? `${preTestIntake.profile.firstName} ${preTestIntake.profile.lastName}`.trim()
      : '') ||
    account?.fullName ||
    profile?.fullName ||
    'Candidate';

  const situationKey: CandidateSituation = preTestIntake?.situation || 'OTHER';
  const situationLabel = SITUATION_LABELS[situationKey] || 'Independent Candidate';

  return {
    reportId: `GPR-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
    generatedAt: new Date().toISOString(),
    pageCount: 65,
    user: {
      userId,
      fullName,
      email: preTestIntake?.profile.email || account?.email,
      age: preTestIntake?.profile.age ?? profile?.age,
      situationLabel,
      institutionOrOrg:
        preTestIntake?.situationDetails?.institutionOrOrg || profile?.institutionName,
      programOrRole:
        preTestIntake?.situationDetails?.programOrRole ||
        profile?.degreeOrFocus ||
        profile?.stream,
      preferredLanguage:
        preTestIntake?.preferences.preferredLanguage ||
        profile?.preferredLanguage ||
        'English'
    },
    preTestIntake,
    assessment,
    questionTypeBreakdown,
    careerPathways: buildCareerPathways(assessment),
    weeklyHabits: buildWeeklyHabits(assessment),
    tableOfContents: buildTableOfContents()
  };
}
