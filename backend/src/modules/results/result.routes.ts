import { Router } from 'express';
import {
  saveAttemptAnswersHandler,
  submitAttemptHandler,
  getAssessmentResultHandler,
  getLatestAssessmentResultHandler
} from './result.controller';

export const attemptsRouter = Router();
attemptsRouter.patch('/:attemptId/answers', saveAttemptAnswersHandler);
attemptsRouter.post('/:attemptId/submit', submitAttemptHandler);

export const resultsRouter = Router();
resultsRouter.get('/latest', getLatestAssessmentResultHandler);
resultsRouter.get('/:attemptId', getAssessmentResultHandler);
