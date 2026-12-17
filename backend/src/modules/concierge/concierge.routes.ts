import { Router } from 'express';
import { requireAuth } from '../auth/auth.middleware';
import {
  createCaseHandler,
  listCasesHandler,
  toggleChecklistHandler,
  updateStageHandler
} from './concierge.controller';

const router = Router();

router.use(requireAuth);

router.get('/cases', listCasesHandler);
router.post('/cases', createCaseHandler);
router.post('/cases/:caseId/checklist/:itemId/toggle', toggleChecklistHandler);
router.patch('/cases/:caseId/stage', updateStageHandler);

export const conciergeRouter = router;
