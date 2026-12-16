import { Router } from 'express';
import {
  matchOpportunitiesHandler,
  listAdmissionsProgramsHandler
} from './matching.controller';

export const opportunitiesMatchRouter = Router();
opportunitiesMatchRouter.get('/match', matchOpportunitiesHandler);

export const admissionsRouter = Router();
admissionsRouter.get('/programs', listAdmissionsProgramsHandler);
