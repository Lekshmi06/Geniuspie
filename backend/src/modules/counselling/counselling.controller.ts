import { Request, Response } from 'express';
import {
  aiCounsellingChatInputSchema,
  createBookingSchema,
  rescheduleBookingSchema,
  saveExpertSchema,
  validatePromoSchema
} from '@geniuspie/shared';
import { formatZodError, sendApiResponse } from '../questions/response.helper';
import { RequestWithAuth } from '../auth/auth.middleware';
import {
  cancelUserBooking,
  CounsellingServiceError,
  createUserBooking,
  getExpertById,
  listActiveExperts,
  listUserBookings,
  listUserSavedExperts,
  removeUserSavedExpert,
  rescheduleUserBooking,
  saveUserExpert,
  validatePromoForExpert
} from './counselling.service';
import {
  getAiCounsellingSessionById,
  listAiCounsellingSessions,
  sendAiCounsellingMessage
} from './ai-counselling.service';

function handleCounsellingError(res: Response, err: unknown, fallbackMessage: string): void {
  if (err instanceof CounsellingServiceError) {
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
    throw new CounsellingServiceError(401, 'UNAUTHORIZED', 'Authentication is required.');
  }
  return authReq.authUser.userId;
}

export async function listExpertsHandler(req: Request, res: Response): Promise<void> {
  try {
    const category =
      typeof req.query.category === 'string' ? req.query.category.trim().toLowerCase() : undefined;
    const specialization =
      typeof req.query.specialization === 'string' ? req.query.specialization.trim() : undefined;
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : undefined;
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 50;

    const result = await listActiveExperts({ category, specialization, search, page, limit });
    sendApiResponse(res, 200, {
      count: result.experts.length,
      totalCount: result.totalCount,
      page: result.page,
      hasMore: result.hasMore,
      experts: result.experts.map((e) => e.toJSON())
    });
  } catch (err) {
    handleCounsellingError(res, err, 'Failed to list counselling experts.');
  }
}

export async function getExpertByIdHandler(req: Request, res: Response): Promise<void> {
  try {
    const expertId = String(req.params.expertId || '').trim();
    const expert = await getExpertById(expertId);
    sendApiResponse(res, 200, { expert: expert.toJSON() });
  } catch (err) {
    handleCounsellingError(res, err, 'Failed to load expert details.');
  }
}

export async function validatePromoHandler(req: Request, res: Response): Promise<void> {
  try {
    getAuthenticatedUserId(req);
    const parsed = validatePromoSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      const formatted = formatZodError(parsed.error);
      sendApiResponse(res, 400, null, {
        code: 'VALIDATION_ERROR',
        message: formatted.message,
        details: formatted.details
      });
      return;
    }

    const promo = await validatePromoForExpert(parsed.data.code, parsed.data.expertId);
    sendApiResponse(res, 200, promo);
  } catch (err) {
    handleCounsellingError(res, err, 'Failed to validate promo code.');
  }
}

export async function listMyBookingsHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const bookings = await listUserBookings(userId);
    sendApiResponse(res, 200, {
      count: bookings.length,
      bookings: bookings.map((b) => b.toJSON())
    });
  } catch (err) {
    handleCounsellingError(res, err, 'Failed to load bookings.');
  }
}

export async function createBookingHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const parsed = createBookingSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      const formatted = formatZodError(parsed.error);
      sendApiResponse(res, 400, null, {
        code: 'VALIDATION_ERROR',
        message: formatted.message,
        details: formatted.details
      });
      return;
    }

    const booking = await createUserBooking(userId, parsed.data);
    sendApiResponse(res, 201, { booking: booking.toJSON() });
  } catch (err) {
    handleCounsellingError(res, err, 'Failed to create booking.');
  }
}

export async function rescheduleBookingHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const bookingId = String(req.params.bookingId || '').trim();
    const parsed = rescheduleBookingSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      const formatted = formatZodError(parsed.error);
      sendApiResponse(res, 400, null, {
        code: 'VALIDATION_ERROR',
        message: formatted.message,
        details: formatted.details
      });
      return;
    }

    const booking = await rescheduleUserBooking(userId, bookingId, parsed.data);
    sendApiResponse(res, 200, { booking: booking.toJSON() });
  } catch (err) {
    handleCounsellingError(res, err, 'Failed to reschedule booking.');
  }
}

export async function cancelBookingHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const bookingId = String(req.params.bookingId || '').trim();
    const booking = await cancelUserBooking(userId, bookingId);
    sendApiResponse(res, 200, { booking: booking.toJSON() });
  } catch (err) {
    handleCounsellingError(res, err, 'Failed to cancel booking.');
  }
}

export async function listSavedExpertsHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const result = await listUserSavedExperts(userId);
    sendApiResponse(res, 200, {
      count: result.savedExperts.length,
      savedExperts: result.savedExperts.map((s) => s.toJSON()),
      experts: result.experts.map((e) => e.toJSON())
    });
  } catch (err) {
    handleCounsellingError(res, err, 'Failed to load saved experts.');
  }
}

export async function saveExpertHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const parsed = saveExpertSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      const formatted = formatZodError(parsed.error);
      sendApiResponse(res, 400, null, {
        code: 'VALIDATION_ERROR',
        message: formatted.message,
        details: formatted.details
      });
      return;
    }

    const saved = await saveUserExpert(userId, parsed.data.expertId);
    sendApiResponse(res, 201, { savedExpert: saved.toJSON() });
  } catch (err) {
    handleCounsellingError(res, err, 'Failed to save expert.');
  }
}

export async function removeSavedExpertHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const expertId = String(req.params.expertId || '').trim();
    await removeUserSavedExpert(userId, expertId);
    sendApiResponse(res, 200, { removed: true, expertId });
  } catch (err) {
    handleCounsellingError(res, err, 'Failed to remove saved expert.');
  }
}

export async function listAiSessionsHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const sessions = await listAiCounsellingSessions(userId);
    sendApiResponse(res, 200, { count: sessions.length, sessions });
  } catch (err) {
    handleCounsellingError(res, err, 'Failed to load AI counselling sessions.');
  }
}

export async function getAiSessionByIdHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const sessionId = String(req.params.sessionId || '').trim();
    const session = await getAiCounsellingSessionById(userId, sessionId);
    sendApiResponse(res, 200, { session });
  } catch (err) {
    handleCounsellingError(res, err, 'Failed to load AI counselling session.');
  }
}

export async function postAiChatHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    const parsed = aiCounsellingChatInputSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      const formatted = formatZodError(parsed.error);
      sendApiResponse(res, 400, null, {
        code: 'VALIDATION_ERROR',
        message: formatted.message,
        details: formatted.details
      });
      return;
    }

    const result = await sendAiCounsellingMessage(userId, parsed.data);
    sendApiResponse(res, 200, result);
  } catch (err) {
    handleCounsellingError(res, err, 'Failed to process AI counselling message.');
  }
}
