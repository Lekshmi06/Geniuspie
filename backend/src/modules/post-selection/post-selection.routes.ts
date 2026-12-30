import { Router } from 'express';
import { requireAuth } from '../auth/auth.middleware';
import {
  createOrGetPlanHandler,
  getPlanByIdHandler,
  getTemplateByCountryHandler,
  listCountriesHandler,
  listPlansHandler,
  updateDocumentStatusHandler,
  updateMilestoneHandler
} from './post-selection.controller';

const router = Router();

// Public catalog endpoints
router.get('/countries', listCountriesHandler);
router.get('/templates/:country', getTemplateByCountryHandler);

// Authenticated user-scoped plan endpoints (userId strictly from req.authUser.userId)
router.get('/plans', requireAuth, listPlansHandler);
router.post('/plans', requireAuth, createOrGetPlanHandler);
router.get('/plans/:planId', requireAuth, getPlanByIdHandler);
router.patch('/plans/:planId/milestones/:milestoneId', requireAuth, updateMilestoneHandler);
router.patch('/plans/:planId/documents/:docId', requireAuth, updateDocumentStatusHandler);

export const postSelectionRouter = router;
