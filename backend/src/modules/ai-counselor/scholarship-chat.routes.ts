import { NextFunction, Request, Response, Router } from 'express';
import { requireAuth } from '../auth/auth.middleware';
import { scholarshipChatHandler } from './scholarship-chat.controller';

function requireAuthInProduction(req: Request, res: Response, next: NextFunction): void {
  if (process.env.NODE_ENV === 'production') {
    requireAuth(req, res, next);
    return;
  }
  next();
}

const router = Router();
router.post('/scholarship-chat', requireAuthInProduction, scholarshipChatHandler);

export default router;
