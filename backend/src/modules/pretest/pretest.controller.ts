import { Response } from 'express';
import { sendApiResponse } from '../questions/response.helper';
import { RequestWithAuth } from '../auth/auth.middleware';
import {
  PreTestServiceError,
  getPreTestIntakeForUser,
  savePreTestIntake
} from './pretest.service';

function handlePreTestError(res: Response, err: unknown, fallback: string): void {
  if (err instanceof PreTestServiceError) {
    sendApiResponse(res, err.statusCode, null, {
      code: err.code,
      message: err.message,
      ...(err.details ? { details: err.details } : {})
    });
    return;
  }
  const msg = err instanceof Error ? err.message : fallback;
  sendApiResponse(res, 500, null, { code: 'INTERNAL_ERROR', message: msg });
}

export async function getPreTestIntakeHandler(
  req: RequestWithAuth,
  res: Response
): Promise<void> {
  try {
    const userId = req.authUser?.userId;
    if (!userId) {
      sendApiResponse(res, 401, null, {
        code: 'UNAUTHORIZED',
        message: 'Authentication required.'
      });
      return;
    }
    const data = await getPreTestIntakeForUser(userId);
    sendApiResponse(res, 200, data);
  } catch (err) {
    handlePreTestError(res, err, 'Failed to fetch pre-test intake.');
  }
}

export async function savePreTestIntakeHandler(
  req: RequestWithAuth,
  res: Response
): Promise<void> {
  try {
    const userId = req.authUser?.userId;
    if (!userId) {
      sendApiResponse(res, 401, null, {
        code: 'UNAUTHORIZED',
        message: 'Authentication required.'
      });
      return;
    }
    const intake = await savePreTestIntake(userId, req.body ?? {});
    sendApiResponse(res, 201, { intake });
  } catch (err) {
    handlePreTestError(res, err, 'Failed to save pre-test intake.');
  }
}
