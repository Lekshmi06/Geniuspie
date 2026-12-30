import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  ApplicationTrackerDTO,
  MilestoneStatus,
  PostSelectionCountrySummaryDTO,
  PostSelectionDocumentStatus,
  PostSelectionPlanDetailDTO,
  PostSelectionPlanSummaryDTO,
  PostSelectionStageKey
} from '@geniuspie/shared';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  FileCheck2,
  Globe,
  Loader2,
  Plane,
  ShieldCheck,
  Wallet
} from 'lucide-react';
import {
  fetchPostSelectionCountries,
  fetchPostSelectionPlanById,
  fetchPostSelectionPlans,
  initPostSelectionPlan,
  updatePostSelectionDocumentStatus,
  updatePostSelectionMilestone
} from '../api/post-selection.api';
import { ApiClientError, getTrackerItems } from '../api/unified-os.api';
import { useAuth } from '../context/AuthContext';

const STAGE_ICONS: Record<PostSelectionStageKey, React.ReactNode> = {
  OFFER_FINANCES: <Wallet className="w-4 h-4" />,
  VISA_COMPLIANCE: <ShieldCheck className="w-4 h-4" />,
  HOUSING_TRAVEL: <Plane className="w-4 h-4" />,
  ARRIVAL_30_DAYS: <Globe className="w-4 h-4" />
};

const UNIVERSITY_PLACEHOLDERS: Record<string, string> = {
  germany: 'e.g., TU Munich / RWTH Aachen',
  uk: 'e.g., Imperial College / UCL',
  usa: 'e.g., CMU / NYU',
  canada: 'e.g., University of Toronto / UBC'
};

interface TrackedOfferOption {
  trackerId: string;
  status: ApplicationTrackerDTO['status'];
  countryKey: string;
  displayCountry: string;
  universityName: string;
  intake?: string;
}

function normalizeTrackedCountry(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const lower = raw.trim().toLowerCase();
  if (lower === 'germany' || lower === 'de') return 'germany';
  if (lower === 'uk' || lower === 'united kingdom' || lower === 'great britain') return 'uk';
  if (lower === 'usa' || lower === 'us' || lower === 'united states' || lower === 'united states of america') {
    return 'usa';
  }
  if (lower === 'canada' || lower === 'ca') return 'canada';
  return null;
}

export const ConciergeView: React.FC = () => {
  const { user } = useAuth();
  const [countries, setCountries] = useState<PostSelectionCountrySummaryDTO[]>([]);
  const [plans, setPlans] = useState<PostSelectionPlanSummaryDTO[]>([]);
  const [trackedOffers, setTrackedOffers] = useState<TrackedOfferOption[]>([]);
  const [activePlan, setActivePlan] = useState<PostSelectionPlanDetailDTO | null>(null);

  const [selectedCountry, setSelectedCountry] = useState<string>('germany');
  const [selectedIntake, setSelectedIntake] = useState<string>('Winter (Oct)');
  const [universityName, setUniversityName] = useState<string>('');

  const [expandedStage, setExpandedStage] = useState<PostSelectionStageKey | null>(
    'OFFER_FINANCES'
  );
  const [loading, setLoading] = useState<boolean>(true);
  const [submittingPlan, setSubmittingPlan] = useState<boolean>(false);
  const [updatingKey, setUpdatingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const activeCountryObj = useMemo(
    () => countries.find((c) => c.country === selectedCountry) ?? countries[0],
    [countries, selectedCountry]
  );

  const autoExpandFirstActiveStage = useCallback((plan: PostSelectionPlanDetailDTO) => {
    const firstIncomplete = plan.stages.find((s) => s.completedCount < s.totalCount);
    setExpandedStage(firstIncomplete ? firstIncomplete.stageKey : plan.stages[0]?.stageKey ?? null);
  }, []);

  const loadInitialData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const countryRes = await fetchPostSelectionCountries();
      setCountries(countryRes.countries);
      const firstCountry = countryRes.countries[0];
      if (firstCountry) {
        setSelectedCountry(firstCountry.country);
        setSelectedIntake(firstCountry.defaultIntakes[0] || 'September');
      }

      if (user?.id) {
        const [plansRes, trackerRes] = await Promise.all([
          fetchPostSelectionPlans(),
          getTrackerItems().catch(() => ({ count: 0, items: [] as ApplicationTrackerDTO[] }))
        ]);

        const statusPriority: Record<string, number> = {
          OFFERED: 0,
          INTERVIEW: 1,
          SUBMITTED: 2,
          DRAFTING: 3
        };
        const supportedKeys = new Set(countryRes.countries.map((c) => c.country));
        const countryDisplayMap = new Map(
          countryRes.countries.map((c) => [c.country, c.displayName])
        );

        const mappedOffers: TrackedOfferOption[] = [];
        for (const item of trackerRes.items) {
          if (!(item.status in statusPriority)) continue;
          const snap = (item.programSnapshot || item.opportunitySnapshot || {}) as Record<
            string,
            unknown
          >;
          const countryKey = normalizeTrackedCountry(snap.country);
          if (!countryKey || !supportedKeys.has(countryKey)) continue;

          const uniName = String(
            snap.universityName || snap.provider || snap.title || item.programId || item.opportunityId || ''
          ).trim();
          if (!uniName) continue;

          const intakeMonths = Array.isArray(snap.intakeMonths) ? snap.intakeMonths : [];
          const firstIntake =
            typeof intakeMonths[0] === 'string' && intakeMonths[0].trim()
              ? intakeMonths[0].trim()
              : undefined;

          mappedOffers.push({
            trackerId: item.id,
            status: item.status,
            countryKey,
            displayCountry: countryDisplayMap.get(countryKey) || countryKey,
            universityName: uniName,
            intake: firstIntake
          });
        }
        mappedOffers.sort(
          (a, b) => (statusPriority[a.status] ?? 9) - (statusPriority[b.status] ?? 9)
        );
        setTrackedOffers(mappedOffers);

        setPlans(plansRes.plans);
        if (plansRes.plans.length > 0 && plansRes.plans[0]) {
          const detail = await fetchPostSelectionPlanById(plansRes.plans[0].planId);
          setActivePlan(detail.plan);
          setSelectedCountry(detail.plan.country);
          setSelectedIntake(detail.plan.intake);
          setUniversityName(detail.plan.universityName || '');
          autoExpandFirstActiveStage(detail.plan);
        }
      } else {
        setPlans([]);
        setTrackedOffers([]);
        setActivePlan(null);
      }
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Failed to load Post-Selection Hub.'
      );
    } finally {
      setLoading(false);
    }
  }, [user?.id, autoExpandFirstActiveStage]);

  useEffect(() => {
    void loadInitialData();
  }, [loadInitialData]);

  const handleCountryChange = (nextCountry: string) => {
    setSelectedCountry(nextCountry);
    const found = countries.find((c) => c.country === nextCountry);
    if (found && found.defaultIntakes.length > 0) {
      setSelectedIntake(found.defaultIntakes[0]!);
    }
  };

  const handleInitPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id) {
      setError('Please sign in to create and save your Post-Selection roadmap.');
      return;
    }
    setSubmittingPlan(true);
    setError(null);
    try {
      const res = await initPostSelectionPlan({
        country: selectedCountry,
        intake: selectedIntake,
        ...(universityName.trim() ? { universityName: universityName.trim() } : {})
      });
      setActivePlan(res.plan);
      autoExpandFirstActiveStage(res.plan);
      const plansRes = await fetchPostSelectionPlans();
      setPlans(plansRes.plans);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to initialize post-selection plan.'
      );
    } finally {
      setSubmittingPlan(false);
    }
  };

  const handleSelectTrackedOffer = async (offer: TrackedOfferOption) => {
    const countryObj = countries.find((c) => c.country === offer.countryKey);
    const matchingIntake =
      (offer.intake &&
        countryObj?.defaultIntakes.find((i) =>
          i.toLowerCase().includes(offer.intake!.toLowerCase())
        )) ||
      countryObj?.defaultIntakes[0] ||
      'September';

    setSelectedCountry(offer.countryKey);
    setSelectedIntake(matchingIntake);
    setUniversityName(offer.universityName);

    if (!user?.id) return;
    setSubmittingPlan(true);
    setError(null);
    try {
      const res = await initPostSelectionPlan({
        country: offer.countryKey,
        intake: matchingIntake,
        universityName: offer.universityName
      });
      setActivePlan(res.plan);
      autoExpandFirstActiveStage(res.plan);
      const plansRes = await fetchPostSelectionPlans();
      setPlans(plansRes.plans);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to load post-selection plan for selected offer.'
      );
    } finally {
      setSubmittingPlan(false);
    }
  };

  const handleSelectExistingPlan = async (planId: string) => {
    setError(null);
    try {
      const res = await fetchPostSelectionPlanById(planId);
      setActivePlan(res.plan);
      setSelectedCountry(res.plan.country);
      setSelectedIntake(res.plan.intake);
      setUniversityName(res.plan.universityName || '');
      autoExpandFirstActiveStage(res.plan);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load plan.');
    }
  };

  const handleUpdateMilestone = async (
    milestoneId: string,
    status: MilestoneStatus,
    targetDate?: string | null,
    notes?: string
  ) => {
    if (!activePlan) return;
    setUpdatingKey(milestoneId);
    setError(null);
    try {
      const res = await updatePostSelectionMilestone(activePlan.planId, milestoneId, {
        status,
        ...(targetDate !== undefined ? { targetDate } : {}),
        ...(notes !== undefined ? { notes } : {})
      });
      setActivePlan(res.plan);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to update milestone.');
    } finally {
      setUpdatingKey(null);
    }
  };

  const handleUpdateDocument = async (
    docId: string,
    status: PostSelectionDocumentStatus
  ) => {
    if (!activePlan) return;
    setUpdatingKey(docId);
    setError(null);
    try {
      const res = await updatePostSelectionDocumentStatus(activePlan.planId, docId, { status });
      setActivePlan(res.plan);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to update document status.');
    } finally {
      setUpdatingKey(null);
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto bg-white rounded-3xl border border-slate-200 p-12 flex flex-col items-center justify-center gap-3 text-slate-500">
        <Loader2 className="w-6 h-6 animate-spin text-violet-700" />
        <p className="text-sm font-medium">Loading Post-Selection Hub...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      {/* Sticky Context Bar */}
      <div className="sticky top-2 z-20 bg-white/95 backdrop-blur-sm rounded-3xl border border-violet-200/80 p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-violet-700">
              Post-Selection Hub
            </span>
            <h1 className="text-lg sm:text-xl font-extrabold text-indigo-950">
              4-Stage Offer-to-Arrival Roadmap
            </h1>
          </div>

          {plans.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {plans.map((p) => {
                const isCurrent = activePlan?.planId === p.planId;
                return (
                  <button
                    key={p.planId}
                    type="button"
                    onClick={() => void handleSelectExistingPlan(p.planId)}
                    className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                      isCurrent
                        ? 'bg-violet-700 text-white'
                        : 'bg-violet-50 text-violet-800 hover:bg-violet-100'
                    }`}
                  >
                    {p.displayName} &bull; {p.intake}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Tracker Offers / Applications Quick-Pick */}
        <div className="pt-1 border-t border-slate-100">
          {trackedOffers.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold text-slate-500">
                Select from Your Offers / Applications:
              </span>
              {trackedOffers.map((offer) => (
                <button
                  key={offer.trackerId}
                  type="button"
                  onClick={() => void handleSelectTrackedOffer(offer)}
                  className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 text-emerald-900 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <span className="font-bold">{offer.universityName}</span>
                  <span className="text-[10px] px-1.5 py-0.2 rounded bg-white text-emerald-700 font-bold">
                    {offer.status === 'OFFERED'
                      ? 'Offer'
                      : offer.status === 'SUBMITTED'
                        ? 'Submitted'
                        : offer.status === 'INTERVIEW'
                          ? 'Interview'
                          : 'Drafting'}
                  </span>
                  <span className="text-[11px] text-emerald-700">({offer.displayCountry})</span>
                </button>
              ))}
            </div>
          ) : (
            <p className="text-[11px] text-slate-500">
              No offers in your Tracker yet—select a country manually or add offers in Application Tracker.
            </p>
          )}
        </div>

        <form
          onSubmit={handleInitPlan}
          className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end"
        >
          <div>
            <label className="text-[11px] font-bold text-slate-600 block mb-1">
              Destination Country
            </label>
            <select
              value={selectedCountry}
              onChange={(e) => handleCountryChange(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs sm:text-sm font-semibold text-slate-800"
            >
              {countries.map((c) => (
                <option key={c.country} value={c.country}>
                  {c.displayName} ({c.currency})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-600 block mb-1">Intake</label>
            <select
              value={selectedIntake}
              onChange={(e) => setSelectedIntake(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs sm:text-sm font-semibold text-slate-800"
            >
              {(activeCountryObj?.defaultIntakes ?? ['September', 'January']).map((intake) => (
                <option key={intake} value={intake}>
                  {intake}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-600 block mb-1">
              University (Optional)
            </label>
            <input
              type="text"
              value={universityName}
              onChange={(e) => setUniversityName(e.target.value)}
              placeholder={
                UNIVERSITY_PLACEHOLDERS[selectedCountry] || 'e.g., Target University Name'
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs sm:text-sm text-slate-800"
            />
          </div>

          <button
            type="submit"
            disabled={submittingPlan}
            className="w-full py-2.5 px-4 rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-60"
          >
            {submittingPlan ? 'Loading Plan...' : activePlan ? 'Switch / Save Context' : 'Start Roadmap'}
          </button>
        </form>
      </div>

      {error && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      {!activePlan ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-3">
          <Globe className="w-9 h-9 text-violet-600 mx-auto" />
          <h2 className="text-base font-extrabold text-indigo-950">
            Choose Your Country &amp; Intake Above
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
            Select your destination country (Germany, UK, USA, or Canada) and intake to generate your step-by-step Offer, Visa, Housing, and Arrival checklist.
          </p>
        </div>
      ) : (
        <>
          {/* Progress Overview Card */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 bg-white rounded-3xl border border-violet-200/80 p-5 sm:p-6 shadow-xs space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-violet-700">
                    {activePlan.displayName} &bull; {activePlan.intake}
                  </span>
                  <h2 className="text-lg font-extrabold text-indigo-950">
                    {activePlan.progress.completedCount} of {activePlan.progress.totalCount}{' '}
                    Milestones Done
                  </h2>
                </div>
                <span className="text-2xl font-extrabold text-violet-700">
                  {activePlan.progress.completionPercent}%
                </span>
              </div>

              <div className="h-3 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-violet-700 transition-all duration-300"
                  style={{ width: `${activePlan.progress.completionPercent}%` }}
                />
              </div>

              {activePlan.universityName && (
                <p className="text-xs text-slate-500">
                  Target University:{' '}
                  <strong className="text-slate-800">{activePlan.universityName}</strong>
                </p>
              )}
            </div>

            {/* Next Urgent Action Card */}
            <div className="bg-violet-50/70 rounded-3xl border border-violet-200 p-5 shadow-xs flex flex-col justify-between space-y-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-violet-700">
                Next Urgent Action
              </span>
              {activePlan.progress.nextUrgentMilestone ? (
                <>
                  <h3 className="text-sm font-extrabold text-indigo-950 leading-snug">
                    {activePlan.progress.nextUrgentMilestone.title}
                  </h3>
                  <div className="flex items-center justify-between text-xs text-slate-600 pt-1">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-violet-700" />
                      {activePlan.progress.nextUrgentMilestone.targetDate || 'Set target date'}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedStage(activePlan.progress.nextUrgentMilestone!.stageKey)
                      }
                      className="font-bold text-violet-700 hover:underline cursor-pointer"
                    >
                      Jump to stage
                    </button>
                  </div>
                </>
              ) : (
                <div className="flex items-center gap-2 text-emerald-700 font-bold text-sm">
                  <CheckCircle2 className="w-5 h-5" />
                  <span>All milestones completed!</span>
                </div>
              )}
            </div>
          </div>

          {/* 4-Stage Chronological Accordion Stepper */}
          <div className="space-y-4">
            {activePlan.stages.map((stage) => {
              const isOpen = expandedStage === stage.stageKey;
              const isStageComplete =
                stage.totalCount > 0 && stage.completedCount === stage.totalCount;

              return (
                <div
                  key={stage.stageKey}
                  className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedStage(isOpen ? null : stage.stageKey)}
                    className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          isStageComplete
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-violet-100 text-violet-700'
                        }`}
                      >
                        {STAGE_ICONS[stage.stageKey]}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                            Stage {stage.order} &bull; {stage.timelineWindow}
                          </span>
                        </div>
                        <h3 className="text-base font-extrabold text-indigo-950 truncate">
                          {stage.title}
                        </h3>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                          isStageComplete
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-violet-50 text-violet-700'
                        }`}
                      >
                        {stage.completedCount}/{stage.totalCount}
                      </span>
                      {isOpen ? (
                        <ChevronUp className="w-4 h-4 text-slate-400" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400" />
                      )}
                    </div>
                  </button>

                  {isOpen && (
                    <div className="px-5 pb-5 pt-2 border-t border-slate-100 space-y-4">
                      {stage.milestones.map((ms) => {
                        const busy = updatingKey === ms.milestoneId;
                        return (
                          <div
                            key={ms.milestoneId}
                            className={`rounded-2xl border p-4 sm:p-5 space-y-4 ${
                              ms.status === 'COMPLETED'
                                ? 'bg-emerald-50/40 border-emerald-200'
                                : 'bg-slate-50/60 border-slate-200'
                            }`}
                          >
                            {/* Milestone Header + Cost/Time Badges */}
                            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                              <div className="space-y-1.5">
                                <h4 className="text-sm sm:text-base font-extrabold text-indigo-950">
                                  {ms.title}
                                </h4>
                                <p className="text-xs text-slate-600 leading-relaxed">
                                  {ms.description}
                                </p>
                                <div className="flex flex-wrap gap-2 pt-1">
                                  <span className="px-2.5 py-0.5 rounded-full bg-white border border-slate-200 text-[11px] font-semibold text-slate-700 inline-flex items-center gap-1">
                                    <Wallet className="w-3 h-3 text-violet-700" />
                                    {ms.estimatedCostLabel}
                                  </span>
                                  <span className="px-2.5 py-0.5 rounded-full bg-white border border-slate-200 text-[11px] font-semibold text-slate-700 inline-flex items-center gap-1">
                                    <Clock className="w-3 h-3 text-violet-700" />
                                    {ms.processingTimeLabel}
                                  </span>
                                </div>
                              </div>

                              {/* Status Pills */}
                              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                {(
                                  [
                                    { id: 'PENDING', label: 'Pending' },
                                    { id: 'IN_PROGRESS', label: 'In Progress' },
                                    { id: 'COMPLETED', label: 'Completed' }
                                  ] as const
                                ).map((opt) => (
                                  <button
                                    key={opt.id}
                                    type="button"
                                    disabled={busy}
                                    onClick={() => void handleUpdateMilestone(ms.milestoneId, opt.id)}
                                    className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors min-h-[36px] ${
                                      ms.status === opt.id
                                        ? opt.id === 'COMPLETED'
                                          ? 'bg-emerald-600 text-white'
                                          : 'bg-violet-700 text-white'
                                        : 'bg-white border border-slate-200 text-slate-600 hover:bg-violet-50'
                                    }`}
                                  >
                                    {opt.label}
                                  </button>
                                ))}
                              </div>
                            </div>

                            {/* Dependency Alert */}
                            {ms.isBlocked && ms.blockedByTitles.length > 0 && (
                              <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2 text-xs text-amber-900 flex items-start gap-2">
                                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                                <span>
                                  <strong>Blocked until:</strong> {ms.blockedByTitles.join(', ')}
                                </span>
                              </div>
                            )}

                            {/* Target Date */}
                            <div className="flex flex-wrap items-center gap-3 text-xs">
                              <label className="font-semibold text-slate-600 inline-flex items-center gap-1.5">
                                <Calendar className="w-3.5 h-3.5 text-violet-700" />
                                <span>Target Date:</span>
                              </label>
                              <input
                                type="date"
                                value={ms.targetDate || ''}
                                onChange={(e) =>
                                  void handleUpdateMilestone(
                                    ms.milestoneId,
                                    ms.status,
                                    e.target.value || null
                                  )
                                }
                                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                              />
                            </div>

                            {/* Document Checklist */}
                            {ms.documents.length > 0 && (
                              <div className="space-y-2 pt-2 border-t border-slate-200/70">
                                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                                  <FileCheck2 className="w-3.5 h-3.5 text-violet-700" />
                                  <span>Document Checklist</span>
                                </div>
                                <div className="space-y-2">
                                  {ms.documents.map((doc) => (
                                    <div
                                      key={doc.docId}
                                      className="rounded-xl bg-white border border-slate-200 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                                    >
                                      <div className="min-w-0">
                                        <p className="text-xs font-bold text-indigo-950">
                                          {doc.label}
                                        </p>
                                        <p className="text-[11px] text-slate-500">
                                          {doc.formattingTip}
                                        </p>
                                      </div>
                                      <div className="flex items-center gap-1 shrink-0">
                                        {(['PENDING', 'UPLOADED', 'VERIFIED'] as const).map((st) => (
                                          <button
                                            key={st}
                                            type="button"
                                            disabled={updatingKey === doc.docId}
                                            onClick={() => void handleUpdateDocument(doc.docId, st)}
                                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer min-h-[32px] ${
                                              doc.status === st
                                                ? st === 'VERIFIED'
                                                  ? 'bg-emerald-600 text-white'
                                                  : st === 'UPLOADED'
                                                    ? 'bg-violet-700 text-white'
                                                    : 'bg-slate-700 text-white'
                                                : 'bg-slate-100 text-slate-600 hover:bg-violet-50'
                                            }`}
                                          >
                                            {st === 'PENDING'
                                              ? 'Pending'
                                              : st === 'UPLOADED'
                                                ? 'Uploaded'
                                                : 'Verified'}
                                          </button>
                                        ))}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Official Links */}
                            {ms.officialLinks.length > 0 && (
                              <div className="flex flex-wrap gap-2 pt-1">
                                {ms.officialLinks.map((link) => (
                                  <a
                                    key={link.url}
                                    href={link.url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="px-3 py-1.5 rounded-lg bg-white border border-violet-200 hover:bg-violet-50 text-violet-700 text-xs font-bold inline-flex items-center gap-1.5"
                                  >
                                    <span>{link.label}</span>
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};
