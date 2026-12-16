import { Request, Response, NextFunction } from 'express';
import { sendApiResponse } from '../questions/response.helper';

export interface RequestWithActor extends Request {
  actor?: {
    userId: string;
    role: string;
  };
}

/**
 * Lightweight header/role guard for Phase 2 development & testing.
 * Reads `x-user-role` and `x-user-id`, defaulting cleanly in non-production
 * when headers are omitted, while rejecting non-admin roles with 403.
 */
export function requireAdminRole(
  req: RequestWithActor,
  res: Response,
  next: NextFunction
): void {
  const isProd = process.env.NODE_ENV === 'production';
  const rawRole = req.header('x-user-role');
  const rawUserId = req.header('x-user-id');

  const role = rawRole ? rawRole.trim().toLowerCase() : isProd ? '' : 'admin';
  const userId = rawUserId ? rawUserId.trim() : isProd ? '' : 'dev-admin';

  if (!role || !userId) {
    sendApiResponse(res, 401, null, {
      code: 'UNAUTHORIZED',
      message: 'Authentication headers (x-user-role, x-user-id) are required.'
    });
    return;
  }

  if (role !== 'admin') {
    sendApiResponse(res, 403, null, {
      code: 'FORBIDDEN',
      message: 'Admin role is required to access Data Ops staging endpoints.'
    });
    return;
  }

  req.actor = { userId, role };
  next();
}
