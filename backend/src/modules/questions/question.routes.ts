import { Router } from 'express';
import { requireAdminRole } from '../admin/admin.middleware';
import {
  createQuestionHandler,
  listQuestionsHandler,
  getQuestionByIdHandler,
  updateQuestionHandler,
  updateQuestionStatusHandler,
  getCandidateSessionHandler,
  submitTestSessionHandler
} from './question.controller';

const router = Router();

// Candidate assessment delivery and submission endpoints
router.get('/candidate-session', getCandidateSessionHandler);
router.post('/submit-session', submitTestSessionHandler);

// REST API Endpoints for Question Bank Management
// Note: Authentication and Role-Based Access Controls (RBAC) are pending in future milestones.
router.post('/', requireAdminRole, createQuestionHandler);
router.get('/', listQuestionsHandler);
router.get('/:id', getQuestionByIdHandler);
router.put('/:id', requireAdminRole, updateQuestionHandler);
router.patch('/:id/status', requireAdminRole, updateQuestionStatusHandler);

export default router;
