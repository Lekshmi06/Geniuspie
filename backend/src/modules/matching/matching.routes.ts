import { Router } from 'express';
import { requireAuth } from '../auth/auth.middleware';
import {
  matchOpportunitiesHandler,
  listAdmissionsProgramsHandler,
  getOpportunityByIdHandler,
  refreshLiveOpportunityHandler,
  getAdmissionProgramByIdHandler
} from './matching.controller';

export const opportunitiesMatchRouter = Router();
opportunitiesMatchRouter.get('/match', matchOpportunitiesHandler);
opportunitiesMatchRouter.post('/live/refresh', requireAuth, refreshLiveOpportunityHandler);
opportunitiesMatchRouter.get('/:id', getOpportunityByIdHandler);

export const admissionsRouter = Router();
admissionsRouter.get('/programs', listAdmissionsProgramsHandler);
admissionsRouter.get('/programs/:id', getAdmissionProgramByIdHandler);
