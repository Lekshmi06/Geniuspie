import { Response } from 'express';
import {
  SCHOLARSHIP_COURSE_CATEGORIES,
  ScholarshipCourseCategory
} from '@geniuspie/shared';
import { sendApiResponse } from '../questions/response.helper';
import { RequestWithAuth } from '../auth/auth.middleware';
import {
  LmsServiceError,
  getLmsCourseDetail,
  listLmsCourses,
  submitCourseMockTest,
  toggleCourseModule
} from './lms.service';

function handleLmsError(res: Response, err: unknown, fallback: string): void {
  if (err instanceof LmsServiceError) {
    sendApiResponse(res, err.statusCode, null, {
      code: err.code,
      message: err.message,
      ...(err.details && err.details.length > 0 ? { details: err.details } : {})
    });
    return;
  }
  const msg = err instanceof Error ? err.message : fallback;
  sendApiResponse(res, 500, null, { code: 'INTERNAL_ERROR', message: msg });
}

export async function listCoursesHandler(req: RequestWithAuth, res: Response): Promise<void> {
  try {
    const userId = req.authUser?.userId;
    if (!userId) {
      sendApiResponse(res, 401, null, {
        code: 'UNAUTHORIZED',
        message: 'Authentication required.'
      });
      return;
    }

    const rawCategory = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const category = SCHOLARSHIP_COURSE_CATEGORIES.includes(
      rawCategory as ScholarshipCourseCategory
    )
      ? (rawCategory as ScholarshipCourseCategory)
      : undefined;

    const examTag = typeof req.query.examTag === 'string' ? req.query.examTag.trim() : undefined;
    const recommended = req.query.recommended === 'true';

    const courses = await listLmsCourses(userId, { category, examTag, recommended });
    sendApiResponse(res, 200, { count: courses.length, courses });
  } catch (err) {
    handleLmsError(res, err, 'Failed to list scholarship LMS courses.');
  }
}

export async function getCourseDetailHandler(req: RequestWithAuth, res: Response): Promise<void> {
  try {
    const userId = req.authUser?.userId;
    if (!userId) {
      sendApiResponse(res, 401, null, {
        code: 'UNAUTHORIZED',
        message: 'Authentication required.'
      });
      return;
    }
    const courseId = String(req.params.courseId || '');
    const course = await getLmsCourseDetail(userId, courseId);
    sendApiResponse(res, 200, { course });
  } catch (err) {
    handleLmsError(res, err, 'Failed to load course details.');
  }
}

export async function toggleModuleHandler(req: RequestWithAuth, res: Response): Promise<void> {
  try {
    const userId = req.authUser?.userId;
    if (!userId) {
      sendApiResponse(res, 401, null, {
        code: 'UNAUTHORIZED',
        message: 'Authentication required.'
      });
      return;
    }
    const courseId = String(req.params.courseId || '');
    const moduleId = String(req.params.moduleId || '');
    const result = await toggleCourseModule(userId, courseId, moduleId);
    sendApiResponse(res, 200, result);
  } catch (err) {
    handleLmsError(res, err, 'Failed to update module progress.');
  }
}

export async function submitMockHandler(req: RequestWithAuth, res: Response): Promise<void> {
  try {
    const userId = req.authUser?.userId;
    if (!userId) {
      sendApiResponse(res, 401, null, {
        code: 'UNAUTHORIZED',
        message: 'Authentication required.'
      });
      return;
    }
    const courseId = String(req.params.courseId || '');
    const result = await submitCourseMockTest(userId, courseId, req.body ?? {});
    sendApiResponse(res, 200, result);
  } catch (err) {
    handleLmsError(res, err, 'Failed to grade mock test.');
  }
}
