import { Router } from 'express';
import {
  generateQuestionsHandler,
  getPocInfoHandler
} from './ai-generation.controller';

const router = Router();

// POC AI Question Generation Endpoints
router.post('/generate-questions', generateQuestionsHandler);
router.get('/poc-info', getPocInfoHandler);

export default router;
