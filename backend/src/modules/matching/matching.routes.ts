import { NextFunction, Request, Response, Router } from 'express';
import { requireAuth } from '../auth/auth.middleware';
import {
  matchOpportunitiesHandler,
  listAdmissionsProgramsHandler,
  getOpportunityByIdHandler,
  refreshLiveOpportunityHandler,
  getAdmissionProgramByIdHandler,
  refreshLiveProgramHandler
} from './matching.controller';

function requireAuthInProduction(req: Request, res: Response, next: NextFunction): void {
  if (process.env.NODE_ENV === 'production') {
    requireAuth(req, res, next);
    return;
  }
  next();
}

export const opportunitiesMatchRouter = Router();
opportunitiesMatchRouter.get('/match', requireAuthInProduction, matchOpportunitiesHandler);
opportunitiesMatchRouter.post('/live/refresh', requireAuth, refreshLiveOpportunityHandler);
opportunitiesMatchRouter.get('/:id', getOpportunityByIdHandler);

export const admissionsRouter = Router();
admissionsRouter.get('/programs', listAdmissionsProgramsHandler);
admissionsRouter.post('/programs/live/refresh', requireAuth, refreshLiveProgramHandler);
admissionsRouter.get('/programs/:id', getAdmissionProgramByIdHandler);
