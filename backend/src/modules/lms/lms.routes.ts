import { Router } from 'express';
import { requireAuth } from '../auth/auth.middleware';
import {
  getCourseDetailHandler,
  listCoursesHandler,
  submitMockHandler,
  toggleModuleHandler
} from './lms.controller';

const router = Router();

router.use(requireAuth);

router.get('/courses', listCoursesHandler);
router.get('/courses/:courseId', getCourseDetailHandler);
router.post('/courses/:courseId/modules/:moduleId/toggle', toggleModuleHandler);
router.post('/courses/:courseId/mock-submit', submitMockHandler);

export const lmsRouter = router;
