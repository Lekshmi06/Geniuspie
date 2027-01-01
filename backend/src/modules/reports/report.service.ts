import crypto from 'crypto';
import { Types } from 'mongoose';
import type {
  AssessmentResultDTO,
  CandidateSituation,
  DiagnosticReportDTO,
  PreTestIntakeDTO,
  ReportCareerPathway,
  ReportItemReviewDTO,
  ReportQuestionTypeStat,
  ReportSectionDTO,
  ReportWeeklyHabit
} from '@geniuspie/shared';
import { AuthAccount } from '../auth/auth-account.model';
import { getLatestCareerQuizForUser } from '../counselling/career-quiz.service';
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

async function computeQuestionTypeAndItemReviews(attemptId: string): Promise<{
  questionTypeBreakdown: ReportQuestionTypeStat[];
  itemReviews: ReportItemReviewDTO[];
}> {
  const attempt = await TestAttempt.findOne({ attemptId }).lean().catch(() => null);
  if (!attempt || !Array.isArray(attempt.questionIds) || attempt.questionIds.length === 0) {
    return { questionTypeBreakdown: [], itemReviews: [] };
  }

  const validIds = attempt.questionIds.filter((id) => Types.ObjectId.isValid(id));
  if (validIds.length === 0) return { questionTypeBreakdown: [], itemReviews: [] };

  const questions = await Question.find(
    { _id: { $in: validIds } },
    'title dimension questionType interactionType questionContent expectedResponse'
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
  const missedReviews: ReportItemReviewDTO[] = [];
  const correctReviews: ReportItemReviewDTO[] = [];

  for (const q of questions) {
    const qId = q._id.toString();
    const rawType = String(q.questionType || q.interactionType || 'multiple_choice').trim();
    let entry = statsMap.get(rawType);
    if (!entry) {
      entry = { questionType: rawType, total: 0, attempted: 0, correct: 0 };
      statsMap.set(rawType, entry);
    }
    entry.total += 1;

    const expected = (q.expectedResponse || {}) as Record<string, unknown>;
    const correctOptId = String(
      expected.correctOptionId || expected.optionId || expected.correctOption || ''
    ).trim();
    const explanation = String(
      expected.explanation || 'Review the underlying rule and verify each constraint step by step.'
    ).trim();

    const content = (q.questionContent || {}) as {
      options?: Array<{ id?: string; text?: string }>;
    };
    const options = Array.isArray(content.options) ? content.options : [];
    const resolveOptLabel = (id: string | undefined): string => {
      if (!id) return 'Unanswered';
      const found = options.find((o) => String(o.id || '').toLowerCase() === id.toLowerCase());
      return found?.text ? String(found.text) : id;
    };

    const selected = answerMap.get(qId);
    const isCorrect =
      Boolean(selected) &&
      Boolean(correctOptId) &&
      selected!.toLowerCase() === correctOptId.toLowerCase();

    if (selected) {
      entry.attempted += 1;
      if (isCorrect) entry.correct += 1;
    }

    const reviewItem: ReportItemReviewDTO = {
      questionId: qId,
      title: String(q.title || 'Assessment Item'),
      dimension: String(q.dimension || 'general'),
      questionType: QUESTION_TYPE_LABELS[rawType] || rawType.replace(/_/g, ' '),
      yourAnswer: resolveOptLabel(selected),
      correctAnswer: resolveOptLabel(correctOptId || undefined),
      isCorrect,
      explanation
    };

    if (!isCorrect) {
      missedReviews.push(reviewItem);
    } else {
      correctReviews.push(reviewItem);
    }
  }

  const questionTypeBreakdown = Array.from(statsMap.values()).map((s) => ({
    questionType: s.questionType,
    label: QUESTION_TYPE_LABELS[s.questionType] || s.questionType.replace(/_/g, ' '),
    total: s.total,
    attempted: s.attempted,
    correct: s.correct,
    percentage: s.total > 0 ? Math.round((s.correct / s.total) * 100) : 0
  }));

  const itemReviews = [...missedReviews, ...correctReviews].slice(0, 10);
  return { questionTypeBreakdown, itemReviews };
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
    { sectionNumber: 1, title: 'Cover & Metadata', chapter: 'Page 1', startPage: 1, endPage: 1, summary: 'Candidate details, blueprint, completion date & contents.' },
    { sectionNumber: 2, title: 'Executive Summary & Headline Score', chapter: 'Page 2', startPage: 2, endPage: 2, summary: 'Radial accuracy gauge, tier badge, strengths & growth areas.' },
    { sectionNumber: 3, title: 'How to Read This Report (Methodology & Scope)', chapter: 'Page 3', startPage: 3, endPage: 3, summary: 'Tier band legend, blueprint breakdown & non-clinical scope.' },
    { sectionNumber: 4, title: 'Cognitive Domain Overview (Radar & Bar Profile)', chapter: 'Page 4', startPage: 4, endPage: 4, summary: 'Multi-axis radar chart, dimension bars & profile balance.' },
    { sectionNumber: 5, title: 'Deep Dive: Logical Deduction & Visual-Spatial Reasoning', chapter: 'Page 5', startPage: 5, endPage: 5, summary: 'Tier interpretation, academic relevance & 3 practice strategies.' },
    { sectionNumber: 6, title: 'Deep Dive: Quantitative & Numerical Logic', chapter: 'Page 6', startPage: 6, endPage: 6, summary: 'Item-type accuracy, error patterns & skill-building drills.' },
    { sectionNumber: 7, title: 'Deep Dive: Working Memory & Verbal Processing', chapter: 'Page 7', startPage: 7, endPage: 7, summary: 'Memory & auditory/verbal performance plus retention exercises.' },
    { sectionNumber: 8, title: 'Speed, Accuracy & Pacing Analytics', chapter: 'Page 8', startPage: 8, endPage: 8, summary: 'Response distribution donut, question-type accuracy & pacing.' },
    { sectionNumber: 9, title: 'Problem-Solving & Learning Style', chapter: 'Page 9', startPage: 9, endPage: 9, summary: 'Learning profile, study methods, exam tactics & note formats.' },
    { sectionNumber: 10, title: 'Academic & Career Alignment', chapter: 'Page 10', startPage: 10, endPage: 10, summary: 'Domain pathways & Career Quiz cross-reference (when taken).' },
    { sectionNumber: 11, title: 'Actionable 12-Week Development Plan', chapter: 'Page 11', startPage: 11, endPage: 11, summary: 'Weeks 1–12 milestones & blueprint-specific weekly cadence.' },
    { sectionNumber: 12, title: 'Selected Item Review & Appendix', chapter: 'Page 12', startPage: 12, endPage: 12, summary: 'Missed & notable items review table plus glossary.' }
  ];
}

export async function buildDiagnosticReport(userId: string): Promise<DiagnosticReportDTO> {
  const [assessment, account, profile, intakeDoc, careerQuiz] = await Promise.all([
    getLatestAssessmentResultForUser(userId),
    AuthAccount.findById(userId).catch(() => null),
    StudentProfile.findOne({ userId }).lean().catch(() => null),
    PreTestIntake.findOne({ userId }).sort({ updatedAt: -1 }).lean().catch(() => null),
    getLatestCareerQuizForUser(userId).catch(() => null)
  ]);

  if (!assessment) {
    throw new ReportServiceError(
      404,
      'ASSESSMENT_RESULT_NOT_FOUND',
      'No completed Genius Test assessment result was found. Please complete the assessment first.'
    );
  }

  const { questionTypeBreakdown, itemReviews } = await computeQuestionTypeAndItemReviews(
    assessment.attemptId
  );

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
    pageCount: 12,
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
    careerQuiz,
    questionTypeBreakdown,
    itemReviews,
    careerPathways: buildCareerPathways(assessment),
    weeklyHabits: buildWeeklyHabits(assessment),
    tableOfContents: buildTableOfContents()
  };
}
