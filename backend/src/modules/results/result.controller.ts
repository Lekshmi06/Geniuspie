import { Request, Response } from 'express';
import {
  saveAttemptAnswers,
  submitAndGenerateResult,
  getAssessmentResultByAttemptId,
  getLatestAssessmentResultForUser,
  AttemptNotFoundError,
  AttemptAlreadySubmittedError,
  ResultNotFoundError
} from './result.service';
import { sendApiResponse } from '../questions/response.helper';
import { QuestionValidationError, DraftAccessForbiddenError } from '../questions/question.service';
import { resolveCandidateUserId } from '../knowledge-graph/profile-tracker.controller';

function handleResultControllerError(res: Response, error: unknown): void {
  if (error instanceof QuestionValidationError) {
    sendApiResponse(res, 400, null, {
      code: error.code,
      message: error.message,
      issues: error.issues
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

  if (error instanceof ResultNotFoundError) {
    sendApiResponse(res, 404, null, {
      code: error.code,
      message: error.message
    });
    return;
  }

  if (error instanceof AttemptAlreadySubmittedError) {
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
 * PATCH /api/v1/attempts/:attemptId/answers
 * Saves candidate answers incrementally onto the in-progress TestAttempt.
 */
export async function saveAttemptAnswersHandler(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const attemptId = req.params['attemptId'];
    if (!attemptId) {
      sendApiResponse(res, 400, null, {
        code: 'BAD_REQUEST',
        message: 'attemptId parameter is required.'
      });
      return;
    }
    const result = await saveAttemptAnswers(attemptId, req.body);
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
    const attemptId = req.params['attemptId'];
    if (!attemptId) {
      sendApiResponse(res, 400, null, {
        code: 'BAD_REQUEST',
        message: 'attemptId parameter is required.'
      });
      return;
    }
    const candidateId = resolveCandidateUserId(req);
    const result = await submitAndGenerateResult({
      attemptId,
      candidateId,
      ...req.body
    });
    sendApiResponse(res, 200, result);
  } catch (error) {
    handleResultControllerError(res, error);
  }
}

export async function getLatestAssessmentResultHandler(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const userId = resolveCandidateUserId(req);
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
    const attemptId = req.params['attemptId'];
    if (!attemptId) {
      sendApiResponse(res, 400, null, {
        code: 'BAD_REQUEST',
        message: 'attemptId parameter is required.'
      });
      return;
    }
    const result = await getAssessmentResultByAttemptId(attemptId);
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
