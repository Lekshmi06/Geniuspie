import { Types } from 'mongoose';
import {
  AssessmentAgeGroup,
  ProficiencyTier,
  getProficiencyTier,
  AttemptAnswerItem,
  AttemptTimingConfig,
  AttemptTimingState,
  DimensionResultDetail,
  AssessmentResultDTO,
  QuestionReviewItem,
  QuestionContractVersion,
  QuestionType,
  ResumeAttemptDTO,
  SaveAttemptAnswersResponseDTO,
  saveAttemptAnswersInputSchema,
  normalizeAttemptAnswer,
  isInteractiveQuestionContent,
  TypedAnswerPayload
} from '@geniuspie/shared';
import { TestAttempt, ITestAttemptDocument } from './attempt.model';
import { AssessmentResult } from './result.model';
import { StudentProfile } from '../knowledge-graph/student-profile.model';
import { Question, IQuestionDocument } from '../questions/question.model';
import {
  QuestionValidationError,
  DraftAccessForbiddenError,
  toCandidateQuestionDTO
} from '../questions/question.service';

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

export class AttemptExpiredError extends Error {
  public readonly code = 'ATTEMPT_EXPIRED';
  constructor(attemptId: string) {
    super(`Test attempt "${attemptId}" has expired and can no longer be modified.`);
    this.name = 'AttemptExpiredError';
  }
}

export class ResultNotFoundError extends Error {
  public readonly code = 'RESULT_NOT_FOUND';
  constructor(attemptId: string) {
    super(`Assessment result for attempt "${attemptId}" was not found.`);
    this.name = 'ResultNotFoundError';
  }
}

export class AssignedQuestionMissingError extends Error {
  public readonly code = 'ASSIGNED_QUESTION_NOT_FOUND';
  constructor(questionId: string) {
    super(`Assigned question "${questionId}" could not be loaded for this attempt.`);
    this.name = 'AssignedQuestionMissingError';
  }
}

function getValidOptionIdSet(doc: IQuestionDocument): Set<string> {
  const content = (doc.questionContent || {}) as Record<string, unknown>;
  const rawOptions = Array.isArray(content.options)
    ? (content.options as Array<{ id?: unknown }>)
    : [];
  const ids = new Set<string>();
  rawOptions.forEach((opt, idx) => {
    const id =
      typeof opt?.id === 'string' && opt.id.trim()
        ? opt.id.trim()
        : `opt_${idx + 1}`;
    ids.add(id.toLowerCase());
  });
  return ids;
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

const SAVE_EXPIRATION_GRACE_MS = 5_000;
const SUBMISSION_EXPIRATION_GRACE_MS = 15_000;

export function buildAttemptTimingState(
  attempt: Pick<ITestAttemptDocument, 'status' | 'timingConfig' | 'startedAt' | 'expiresAt'>,
  now: Date = new Date()
): AttemptTimingState {
  const cfg: AttemptTimingConfig = attempt.timingConfig ?? {
    mode: 'untimed',
    assessmentTimeLimitMs: null,
    questionTimeLimitMs: null,
    allowPause: false
  };
  const startedAtDate = attempt.startedAt ? new Date(attempt.startedAt) : now;

  if (cfg.mode === 'assessment_timed' && attempt.expiresAt) {
    const expiresAtDate = new Date(attempt.expiresAt);
    const remainingMs = Math.max(0, expiresAtDate.getTime() - now.getTime());
    const isExpired =
      attempt.status === 'expired' ||
      (attempt.status === 'in_progress' && remainingMs === 0);
    return {
      mode: cfg.mode,
      assessmentTimeLimitMs: cfg.assessmentTimeLimitMs ?? null,
      questionTimeLimitMs: cfg.questionTimeLimitMs ?? null,
      allowPause: Boolean(cfg.allowPause),
      startedAt: startedAtDate.toISOString(),
      expiresAt: expiresAtDate.toISOString(),
      remainingMs: attempt.status === 'submitted' ? 0 : remainingMs,
      isExpired,
      serverNow: now.toISOString()
    };
  }

  return {
    mode: 'untimed',
    assessmentTimeLimitMs: null,
    questionTimeLimitMs: cfg.questionTimeLimitMs ?? null,
    allowPause: false,
    startedAt: startedAtDate.toISOString(),
    expiresAt: null,
    remainingMs: null,
    isExpired: attempt.status === 'expired',
    serverNow: now.toISOString()
  };
}

export async function expireAttemptIfPastDeadline(
  attempt: ITestAttemptDocument,
  graceMs = 0
): Promise<ITestAttemptDocument> {
  if (
    attempt.status === 'in_progress' &&
    attempt.timingConfig?.mode === 'assessment_timed' &&
    attempt.expiresAt
  ) {
    const now = new Date();
    if (now.getTime() > new Date(attempt.expiresAt).getTime() + graceMs) {
      const updated = await TestAttempt.findOneAndUpdate(
        { attemptId: attempt.attemptId, status: 'in_progress' },
        { $set: { status: 'expired', expiredAt: now } },
        { returnDocument: 'after' }
      ).exec();
      if (updated) {
        return updated;
      }
      const reloaded = await TestAttempt.findOne({ attemptId: attempt.attemptId }).exec();
      if (reloaded) {
        return reloaded;
      }
    }
  }
  return attempt;
}

/**
 * Persists a new TestAttempt document when candidate initiates an assessment session.
 */
export async function createTestAttempt(params: {
  ageGroup: AssessmentAgeGroup;
  themeVariant: 'junior' | 'standard';
  questionIds: string[];
  candidateId?: string;
  assessmentType?: string;
  questionContractVersion?: QuestionContractVersion;
  supportedTypes?: QuestionType[];
  clientRequestId?: string;
  timeLimitMs?: number;
}): Promise<ITestAttemptDocument> {
  const attemptId = `att_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  const startedAt = new Date();
  const isTimed = typeof params.timeLimitMs === 'number' && params.timeLimitMs > 0;
  const timingConfig: AttemptTimingConfig = {
    mode: isTimed ? 'assessment_timed' : 'untimed',
    assessmentTimeLimitMs: isTimed ? params.timeLimitMs! : null,
    questionTimeLimitMs: null,
    allowPause: false
  };
  const expiresAt = isTimed ? new Date(startedAt.getTime() + params.timeLimitMs!) : undefined;

  const attempt = await TestAttempt.create({
    attemptId,
    candidateId: params.candidateId,
    assessmentType: params.assessmentType || 'genius_test_v1',
    ageGroup: params.ageGroup,
    themeVariant: params.themeVariant,
    status: 'in_progress',
    questionContractVersion: params.questionContractVersion || 'v1',
    supportedTypes: params.supportedTypes,
    clientRequestId: params.clientRequestId,
    questionIds: params.questionIds,
    answers: [],
    saveRevision: 0,
    lastVisitedQuestionIndex: 0,
    timingConfig,
    startedAt,
    ...(expiresAt ? { expiresAt } : {})
  });
  return attempt;
}

export async function findAttemptByClientRequestId(
  candidateId: string,
  clientRequestId: string
): Promise<ITestAttemptDocument | null> {
  const attempt = await TestAttempt.findOne({
    candidateId,
    clientRequestId,
    status: 'in_progress'
  })
    .sort({ startedAt: -1 })
    .exec();
  if (!attempt) return null;
  const checked = await expireAttemptIfPastDeadline(attempt, 0);
  return checked.status === 'in_progress' ? checked : null;
}

export async function findReusableActiveAttempt(params: {
  candidateId: string;
  assessmentType?: string;
  ageGroup?: AssessmentAgeGroup;
  questionContractVersion?: QuestionContractVersion;
}): Promise<ITestAttemptDocument | null> {
  const query: Record<string, unknown> = {
    candidateId: params.candidateId,
    status: 'in_progress'
  };
  if (params.assessmentType) {
    query.assessmentType = params.assessmentType;
  }
  if (params.ageGroup) {
    query.ageGroup = params.ageGroup;
  }
  if (params.questionContractVersion) {
    query.questionContractVersion = params.questionContractVersion;
  }

  const candidates = await TestAttempt.find(query)
    .sort({ startedAt: -1 })
    .limit(5)
    .exec();

  for (const candidate of candidates) {
    const checked = await expireAttemptIfPastDeadline(candidate, 0);
    if (checked.status === 'in_progress') {
      return checked;
    }
  }
  return null;
}

async function buildResumeAttemptDTO(
  attempt: ITestAttemptDocument,
  contractOverride?: QuestionContractVersion
): Promise<ResumeAttemptDTO> {
  const contractVersion: QuestionContractVersion =
    contractOverride || attempt.questionContractVersion || 'v1';

  const validObjectIds = attempt.questionIds.filter((id) => Types.ObjectId.isValid(id));
  const questionDocs = await Question.find({ _id: { $in: validObjectIds } }).exec();
  const questionMap = new Map<string, IQuestionDocument>();
  for (const doc of questionDocs) {
    questionMap.set(doc._id.toString(), doc);
  }

  const orderedQuestions = attempt.questionIds.map((qId) => {
    const doc = questionMap.get(qId);
    if (!doc) {
      throw new AssignedQuestionMissingError(qId);
    }
    return toCandidateQuestionDTO(doc, { contractVersion });
  });

  const answeredCount = attempt.answers.filter(
    (a) => Boolean(a.selectedOptionId) || Boolean(a.answerPayload)
  ).length;
  const totalQuestions = orderedQuestions.length;
  const percentage =
    totalQuestions > 0 ? Math.round((answeredCount / totalQuestions) * 100) : 0;

  return {
    attemptId: attempt.attemptId,
    assessmentType: attempt.assessmentType || 'genius_test_v1',
    ageGroup: attempt.ageGroup,
    themeVariant: attempt.themeVariant,
    status: attempt.status,
    questionContractVersion: contractVersion,
    totalQuestions,
    questions: orderedQuestions,
    answers: attempt.answers,
    progress: {
      answeredCount,
      totalQuestions,
      percentage
    },
    ...(attempt.lastVisitedQuestionId !== undefined
      ? { lastVisitedQuestionId: attempt.lastVisitedQuestionId }
      : {}),
    ...(attempt.lastVisitedQuestionIndex !== undefined
      ? { lastVisitedQuestionIndex: attempt.lastVisitedQuestionIndex }
      : {}),
    saveRevision: attempt.saveRevision ?? 0,
    timing: buildAttemptTimingState(attempt),
    startedAt: attempt.startedAt.toISOString(),
    ...(attempt.submittedAt ? { submittedAt: attempt.submittedAt.toISOString() } : {}),
    ...(attempt.expiredAt ? { expiredAt: attempt.expiredAt.toISOString() } : {})
  };
}

export async function getActiveAttemptForUser(
  userId: string,
  options?: {
    assessmentType?: string;
    ageGroup?: AssessmentAgeGroup;
    questionContractVersion?: QuestionContractVersion;
  }
): Promise<ResumeAttemptDTO | null> {
  const active = await findReusableActiveAttempt({
    candidateId: userId,
    assessmentType: options?.assessmentType,
    ageGroup: options?.ageGroup,
    questionContractVersion: options?.questionContractVersion
  });
  if (!active) {
    return null;
  }
  return buildResumeAttemptDTO(active, options?.questionContractVersion);
}

export async function getAttemptByIdForUser(
  attemptId: string,
  userId: string,
  options?: { questionContractVersion?: QuestionContractVersion }
): Promise<ResumeAttemptDTO> {
  const found = await TestAttempt.findOne({ attemptId }).exec();
  if (!found || found.candidateId !== userId) {
    throw new AttemptNotFoundError(attemptId);
  }
  const checked = await expireAttemptIfPastDeadline(found, 0);
  return buildResumeAttemptDTO(checked, options?.questionContractVersion);
}

/**
 * Incremental auto-save endpoint handler service.
 * Updates candidate answers idempotently onto the in-progress TestAttempt document
 * using optimistic concurrency (saveRevision) and per-question sequence ordering.
 */
export async function saveAttemptAnswers(
  attemptId: string,
  rawInput: unknown,
  userId?: string
): Promise<SaveAttemptAnswersResponseDTO> {
  const parseResult = saveAttemptAnswersInputSchema.safeParse(rawInput);
  if (!parseResult.success) {
    throw new QuestionValidationError(
      'Invalid attempt answers payload',
      parseResult.error.issues
    );
  }

  let attempt: ITestAttemptDocument | null = await TestAttempt.findOne({ attemptId }).exec();
  if (!attempt || (userId && attempt.candidateId !== userId)) {
    throw new AttemptNotFoundError(attemptId);
  }

  if (attempt.status === 'submitted') {
    throw new AttemptAlreadySubmittedError(attemptId);
  }

  attempt = await expireAttemptIfPastDeadline(attempt, SAVE_EXPIRATION_GRACE_MS);
  if (attempt.status === 'expired') {
    throw new AttemptExpiredError(attemptId);
  }

  const inputAnswers =
    parseResult.data.answers === undefined
      ? []
      : Array.isArray(parseResult.data.answers)
      ? parseResult.data.answers
      : [parseResult.data.answers];

  const assignedSet = new Set(attempt.questionIds);
  const seenBatchIds = new Set<string>();
  const validationIssues: Array<{ code: 'custom'; path: (string | number)[]; message: string }> = [];

  if (
    parseResult.data.lastVisitedQuestionId !== undefined &&
    !assignedSet.has(parseResult.data.lastVisitedQuestionId)
  ) {
    validationIssues.push({
      code: 'custom',
      path: ['lastVisitedQuestionId'],
      message: `Question "${parseResult.data.lastVisitedQuestionId}" is not assigned to this attempt.`
    });
  }

  if (
    parseResult.data.lastVisitedQuestionIndex !== undefined &&
    attempt.questionIds.length > 0 &&
    parseResult.data.lastVisitedQuestionIndex >= attempt.questionIds.length
  ) {
    validationIssues.push({
      code: 'custom',
      path: ['lastVisitedQuestionIndex'],
      message: `lastVisitedQuestionIndex (${parseResult.data.lastVisitedQuestionIndex}) is out of bounds.`
    });
  }

  for (let idx = 0; idx < inputAnswers.length; idx++) {
    const ans = inputAnswers[idx]!;
    if (seenBatchIds.has(ans.questionId)) {
      validationIssues.push({
        code: 'custom',
        path: ['answers', idx, 'questionId'],
        message: `Duplicate answer entry for question "${ans.questionId}" in the same request.`
      });
      continue;
    }
    seenBatchIds.add(ans.questionId);

    if (!assignedSet.has(ans.questionId)) {
      validationIssues.push({
        code: 'custom',
        path: ['answers', idx, 'questionId'],
        message: `Question "${ans.questionId}" is not assigned to this attempt.`
      });
    }
  }

  if (validationIssues.length > 0) {
    throw new QuestionValidationError('Attempt answers failed membership validation.', validationIssues);
  }

  const validObjectIds = inputAnswers
    .map((a) => a.questionId)
    .filter((id) => Types.ObjectId.isValid(id));
  const questionDocs = validObjectIds.length
    ? await Question.find({ _id: { $in: validObjectIds } }).exec()
    : [];
  const questionMap = new Map<string, IQuestionDocument>();
  for (const doc of questionDocs) {
    questionMap.set(doc._id.toString(), doc);
  }

  for (let idx = 0; idx < inputAnswers.length; idx++) {
    const ans = inputAnswers[idx]!;
    const doc = questionMap.get(ans.questionId);
    if (!doc) {
      throw new AssignedQuestionMissingError(ans.questionId);
    }
    const normalized = normalizeAttemptAnswer(ans);
    const content = (doc.questionContent || {}) as Record<string, unknown>;
    const effType = String(doc.questionType || doc.interactionType || 'multiple_choice');
    const isInteractive = isInteractiveQuestionContent(effType, content);

    if (isInteractive && (effType === 'drag_drop_order' || effType === 'memory_sequence')) {
      validationIssues.push({
        code: 'custom',
        path: ['answers', idx, 'answerPayload'],
        message: `Interactive response scoring for "${effType}" is not yet activated.`
      });
      continue;
    }

    if (normalized.responseType !== 'single_choice' || !normalized.selectedOptionId) {
      validationIssues.push({
        code: 'custom',
        path: ['answers', idx, 'answerPayload'],
        message: `Response type "${normalized.responseType}" does not match single-choice question "${ans.questionId}".`
      });
      continue;
    }

    const validOptions = getValidOptionIdSet(doc);
    if (!validOptions.has(normalized.selectedOptionId.trim().toLowerCase())) {
      validationIssues.push({
        code: 'custom',
        path: ['answers', idx, 'selectedOptionId'],
        message: `Invalid selectedOptionId for question "${ans.questionId}".`
      });
    }
  }

  if (validationIssues.length > 0) {
    throw new QuestionValidationError('Attempt answers contain invalid option IDs.', validationIssues);
  }

  const MAX_RETRIES = 5;
  for (let retry = 0; retry < MAX_RETRIES; retry++) {
    let latestAttempt: ITestAttemptDocument | null =
      retry === 0 ? attempt : await TestAttempt.findOne({ attemptId }).exec();
    if (!latestAttempt || (userId && latestAttempt.candidateId !== userId)) {
      throw new AttemptNotFoundError(attemptId);
    }
    if (latestAttempt.status === 'submitted') {
      throw new AttemptAlreadySubmittedError(attemptId);
    }
    latestAttempt = await expireAttemptIfPastDeadline(latestAttempt, SAVE_EXPIRATION_GRACE_MS);
    if (latestAttempt.status === 'expired') {
      throw new AttemptExpiredError(attemptId);
    }

    const currentRevision = latestAttempt.saveRevision ?? 0;
    const answerMap = new Map<string, AttemptAnswerItem>();
    for (const existing of latestAttempt.answers) {
      answerMap.set(existing.questionId, existing);
    }

    const nowIso = new Date().toISOString();
    let answersChanged = 0;

    for (const ans of inputAnswers) {
      const normalized = normalizeAttemptAnswer(ans);
      const existing = answerMap.get(ans.questionId);
      const incomingSeq = ans.clientSequence ?? parseResult.data.clientSequence;

      // Reject/skip stale out-of-order updates for the same question
      if (
        existing?.clientSequence !== undefined &&
        incomingSeq !== undefined &&
        incomingSeq < existing.clientSequence
      ) {
        continue;
      }

      const nextSelected = normalized.selectedOptionId ?? undefined;
      const nextPayload = ans.answerPayload ?? (nextSelected ? { responseType: 'single_choice' as const, selectedOptionId: nextSelected } : undefined);
      const nextTimeSpent =
        ans.timeSpentMs !== undefined ? ans.timeSpentMs : existing?.timeSpentMs;

      const isSameAnswer =
        existing &&
        existing.selectedOptionId === nextSelected &&
        JSON.stringify(existing.answerPayload ?? null) === JSON.stringify(nextPayload ?? null) &&
        existing.timeSpentMs === nextTimeSpent;

      if (isSameAnswer) {
        continue;
      }

      answersChanged++;
      answerMap.set(ans.questionId, {
        questionId: ans.questionId,
        selectedOptionId: nextSelected,
        answerPayload: nextPayload,
        timeSpentMs: nextTimeSpent,
        clientSequence: incomingSeq ?? existing?.clientSequence,
        answeredAt: ans.answeredAt || nowIso
      });
    }

    const nextVisitedId =
      parseResult.data.lastVisitedQuestionId !== undefined
        ? parseResult.data.lastVisitedQuestionId
        : latestAttempt.lastVisitedQuestionId;
    const nextVisitedIdx =
      parseResult.data.lastVisitedQuestionIndex !== undefined
        ? parseResult.data.lastVisitedQuestionIndex
        : latestAttempt.lastVisitedQuestionIndex;

    const navChanged =
      nextVisitedId !== latestAttempt.lastVisitedQuestionId ||
      nextVisitedIdx !== latestAttempt.lastVisitedQuestionIndex;

    // Avoid unnecessary database writes when nothing actually changed
    if (answersChanged === 0 && !navChanged) {
      return {
        attemptId,
        answersSaved: latestAttempt.answers.length,
        answersChanged: 0,
        status: latestAttempt.status,
        saveRevision: currentRevision,
        lastVisitedQuestionId: latestAttempt.lastVisitedQuestionId,
        lastVisitedQuestionIndex: latestAttempt.lastVisitedQuestionIndex,
        timing: buildAttemptTimingState(latestAttempt),
        answers: latestAttempt.answers
      };
    }

    const mergedAnswers = Array.from(answerMap.values());
    const setFields: Record<string, unknown> = {
      answers: mergedAnswers
    };
    if (nextVisitedId !== undefined) {
      setFields.lastVisitedQuestionId = nextVisitedId;
    }
    if (nextVisitedIdx !== undefined) {
      setFields.lastVisitedQuestionIndex = nextVisitedIdx;
    }

    const revisionFilter =
      latestAttempt.saveRevision === undefined
        ? { $or: [{ saveRevision: { $exists: false } }, { saveRevision: 0 }] }
        : { saveRevision: currentRevision };

    const updatedAttempt = await TestAttempt.findOneAndUpdate(
      { attemptId, status: 'in_progress', ...revisionFilter },
      { $set: setFields, $inc: { saveRevision: 1 } },
      { returnDocument: 'after' }
    ).exec();

    if (updatedAttempt) {
      return {
        attemptId,
        answersSaved: updatedAttempt.answers.length,
        answersChanged,
        status: updatedAttempt.status,
        saveRevision: updatedAttempt.saveRevision ?? currentRevision + 1,
        lastVisitedQuestionId: updatedAttempt.lastVisitedQuestionId,
        lastVisitedQuestionIndex: updatedAttempt.lastVisitedQuestionIndex,
        timing: buildAttemptTimingState(updatedAttempt),
        answers: updatedAttempt.answers
      };
    }
  }

  throw new Error(`Concurrent save conflict while updating attempt "${attemptId}".`);
}

export interface SubmitEvaluationOptions {
  attemptId?: string;
  sessionId?: string;
  candidateId?: string;
  ageGroup?: AssessmentAgeGroup;
  answers?: Array<{ questionId: string; selectedOptionId?: string | null; answerPayload?: TypedAnswerPayload; timeSpentMs?: number }> | Record<string, string | null | undefined>;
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
  let isRecoveryFromSubmittedAttempt = false;
  const targetAttemptId = options.attemptId || options.sessionId;

  if (targetAttemptId) {
    attempt = await TestAttempt.findOne({ attemptId: targetAttemptId }).exec();
    if (!attempt) {
      throw new AttemptNotFoundError(targetAttemptId);
    }
    if (options.candidateId && attempt.candidateId !== options.candidateId) {
      throw new AttemptNotFoundError(targetAttemptId);
    }
    if (attempt.status === 'expired') {
      throw new AttemptExpiredError(targetAttemptId);
    }
    if (attempt.status === 'in_progress') {
      attempt = await expireAttemptIfPastDeadline(attempt, SUBMISSION_EXPIRATION_GRACE_MS);
      if (attempt.status === 'expired') {
        throw new AttemptExpiredError(targetAttemptId);
      }
    }
    // If the attempt was already submitted, return existing result if present;
    // if result is missing (recovery from a mid-flight failure after atomic lock), proceed to complete result creation
    // using ONLY the originally committed attempt.questionIds and attempt.answers.
    if (attempt.status === 'submitted') {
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
      isRecoveryFromSubmittedAttempt = true;
    }
  }

  // Authoritative question list: attempt.questionIds when attempt exists
  const answerMap = new Map<string, { selectedOptionId: string | null; answerPayload?: TypedAnswerPayload; timeSpentMs?: number; answeredAt?: string }>();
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
        selectedOptionId: ans.selectedOptionId ?? null,
        answerPayload: ans.answerPayload,
        timeSpentMs: ans.timeSpentMs,
        answeredAt: ans.answeredAt
      });
    }
  }

  const submitIssues: Array<{ code: 'custom'; path: (string | number)[]; message: string }> = [];

  // Validate client-supplied questionIds against authoritative attempt.questionIds (never expand/replace)
  if (!isRecoveryFromSubmittedAttempt && Array.isArray(options.questionIds)) {
    const seenClientQIds = new Set<string>();
    for (let idx = 0; idx < options.questionIds.length; idx++) {
      const qId = options.questionIds[idx]!;
      if (attempt) {
        if (!questionIdSet.has(qId)) {
          submitIssues.push({
            code: 'custom',
            path: ['questionIds', idx],
            message: `Question "${qId}" is not assigned to this attempt.`
          });
        }
      } else if (!seenClientQIds.has(qId)) {
        seenClientQIds.add(qId);
        questionIdSet.add(qId);
        questionIdOrder.push(qId);
      }
    }
  }

  // Validate and merge options.answers without ever expanding questionIdSet when attempt exists
  // During recovery of an already-submitted attempt, ignore client-supplied answers and use committed attempt.answers
  if (!isRecoveryFromSubmittedAttempt && Array.isArray(options.answers)) {
    const seenAnsIds = new Set<string>();
    for (let idx = 0; idx < options.answers.length; idx++) {
      const ans = options.answers[idx]!;
      if (seenAnsIds.has(ans.questionId)) {
        submitIssues.push({
          code: 'custom',
          path: ['answers', idx, 'questionId'],
          message: `Duplicate answer entry for question "${ans.questionId}" in submission.`
        });
        continue;
      }
      seenAnsIds.add(ans.questionId);

      if (attempt && !questionIdSet.has(ans.questionId)) {
        submitIssues.push({
          code: 'custom',
          path: ['answers', idx, 'questionId'],
          message: `Question "${ans.questionId}" is not assigned to this attempt.`
        });
        continue;
      }
      if (!attempt && !questionIdSet.has(ans.questionId)) {
        questionIdSet.add(ans.questionId);
        questionIdOrder.push(ans.questionId);
      }
      const norm = ans.answerPayload
        ? normalizeAttemptAnswer(ans as AttemptAnswerItem)
        : { responseType: 'single_choice' as const, selectedOptionId: ans.selectedOptionId?.trim() || null };
      answerMap.set(ans.questionId, {
        selectedOptionId: norm.selectedOptionId,
        answerPayload: ans.answerPayload,
        timeSpentMs: ans.timeSpentMs
      });
    }
  } else if (!isRecoveryFromSubmittedAttempt && options.answers && typeof options.answers === 'object') {
    for (const [qId, selectedOpt] of Object.entries(options.answers)) {
      if (attempt && !questionIdSet.has(qId)) {
        submitIssues.push({
          code: 'custom',
          path: ['answers', qId],
          message: `Question "${qId}" is not assigned to this attempt.`
        });
        continue;
      }
      if (!attempt && !questionIdSet.has(qId)) {
        questionIdSet.add(qId);
        questionIdOrder.push(qId);
      }
      answerMap.set(qId, {
        selectedOptionId: selectedOpt ?? null
      });
    }
  }

  if (submitIssues.length > 0) {
    throw new QuestionValidationError('Submission contains invalid or unassigned question IDs.', submitIssues);
  }

  const validObjectIds = questionIdOrder.filter((id) => Types.ObjectId.isValid(id));
  const questions = await Question.find({ _id: { $in: validObjectIds } }).exec();
  const questionMap = new Map<string, IQuestionDocument>();
  for (const q of questions) {
    questionMap.set(q._id.toString(), q);
  }

  // Verify all assigned questions exist and all submitted option IDs are valid before scoring/mutation
  for (const qId of questionIdOrder) {
    const doc = questionMap.get(qId);
    if (!doc) {
      throw new AssignedQuestionMissingError(qId);
    }
    const ansEntry = answerMap.get(qId);
    const content = (doc.questionContent || {}) as Record<string, unknown>;
    const effType = String(doc.questionType || doc.interactionType || 'multiple_choice');
    const isInteractive = isInteractiveQuestionContent(effType, content);

    if (ansEntry?.answerPayload) {
      if (isInteractive && (effType === 'drag_drop_order' || effType === 'memory_sequence')) {
        submitIssues.push({
          code: 'custom',
          path: ['answers', qId],
          message: `Interactive response scoring for "${effType}" is not yet activated.`
        });
        continue;
      }
      if (ansEntry.answerPayload.responseType !== 'single_choice') {
        submitIssues.push({
          code: 'custom',
          path: ['answers', qId],
          message: `Response type "${ansEntry.answerPayload.responseType}" does not match single-choice question "${qId}".`
        });
        continue;
      }
    }

    const rawSelected = ansEntry?.selectedOptionId?.trim();
    if (rawSelected) {
      const validOptions = getValidOptionIdSet(doc);
      if (!validOptions.has(rawSelected.toLowerCase())) {
        submitIssues.push({
          code: 'custom',
          path: ['answers', qId],
          message: `Invalid selectedOptionId for question "${qId}".`
        });
      }
    }
  }

  if (submitIssues.length > 0) {
    throw new QuestionValidationError('Submission contains invalid answer option IDs.', submitIssues);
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

  // Mark attempt submitted atomically to protect against concurrent submissions
  if (attempt && attempt.status === 'in_progress') {
    const finalAnswers = Array.from(answerMap.entries())
      .filter(([_, a]) => a.selectedOptionId !== null || Boolean(a.answerPayload))
      .map(([qId, a]) => ({
        questionId: qId,
        ...(a.selectedOptionId ? { selectedOptionId: a.selectedOptionId } : {}),
        ...(a.answerPayload ? { answerPayload: a.answerPayload } : {}),
        ...(a.timeSpentMs !== undefined ? { timeSpentMs: a.timeSpentMs } : {}),
        answeredAt: a.answeredAt || generatedAt.toISOString()
      }));

    const lockedAttempt = await TestAttempt.findOneAndUpdate(
      { attemptId: attempt.attemptId, status: 'in_progress' },
      {
        $set: {
          status: 'submitted',
          submittedAt: generatedAt,
          answers: finalAnswers
        }
      },
      { returnDocument: 'after' }
    ).exec();

    if (!lockedAttempt) {
      for (let retry = 0; retry < 10; retry++) {
        const existingResult = await AssessmentResult.findOne({ attemptId: finalAttemptId }).exec();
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
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      throw new AttemptAlreadySubmittedError(attempt.attemptId);
    }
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
