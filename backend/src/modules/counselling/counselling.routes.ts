import { Router } from 'express';
import { requireAuth } from '../auth/auth.middleware';
import { liveSearchAiRateLimiter } from '../../middleware/rate-limit';
import {
  cancelBookingHandler,
  createBookingHandler,
  downloadCareerQuizReportHtmlHandler,
  getAiSessionByIdHandler,
  getCareerQuizHistoryHandler,
  getCareerQuizQuestionsHandler,
  getExpertByIdHandler,
  getLatestCareerQuizHandler,
  listAiSessionsHandler,
  listExpertsHandler,
  listMyBookingsHandler,
  listSavedExpertsHandler,
  postAiChatHandler,
  removeSavedExpertHandler,
  rescheduleBookingHandler,
  saveExpertHandler,
  submitCareerQuizHandler,
  validatePromoHandler
} from './counselling.controller';

const router = Router();

// Public catalog endpoints
router.get('/experts', listExpertsHandler);
router.get('/experts/:expertId', getExpertByIdHandler);

// Authenticated user-scoped endpoints (userId strictly from req.authUser.userId)
router.post('/promos/validate', requireAuth, validatePromoHandler);
router.get('/bookings', requireAuth, listMyBookingsHandler);
router.post('/bookings', requireAuth, createBookingHandler);
router.patch('/bookings/:bookingId/reschedule', requireAuth, rescheduleBookingHandler);
router.patch('/bookings/:bookingId/cancel', requireAuth, cancelBookingHandler);
router.get('/saved-experts', requireAuth, listSavedExpertsHandler);
router.post('/saved-experts', requireAuth, saveExpertHandler);
router.delete('/saved-experts/:expertId', requireAuth, removeSavedExpertHandler);

// Authenticated AI Counselling multi-turn chat endpoints
router.get('/ai/sessions', requireAuth, listAiSessionsHandler);
router.get('/ai/sessions/:sessionId', requireAuth, getAiSessionByIdHandler);
router.post('/ai/chat', requireAuth, liveSearchAiRateLimiter, postAiChatHandler);

// Career Guidance 6-Trait Quiz endpoints
router.get('/career-quiz/questions', getCareerQuizQuestionsHandler);
router.post('/career-quiz/submit', requireAuth, submitCareerQuizHandler);
router.get('/career-quiz/latest', requireAuth, getLatestCareerQuizHandler);
router.get('/career-quiz/history', requireAuth, getCareerQuizHistoryHandler);
router.get('/career-quiz/report/download', requireAuth, downloadCareerQuizReportHtmlHandler);

export const counsellingRouter = router;
