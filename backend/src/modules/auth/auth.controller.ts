import { Request, Response } from 'express';
import { sendApiResponse } from '../questions/response.helper';
import { RequestWithAuth } from './auth.middleware';
import {
  AuthServiceError,
  getAuthMe,
  loginAccount,
  registerAccount,
  requestOtp,
  saveOnboardingProfile,
  verifyOtp
} from './auth.service';

function handleAuthError(res: Response, err: unknown, fallbackMessage: string): void {
  if (err instanceof AuthServiceError) {
    sendApiResponse(res, err.statusCode, null, {
      code: err.code,
      message: err.message,
      ...(Array.isArray(err.details) && err.details.length > 0
        ? { details: err.details }
        : {})
    });
    return;
  }
  const msg = err instanceof Error ? err.message : fallbackMessage;
  sendApiResponse(res, 500, null, { code: 'INTERNAL_ERROR', message: msg });
}

export async function registerHandler(req: Request, res: Response): Promise<void> {
  try {
    const data = await registerAccount(req.body ?? {});
    sendApiResponse(res, 201, data);
  } catch (err) {
    handleAuthError(res, err, 'Failed to register account.');
  }
}

export async function loginHandler(req: Request, res: Response): Promise<void> {
  try {
    const data = await loginAccount(req.body ?? {});
    sendApiResponse(res, 200, data);
  } catch (err) {
    handleAuthError(res, err, 'Failed to sign in.');
  }
}

export async function requestOtpHandler(req: Request, res: Response): Promise<void> {
  try {
    const data = await requestOtp(req.body ?? {});
    sendApiResponse(res, 200, data);
  } catch (err) {
    handleAuthError(res, err, 'Failed to send verification OTP.');
  }
}

export async function verifyOtpHandler(req: Request, res: Response): Promise<void> {
  try {
    const data = await verifyOtp(req.body ?? {});
    sendApiResponse(res, 200, data);
  } catch (err) {
    handleAuthError(res, err, 'Failed to verify OTP.');
  }
}

export async function getAuthMeHandler(req: RequestWithAuth, res: Response): Promise<void> {
  try {
    if (!req.authUser?.userId) {
      sendApiResponse(res, 401, null, {
        code: 'UNAUTHORIZED',
        message: 'Authentication required.'
      });
      return;
    }
    const data = await getAuthMe(req.authUser.userId);
    sendApiResponse(res, 200, data);
  } catch (err) {
    handleAuthError(res, err, 'Failed to fetch current user.');
  }
}

export async function saveOnboardingHandler(req: RequestWithAuth, res: Response): Promise<void> {
  try {
    if (!req.authUser?.userId) {
      sendApiResponse(res, 401, null, {
        code: 'UNAUTHORIZED',
        message: 'Authentication required.'
      });
      return;
    }
    const data = await saveOnboardingProfile(req.authUser.userId, req.body ?? {});
    sendApiResponse(res, 200, data);
  } catch (err) {
    handleAuthError(res, err, 'Failed to save onboarding profile.');
  }
}
