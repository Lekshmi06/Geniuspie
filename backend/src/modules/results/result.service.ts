import { Types } from 'mongoose';
import {
  AssessmentAgeGroup,
  ProficiencyTier,
  getProficiencyTier,
  AttemptAnswerItem,
  DimensionResultDetail,
  AssessmentResultDTO,
  QuestionReviewItem,
  saveAttemptAnswersInputSchema
} from '@geniuspie/shared';
import { TestAttempt, ITestAttemptDocument } from './attempt.model';
import { AssessmentResult } from './result.model';
import { StudentProfile } from '../knowledge-graph/student-profile.model';
import { Question, IQuestionDocument } from '../questions/question.model';
import { QuestionValidationError, DraftAccessForbiddenError } from '../questions/question.service';

export class AttemptNotFoundError extends Error {
  public readonly code = 'ATTEMPT_NOT_FOUND';
  constructor(attemptId: string) {
    super(`Test attempt with ID "${attemptId}" was not found.`);
    this.name = 'AttemptNotFoundError';
  }
}

export class AttemptAlreadySubmittedError extends Error {
  public readonly code = 'ATTEMPT_ALREADY_SUBMITTED';
  constructor(attemptId: string) {
    super(`Test attempt "${attemptId}" has already been submitted and cannot be modified.`);
    this.name = 'AttemptAlreadySubmittedError';
  }
}

export class ResultNotFoundError extends Error {
  public readonly code = 'RESULT_NOT_FOUND';
  constructor(attemptId: string) {
    super(`Assessment result for attempt "${attemptId}" was not found.`);
    this.name = 'ResultNotFoundError';
  }
}

/**
 * Generates deterministic, plain-language dimension insight summaries based on score.
 */
export function generateDimensionInsight(
  dimension: string,
  tier: ProficiencyTier,
  percentage: number
): string {
  const readable = dimension.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  switch (tier) {
    case 'Exceptional':
      return `Outstanding proficiency in ${readable} (${percentage}%), demonstrating superior analytical speed and precision.`;
    case 'Advanced':
      return `Strong performance in ${readable} (${percentage}%), showing solid deductive capabilities and systematic problem solving.`;
    case 'Proficient':
      return `Competent grasp of ${readable} (${percentage}%), with steady baseline accuracy and room for speed refinement.`;
    case 'Developing':
    default:
      return `Foundational understanding in ${readable} (${percentage}%); targeted practice with core sequence patterns is recommended.`;
  }
}

/**
 * Generates deterministic recommended focus items based on identified growth areas.
 */
export function generateRecommendations(growthAreas: string[]): string[] {
  const recommendations: string[] = [];
  for (const area of growthAreas) {
    const lower = area.toLowerCase();
    if (lower.includes('spatial')) {
      recommendations.push('Engage in 3D mental rotation and isometric perspective transformation exercises.');
    } else if (lower.includes('deduction') || lower.includes('logic')) {
      recommendations.push('Practice formal syllogisms and multi-variable elimination logic grids.');
    } else if (lower.includes('memory')) {
      recommendations.push('Perform dual N-back and reverse sequence recall routines to expand active working memory capacity.');
    } else if (lower.includes('quantitative') || lower.includes('numeric')) {
      recommendations.push('Work on progressive number sequences, rate problems, and exponential growth calculations.');
    } else if (lower.includes('verbal') || lower.includes('auditory')) {
      recommendations.push('Study structured analogies, verbal taxonomies, and listening comprehension drills.');
    }
  }
  if (recommendations.length === 0) {
    recommendations.push('Continue balanced cognitive training across diverse deductive, spatial, and numeric problem domains.');
  }
  return recommendations;
}

/**
 * Persists a new TestAttempt document when candidate initiates an assessment session.
 */
export async function createTestAttempt(params: {
  ageGroup: AssessmentAgeGroup;
  themeVariant: 'junior' | 'standard';
  questionIds: string[];
  candidateId?: string;
}): Promise<ITestAttemptDocument> {
  const attemptId = `att_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  const attempt = await TestAttempt.create({
    attemptId,
    candidateId: params.candidateId,
    ageGroup: params.ageGroup,
    themeVariant: params.themeVariant,
    status: 'in_progress',
    questionIds: params.questionIds,
    answers: [],
    startedAt: new Date()
  });
  return attempt;
}

/**
 * Incremental auto-save endpoint handler service.
 * Updates candidate answers idempotently onto the in-progress TestAttempt document.
 */
export async function saveAttemptAnswers(
  attemptId: string,
  rawInput: unknown,
  userId?: string
): Promise<{ attemptId: string; answersSaved: number; status: string; answers: AttemptAnswerItem[] }> {
  const parseResult = saveAttemptAnswersInputSchema.safeParse(rawInput);
  if (!parseResult.success) {
    throw new QuestionValidationError(
      'Invalid attempt answers payload',
      parseResult.error.issues
    );
  }

  const attempt = await TestAttempt.findOne({ attemptId }).exec();
  if (!attempt || (userId && attempt.candidateId && attempt.candidateId !== userId)) {
    throw new AttemptNotFoundError(attemptId);
  }

  if (attempt.status === 'submitted') {
    throw new AttemptAlreadySubmittedError(attemptId);
  }

  const inputAnswers = Array.isArray(parseResult.data.answers)
    ? parseResult.data.answers
    : [parseResult.data.answers];

  const answerMap = new Map<string, AttemptAnswerItem>();
  for (const existing of attempt.answers) {
    answerMap.set(existing.questionId, existing);
  }

  const nowIso = new Date().toISOString();
  for (const ans of inputAnswers) {
    answerMap.set(ans.questionId, {
      questionId: ans.questionId,
      selectedOptionId: ans.selectedOptionId,
      timeSpentMs: ans.timeSpentMs,
      answeredAt: ans.answeredAt || nowIso
    });
  }

  attempt.answers = Array.from(answerMap.values());
  await attempt.save();

  return {
    attemptId,
    answersSaved: attempt.answers.length,
    status: attempt.status,
    answers: attempt.answers
  };
}

export interface SubmitEvaluationOptions {
  attemptId?: string;
  sessionId?: string;
  candidateId?: string;
  ageGroup?: AssessmentAgeGroup;
  answers?: Array<{ questionId: string; selectedOptionId?: string | null; timeSpentMs?: number }> | Record<string, string | null | undefined>;
  questionIds?: string[];
  isQaReviewMode?: boolean;
}

export interface FullSubmissionEvaluationResult extends AssessmentResultDTO {
  items?: QuestionReviewItem[];
}

/**
 * Submits an assessment attempt, deterministically scores each dimension,
 * classifies proficiency tiers, generates plain-language insights & recommendations,
 * marks the attempt as submitted, persists the AssessmentResult, and returns it.
 */
export async function submitAndGenerateResult(
  options: SubmitEvaluationOptions
): Promise<FullSubmissionEvaluationResult> {
  if (options.isQaReviewMode && process.env.NODE_ENV === 'production') {
    throw new DraftAccessForbiddenError('QA review mode is not available in production.');
  }

  let attempt: ITestAttemptDocument | null = null;
  const targetAttemptId = options.attemptId || options.sessionId;

  if (targetAttemptId) {
    attempt = await TestAttempt.findOne({ attemptId: targetAttemptId }).exec();
    if (
      attempt &&
      options.candidateId &&
      attempt.candidateId &&
      attempt.candidateId !== options.candidateId
    ) {
      throw new AttemptNotFoundError(targetAttemptId);
    }
    // If the attempt was already submitted, check if the AssessmentResult exists and return it
    if (attempt && attempt.status === 'submitted') {
      const existingResult = await AssessmentResult.findOne({ attemptId: targetAttemptId }).exec();
      if (existingResult) {
        return {
          resultId: existingResult.resultId,
          attemptId: existingResult.attemptId,
          ageGroup: existingResult.ageGroup,
          overallPercentage: existingResult.overallPercentage,
          overallTier: existingResult.overallTier,
          totalQuestions: existingResult.totalQuestions,
          attemptedCount: existingResult.attemptedCount,
          correctCount: existingResult.correctCount,
          incorrectCount: existingResult.incorrectCount,
          unansweredCount: existingResult.unansweredCount,
          dimensionBreakdown: existingResult.dimensionBreakdown,
          topStrengths: existingResult.topStrengths,
          growthAreas: existingResult.growthAreas,
          recommendedFocus: existingResult.recommendedFocus,
          isIllustrative: false,
          generatedAt: existingResult.generatedAt.toISOString()
        };
      }
    }
  }

  // Aggregate answers from saved attempt + request payload
  const answerMap = new Map<string, { selectedOptionId: string | null; timeSpentMs?: number; answeredAt?: string }>();
  const questionIdOrder: string[] = [];
  const questionIdSet = new Set<string>();

  if (attempt) {
    for (const qId of attempt.questionIds) {
      if (!questionIdSet.has(qId)) {
        questionIdSet.add(qId);
        questionIdOrder.push(qId);
      }
    }
    for (const ans of attempt.answers) {
      answerMap.set(ans.questionId, {
        selectedOptionId: ans.selectedOptionId,
        timeSpentMs: ans.timeSpentMs,
        answeredAt: ans.answeredAt
      });
    }
  }

  // Merge options.answers if provided
  if (Array.isArray(options.answers)) {
    for (const ans of options.answers) {
      if (!questionIdSet.has(ans.questionId)) {
        questionIdSet.add(ans.questionId);
        questionIdOrder.push(ans.questionId);
      }
      answerMap.set(ans.questionId, {
        selectedOptionId: ans.selectedOptionId ?? null,
        timeSpentMs: ans.timeSpentMs
      });
    }
  } else if (options.answers && typeof options.answers === 'object') {
    for (const [qId, selectedOpt] of Object.entries(options.answers)) {
      if (!questionIdSet.has(qId)) {
        questionIdSet.add(qId);
        questionIdOrder.push(qId);
      }
      answerMap.set(qId, {
        selectedOptionId: selectedOpt ?? null
      });
    }
  }

  // Merge options.questionIds if provided
  if (Array.isArray(options.questionIds)) {
    for (const qId of options.questionIds) {
      if (!questionIdSet.has(qId)) {
        questionIdSet.add(qId);
        questionIdOrder.push(qId);
      }
    }
  }

  const validObjectIds = questionIdOrder.filter((id) => Types.ObjectId.isValid(id));
  const questions = await Question.find({ _id: { $in: validObjectIds } }).exec();
  const questionMap = new Map<string, IQuestionDocument>();
  for (const q of questions) {
    questionMap.set(q._id.toString(), q);
  }

  let attemptedCount = 0;
  let correctCount = 0;
  let incorrectCount = 0;
  let unansweredCount = 0;

  const dimensionMap = new Map<
    string,
    {
      dimension: string;
      total: number;
      attempted: number;
      correct: number;
      incorrect: number;
      unanswered: number;
    }
  >();

  const reviewItems: QuestionReviewItem[] = [];

  for (const qId of questionIdOrder) {
    const doc = questionMap.get(qId);
    if (!doc) continue;

    const dimensionName = String(doc.dimension || doc.category || 'logical_deduction').trim();
    const dimensionKey = dimensionName.toLowerCase();

    let dimStats = dimensionMap.get(dimensionKey);
    if (!dimStats) {
      dimStats = {
        dimension: dimensionName,
        total: 0,
        attempted: 0,
        correct: 0,
        incorrect: 0,
        unanswered: 0
      };
      dimensionMap.set(dimensionKey, dimStats);
    }

    dimStats.total++;

    const ansEntry = answerMap.get(qId);
    const rawSelected = ansEntry?.selectedOptionId?.trim();
    const selectedOptionId = rawSelected ? rawSelected : null;

    const expected = (doc.expectedResponse || {}) as Record<string, unknown>;
    const content = (doc.questionContent || {}) as Record<string, unknown>;
    const correctOptionId = String(
      expected.correctOptionId || expected.optionId || expected.correctOption || ''
    ).trim();

    let isCorrect = false;
    if (selectedOptionId !== null) {
      attemptedCount++;
      dimStats.attempted++;

      if (
        correctOptionId &&
        selectedOptionId.toLowerCase() === correctOptionId.toLowerCase()
      ) {
        isCorrect = true;
        correctCount++;
        dimStats.correct++;
      } else {
        incorrectCount++;
        dimStats.incorrect++;
      }
    } else {
      unansweredCount++;
      dimStats.unanswered++;
    }

    if (options.isQaReviewMode) {
      const rawOptions = (content.options || []) as Array<{ id?: string; text?: string }>;
      const optionsList = rawOptions.map((opt, idx) => ({
        id: opt?.id || `opt_${idx + 1}`,
        text: opt?.text || ''
      }));

      const explanation = String(
        expected.explanation || content.explanation || 'No explanation provided.'
      );

      reviewItems.push({
        questionId: doc._id.toString(),
        questionCode: doc.questionCode,
        title: doc.title,
        category: doc.category,
        difficulty: doc.difficulty,
        promptText: String(content.promptText || content.prompt || doc.instructions || ''),
        options: optionsList,
        selectedOptionId,
        correctOptionId,
        isCorrect,
        explanation
      });
    }
  }

  const totalQuestions = attemptedCount + unansweredCount;
  const rawOverall = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
  const overallPercentage = Number.isFinite(rawOverall)
    ? Math.max(0, Math.min(100, rawOverall))
    : 0;
  const overallTier = getProficiencyTier(overallPercentage);

  const dimensionBreakdown: DimensionResultDetail[] = Array.from(
    dimensionMap.values()
  ).map((stats) => {
    const rawDimPct = stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0;
    const percentage = Number.isFinite(rawDimPct)
      ? Math.max(0, Math.min(100, rawDimPct))
      : 0;
    const tier = getProficiencyTier(percentage);
    return {
      dimension: stats.dimension,
      total: stats.total,
      attempted: stats.attempted,
      correct: stats.correct,
      incorrect: stats.incorrect,
      unanswered: stats.unanswered,
      percentage,
      proficiencyTier: tier,
      insightSummary: generateDimensionInsight(stats.dimension, tier, percentage)
    };
  });

  // Calculate topStrengths and growthAreas
  const sortedDims = [...dimensionBreakdown].sort((a, b) => b.percentage - a.percentage);
  const topStrengths: string[] = sortedDims
    .slice(0, 2)
    .map((d) => `${d.dimension.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())} (${d.percentage}%) - ${d.proficiencyTier}`);

  const sortedAscending = [...dimensionBreakdown].sort((a, b) => a.percentage - b.percentage);
  const growthAreas: string[] = sortedAscending
    .filter((d) => d.percentage < 80)
    .slice(0, 2)
    .map((d) => `${d.dimension.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())} (${d.percentage}%)`);

  if (growthAreas.length === 0 && sortedAscending.length > 0) {
    growthAreas.push(`${sortedAscending[0]!.dimension.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())} (${sortedAscending[0]!.percentage}%)`);
  }

  const recommendedFocus = generateRecommendations(growthAreas);

  const effectiveAgeGroup: AssessmentAgeGroup =
    attempt?.ageGroup || options.ageGroup || '13-plus';
  const finalAttemptId =
    attempt?.attemptId || targetAttemptId || `att_direct_${Date.now()}`;
  const resultId = `res_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  const generatedAt = new Date();

  // Mark attempt submitted if present
  if (attempt) {
    attempt.status = 'submitted';
    attempt.submittedAt = generatedAt;
    attempt.answers = Array.from(answerMap.entries())
      .filter(([_, a]) => a.selectedOptionId !== null)
      .map(([qId, a]) => ({
        questionId: qId,
        selectedOptionId: a.selectedOptionId as string,
        timeSpentMs: a.timeSpentMs,
        answeredAt: a.answeredAt || generatedAt.toISOString()
      }));
    await attempt.save();
  }

  // Persist or update AssessmentResult document idempotently
  await AssessmentResult.findOneAndUpdate(
    { attemptId: finalAttemptId },
    {
      $set: {
        resultId,
        attemptId: finalAttemptId,
        ageGroup: effectiveAgeGroup,
        overallPercentage,
        overallTier,
        totalQuestions,
        attemptedCount,
        correctCount,
        incorrectCount,
        unansweredCount,
        dimensionBreakdown,
        topStrengths,
        growthAreas,
        recommendedFocus,
        isIllustrative: false,
        generatedAt
      }
    },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
  ).exec();

  // Auto-link this completed attemptId to the candidate's StudentProfile
  const targetUserId =
    options.candidateId && options.candidateId !== 'demo-student'
      ? options.candidateId
      : attempt?.candidateId || options.candidateId || 'demo-student';
  await StudentProfile.findOneAndUpdate(
    { userId: targetUserId },
    { $set: { attemptId: finalAttemptId } },
    { upsert: true, setDefaultsOnInsert: true }
  ).exec();

  return {
    resultId,
    attemptId: finalAttemptId,
    ageGroup: effectiveAgeGroup,
    overallPercentage,
    overallTier,
    totalQuestions,
    attemptedCount,
    correctCount,
    incorrectCount,
    unansweredCount,
    dimensionBreakdown,
    topStrengths,
    growthAreas,
    recommendedFocus,
    isIllustrative: false,
    generatedAt: generatedAt.toISOString(),
    items: options.isQaReviewMode ? reviewItems : undefined
  };
}

/**
 * Retrieves a persisted AssessmentResult by attemptId.
 */
export async function getAssessmentResultByAttemptId(
  attemptId: string,
  userId?: string
): Promise<AssessmentResultDTO | null> {
  if (userId) {
    const attempt = await TestAttempt.findOne({ attemptId }).lean();
    if (!attempt || (attempt.candidateId && attempt.candidateId !== userId)) {
      return null;
    }
  }

  const doc = await AssessmentResult.findOne({ attemptId }).lean();
  if (!doc) {
    return null;
  }

  return {
    resultId: doc.resultId,
    attemptId: doc.attemptId,
    ageGroup: doc.ageGroup,
    overallPercentage: doc.overallPercentage,
    overallTier: doc.overallTier,
    totalQuestions: doc.totalQuestions,
    attemptedCount: doc.attemptedCount,
    correctCount: doc.correctCount,
    incorrectCount: doc.incorrectCount,
    unansweredCount: doc.unansweredCount,
    dimensionBreakdown: doc.dimensionBreakdown,
    topStrengths: doc.topStrengths,
    growthAreas: doc.growthAreas,
    recommendedFocus: doc.recommendedFocus,
    isIllustrative: false,
    generatedAt: doc.generatedAt.toISOString()
  };
}

/**
 * Retrieves the latest persisted AssessmentResult for the authenticated user.
 */
export async function getLatestAssessmentResultForUser(
  userId: string
): Promise<AssessmentResultDTO | null> {
  const profile = await StudentProfile.findOne({ userId }).lean();
  if (profile?.attemptId) {
    const fromProfile = await getAssessmentResultByAttemptId(profile.attemptId);
    if (fromProfile) return fromProfile;
  }

  const latestAttempt = await TestAttempt.findOne({
    candidateId: userId,
    status: 'submitted'
  })
    .sort({ submittedAt: -1 })
    .lean();

  if (!latestAttempt) {
    return null;
  }

  return getAssessmentResultByAttemptId(latestAttempt.attemptId);
}

export interface AssessmentHistoryItem {
  attemptId: string;
  overallPercentage: number;
  tier: string;
  topStrengths: string[];
  createdAt: string;
}

/**
 * Retrieves all persisted AssessmentResult records for the authenticated user, newest first.
 */
export async function getAssessmentResultHistoryForUser(
  userId: string
): Promise<AssessmentHistoryItem[]> {
  const [attempts, profile] = await Promise.all([
    TestAttempt.find({ candidateId: userId, status: 'submitted' })
      .select('attemptId')
      .lean(),
    StudentProfile.findOne({ userId }).select('attemptId').lean()
  ]);

  const attemptIdSet = new Set(attempts.map((a) => a.attemptId));
  if (profile?.attemptId) {
    attemptIdSet.add(profile.attemptId);
  }
  const attemptIds = Array.from(attemptIdSet);
  if (attemptIds.length === 0) {
    return [];
  }

  const docs = await AssessmentResult.find({ attemptId: { $in: attemptIds } })
    .sort({ generatedAt: -1, createdAt: -1 })
    .lean();

  return docs.map((doc) => ({
    attemptId: doc.attemptId,
    overallPercentage: doc.overallPercentage,
    tier: doc.overallTier,
    topStrengths: doc.topStrengths || [],
    createdAt: (doc.generatedAt ?? doc.createdAt).toISOString()
  }));
}
