import { Response, NextFunction } from 'express';
import { sendApiResponse } from '../questions/response.helper';
import { isDevHeaderAuthAllowed, RequestWithAuth } from '../auth/auth.middleware';

export interface RequestWithActor extends RequestWithAuth {
  actor?: {
    userId: string;
    role: string;
  };
}

/**
 * Admin RBAC guard:
 * 1. Honors verified JWT `req.authUser` when present (requires `role === 'ADMIN'`).
 * 2. Allows `x-user-role` / `x-user-id` fallback ONLY when `NODE_ENV === 'test'`
 *    or `ALLOW_DEV_HEADER_AUTH === 'true'`.
 */
export function requireAdminRole(
  req: RequestWithActor,
  res: Response,
  next: NextFunction
): void {
  if (req.authUser) {
    if (req.authUser.role !== 'ADMIN') {
      sendApiResponse(res, 403, null, {
        code: 'FORBIDDEN',
        message: 'Admin role is required to access Data Ops staging endpoints.'
      });
      return;
    }
    req.actor = { userId: req.authUser.userId, role: 'admin' };
    next();
    return;
  }

  if (isDevHeaderAuthAllowed()) {
    const rawRole = req.header('x-user-role');
    const rawUserId = req.header('x-user-id');
    const role = rawRole ? rawRole.trim().toLowerCase() : 'admin';
    const userId = rawUserId ? rawUserId.trim() : 'dev-admin';

    if (role !== 'admin') {
      sendApiResponse(res, 403, null, {
        code: 'FORBIDDEN',
        message: 'Admin role is required to access Data Ops staging endpoints.'
      });
      return;
    }

    req.actor = { userId, role };
    next();
    return;
  }

  sendApiResponse(res, 401, null, {
    code: 'UNAUTHORIZED',
    message: 'Admin authentication is required.'
  });
}
