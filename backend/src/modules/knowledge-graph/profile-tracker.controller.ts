import { Request, Response } from 'express';
import { sendApiResponse } from '../questions/response.helper';
import { isDevHeaderAuthAllowed, RequestWithAuth } from '../auth/auth.middleware';
import {
  getStudentProfileWithResult,
  upsertStudentProfile,
  ProfileValidationError
} from './profile.service';
import {
  listTrackerItems,
  createOrGetTrackerItem,
  updateTrackerStatus,
  TrackerNotFoundError,
  TrackerValidationError,
  MissingMandatoryDocumentsError
} from './tracker.service';

export function resolveCandidateUserId(req: Request): string {
  const authReq = req as RequestWithAuth;
  if (authReq.authUser?.userId) {
    return authReq.authUser.userId;
  }
  if (isDevHeaderAuthAllowed()) {
    const headerId = req.header('x-user-id');
    if (headerId && headerId.trim().length > 0) {
      return headerId.trim();
    }
  }
  if (
    process.env.NODE_ENV === 'test' ||
    process.env.NODE_ENV === 'development'
  ) {
    return 'demo-student';
  }
  throw new Error('Authentication is required to resolve user identity.');
}

export async function getMyProfileHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = resolveCandidateUserId(req);
    const attemptId =
      typeof req.query.attemptId === 'string' ? req.query.attemptId : undefined;
    const result = await getStudentProfileWithResult(userId, attemptId);

    sendApiResponse(res, 200, {
      profile: result.profile.toJSON(),
      assessmentResult: result.assessmentResult ? result.assessmentResult.toJSON() : null,
      requiresParentalConsent: result.requiresParentalConsent
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to fetch student profile.';
    sendApiResponse(res, 500, null, { code: 'INTERNAL_ERROR', message: msg });
  }
}

export async function putMyProfileHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = resolveCandidateUserId(req);
    const result = await upsertStudentProfile(userId, req.body ?? {});

    sendApiResponse(res, 200, {
      profile: result.profile.toJSON(),
      assessmentResult: result.assessmentResult ? result.assessmentResult.toJSON() : null,
      requiresParentalConsent: result.requiresParentalConsent
    });
  } catch (err) {
    if (err instanceof ProfileValidationError) {
      sendApiResponse(res, 400, null, {
        code: err.code,
        message: err.message,
        ...(err.details.length > 0 ? { details: err.details } : {})
      });
      return;
    }
    const msg = err instanceof Error ? err.message : 'Failed to update student profile.';
    sendApiResponse(res, 500, null, { code: 'INTERNAL_ERROR', message: msg });
  }
}

export async function listTrackerHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = resolveCandidateUserId(req);
    const items = await listTrackerItems(userId);
    sendApiResponse(res, 200, {
      count: items.length,
      items: items.map((doc) => doc.toJSON())
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to list tracker items.';
    sendApiResponse(res, 500, null, { code: 'INTERNAL_ERROR', message: msg });
  }
}

export async function createTrackerHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = resolveCandidateUserId(req);
    const item = await createOrGetTrackerItem(userId, req.body ?? {});
    sendApiResponse(res, 201, { item: item.toJSON() });
  } catch (err) {
    if (err instanceof TrackerValidationError) {
      sendApiResponse(res, 400, null, {
        code: err.code,
        message: err.message,
        ...(err.details.length > 0 ? { details: err.details } : {})
      });
      return;
    }
    const msg = err instanceof Error ? err.message : 'Failed to create tracker item.';
    sendApiResponse(res, 500, null, { code: 'INTERNAL_ERROR', message: msg });
  }
}

export async function updateTrackerStatusHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = resolveCandidateUserId(req);
    const trackerId = String(req.params.trackerId || '');
    const status = typeof req.body?.status === 'string' ? req.body.status : '';
    const note = typeof req.body?.note === 'string' ? req.body.note : undefined;

    const updated = await updateTrackerStatus(userId, trackerId, status, note);
    sendApiResponse(res, 200, { item: updated.toJSON() });
  } catch (err) {
    if (err instanceof MissingMandatoryDocumentsError) {
      sendApiResponse(res, 400, null, {
        code: err.code,
        message: err.message,
        details: err.missingDocuments.map((doc) => ({
          field: 'missingDocuments',
          message: doc
        }))
      });
      return;
    }
    if (err instanceof TrackerNotFoundError) {
      sendApiResponse(res, 404, null, { code: err.code, message: err.message });
      return;
    }
    if (err instanceof TrackerValidationError) {
      sendApiResponse(res, 400, null, {
        code: err.code,
        message: err.message,
        ...(err.details.length > 0 ? { details: err.details } : {})
      });
      return;
    }
    const msg = err instanceof Error ? err.message : 'Failed to update tracker status.';
    sendApiResponse(res, 500, null, { code: 'INTERNAL_ERROR', message: msg });
  }
}
