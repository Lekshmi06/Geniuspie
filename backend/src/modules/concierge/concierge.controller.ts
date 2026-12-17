import { Response } from 'express';
import { sendApiResponse } from '../questions/response.helper';
import { RequestWithAuth } from '../auth/auth.middleware';
import {
  ConciergeServiceError,
  createConciergeCase,
  listConciergeCases,
  toggleConciergeChecklistItem,
  updateConciergeCaseStage
} from './concierge.service';

function handleConciergeError(res: Response, err: unknown, fallback: string): void {
  if (err instanceof ConciergeServiceError) {
    sendApiResponse(res, err.statusCode, null, {
      code: err.code,
      message: err.message
    });
    return;
  }
  const msg = err instanceof Error ? err.message : fallback;
  sendApiResponse(res, 500, null, { code: 'INTERNAL_ERROR', message: msg });
}

export async function listCasesHandler(req: RequestWithAuth, res: Response): Promise<void> {
  try {
    const userId = req.authUser?.userId;
    if (!userId) {
      sendApiResponse(res, 401, null, {
        code: 'UNAUTHORIZED',
        message: 'Authentication required.'
      });
      return;
    }
    const cases = await listConciergeCases(userId);
    sendApiResponse(res, 200, { count: cases.length, cases });
  } catch (err) {
    handleConciergeError(res, err, 'Failed to list concierge cases.');
  }
}

export async function createCaseHandler(req: RequestWithAuth, res: Response): Promise<void> {
  try {
    const userId = req.authUser?.userId;
    if (!userId) {
      sendApiResponse(res, 401, null, {
        code: 'UNAUTHORIZED',
        message: 'Authentication required.'
      });
      return;
    }
    const created = await createConciergeCase(userId, req.body ?? {});
    sendApiResponse(res, 201, { case: created });
  } catch (err) {
    handleConciergeError(res, err, 'Failed to create concierge case.');
  }
}

export async function toggleChecklistHandler(req: RequestWithAuth, res: Response): Promise<void> {
  try {
    const userId = req.authUser?.userId;
    if (!userId) {
      sendApiResponse(res, 401, null, {
        code: 'UNAUTHORIZED',
        message: 'Authentication required.'
      });
      return;
    }
    const caseId = String(req.params.caseId || '');
    const itemId = String(req.params.itemId || '');
    const updated = await toggleConciergeChecklistItem(userId, caseId, itemId);
    sendApiResponse(res, 200, { case: updated });
  } catch (err) {
    handleConciergeError(res, err, 'Failed to toggle checklist item.');
  }
}

export async function updateStageHandler(req: RequestWithAuth, res: Response): Promise<void> {
  try {
    const userId = req.authUser?.userId;
    if (!userId) {
      sendApiResponse(res, 401, null, {
        code: 'UNAUTHORIZED',
        message: 'Authentication required.'
      });
      return;
    }
    const caseId = String(req.params.caseId || '');
    const updated = await updateConciergeCaseStage(userId, caseId, req.body ?? {});
    sendApiResponse(res, 200, { case: updated });
  } catch (err) {
    handleConciergeError(res, err, 'Failed to update concierge stage.');
  }
}
