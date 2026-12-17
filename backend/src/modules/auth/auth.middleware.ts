import { Request, Response, NextFunction } from 'express';
import type { AuthRole } from '@geniuspie/shared';
import { sendApiResponse } from '../questions/response.helper';
import { verifyJwt } from './jwt.util';

export interface AuthActor {
  userId: string;
  role: AuthRole;
  email?: string;
  via: 'jwt' | 'dev-header';
}

export interface RequestWithAuth extends Request {
  authUser?: AuthActor;
}

export function isDevHeaderAuthAllowed(): boolean {
  return process.env.NODE_ENV === 'test' || process.env.ALLOW_DEV_HEADER_AUTH === 'true';
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.header('authorization');
  if (!authHeader) return null;
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  return match && match[1] ? match[1].trim() : null;
}

/**
 * Global optional auth middleware:
 * - If a Bearer JWT is present, verifies it and rejects invalid/expired tokens with 401.
 * - If no Bearer token is present, allows dev header fallback ONLY when NODE_ENV === 'test'
 *   or ALLOW_DEV_HEADER_AUTH === 'true'.
 */
export function optionalAuthMiddleware(
  req: RequestWithAuth,
  res: Response,
  next: NextFunction
): void {
  const token = extractBearerToken(req);
  if (token) {
    const payload = verifyJwt(token);
    if (!payload) {
      sendApiResponse(res, 401, null, {
        code: 'INVALID_TOKEN',
        message: 'Invalid or expired authentication token.'
      });
      return;
    }
    req.authUser = {
      userId: payload.sub,
      role: payload.role,
      email: payload.email,
      via: 'jwt'
    };
    next();
    return;
  }

  if (isDevHeaderAuthAllowed()) {
    const headerUserId = req.header('x-user-id')?.trim();
    const headerRole = req.header('x-user-role')?.trim().toUpperCase();
    if (headerUserId) {
      req.authUser = {
        userId: headerUserId,
        role: headerRole === 'ADMIN' ? 'ADMIN' : 'USER',
        via: 'dev-header'
      };
    }
  }

  next();
}

/**
 * Strict authentication guard for protected user endpoints (/api/v1/auth/me, /api/v1/auth/onboarding).
 */
export function requireAuth(
  req: RequestWithAuth,
  res: Response,
  next: NextFunction
): void {
  const token = extractBearerToken(req);
  if (token) {
    const payload = verifyJwt(token);
    if (!payload) {
      sendApiResponse(res, 401, null, {
        code: 'INVALID_TOKEN',
        message: 'Invalid or expired authentication token.'
      });
      return;
    }
    req.authUser = {
      userId: payload.sub,
      role: payload.role,
      email: payload.email,
      via: 'jwt'
    };
    next();
    return;
  }

  if (isDevHeaderAuthAllowed()) {
    const headerUserId = req.header('x-user-id')?.trim();
    const headerRole = req.header('x-user-role')?.trim().toUpperCase();
    if (headerUserId) {
      req.authUser = {
        userId: headerUserId,
        role: headerRole === 'ADMIN' ? 'ADMIN' : 'USER',
        via: 'dev-header'
      };
      next();
      return;
    }
  }

  sendApiResponse(res, 401, null, {
    code: 'UNAUTHORIZED',
    message: 'Authentication required. Please sign in.'
  });
}
