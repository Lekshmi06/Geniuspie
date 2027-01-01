import { Router } from 'express';
import { requireAuth } from '../auth/auth.middleware';
import {
  saveAttemptAnswersHandler,
  submitAttemptHandler,
  getAssessmentResultHandler,
  getAssessmentResultHistoryHandler,
  getLatestAssessmentResultHandler
} from './result.controller';

export const attemptsRouter = Router();
attemptsRouter.use(requireAuth);
attemptsRouter.patch('/:attemptId/answers', saveAttemptAnswersHandler);
attemptsRouter.post('/:attemptId/submit', submitAttemptHandler);

export const resultsRouter = Router();
resultsRouter.use(requireAuth);
resultsRouter.get('/history', getAssessmentResultHistoryHandler);
resultsRouter.get('/latest', getLatestAssessmentResultHandler);
resultsRouter.get('/:attemptId', getAssessmentResultHandler);
