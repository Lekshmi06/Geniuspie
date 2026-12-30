import React, { useEffect, useMemo, useState } from 'react';
import type { CounsellingBookingDTO, PromoValidationDTO } from '@geniuspie/shared';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Phone,
  Sparkles,
  Tag,
  Video,
  X
} from 'lucide-react';
import type { ExpertCounselor } from '../../data/mockCounselling';
import {
  createCounsellingBooking,
  rescheduleCounsellingBooking,
  validateCounsellingPromo
} from '../../api/counselling.api';

export interface ConfirmedBookingInfo {
  bookingId: string;
  expert: ExpertCounselor;
  dateLabel: string;
  timeSlot: string;
  consultMode: 'Audio Call' | 'Video Call';
  totalPaid: number;
  promoCode?: string;
}

interface SlotBookingDrawerProps {
  expert: ExpertCounselor | null;
  rescheduleBooking?: CounsellingBookingDTO | null;
  initialTopic?: string;
  initialNotes?: string;
  onClose: () => void;
  onBookingConfirmed?: (booking: CounsellingBookingDTO) => void;
  onViewBookings?: () => void;
  onProceedToReport: (booking: ConfirmedBookingInfo) => void;
}

function getInitials(name: string): string {
  return name
    .replace(/^Dr\.\s*/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

function buildUpcomingSlotDates(times: string[]): Array<{
  isoDate: string;
  dateLabel: string;
  times: string[];
}> {
  const defaultTimes = times.length > 0 ? times : ['4:30 PM', '5:15 PM', '6:00 PM', '7:00 PM'];
  const results: Array<{ isoDate: string; dateLabel: string; times: string[] }> = [];
  const base = new Date();
  for (let i = 0; i < 5; i++) {
    const dt = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate() + i));
    const isoDate = dt.toISOString().slice(0, 10);
    const dayMonth = dt.toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC'
    });
    const prefix =
      i === 0
        ? 'Today'
        : i === 1
          ? 'Tomorrow'
          : dt.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
    results.push({
      isoDate,
      dateLabel: `${prefix}, ${dayMonth}`,
      times: defaultTimes
    });
  }
  return results;
}

export const SlotBookingDrawer: React.FC<SlotBookingDrawerProps> = ({
  expert,
  rescheduleBooking = null,
  initialTopic,
  initialNotes,
  onClose,
  onBookingConfirmed,
  onViewBookings,
  onProceedToReport
}) => {
  const upcomingDates = useMemo(
    () => buildUpcomingSlotDates(expert?.dateSlots[0]?.times ?? []),
    [expert]
  );

  const [selectedDateIdx, setSelectedDateIdx] = useState<number>(0);
  const [selectedTime, setSelectedTime] = useState<string>('');
  const [consultMode, setConsultMode] = useState<'Audio Call' | 'Video Call'>('Video Call');
  const [promoInput, setPromoInput] = useState<string>('');
  const [appliedPromo, setAppliedPromo] = useState<PromoValidationDTO | null>(null);
  const [promoLoading, setPromoLoading] = useState<boolean>(false);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [showDiscountBreakup, setShowDiscountBreakup] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<ConfirmedBookingInfo | null>(null);

  useEffect(() => {
    if (!expert) return;
    const matchDateIdx = rescheduleBooking
      ? Math.max(
          0,
          upcomingDates.findIndex((d) => d.isoDate === rescheduleBooking.slotDate)
        )
      : 0;
    setSelectedDateIdx(matchDateIdx);
    setSelectedTime(
      rescheduleBooking?.slotTime || upcomingDates[matchDateIdx]?.times[0] || '4:30 PM'
    );
    setConsultMode(rescheduleBooking?.mode === 'AUDIO' ? 'Audio Call' : 'Video Call');
    setPromoInput('');
    setAppliedPromo(null);
    setPromoError(null);
    setShowDiscountBreakup(false);
    setSubmitting(false);
    setSubmitError(null);
    setConfirmedBooking(null);
  }, [expert, rescheduleBooking, upcomingDates]);

  const activeDate = upcomingDates[selectedDateIdx] ?? upcomingDates[0];
  const mrpDiscount = expert ? Math.max(0, expert.mrp - expert.price) : 0;
  const promoDiscount = appliedPromo ? appliedPromo.discountInr : 0;
  const totalDiscount = mrpDiscount + promoDiscount;
  const totalPayable = expert
    ? appliedPromo
      ? appliedPromo.finalFeeInr
      : expert.price
    : 0;

  const bookingSlotSummary = useMemo(() => {
    if (!activeDate) return selectedTime;
    return `${activeDate.dateLabel} • ${selectedTime}`;
  }, [activeDate, selectedTime]);

  if (!expert) return null;

  const handleApplyPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = promoInput.trim().toUpperCase();
    if (!code) {
      setPromoError('Enter a promo code.');
      return;
    }
    setPromoLoading(true);
    setPromoError(null);
    try {
      const res = await validateCounsellingPromo({
        code,
        expertId: expert.id
      });
      setAppliedPromo(res);
    } catch (err) {
      setAppliedPromo(null);
      setPromoError(err instanceof Error ? err.message : 'Invalid promo code.');
    } finally {
      setPromoLoading(false);
    }
  };

  const handleConfirm = async () => {
    if (!activeDate || submitting) return;
    setSubmitting(true);
    setSubmitError(null);
    const mode = consultMode === 'Audio Call' ? 'AUDIO' : 'VIDEO';
    const slotTime = selectedTime || '4:30 PM';

    try {
      const res = rescheduleBooking
        ? await rescheduleCounsellingBooking(rescheduleBooking.bookingId, {
            slotDate: activeDate.isoDate,
            slotTime,
            mode
          })
        : await createCounsellingBooking({
            expertId: expert.id,
            slotDate: activeDate.isoDate,
            slotTime,
            mode,
            ...(initialTopic ? { topic: initialTopic.slice(0, 300) } : {}),
            ...(initialNotes ? { notes: initialNotes.slice(0, 1000) } : {}),
            promoCode: appliedPromo?.code
          });

      const saved = res.booking;
      onBookingConfirmed?.(saved);
      setConfirmedBooking({
        bookingId: saved.bookingId,
        expert,
        dateLabel: activeDate.dateLabel,
        timeSlot: saved.slotTime,
        consultMode,
        totalPaid: saved.finalFeeInr,
        promoCode: saved.promoCodeApplied ?? undefined
      });
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to confirm booking.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-stretch justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`Book consultation with ${expert.name}`}
    >
      <div className="bg-white w-full sm:max-w-md h-[92vh] sm:h-full rounded-t-3xl sm:rounded-none sm:rounded-l-3xl shadow-2xl border-t sm:border-l border-violet-200 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3 bg-white shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-11 h-11 rounded-xl border border-violet-200 flex items-center justify-center font-extrabold text-sm shrink-0 ${
                expert.avatarBg || 'bg-violet-100 text-violet-800'
              }`}
            >
              {getInitials(expert.name)}
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900 leading-tight truncate">
                {rescheduleBooking ? 'Reschedule' : 'Book Consultation'} with {expert.name}
              </h3>
              <p className="text-[11px] text-slate-500 truncate">{expert.title}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking drawer"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {confirmedBooking ? (
            <div className="space-y-5 py-2">
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-5 text-center space-y-2">
                <div className="w-12 h-12 rounded-full bg-emerald-600 text-white flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 block">
                  {rescheduleBooking ? 'Booking Rescheduled' : 'Booking Confirmed'}
                </span>
                <h4 className="text-lg font-extrabold text-slate-900">
                  Your 1-on-1 Session is Scheduled
                </h4>
                <p className="text-xs text-slate-600">
                  Booking ID: <strong className="text-slate-900">{confirmedBooking.bookingId}</strong>
                </p>
              </div>

              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-2.5 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Expert</span>
                  <span className="font-bold text-slate-900">{confirmedBooking.expert.name}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Date &amp; Time</span>
                  <span className="font-bold text-slate-900">
                    {confirmedBooking.dateLabel}, {confirmedBooking.timeSlot}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Consult Mode</span>
                  <span className="font-bold text-violet-700">{confirmedBooking.consultMode}</span>
                </div>
                {confirmedBooking.promoCode && (
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Promo Applied</span>
                    <span className="font-bold text-emerald-700">{confirmedBooking.promoCode}</span>
                  </div>
                )}
                <div className="pt-2 border-t border-slate-200 flex justify-between gap-2 text-sm">
                  <span className="font-bold text-slate-700">Amount Paid</span>
                  <span className="font-extrabold text-slate-900">
                    ₹{confirmedBooking.totalPaid.toLocaleString()}.00
                  </span>
                </div>
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => onProceedToReport(confirmedBooking)}
                  className="w-full py-3 rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Proceed to Post-Session Analytics Report</span>
                </button>
                {onViewBookings && (
                  <button
                    type="button"
                    onClick={() => {
                      onViewBookings();
                      onClose();
                    }}
                    className="w-full py-2.5 rounded-xl bg-violet-50 hover:bg-violet-100 border border-violet-200 text-violet-700 text-xs font-bold cursor-pointer"
                  >
                    View My Bookings
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Select Date & Time Slot */}
              <div className="space-y-2.5">
                <label className="text-xs font-extrabold text-slate-900 block">
                  Select Date &amp; Time Slot
                </label>

                <div className="flex gap-2 overflow-x-auto pb-1">
                  {upcomingDates.map((slotGroup, idx) => {
                    const active = idx === selectedDateIdx;
                    return (
                      <button
                        key={slotGroup.isoDate}
                        type="button"
                        onClick={() => {
                          setSelectedDateIdx(idx);
                          if (!slotGroup.times.includes(selectedTime)) {
                            setSelectedTime(slotGroup.times[0] || '');
                          }
                        }}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                          active
                            ? 'border-violet-600 bg-violet-50 text-violet-800 font-bold'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {slotGroup.dateLabel}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap gap-2">
                  {(activeDate?.times ?? []).map((time) => {
                    const active = time === selectedTime;
                    return (
                      <button
                        key={time}
                        type="button"
                        onClick={() => setSelectedTime(time)}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                          active
                            ? 'border-violet-600 bg-violet-50 text-violet-800 font-bold'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {time}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Choose mode of consult */}
              <div className="space-y-2">
                <label className="text-xs font-extrabold text-slate-900 block">
                  Choose mode of consult
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  {(
                    [
                      { id: 'Audio Call', icon: Phone },
                      { id: 'Video Call', icon: Video }
                    ] as const
                  ).map((mode) => {
                    const Icon = mode.icon;
                    const active = consultMode === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => setConsultMode(mode.id)}
                        className={`p-3 rounded-xl border flex items-center justify-between gap-2 text-xs font-bold cursor-pointer transition-colors ${
                          active
                            ? 'border-emerald-600 bg-emerald-50/70 text-emerald-900'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <Icon
                            className={`w-4 h-4 ${
                              active ? 'text-emerald-700' : 'text-slate-400'
                            }`}
                          />
                          <span>{mode.id}</span>
                        </span>
                        <span
                          className={`w-4 h-4 rounded-full flex items-center justify-center border ${
                            active
                              ? 'bg-emerald-700 border-emerald-700 text-white'
                              : 'border-slate-300 bg-white'
                          }`}
                        >
                          {active && <Check className="w-2.5 h-2.5" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Promo Code (hidden during reschedule) */}
              {!rescheduleBooking && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-extrabold text-slate-900">Promo Code</label>
                    <span className="text-[10px] text-slate-400 font-medium">
                      Try FIRST100 or GENIUS20
                    </span>
                  </div>
                  <form onSubmit={handleApplyPromo} className="flex gap-2">
                    <div className="relative flex-1">
                      <Tag className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={promoInput}
                        onChange={(e) => setPromoInput(e.target.value)}
                        placeholder="Enter coupon code"
                        className="w-full rounded-xl border border-slate-200 pl-8 pr-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-violet-600"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={promoLoading}
                      className="px-4 py-2 rounded-xl border border-violet-200 bg-violet-50 hover:bg-violet-100 text-violet-700 text-xs font-bold cursor-pointer shrink-0 disabled:opacity-60"
                    >
                      {promoLoading ? 'Checking...' : 'Apply'}
                    </button>
                  </form>
                  {promoError && <p className="text-[11px] text-rose-600 font-medium">{promoError}</p>}
                  {appliedPromo && (
                    <div className="flex items-center justify-between text-[11px] text-emerald-700 font-semibold bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5">
                      <span>Applied: {appliedPromo.label}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setAppliedPromo(null);
                          setPromoInput('');
                        }}
                        className="underline cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Bill Summary Card */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 space-y-2.5 text-xs">
                <h4 className="text-sm font-extrabold text-slate-900">Bill Summary</h4>
                <div className="flex items-center justify-between text-slate-600">
                  <span>Consultation Fee</span>
                  <span className="font-semibold text-slate-900">
                    ₹{expert.mrp.toLocaleString()}.00
                  </span>
                </div>

                <div>
                  <button
                    type="button"
                    onClick={() => setShowDiscountBreakup((prev) => !prev)}
                    className="w-full flex items-center justify-between text-slate-600 cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-1">
                      <span>Discount</span>
                      {showDiscountBreakup ? (
                        <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                      )}
                    </span>
                    <span className="font-semibold text-emerald-700">
                      - ₹{totalDiscount.toLocaleString()}.00
                    </span>
                  </button>

                  {showDiscountBreakup && (
                    <div className="mt-1.5 pl-3 border-l-2 border-emerald-200 space-y-1 text-[11px] text-slate-500">
                      <div className="flex justify-between">
                        <span>MRP Discount ({expert.discountPercent}% Off)</span>
                        <span>- ₹{mrpDiscount.toLocaleString()}.00</span>
                      </div>
                      {promoDiscount > 0 && (
                        <div className="flex justify-between text-emerald-700 font-medium">
                          <span>Promo ({appliedPromo?.code})</span>
                          <span>- ₹{promoDiscount.toLocaleString()}.00</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="pt-2.5 border-t border-slate-200 flex items-center justify-between text-sm">
                  <span className="font-extrabold text-slate-900">Total Payable</span>
                  <span className="font-extrabold text-slate-900">
                    ₹{totalPayable.toLocaleString()}.00
                  </span>
                </div>
              </div>

              {submitError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700 font-medium">
                  {submitError}
                </div>
              )}
            </>
          )}
        </div>

        {/* Sticky Footer CTA */}
        {!confirmedBooking && (
          <div className="p-4 border-t border-slate-100 bg-white shrink-0 space-y-1.5">
            <p className="text-[11px] text-slate-500 text-center">
              Slot: <strong className="text-slate-700">{bookingSlotSummary}</strong> &bull;{' '}
              {consultMode}
            </p>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-sm font-bold shadow-xs cursor-pointer transition-colors disabled:opacity-60"
            >
              {submitting
                ? 'Confirming...'
                : rescheduleBooking
                  ? 'Confirm Reschedule'
                  : `Confirm & Book Slot (₹${totalPayable.toLocaleString()})`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
