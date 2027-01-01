import { Request, Response } from 'express';
import type { ZodIssue } from 'zod';
import { ZodError } from 'zod';
import { submitAttemptInputSchema } from '@geniuspie/shared';
import {
  saveAttemptAnswers,
  submitAndGenerateResult,
  getActiveAttemptForUser,
  getAttemptByIdForUser,
  getAssessmentResultByAttemptId,
  getAssessmentResultHistoryForUser,
  getLatestAssessmentResultForUser,
  AttemptNotFoundError,
  AttemptAlreadySubmittedError,
  AttemptExpiredError,
  ResultNotFoundError,
  AssignedQuestionMissingError
} from './result.service';
import { formatZodError, sendApiResponse } from '../questions/response.helper';
import { QuestionValidationError, DraftAccessForbiddenError } from '../questions/question.service';
import { RequestWithAuth } from '../auth/auth.middleware';

function getVerifiedUserId(req: Request, res: Response): string | null {
  const authReq = req as RequestWithAuth;
  if (!authReq.authUser?.userId) {
    sendApiResponse(res, 401, null, {
      code: 'UNAUTHORIZED',
      message: 'Authentication is required.'
    });
    return null;
  }
  return authReq.authUser.userId;
}

function handleResultControllerError(res: Response, error: unknown): void {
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

  if (error instanceof AttemptNotFoundError) {
    sendApiResponse(res, 404, null, {
      code: error.code,
      message: error.message
    });
    return;
  }

  if (error instanceof ResultNotFoundError || error instanceof AssignedQuestionMissingError) {
    sendApiResponse(res, 404, null, {
      code: error.code,
      message: error.message
    });
    return;
  }

  if (error instanceof AttemptAlreadySubmittedError || error instanceof AttemptExpiredError) {
    sendApiResponse(res, 409, null, {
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

  console.error('[ResultController] Unhandled error:', error);
  sendApiResponse(res, 500, null, {
    code: 'INTERNAL_SERVER_ERROR',
    message: 'An unexpected error occurred while processing the attempt or result.'
  });
}

/**
 * GET /api/v1/attempts/active
 * Discovers an active in-progress attempt for the authenticated candidate.
 */
export async function getActiveAttemptHandler(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const userId = getVerifiedUserId(req, res);
    if (!userId) return;

    const assessmentType =
      typeof req.query['assessmentType'] === 'string'
        ? req.query['assessmentType'].trim()
        : undefined;
    const ageGroupRaw =
      typeof req.query['ageGroup'] === 'string' ? req.query['ageGroup'].trim() : undefined;
    const ageGroup =
      ageGroupRaw === '7-12' || ageGroupRaw === '13-plus' ? ageGroupRaw : undefined;
    const contractRaw =
      typeof req.query['questionContractVersion'] === 'string'
        ? req.query['questionContractVersion'].trim()
        : undefined;
    const questionContractVersion =
      contractRaw === 'v1' || contractRaw === 'v2' ? contractRaw : undefined;

    const activeAttempt = await getActiveAttemptForUser(userId, {
      assessmentType,
      ageGroup,
      questionContractVersion
    });
    sendApiResponse(res, 200, { activeAttempt });
  } catch (error) {
    handleResultControllerError(res, error);
  }
}

/**
 * GET /api/v1/attempts/:attemptId
 * Restores full attempt state (questions in original order, saved answers, timing) for the owner.
 */
export async function getAttemptByIdHandler(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const userId = getVerifiedUserId(req, res);
    if (!userId) return;

    const attemptId = req.params['attemptId'];
    if (!attemptId) {
      sendApiResponse(res, 400, null, {
        code: 'BAD_REQUEST',
        message: 'attemptId parameter is required.'
      });
      return;
    }

    const contractRaw =
      typeof req.query['questionContractVersion'] === 'string'
        ? req.query['questionContractVersion'].trim()
        : undefined;
    const questionContractVersion =
      contractRaw === 'v1' || contractRaw === 'v2' ? contractRaw : undefined;

    const attempt = await getAttemptByIdForUser(attemptId, userId, {
      questionContractVersion
    });
    sendApiResponse(res, 200, attempt);
  } catch (error) {
    handleResultControllerError(res, error);
  }
}

/**
 * PATCH /api/v1/attempts/:attemptId/answers
 * Saves candidate answers incrementally onto the in-progress TestAttempt.
 */
export async function saveAttemptAnswersHandler(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const userId = getVerifiedUserId(req, res);
    if (!userId) return;

    const attemptId = req.params['attemptId'];
    if (!attemptId) {
      sendApiResponse(res, 400, null, {
        code: 'BAD_REQUEST',
        message: 'attemptId parameter is required.'
      });
      return;
    }
    const result = await saveAttemptAnswers(attemptId, req.body, userId);
    sendApiResponse(res, 200, result);
  } catch (error) {
    handleResultControllerError(res, error);
  }
}

/**
 * POST /api/v1/attempts/:attemptId/submit
 * Completes the assessment attempt, computes deterministic dimension scores,
 * classifies proficiency tiers, and persists the AssessmentResult.
 */
export async function submitAttemptHandler(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const userId = getVerifiedUserId(req, res);
    if (!userId) return;

    const attemptId = req.params['attemptId'];
    if (!attemptId) {
      sendApiResponse(res, 400, null, {
        code: 'BAD_REQUEST',
        message: 'attemptId parameter is required.'
      });
      return;
    }

    const parsed = submitAttemptInputSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      const formatted = formatZodError(parsed.error);
      sendApiResponse(res, 400, null, {
        code: 'VALIDATION_ERROR',
        message: formatted.message,
        details: formatted.details
      });
      return;
    }

    const result = await submitAndGenerateResult({
      attemptId,
      candidateId: userId,
      answers: parsed.data.answers,
      questionIds: parsed.data.questionIds,
      isQaReviewMode: false
    });
    sendApiResponse(res, 200, result);
  } catch (error) {
    handleResultControllerError(res, error);
  }
}

export async function getAssessmentResultHistoryHandler(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const userId = getVerifiedUserId(req, res);
    if (!userId) return;

    const history = await getAssessmentResultHistoryForUser(userId);
    sendApiResponse(res, 200, { count: history.length, history });
  } catch (error) {
    handleResultControllerError(res, error);
  }
}

export async function getLatestAssessmentResultHandler(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const userId = getVerifiedUserId(req, res);
    if (!userId) return;

    const result = await getLatestAssessmentResultForUser(userId);
    if (!result) {
      sendApiResponse(res, 404, null, {
        code: 'RESULT_NOT_FOUND',
        message: 'No completed assessment result found for this user.'
      });
      return;
    }
    sendApiResponse(res, 200, result);
  } catch (error) {
    handleResultControllerError(res, error);
  }
}

/**
 * GET /api/v1/results/:attemptId
 * Retrieves the persisted AssessmentResult for the specified attemptId.
 */
export async function getAssessmentResultHandler(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const userId = getVerifiedUserId(req, res);
    if (!userId) return;

    const attemptId = req.params['attemptId'];
    if (!attemptId) {
      sendApiResponse(res, 400, null, {
        code: 'BAD_REQUEST',
        message: 'attemptId parameter is required.'
      });
      return;
    }
    const result = await getAssessmentResultByAttemptId(attemptId, userId);
    if (!result) {
      sendApiResponse(res, 404, null, {
        code: 'RESULT_NOT_FOUND',
        message: `Assessment result for attempt "${attemptId}" was not found.`
      });
      return;
    }
    sendApiResponse(res, 200, result);
  } catch (error) {
    handleResultControllerError(res, error);
  }
}
