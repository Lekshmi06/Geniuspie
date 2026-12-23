import { Router } from 'express';
import {
  matchOpportunitiesHandler,
  listAdmissionsProgramsHandler,
  getOpportunityByIdHandler
} from './matching.controller';

export const opportunitiesMatchRouter = Router();
opportunitiesMatchRouter.get('/match', matchOpportunitiesHandler);
opportunitiesMatchRouter.get('/:id', getOpportunityByIdHandler);

export const admissionsRouter = Router();
admissionsRouter.get('/programs', listAdmissionsProgramsHandler);
