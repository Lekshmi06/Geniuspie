import { Request, Response } from 'express';
import {
  initPostSelectionPlanSchema,
  updateDocumentStatusSchema,
  updateMilestoneSchema
} from '@geniuspie/shared';
import { formatZodError, sendApiResponse } from '../questions/response.helper';
import { RequestWithAuth } from '../auth/auth.middleware';
import {
  getPostSelectionTemplate,
  getUserPostSelectionPlanById,
  initOrGetUserPostSelectionPlan,
  listPostSelectionCountries,
  listUserPostSelectionPlans,
  PostSelectionServiceError,
  updatePlanDocumentStatus,
  updatePlanMilestone
} from './post-selection.service';

function handlePostSelectionError(res: Response, err: unknown, fallbackMessage: string): void {
  if (err instanceof PostSelectionServiceError) {
    sendApiResponse(res, err.statusCode, null, {
      code: err.code,
      message: err.message
    });
    return;
  }
  const msg = err instanceof Error ? err.message : fallbackMessage;
  sendApiResponse(res, 500, null, { code: 'INTERNAL_ERROR', message: msg });
}

function getAuthenticatedUserId(req: Request): string {
  const authReq = req as RequestWithAuth;
  if (!authReq.authUser?.userId) {
    throw new PostSelectionServiceError(401, 'UNAUTHORIZED', 'Authentication is required.');
  }
  return authReq.authUser.userId;
}

export async function listCountriesHandler(_req: Request, res: Response): Promise<void> {
  try {
    const countries = await listPostSelectionCountries();
    sendApiResponse(res, 200, { count: countries.length, countries });
  } catch (err) {
    handlePostSelectionError(res, err, 'Failed to list post-selection countries.');
  }
}

export async function getTemplateByCountryHandler(req: Request, res: Response): Promise<void> {
  try {
    const country = String(req.params.country || '').trim();
    const template = await getPostSelectionTemplate(country);
    sendApiResponse(res, 200, { template: template.toJSON() });
  } catch (err) {
    handlePostSelectionError(res, err, 'Failed to load post-selection template.');
  }
}

export async function listPlansHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const plans = await listUserPostSelectionPlans(userId);
    sendApiResponse(res, 200, { count: plans.length, plans });
  } catch (err) {
    handlePostSelectionError(res, err, 'Failed to list post-selection plans.');
  }
}

export async function createOrGetPlanHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const parsed = initPostSelectionPlanSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      const formatted = formatZodError(parsed.error);
      sendApiResponse(res, 400, null, {
        code: 'VALIDATION_ERROR',
        message: formatted.message,
        details: formatted.details
      });
      return;
    }

    const { plan, created } = await initOrGetUserPostSelectionPlan(userId, parsed.data);
    sendApiResponse(res, created ? 201 : 200, { plan, created });
  } catch (err) {
    handlePostSelectionError(res, err, 'Failed to initialize post-selection plan.');
  }
}

export async function getPlanByIdHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const planId = String(req.params.planId || '').trim();
    const plan = await getUserPostSelectionPlanById(userId, planId);
    sendApiResponse(res, 200, { plan });
  } catch (err) {
    handlePostSelectionError(res, err, 'Failed to load post-selection plan.');
  }
}

export async function updateMilestoneHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const planId = String(req.params.planId || '').trim();
    const milestoneId = String(req.params.milestoneId || '').trim();
    const parsed = updateMilestoneSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      const formatted = formatZodError(parsed.error);
      sendApiResponse(res, 400, null, {
        code: 'VALIDATION_ERROR',
        message: formatted.message,
        details: formatted.details
      });
      return;
    }

    const plan = await updatePlanMilestone(userId, planId, milestoneId, parsed.data);
    sendApiResponse(res, 200, { plan });
  } catch (err) {
    handlePostSelectionError(res, err, 'Failed to update milestone.');
  }
}

export async function updateDocumentStatusHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const planId = String(req.params.planId || '').trim();
    const docId = String(req.params.docId || '').trim();
    const parsed = updateDocumentStatusSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      const formatted = formatZodError(parsed.error);
      sendApiResponse(res, 400, null, {
        code: 'VALIDATION_ERROR',
        message: formatted.message,
        details: formatted.details
      });
      return;
    }

    const plan = await updatePlanDocumentStatus(userId, planId, docId, parsed.data);
    sendApiResponse(res, 200, { plan });
  } catch (err) {
    handlePostSelectionError(res, err, 'Failed to update document status.');
  }
}
