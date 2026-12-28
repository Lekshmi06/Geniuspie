import { Response } from 'express';
import { STAGING_REVIEW_STATUSES, StagingReviewStatus } from '@geniuspie/shared';
import { sendApiResponse } from '../questions/response.helper';
import { RequestWithActor } from './admin.middleware';
import {
  listStagingOpportunities,
  submitStagingOpportunity,
  promoteStagingOpportunity,
  rejectStagingOpportunity,
  StagingNotFoundError,
  StagingValidationError,
  StagingConflictError
} from './admin-staging.service';

export async function listStagingHandler(req: RequestWithActor, res: Response): Promise<void> {
  try {
    const rawStatus = req.query.reviewStatus as string | undefined;
    let reviewStatus: StagingReviewStatus | undefined;

    if (rawStatus) {
      if (!STAGING_REVIEW_STATUSES.includes(rawStatus as StagingReviewStatus)) {
        sendApiResponse(res, 400, null, {
          code: 'INVALID_FILTER',
          message: `reviewStatus must be one of: ${STAGING_REVIEW_STATUSES.join(', ')}`
        });
        return;
      }
      reviewStatus = rawStatus as StagingReviewStatus;
    }

    const lowConfidence = req.query.lowConfidence === 'true';
    const items = await listStagingOpportunities({ reviewStatus, lowConfidence });

    sendApiResponse(res, 200, {
      count: items.length,
      items: items.map((doc) => doc.toJSON())
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to list staging items.';
    sendApiResponse(res, 500, null, { code: 'INTERNAL_ERROR', message: msg });
  }
}

export async function submitStagingHandler(req: RequestWithActor, res: Response): Promise<void> {
  try {
    const created = await submitStagingOpportunity(req.body);
    sendApiResponse(res, 201, { item: created.toJSON() });
  } catch (err) {
    if (err instanceof StagingValidationError) {
      sendApiResponse(res, 400, null, {
        code: err.code,
        message: err.message
      });
      return;
    }
    const msg = err instanceof Error ? err.message : 'Failed to submit staging opportunity.';
    sendApiResponse(res, 500, null, { code: 'INTERNAL_ERROR', message: msg });
  }
}

export async function promoteStagingHandler(req: RequestWithActor, res: Response): Promise<void> {
  try {
    const stagingId = String(req.params.stagingId || '');
    const verifiedBy = req.actor?.userId || 'dev-admin';
    const overrides = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
      string,
      unknown
    >;

    const result = await promoteStagingOpportunity(stagingId, verifiedBy, overrides);
    sendApiResponse(res, 200, {
      staging: result.staging.toJSON(),
      ...(result.opportunity ? { opportunity: result.opportunity.toJSON() } : {}),
      ...(result.universityProgram
        ? { universityProgram: result.universityProgram.toJSON() }
        : {})
    });
  } catch (err) {
    if (err instanceof StagingNotFoundError) {
      sendApiResponse(res, 404, null, { code: err.code, message: err.message });
      return;
    }
    if (err instanceof StagingConflictError) {
      sendApiResponse(res, 409, null, { code: err.code, message: err.message });
      return;
    }
    if (err instanceof StagingValidationError) {
      sendApiResponse(res, 400, null, { code: err.code, message: err.message });
      return;
    }
    const msg = err instanceof Error ? err.message : 'Failed to promote staging record.';
    sendApiResponse(res, 500, null, { code: 'INTERNAL_ERROR', message: msg });
  }
}

export async function rejectStagingHandler(req: RequestWithActor, res: Response): Promise<void> {
  try {
    const stagingId = String(req.params.stagingId || '');
    const reviewedBy = req.actor?.userId || 'dev-admin';
    const rejectionReason =
      typeof req.body?.rejectionReason === 'string' ? req.body.rejectionReason : '';

    const updated = await rejectStagingOpportunity(stagingId, reviewedBy, rejectionReason);
    sendApiResponse(res, 200, { staging: updated.toJSON() });
  } catch (err) {
    if (err instanceof StagingNotFoundError) {
      sendApiResponse(res, 404, null, { code: err.code, message: err.message });
      return;
    }
    if (err instanceof StagingConflictError) {
      sendApiResponse(res, 409, null, { code: err.code, message: err.message });
      return;
    }
    if (err instanceof StagingValidationError) {
      sendApiResponse(res, 400, null, { code: err.code, message: err.message });
      return;
    }
    const msg = err instanceof Error ? err.message : 'Failed to reject staging record.';
    sendApiResponse(res, 500, null, { code: 'INTERNAL_ERROR', message: msg });
  }
}
