import { Types } from 'mongoose';
import type {
  CreateBookingInput,
  PromoValidationDTO,
  RescheduleBookingInput
} from '@geniuspie/shared';
import {
  CounsellingBookingModel,
  ExpertCounselorModel,
  ICounsellingBookingDocument,
  IExpertCounselorDocument,
  ISavedExpertDocument,
  PromoCodeModel,
  SavedExpertModel
} from './counselling.model';
import { ensureCounsellingSeeded } from './counselling.seed';

export class CounsellingServiceError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.name = 'CounsellingServiceError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

export async function listActiveExperts(filters: {
  category?: string;
  specialization?: string;
  search?: string;
  page?: number;
  limit?: number;
}): Promise<{
  experts: IExpertCounselorDocument[];
  totalCount: number;
  page: number;
  hasMore: boolean;
}> {
  await ensureCounsellingSeeded();

  const query: Record<string, unknown> = { isActive: true };
  if (filters.category && ['admissions', 'career'].includes(filters.category)) {
    query.category = filters.category;
  }
  if (filters.specialization && filters.specialization !== 'All') {
    query.specializations = {
      $elemMatch: { $regex: filters.specialization.trim(), $options: 'i' }
    };
  }
  if (filters.search && filters.search.trim().length > 0) {
    const q = filters.search.trim();
    query.$or = [
      { name: { $regex: q, $options: 'i' } },
      { title: { $regex: q, $options: 'i' } },
      { bio: { $regex: q, $options: 'i' } },
      { specializations: { $elemMatch: { $regex: q, $options: 'i' } } }
    ];
  }

  const page = Math.max(1, filters.page || 1);
  const limit = Math.min(100, Math.max(1, filters.limit || 50));
  const skip = (page - 1) * limit;

  const [experts, totalCount] = await Promise.all([
    ExpertCounselorModel.find(query).sort({ consultCount: -1, name: 1 }).skip(skip).limit(limit),
    ExpertCounselorModel.countDocuments(query)
  ]);

  return {
    experts,
    totalCount,
    page,
    hasMore: skip + experts.length < totalCount
  };
}

export async function getExpertById(expertId: string): Promise<IExpertCounselorDocument> {
  await ensureCounsellingSeeded();

  const doc = await ExpertCounselorModel.findOne({ expertId: expertId.trim(), isActive: true });
  if (!doc) {
    throw new CounsellingServiceError(404, 'EXPERT_NOT_FOUND', `Expert "${expertId}" was not found.`);
  }
  return doc;
}

export async function validatePromoForExpert(
  rawCode: string,
  expertId: string
): Promise<PromoValidationDTO> {
  await ensureCounsellingSeeded();

  const expert = await getExpertById(expertId);
  const code = rawCode.trim().toUpperCase();
  const promo = await PromoCodeModel.findOne({ code, isActive: true });
  if (!promo) {
    throw new CounsellingServiceError(
      400,
      'INVALID_PROMO_CODE',
      `Promo code "${code}" is invalid or inactive.`
    );
  }

  const originalFeeInr = expert.feeInr;
  const discountInr =
    promo.type === 'FLAT'
      ? Math.min(promo.value, Math.max(0, originalFeeInr - 1))
      : Math.round((originalFeeInr * promo.value) / 100);
  const finalFeeInr = Math.max(0, originalFeeInr - discountInr);

  return {
    code: promo.code,
    expertId: expert.expertId,
    originalFeeInr,
    discountInr,
    finalFeeInr,
    label: promo.label
  };
}

export async function listUserBookings(userId: string): Promise<ICounsellingBookingDocument[]> {
  return CounsellingBookingModel.find({ userId }).sort({ createdAt: -1 });
}

export async function createUserBooking(
  userId: string,
  input: CreateBookingInput
): Promise<ICounsellingBookingDocument> {
  await ensureCounsellingSeeded();

  const expert = await getExpertById(input.expertId);

  const conflict = await CounsellingBookingModel.findOne({
    expertId: expert.expertId,
    slotDate: input.slotDate,
    slotTime: input.slotTime,
    status: { $in: ['CONFIRMED', 'RESCHEDULED'] }
  });

  if (conflict) {
    throw new CounsellingServiceError(
      409,
      'SLOT_ALREADY_BOOKED',
      `The slot ${input.slotDate} at ${input.slotTime} with ${expert.name} is already booked.`
    );
  }

  const originalFeeInr = expert.feeInr;
  let discountInr = 0;
  let finalFeeInr = originalFeeInr;
  let promoCodeApplied: string | null = null;

  if (input.promoCode && input.promoCode.trim().length > 0) {
    const promoResult = await validatePromoForExpert(input.promoCode, expert.expertId);
    discountInr = promoResult.discountInr;
    finalFeeInr = promoResult.finalFeeInr;
    promoCodeApplied = promoResult.code;
  }

  const bookingId = `GP-BK-${Date.now().toString().slice(-4)}${Math.floor(10 + Math.random() * 90)}`;

  try {
    return await CounsellingBookingModel.create({
      bookingId,
      userId,
      expertId: expert.expertId,
      expertName: expert.name,
      expertRole: expert.title,
      category: expert.category,
      slotDate: input.slotDate,
      slotTime: input.slotTime,
      mode: input.mode,
      status: 'CONFIRMED',
      originalFeeInr,
      discountInr,
      finalFeeInr,
      promoCodeApplied,
      topic: input.topic ?? null,
      notes: input.notes ?? null
    });
  } catch (err) {
    const mongoErr = err as { code?: number };
    if (mongoErr?.code === 11000) {
      throw new CounsellingServiceError(
        409,
        'BOOKING_CONFLICT',
        'A conflicting booking already exists.'
      );
    }
    throw err;
  }
}

async function findOwnedBooking(
  userId: string,
  bookingIdOrObjectId: string
): Promise<ICounsellingBookingDocument> {
  const trimmed = bookingIdOrObjectId.trim();
  const query = Types.ObjectId.isValid(trimmed)
    ? { userId, $or: [{ _id: trimmed }, { bookingId: trimmed }] }
    : { userId, bookingId: trimmed };

  const booking = await CounsellingBookingModel.findOne(query);
  if (!booking) {
    throw new CounsellingServiceError(
      404,
      'BOOKING_NOT_FOUND',
      `Booking "${bookingIdOrObjectId}" was not found.`
    );
  }
  return booking;
}

export async function rescheduleUserBooking(
  userId: string,
  bookingId: string,
  input: RescheduleBookingInput
): Promise<ICounsellingBookingDocument> {
  const booking = await findOwnedBooking(userId, bookingId);
  if (booking.status === 'CANCELLED') {
    throw new CounsellingServiceError(
      400,
      'BOOKING_CANCELLED',
      'Cancelled bookings cannot be rescheduled.'
    );
  }

  const conflict = await CounsellingBookingModel.findOne({
    expertId: booking.expertId,
    slotDate: input.slotDate,
    slotTime: input.slotTime,
    bookingId: { $ne: booking.bookingId },
    status: { $in: ['CONFIRMED', 'RESCHEDULED'] }
  });

  if (conflict) {
    throw new CounsellingServiceError(
      409,
      'SLOT_ALREADY_BOOKED',
      `The slot ${input.slotDate} at ${input.slotTime} is already booked.`
    );
  }

  booking.slotDate = input.slotDate;
  booking.slotTime = input.slotTime;
  if (input.mode) {
    booking.mode = input.mode;
  }
  booking.status = 'RESCHEDULED';
  await booking.save();
  return booking;
}

export async function cancelUserBooking(
  userId: string,
  bookingId: string
): Promise<ICounsellingBookingDocument> {
  const booking = await findOwnedBooking(userId, bookingId);
  booking.status = 'CANCELLED';
  await booking.save();
  return booking;
}

export async function listUserSavedExperts(userId: string): Promise<{
  savedExperts: ISavedExpertDocument[];
  experts: IExpertCounselorDocument[];
}> {
  await ensureCounsellingSeeded();
  const savedExperts = await SavedExpertModel.find({ userId }).sort({ createdAt: -1 });
  const expertIds = savedExperts.map((s) => s.expertId);
  const experts =
    expertIds.length > 0
      ? await ExpertCounselorModel.find({ expertId: { $in: expertIds }, isActive: true })
      : [];
  return { savedExperts, experts };
}

export async function saveUserExpert(
  userId: string,
  expertId: string
): Promise<ISavedExpertDocument> {
  const expert = await getExpertById(expertId);
  try {
    const doc = await SavedExpertModel.findOneAndUpdate(
      { userId, expertId: expert.expertId },
      { $setOnInsert: { userId, expertId: expert.expertId } },
      { upsert: true, returnDocument: 'after' }
    );
    if (!doc) {
      throw new Error('Failed to save expert.');
    }
    return doc;
  } catch (err) {
    const mongoErr = err as { code?: number };
    if (mongoErr?.code === 11000) {
      const existing = await SavedExpertModel.findOne({ userId, expertId: expert.expertId });
      if (existing) return existing;
    }
    throw err;
  }
}

export async function removeUserSavedExpert(userId: string, expertId: string): Promise<void> {
  await SavedExpertModel.deleteOne({ userId, expertId: expertId.trim() });
}
