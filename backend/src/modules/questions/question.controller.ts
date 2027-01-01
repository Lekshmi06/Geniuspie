import { Request, Response } from 'express';
import {
  createQuestion,
  findQuestionById,
  updateQuestion,
  updateQuestionStatus,
  listQuestions,
  toQuestionDTO,
  getCandidateSessionQuestions,
  evaluateTestSubmission,
  DuplicateQuestionCodeError,
  QuestionValidationError,
  QuestionNotFoundError,
  DraftAccessForbiddenError,
  InsufficientQuestionsError
} from './question.service';
import { ZodError, type ZodIssue } from 'zod';
import { RequestWithAuth } from '../auth/auth.middleware';
import { formatZodError, sendApiResponse } from './response.helper';

/**
 * Attaches notice header regarding pending authentication/authorization.
 */
function applySecurityNotice(res: Response): void {
  res.setHeader(
    'X-Security-Notice',
    'Administrative question bank preview: authentication and authorization controls pending.'
  );
}

/**
 * Handles error mapping to HTTP status codes with consistent mobile-friendly JSON envelope.
 */
function handleControllerError(res: Response, error: unknown): void {
  if (error instanceof QuestionValidationError) {
    const zodErr = new ZodError(error.issues as ZodIssue[]);
    const formatted = formatZodError(zodErr);
    sendApiResponse(res, 400, null, {
      code: 'VALIDATION_ERROR',
      message: formatted.message || error.message,
      details: formatted.details
    });
    return;
  }

  if (error instanceof DuplicateQuestionCodeError) {
    sendApiResponse(res, 409, null, {
      code: error.code,
      message: error.message
    });
    return;
  }

  if (error instanceof QuestionNotFoundError) {
    sendApiResponse(res, 404, null, {
      code: error.code,
      message: error.message
    });
    return;
  }

  if (error instanceof DraftAccessForbiddenError) {
    sendApiResponse(res, 403, null, {
      code: error.code,
      message: error.message
    });
    return;
  }

  if (error instanceof InsufficientQuestionsError) {
    sendApiResponse(res, 422, null, {
      code: error.code,
      message: error.message
    });
    return;
  }

  console.error('[QuestionController] Unhandled error:', error);
  sendApiResponse(res, 500, null, {
    code: 'INTERNAL_SERVER_ERROR',
    message: 'An unexpected error occurred while processing the question request.'
  });
}

/**
 * POST /api/v1/questions
 * Creates a new assessment question in the Question Bank.
 */
export async function createQuestionHandler(
  req: Request,
  res: Response
): Promise<void> {
  applySecurityNotice(res);
  try {
    const question = await createQuestion(req.body);
    sendApiResponse(res, 201, toQuestionDTO(question));
  } catch (error) {
    handleControllerError(res, error);
  }
}

/**
 * GET /api/v1/questions
 * Lists questions with pagination, multi-criteria filtering, and age eligibility checks.
 */
export async function listQuestionsHandler(
  req: Request,
  res: Response
): Promise<void> {
  applySecurityNotice(res);
  try {
    const result = await listQuestions(req.query);
    sendApiResponse(res, 200, {
      questions: result.questions.map(toQuestionDTO),
      pagination: {
        total: result.total,
        page: result.page,
        limit: result.limit,
        totalPages: result.totalPages
      }
    });
  } catch (error) {
    handleControllerError(res, error);
  }
}

/**
 * GET /api/v1/questions/:id
 * Retrieves a single question by its MongoDB ObjectId.
 */
export async function getQuestionByIdHandler(
  req: Request,
  res: Response
): Promise<void> {
  applySecurityNotice(res);
  try {
    const id = req.params['id'];
    if (!id) {
      sendApiResponse(res, 400, null, {
        code: 'BAD_REQUEST',
        message: 'Question ID is required.'
      });
      return;
    }
    const question = await findQuestionById(id);

    if (!question) {
      sendApiResponse(res, 404, null, {
        code: 'NOT_FOUND',
        message: `Question with id "${id}" was not found.`
      });
      return;
    }

    sendApiResponse(res, 200, toQuestionDTO(question));
  } catch (error) {
    handleControllerError(res, error);
  }
}

/**
 * PUT /api/v1/questions/:id
 * Updates an existing question's properties and increments version.
 */
export async function updateQuestionHandler(
  req: Request,
  res: Response
): Promise<void> {
  applySecurityNotice(res);
  try {
    const id = req.params['id'];
    if (!id) {
      sendApiResponse(res, 400, null, {
        code: 'BAD_REQUEST',
        message: 'Question ID is required.'
      });
      return;
    }
    const updated = await updateQuestion(id, req.body);

    if (!updated) {
      sendApiResponse(res, 404, null, {
        code: 'NOT_FOUND',
        message: `Question with id "${id}" was not found.`
      });
      return;
    }

    sendApiResponse(res, 200, toQuestionDTO(updated));
  } catch (error) {
    handleControllerError(res, error);
  }
}

/**
 * PATCH /api/v1/questions/:id/status
 * Updates a question's lifecycle status.
 */
export async function updateQuestionStatusHandler(
  req: Request,
  res: Response
): Promise<void> {
  applySecurityNotice(res);
  try {
    const id = req.params['id'];
    if (!id) {
      sendApiResponse(res, 400, null, {
        code: 'BAD_REQUEST',
        message: 'Question ID is required.'
      });
      return;
    }
    const updated = await updateQuestionStatus(id, req.body);

    if (!updated) {
      sendApiResponse(res, 404, null, {
        code: 'NOT_FOUND',
        message: `Question with id "${id}" was not found.`
      });
      return;
    }

    sendApiResponse(res, 200, toQuestionDTO(updated));
  } catch (error) {
    handleControllerError(res, error);
  }
}

/**
 * GET /api/v1/questions/candidate-session
 * Delivers sanitized candidate-facing questions for assessment delivery.
 * Strips expectedResponse, scoringReference, reviewNotes, and explanations
 * to ensure candidate assessment integrity.
 * Returns ageGroup, themeVariant, totalQuestions, and candidate questions in the data payload.
 */
export async function getCandidateSessionHandler(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const authReq = req as RequestWithAuth;
    const candidateId = authReq.authUser?.userId;
    if (!candidateId) {
      sendApiResponse(res, 401, null, {
        code: 'UNAUTHORIZED',
        message: 'Authentication is required.'
      });
      return;
    }
    const result = await getCandidateSessionQuestions(req.query, candidateId);
    sendApiResponse(res, 200, {
      attemptId: result.attemptId,
      ageGroup: result.ageGroup,
      themeVariant: result.themeVariant,
      totalQuestions: result.totalQuestions,
      questions: result.questions,
      blueprintBreakdown: result.blueprintBreakdown,
      isPreviewMode: result.isPreviewMode,
      ...(result.resumed !== undefined ? { resumed: result.resumed } : {}),
      ...(result.questionContractVersion ? { questionContractVersion: result.questionContractVersion } : {}),
      ...(result.answers ? { answers: result.answers } : {}),
      ...(result.lastVisitedQuestionId !== undefined
        ? { lastVisitedQuestionId: result.lastVisitedQuestionId }
        : {}),
      ...(result.lastVisitedQuestionIndex !== undefined
        ? { lastVisitedQuestionIndex: result.lastVisitedQuestionIndex }
        : {}),
      ...(result.saveRevision !== undefined ? { saveRevision: result.saveRevision } : {}),
      ...(result.timing ? { timing: result.timing } : {})
    });
  } catch (error) {
    handleControllerError(res, error);
  }
}

/**
 * POST /api/v1/questions/submit-session
 * Evaluates candidate responses upon assessment completion using real deterministic scoring.
 * In QA review mode, returns answer evaluation and pedagogical explanations.
 * In standard candidate mode, returns completion metrics and dimension breakdown
 * without revealing correct answers.
 */
export async function submitTestSessionHandler(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const result = await evaluateTestSubmission(req.body);
    sendApiResponse(res, 200, result);
  } catch (error) {
    handleControllerError(res, error);
  }
}
