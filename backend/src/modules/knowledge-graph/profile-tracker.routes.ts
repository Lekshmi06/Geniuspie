import { NextFunction, Request, Response, Router } from 'express';
import { requireAuth } from '../auth/auth.middleware';
import {
  getMyProfileHandler,
  putMyProfileHandler,
  listTrackerHandler,
  createTrackerHandler,
  updateTrackerStatusHandler
} from './profile-tracker.controller';

function requireAuthInProduction(req: Request, res: Response, next: NextFunction): void {
  if (process.env.NODE_ENV === 'production') {
    requireAuth(req, res, next);
    return;
  }
  next();
}

export const profileRouter = Router();
profileRouter.use(requireAuthInProduction);
profileRouter.get('/me', getMyProfileHandler);
profileRouter.put('/me', putMyProfileHandler);

export const trackerRouter = Router();
trackerRouter.use(requireAuthInProduction);
trackerRouter.get('/', listTrackerHandler);
trackerRouter.post('/', createTrackerHandler);
trackerRouter.patch('/:trackerId/status', updateTrackerStatusHandler);
