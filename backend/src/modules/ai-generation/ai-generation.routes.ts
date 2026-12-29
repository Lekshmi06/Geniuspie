import { Router } from 'express';
import { requireAdminRole } from '../admin/admin.middleware';
import {
  generateQuestionsHandler,
  getPocInfoHandler
} from './ai-generation.controller';

const router = Router();

// POC AI Question Generation Endpoints
router.post('/generate-questions', requireAdminRole, generateQuestionsHandler);
router.get('/poc-info', getPocInfoHandler);

export default router;
