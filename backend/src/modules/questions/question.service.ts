import { Types } from 'mongoose';
import {
  CreateQuestionInput,
  UpdateQuestionInput,
  UpdateQuestionStatusInput,
  QuestionFilterQuery,
  QuestionDTO,
  CandidateQuestionDTO,
  CandidateSessionQuery,
  AssessmentAgeGroup,
  AGE_GROUP_BLUEPRINTS,
  BlueprintSlotBreakdown,
  QuestionType,
  TestSubmissionInput,
  createQuestionSchema,
  updateQuestionSchema,
  updateQuestionStatusSchema,
  questionFilterSchema,
  candidateSessionQuerySchema,
  testSubmissionInputSchema
} from '@geniuspie/shared';
import { Question, IQuestionDocument } from './question.model';
import {
  createTestAttempt,
  submitAndGenerateResult,
  FullSubmissionEvaluationResult
} from '../results/result.service';

export class DuplicateQuestionCodeError extends Error {
  public readonly code = 'DUPLICATE_QUESTION_CODE';
  constructor(questionCode: string) {
    super(`Question with questionCode "${questionCode}" already exists.`);
    this.name = 'DuplicateQuestionCodeError';
  }
}

export class QuestionValidationError extends Error {
  public readonly code = 'VALIDATION_ERROR';
  public readonly issues: unknown[];
  constructor(message: string, issues: unknown[] = []) {
    super(message);
    this.name = 'QuestionValidationError';
    this.issues = issues;
  }
}

export class QuestionNotFoundError extends Error {
  public readonly code = 'QUESTION_NOT_FOUND';
  constructor(identifier: string) {
    super(`Question with identifier "${identifier}" was not found.`);
    this.name = 'QuestionNotFoundError';
  }
}

export class DraftAccessForbiddenError extends Error {
  public readonly code = 'DRAFT_ACCESS_FORBIDDEN';
  constructor(message = 'Draft question access is restricted to authenticated development and QA preview environments.') {
    super(message);
    this.name = 'DraftAccessForbiddenError';
  }
}

/**
 * Normalizes question code to uppercase and trimmed format.
 */
export function normalizeQuestionCode(code: string): string {
  return code.trim().toUpperCase();
}

/**
 * Creates a new question in the Question Bank after validating against the shared Zod schema.
 * Rejects creation if questionCode is already registered.
 */
export async function createQuestion(
  input: CreateQuestionInput
): Promise<IQuestionDocument> {
  const parseResult = createQuestionSchema.safeParse(input);
  if (!parseResult.success) {
    throw new QuestionValidationError(
      'Question input validation failed',
      parseResult.error.issues
    );
  }

  const validatedData = parseResult.data;
  const normalizedCode = normalizeQuestionCode(validatedData.questionCode);

  const existing = await findQuestionByCode(normalizedCode);
  if (existing) {
    throw new DuplicateQuestionCodeError(normalizedCode);
  }

  try {
    const question = await Question.create({
      ...validatedData,
      questionCode: normalizedCode
    });

    return question;
  } catch (error: unknown) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      (error as { code: number }).code === 11000
    ) {
      throw new DuplicateQuestionCodeError(normalizedCode);
    }
    throw error;
  }
}

/**
 * Finds a question by MongoDB ObjectId string.
 * Returns null if the ID is invalid or not found.
 */
export async function findQuestionById(
  id: string
): Promise<IQuestionDocument | null> {
  if (!Types.ObjectId.isValid(id)) {
    return null;
  }
  return Question.findById(id).exec();
}

/**
 * Finds a question by normalized question code.
 */
export async function findQuestionByCode(
  questionCode: string
): Promise<IQuestionDocument | null> {
  const normalizedCode = normalizeQuestionCode(questionCode);
  return Question.findOne({ questionCode: normalizedCode }).exec();
}

/**
 * Updates an existing question's properties.
 * Increments question version counter on successful edit.
 */
export async function updateQuestion(
  id: string,
  input: UpdateQuestionInput
): Promise<IQuestionDocument | null> {
  if (!Types.ObjectId.isValid(id)) {
    return null;
  }

  const parseResult = updateQuestionSchema.safeParse(input);
  if (!parseResult.success) {
    throw new QuestionValidationError(
      'Question update validation failed',
      parseResult.error.issues
    );
  }

  const validatedData = parseResult.data;

  // Check if question exists
  const existing = await Question.findById(id).exec();
  if (!existing) {
    return null;
  }

  // If questionCode is being changed, check for uniqueness conflict
  if (
    validatedData.questionCode &&
    normalizeQuestionCode(validatedData.questionCode) !== existing.questionCode
  ) {
    const codeConflict = await findQuestionByCode(validatedData.questionCode);
    if (codeConflict && codeConflict._id.toString() !== id) {
      throw new DuplicateQuestionCodeError(
        normalizeQuestionCode(validatedData.questionCode)
      );
    }
    validatedData.questionCode = normalizeQuestionCode(validatedData.questionCode);
  }

  try {
    const updated = await Question.findByIdAndUpdate(
      id,
      {
        $set: validatedData,
        $inc: { version: 1 }
      },
      {
        returnDocument: 'after',
        runValidators: true
      }
    ).exec();

    return updated;
  } catch (error: unknown) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      (error as { code: number }).code === 11000
    ) {
      throw new DuplicateQuestionCodeError(
        validatedData.questionCode || existing.questionCode
      );
    }
    throw error;
  }
}

/**
 * Updates a question's lifecycle status (draft, under_review, approved, archived).
 */
export async function updateQuestionStatus(
  id: string,
  input: UpdateQuestionStatusInput
): Promise<IQuestionDocument | null> {
  if (!Types.ObjectId.isValid(id)) {
    return null;
  }

  const parseResult = updateQuestionStatusSchema.safeParse(input);
  if (!parseResult.success) {
    throw new QuestionValidationError(
      'Question status update validation failed',
      parseResult.error.issues
    );
  }

  const { status, reviewNotes } = parseResult.data;

  const updateFields: Record<string, unknown> = { status };
  if (reviewNotes !== undefined) {
    updateFields.reviewNotes = reviewNotes;
  }

  return Question.findByIdAndUpdate(
    id,
    { $set: updateFields },
    { returnDocument: 'after', runValidators: true }
  ).exec();
}

export interface ListQuestionsResult {
  questions: IQuestionDocument[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/**
 * Lists questions with pagination and comprehensive filtering options:
 * - assessmentType, category, dimension, difficulty, interactionType, status
 * - age: dynamic match where configured minAge <= age <= maxAge
 * - approvedOnly: restricts results to status === 'approved' for assessment delivery
 * - search: case-insensitive query matching title, code or instructions
 */
export async function listQuestions(
  rawFilter: Partial<QuestionFilterQuery> = {}
): Promise<ListQuestionsResult> {
  const parseResult = questionFilterSchema.safeParse(rawFilter);
  if (!parseResult.success) {
    throw new QuestionValidationError(
      'Question filter parameters invalid',
      parseResult.error.issues
    );
  }

  const filter = parseResult.data;
  const query: Record<string, unknown> = {};

  if (filter.assessmentType) {
    query.assessmentType = filter.assessmentType;
  }

  if (filter.category) {
    query.category = filter.category;
  }

  if (filter.dimension) {
    query.dimension = filter.dimension;
  }

  if (filter.difficulty) {
    query.difficulty = filter.difficulty;
  }

  if (filter.interactionType) {
    query.interactionType = filter.interactionType;
  }

  // Handle status and approvedOnly constraint
  if (filter.approvedOnly) {
    query.status = 'approved';
  } else if (filter.status) {
    query.status = filter.status;
  }

  // Age-based filtering: question's supported age ranges must cover requested age
  if (typeof filter.age === 'number') {
    query.supportedAgeGroups = {
      $elemMatch: {
        minAge: { $lte: filter.age },
        maxAge: { $gte: filter.age }
      }
    };
  }

  // Search keyword across title, questionCode, instructions
  if (filter.search) {
    const searchRegex = new RegExp(filter.search, 'i');
    query.$or = [
      { title: searchRegex },
      { questionCode: searchRegex },
      { instructions: searchRegex }
    ];
  }

  const page = filter.page;
  const limit = filter.limit;
  const skip = (page - 1) * limit;

  const [total, questions] = await Promise.all([
    Question.countDocuments(query).exec(),
    Question.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .exec()
  ]);

  const totalPages = Math.ceil(total / limit) || 1;

  return {
    questions,
    total,
    page,
    limit,
    totalPages
  };
}

/**
 * Retrieves only approved questions eligible for future test assembly and assessment delivery.
 */
export async function getApprovedQuestions(
  filter: Partial<QuestionFilterQuery> = {}
): Promise<IQuestionDocument[]> {
  const result = await listQuestions({
    ...filter,
    approvedOnly: true,
    limit: filter.limit || 100
  });
  return result.questions;
}

/**
 * Formats a Mongoose Question document into the canonical QuestionDTO shape.
 */
export function toQuestionDTO(doc: IQuestionDocument): QuestionDTO {
  return {
    id: doc._id.toString(),
    questionCode: doc.questionCode,
    title: doc.title,
    instructions: doc.instructions,
    assessmentType: doc.assessmentType,
    category: doc.category,
    dimension: doc.dimension,
    supportedAgeGroups: doc.supportedAgeGroups.map((g) => ({
      minAge: g.minAge,
      maxAge: g.maxAge,
      label: g.label
    })),
    difficulty: doc.difficulty,
    interactionType: doc.interactionType,
    questionType: (doc.questionType as QuestionType) || undefined,
    questionContent: doc.questionContent,
    expectedResponse: doc.expectedResponse,
    scoringReference: doc.scoringReference,
    status: doc.status,
    version: doc.version,
    reviewNotes: doc.reviewNotes,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt
  };
}

/**
 * Transforms a Mongoose Question document into a candidate-facing DTO.
 * Explicitly excludes expectedResponse, scoringReference, reviewNotes,
 * and pedagogical explanations to guarantee assessment integrity.
 */
export function toCandidateQuestionDTO(doc: IQuestionDocument): CandidateQuestionDTO {
  const content = (doc.questionContent || {}) as Record<string, unknown>;
  const rawOptions = (content.options || []) as Array<{ id?: string; text?: string }>;
  const sanitizedOptions = rawOptions.map((opt, idx) => ({
    id: opt?.id || `opt_${idx + 1}`,
    text: opt?.text || ''
  }));

  const promptText = String(content.promptText || content.prompt || doc.instructions || '').trim();

  return {
    id: doc._id.toString(),
    questionCode: doc.questionCode,
    title: doc.title,
    instructions: doc.instructions,
    assessmentType: doc.assessmentType,
    category: doc.category,
    dimension: doc.dimension,
    difficulty: doc.difficulty,
    interactionType: doc.interactionType,
    questionType: (doc.questionType as QuestionType) || (doc.interactionType as unknown as QuestionType) || undefined,
    questionContent: {
      promptText,
      options: sanitizedOptions
    },
    supportedAgeGroups: doc.supportedAgeGroups.map((g) => ({
      minAge: g.minAge,
      maxAge: g.maxAge,
      label: g.label
    }))
  };
}

export interface CandidateSessionResult {
  attemptId: string;
  ageGroup: AssessmentAgeGroup;
  themeVariant: 'junior' | 'standard';
  totalQuestions: number;
  total: number;
  questions: CandidateQuestionDTO[];
  blueprintBreakdown?: BlueprintSlotBreakdown[];
  isPreviewMode: boolean;
}

/**
 * Resolves dimensional variants to support canonical matching across
 * diverse question categorizations and tags.
 */
function getDimensionVariants(dim: string): (string | RegExp)[] {
  const lower = dim.toLowerCase().trim();
  const variants: (string | RegExp)[] = [
    dim,
    lower,
    new RegExp(`^${dim}$`, 'i'),
    new RegExp(`^${dim.replace(/_/g, ' ')}$`, 'i'),
    new RegExp(`^${dim.replace(/_/g, '-')}$`, 'i')
  ];
  if (lower.includes('spatial')) {
    variants.push(
      'spatial',
      'spatial_reasoning',
      'mental_rotation',
      'matrix_reasoning',
      new RegExp('spatial', 'i'),
      new RegExp('rotation', 'i')
    );
  }
  if (lower.includes('deduction') || lower.includes('logical')) {
    variants.push(
      'logical',
      'logic',
      'deductive_logic',
      'logical_deduction',
      'logical_reasoning',
      new RegExp('logic', 'i'),
      new RegExp('deduction', 'i')
    );
  }
  if (lower.includes('memory')) {
    variants.push(
      'memory',
      'working_memory',
      'sequence_recall',
      new RegExp('memory', 'i')
    );
  }
  if (lower.includes('verbal') || lower.includes('auditory')) {
    variants.push(
      'verbal',
      'auditory',
      'auditory_phoneme_recall',
      new RegExp('verbal', 'i'),
      new RegExp('auditory', 'i')
    );
  }
  if (lower.includes('quantitative') || lower.includes('numerical')) {
    variants.push(
      'quantitative',
      'numerical_reasoning',
      'number_letter_sequences',
      new RegExp('quantitative', 'i'),
      new RegExp('numerical', 'i')
    );
  }
  return variants;
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const temp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = temp;
  }
  return copy;
}

/**
 * Retrieves questions for an assessment candidate session using slot-based blueprint assembly.
 * In normal mode, delivers only approved questions with sanitized payloads.
 * In development preview mode, allows loading draft questions matching the specified code prefix.
 * 
 * Iterates through blueprint slots for the requested ageGroup (7-12: 40 target, 13-plus: 100 target)
 * and queries matching questions per slot with randomized selection.
 * Gracefully backfills any slot shortfalls from other eligible questions without duplicate IDs.
 * Includes blueprintBreakdown summarizing items served per dimension and question types.
 */
export async function getCandidateSessionQuestions(
  rawQuery: Partial<CandidateSessionQuery> = {},
  candidateId?: string
): Promise<CandidateSessionResult> {
  const parseResult = candidateSessionQuerySchema.safeParse(rawQuery);
  if (!parseResult.success) {
    throw new QuestionValidationError(
      'Invalid candidate session query parameters',
      parseResult.error.issues
    );
  }

  const queryParams = parseResult.data;
  const isPreviewMode = Boolean(queryParams.previewDrafts);

  // Security check: Protect draft access so it cannot be used in production
  if (isPreviewMode) {
    if (process.env.NODE_ENV === 'production') {
      throw new DraftAccessForbiddenError();
    }
  }

  const ageGroup: AssessmentAgeGroup = queryParams.ageGroup || '13-plus';
  const blueprint = AGE_GROUP_BLUEPRINTS[ageGroup] || AGE_GROUP_BLUEPRINTS['13-plus'];
  const effectiveLimit = queryParams.limit ?? blueprint.targetCount;

  const baseQuery: Record<string, unknown> = {};

  if (isPreviewMode) {
    baseQuery.status = 'draft';
    const prefix = queryParams.codePrefix?.trim() || 'AI-GEN-20261104-';
    baseQuery.questionCode = new RegExp(`^${prefix}`, 'i');
  } else {
    baseQuery.status = 'approved';
  }

  if (queryParams.assessmentType) {
    baseQuery.assessmentType = queryParams.assessmentType;
  }

  const selectedQuestions: IQuestionDocument[] = [];
  const selectedIds = new Set<string>();
  const blueprintBreakdown: BlueprintSlotBreakdown[] = [];

  // Age group overlap condition: minAge <= blueprint.maxAge && maxAge >= blueprint.minAge
  const ageOverlapElemMatch = {
    minAge: { $lte: blueprint.maxAge },
    maxAge: { $gte: blueprint.minAge }
  };

  // 1. Iterate through blueprint slots and assemble questions per slot
  for (const slot of blueprint.slots) {
    if (selectedQuestions.length >= effectiveLimit) {
      blueprintBreakdown.push({
        dimension: slot.dimension,
        questionTypes: slot.questionTypes,
        targetCount: slot.count,
        servedCount: 0
      });
      continue;
    }

    const quota = Math.min(slot.count, effectiveLimit - selectedQuestions.length);
    const dimVariants = getDimensionVariants(slot.dimension);

    const slotQuery = {
      ...baseQuery,
      _id: { $nin: Array.from(selectedIds) },
      supportedAgeGroups: {
        $elemMatch: ageOverlapElemMatch
      },
      $and: [
        {
          $or: [
            { dimension: { $in: dimVariants } },
            { category: { $in: dimVariants } }
          ]
        },
        {
          $or: [
            { questionType: { $in: slot.questionTypes } },
            { interactionType: { $in: slot.questionTypes } }
          ]
        }
      ]
    };

    const matching = await Question.find(slotQuery).exec();
    const randomized = shuffleArray(matching);
    const chosen = randomized.slice(0, quota);

    for (const q of chosen) {
      selectedQuestions.push(q);
      selectedIds.add(q._id.toString());
    }

    blueprintBreakdown.push({
      dimension: slot.dimension,
      questionTypes: slot.questionTypes,
      targetCount: slot.count,
      servedCount: chosen.length
    });
  }

  // 2. Graceful Development Backfill:
  // If any individual slot has fewer matching questions in MongoDB than its quota,
  // backfill the remaining count from other eligible questions for that ageGroup
  // (excluding already-selected _ids) so the session still returns up to targetCount items without duplicates.
  if (selectedQuestions.length < effectiveLimit) {
    const remainingNeeded = effectiveLimit - selectedQuestions.length;

    // First try backfill from questions in the age bracket
    const ageBackfillQuery = {
      ...baseQuery,
      _id: { $nin: Array.from(selectedIds) },
      supportedAgeGroups: {
        $elemMatch: ageOverlapElemMatch
      }
    };

    let backfillPool = await Question.find(ageBackfillQuery).exec();

    // If still fewer than remainingNeeded, expand to all questions matching baseQuery
    if (backfillPool.length < remainingNeeded) {
      const existingBackfillIds = new Set([
        ...Array.from(selectedIds),
        ...backfillPool.map((q) => q._id.toString())
      ]);
      const genericPool = await Question.find({
        ...baseQuery,
        _id: { $nin: Array.from(existingBackfillIds) }
      }).exec();
      backfillPool = backfillPool.concat(genericPool);
    }

    const randomizedBackfill = shuffleArray(backfillPool);
    const backfilledQuestions = randomizedBackfill.slice(0, remainingNeeded);

    for (const q of backfilledQuestions) {
      selectedQuestions.push(q);
      selectedIds.add(q._id.toString());
    }
  }

  const candidateQuestions = selectedQuestions.map(toCandidateQuestionDTO);

  // Persist a new TestAttempt record for this assembled session
  const attempt = await createTestAttempt({
    ageGroup,
    themeVariant: blueprint.themeVariant,
    questionIds: candidateQuestions.map((q) => q.id),
    candidateId
  });

  return {
    attemptId: attempt.attemptId,
    ageGroup,
    themeVariant: blueprint.themeVariant,
    totalQuestions: candidateQuestions.length,
    total: candidateQuestions.length,
    questions: candidateQuestions,
    blueprintBreakdown,
    isPreviewMode
  };
}

/**
 * Evaluates candidate responses upon assessment completion using real deterministic scoring.
 * Generates and persists the AssessmentResult in MongoDB, marks the TestAttempt as submitted,
 * and returns the comprehensive evaluation result.
 */
export async function evaluateTestSubmission(
  rawInput: unknown
): Promise<FullSubmissionEvaluationResult & { sessionId?: string }> {
  const parseResult = testSubmissionInputSchema.safeParse(rawInput);
  if (!parseResult.success) {
    throw new QuestionValidationError(
      'Invalid test submission payload',
      parseResult.error.issues
    );
  }

  const input: TestSubmissionInput = parseResult.data;

  // Protect QA review mode in production environments
  if (input.isQaReviewMode && process.env.NODE_ENV === 'production') {
    throw new DraftAccessForbiddenError('QA review mode is not available in production.');
  }

  const result = await submitAndGenerateResult({
    attemptId: input.sessionId,
    sessionId: input.sessionId,
    ageGroup: input.ageGroup,
    answers: input.answers,
    questionIds: input.questionIds,
    isQaReviewMode: input.isQaReviewMode
  });

  return {
    ...result,
    sessionId: input.sessionId || result.attemptId
  };
}
