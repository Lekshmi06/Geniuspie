import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  ApplicationTrackerDTO,
  ConciergeCaseDTO,
  ConciergeStage
} from '@geniuspie/shared';
import {
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  CheckSquare,
  FileCheck2,
  Globe,
  Home,
  Loader2,
  Plane,
  Plus,
  Sparkles,
  Square,
  Ticket,
  X
} from 'lucide-react';
import {
  createConciergeCase,
  fetchConciergeCases,
  getTrackerItems,
  toggleConciergeChecklist,
  updateConciergeStage
} from '../api/unified-os.api';

interface StageMeta {
  id: ConciergeStage;
  label: string;
  shortLabel: string;
  icon: React.ReactNode;
}

const STEPPER_STAGES: StageMeta[] = [
  {
    id: 'OFFER_ACCEPTED',
    label: 'Offer Accepted',
    shortLabel: 'Offer',
    icon: <Award className="w-4 h-4" />
  },
  {
    id: 'DOCUMENT_VERIFICATION',
    label: 'Documents',
    shortLabel: 'Documents',
    icon: <FileCheck2 className="w-4 h-4" />
  },
  {
    id: 'VISA_APPLICATION',
    label: 'Visa',
    shortLabel: 'Visa',
    icon: <Plane className="w-4 h-4" />
  },
  {
    id: 'ACCOMMODATION',
    label: 'Accommodation',
    shortLabel: 'Housing',
    icon: <Home className="w-4 h-4" />
  },
  {
    id: 'TICKETING',
    label: 'Ticketing',
    shortLabel: 'Ticketing',
    icon: <Ticket className="w-4 h-4" />
  }
];

const STAGE_ORDER: ConciergeStage[] = [
  'OFFER_ACCEPTED',
  'DOCUMENT_VERIFICATION',
  'VISA_APPLICATION',
  'ACCOMMODATION',
  'TICKETING',
  'COMPLETED'
];

const COUNTRY_OPTIONS = ['Germany', 'UK', 'Japan', 'Canada', 'USA', 'Australia', 'India', 'Other'];

export const ConciergeView: React.FC = () => {
  const [cases, setCases] = useState<ConciergeCaseDTO[]>([]);
  const [activeCaseId, setActiveCaseId] = useState<string | null>(null);
  const [selectedStageTab, setSelectedStageTab] = useState<ConciergeStage>('OFFER_ACCEPTED');
  const [offeredTrackerItems, setOfferedTrackerItems] = useState<ApplicationTrackerDTO[]>([]);

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [togglingItemId, setTogglingItemId] = useState<string | null>(null);
  const [advancingStage, setAdvancingStage] = useState<boolean>(false);

  // Create New Case Modal state
  const [showCreateModal, setShowCreateModal] = useState<boolean>(false);
  const [trackerItemId, setTrackerItemId] = useState<string>('');
  const [institutionName, setInstitutionName] = useState<string>('');
  const [programTitle, setProgramTitle] = useState<string>('');
  const [country, setCountry] = useState<string>('Germany');
  const [intake, setIntake] = useState<string>('Fall 2026');
  const [creating, setCreating] = useState<boolean>(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [casesRes, trackerRes] = await Promise.all([
        fetchConciergeCases(),
        getTrackerItems().catch(() => ({ count: 0, items: [] as ApplicationTrackerDTO[] }))
      ]);

      setCases(casesRes.cases);
      const offered = trackerRes.items.filter((i) => i.status === 'OFFERED');
      setOfferedTrackerItems(offered);

      if (casesRes.cases.length > 0) {
        const first = casesRes.cases[0]!;
        setActiveCaseId((prev) =>
          prev && casesRes.cases.some((c) => c.caseId === prev) ? prev : first.caseId
        );
        const targetCase =
          casesRes.cases.find((c) => c.caseId === activeCaseId) ?? first;
        setSelectedStageTab(
          targetCase.currentStage === 'COMPLETED' ? 'TICKETING' : targetCase.currentStage
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load post-selection concierge.');
    } finally {
      setLoading(false);
    }
  }, [activeCaseId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeCase = useMemo(
    () => cases.find((c) => c.caseId === activeCaseId) ?? null,
    [cases, activeCaseId]
  );

  const handleSelectCase = (c: ConciergeCaseDTO) => {
    setActiveCaseId(c.caseId);
    setSelectedStageTab(c.currentStage === 'COMPLETED' ? 'TICKETING' : c.currentStage);
  };

  const handleSelectTrackerOffer = (id: string) => {
    setTrackerItemId(id);
    const found = offeredTrackerItems.find((i) => i.id === id);
    if (found) {
      setProgramTitle(found.programId || found.opportunityId || '');
      if (!institutionName) {
        setInstitutionName(
          found.itemType === 'ADMISSION'
            ? 'Admitting University'
            : 'Scholarship Sponsor'
        );
      }
    }
  };

  const handleCreateCase = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCreating(true);
    try {
      const res = await createConciergeCase({
        trackerItemId: trackerItemId || undefined,
        institutionName: institutionName.trim(),
        programTitle: programTitle.trim(),
        country,
        intake: intake.trim() || undefined
      });
      setCases((prev) => [res.case, ...prev]);
      setActiveCaseId(res.case.caseId);
      setSelectedStageTab(res.case.currentStage);
      setShowCreateModal(false);
      setTrackerItemId('');
      setInstitutionName('');
      setProgramTitle('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create onboarding case.');
    } finally {
      setCreating(false);
    }
  };

  const handleToggleItem = async (itemId: string) => {
    if (!activeCase) return;
    setTogglingItemId(itemId);
    try {
      const res = await toggleConciergeChecklist(activeCase.caseId, itemId);
      setCases((prev) =>
        prev.map((c) => (c.caseId === res.case.caseId ? res.case : c))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update checklist item.');
    } finally {
      setTogglingItemId(null);
    }
  };

  const handleAdvanceStage = async () => {
    if (!activeCase) return;
    const currentIdx = STAGE_ORDER.indexOf(activeCase.currentStage);
    if (currentIdx < 0 || currentIdx >= STAGE_ORDER.length - 1) return;
    const nextStage = STAGE_ORDER[currentIdx + 1]!;

    setAdvancingStage(true);
    try {
      const res = await updateConciergeStage(activeCase.caseId, nextStage);
      setCases((prev) =>
        prev.map((c) => (c.caseId === res.case.caseId ? res.case : c))
      );
      if (nextStage !== 'COMPLETED') {
        setSelectedStageTab(nextStage);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to advance stage.');
    } finally {
      setAdvancingStage(false);
    }
  };

  const totalChecklist = activeCase?.checklist.length ?? 0;
  const completedChecklist =
    activeCase?.checklist.filter((i) => i.completed).length ?? 0;
  const completionPct =
    totalChecklist > 0 ? Math.round((completedChecklist / totalChecklist) * 100) : 0;

  const stageItems = useMemo(() => {
    if (!activeCase) return [];
    return activeCase.checklist.filter((i) => i.stage === selectedStageTab);
  }, [activeCase, selectedStageTab]);

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Post-Selection Concierge
          </h2>
          <p className="text-sm text-slate-500">
            Country-specific visa checklists, document attestation, accommodation, and pre-departure ticketing.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-2 shadow-sm cursor-pointer self-start"
        >
          <Plus className="w-4 h-4" />
          <span>Start New Onboarding Case</span>
        </button>
      </div>

      {error && (
        <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 flex flex-col items-center justify-center gap-3 text-slate-500">
          <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
          <p className="text-sm font-medium">Loading your post-selection cases...</p>
        </div>
      ) : cases.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <Plane className="w-6 h-6" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h3 className="text-base font-extrabold text-slate-900">
              No Post-Selection Cases Yet
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Mark an admission or scholarship as <strong>Offered</strong> in your Application Tracker, or start a new onboarding case manually to unlock country-specific visa &amp; arrival checklists.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Start New Onboarding Case</span>
          </button>
        </div>
      ) : (
        <>
          {/* Case Selector Pills */}
          <div className="flex flex-wrap gap-2.5">
            {cases.map((c) => {
              const selected = c.caseId === activeCase?.caseId;
              return (
                <button
                  key={c.caseId}
                  type="button"
                  onClick={() => handleSelectCase(c)}
                  className={`px-4 py-2.5 rounded-2xl border text-left transition-all cursor-pointer ${
                    selected
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-300'
                  }`}
                >
                  <div className="text-xs font-extrabold">{c.institutionName}</div>
                  <div
                    className={`text-[11px] mt-0.5 ${
                      selected ? 'text-indigo-100' : 'text-slate-500'
                    }`}
                  >
                    {c.country} • {c.programTitle}
                  </div>
                </button>
              );
            })}
          </div>

          {activeCase && (
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-6">
              {/* Case Header & Progress */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-100">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[11px] font-bold inline-flex items-center gap-1">
                      <Globe className="w-3 h-3" />
                      {activeCase.country}
                    </span>
                    {activeCase.intake && (
                      <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-semibold">
                        {activeCase.intake}
                      </span>
                    )}
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                        activeCase.currentStage === 'COMPLETED'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      Stage: {activeCase.currentStage.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <h3 className="text-xl font-extrabold text-slate-900">
                    {activeCase.institutionName} — {activeCase.programTitle}
                  </h3>
                </div>

                <div className="min-w-[200px] space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-slate-600">
                      {completedChecklist}/{totalChecklist} items cleared
                    </span>
                    <span className="text-indigo-600 font-bold">{completionPct}%</span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-indigo-600 transition-all duration-300"
                      style={{ width: `${completionPct}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* 5-Stage Horizontal Stepper */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {STEPPER_STAGES.map((st, idx) => {
                  const currentStageIdx = STAGE_ORDER.indexOf(activeCase.currentStage);
                  const isDone = currentStageIdx > idx || activeCase.currentStage === 'COMPLETED';
                  const isCurrent = activeCase.currentStage === st.id;
                  const isViewing = selectedStageTab === st.id;

                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setSelectedStageTab(st.id)}
                      className={`rounded-2xl p-3 border text-left transition-all cursor-pointer ${
                        isViewing
                          ? 'border-indigo-500 bg-indigo-50/70 ring-2 ring-indigo-100'
                          : isDone
                            ? 'border-emerald-200 bg-emerald-50/40'
                            : 'border-slate-200 bg-white hover:border-indigo-200'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span
                          className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                            isDone
                              ? 'bg-emerald-600 text-white'
                              : isCurrent
                                ? 'bg-indigo-600 text-white'
                                : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {isDone ? <Check className="w-4 h-4" /> : st.icon}
                        </span>
                        <span className="text-[10px] font-bold text-slate-400">
                          0{idx + 1}
                        </span>
                      </div>
                      <div className="text-xs font-bold text-slate-900">{st.label}</div>
                    </button>
                  );
                })}
              </div>

              {/* Stage Checklist */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-slate-900">
                    {STEPPER_STAGES.find((s) => s.id === selectedStageTab)?.label} Checklist (
                    {activeCase.country})
                  </h4>

                  {activeCase.currentStage !== 'COMPLETED' && (
                    <button
                      type="button"
                      disabled={advancingStage}
                      onClick={handleAdvanceStage}
                      className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
                    >
                      <span>
                        {advancingStage ? 'Advancing...' : 'Advance to Next Stage'}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {stageItems.length === 0 ? (
                  <div className="rounded-2xl bg-slate-50 border border-slate-200 p-6 text-center text-xs text-slate-500">
                    No checklist items assigned to this stage.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {stageItems.map((item) => {
                      const toggling = togglingItemId === item.itemId;
                      return (
                        <button
                          key={item.itemId}
                          type="button"
                          disabled={toggling}
                          onClick={() => handleToggleItem(item.itemId)}
                          className={`w-full text-left rounded-2xl border p-4 flex items-start gap-3 transition-all cursor-pointer ${
                            item.completed
                              ? 'bg-emerald-50/40 border-emerald-200'
                              : 'bg-slate-50/50 border-slate-200 hover:border-indigo-300'
                          }`}
                        >
                          <div className="mt-0.5 shrink-0">
                            {toggling ? (
                              <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                            ) : item.completed ? (
                              <CheckSquare className="w-4 h-4 text-emerald-600" />
                            ) : (
                              <Square className="w-4 h-4 text-slate-400" />
                            )}
                          </div>
                          <div className="flex-1 space-y-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span
                                className={`text-sm font-bold ${
                                  item.completed
                                    ? 'text-emerald-950 line-through decoration-emerald-400'
                                    : 'text-slate-900'
                                }`}
                              >
                                {item.title}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                  item.required
                                    ? 'bg-indigo-50 text-indigo-700'
                                    : 'bg-slate-100 text-slate-500'
                                }`}
                              >
                                {item.required ? 'Required' : 'Optional'}
                              </span>
                            </div>
                            <p className="text-xs text-slate-600 leading-relaxed">
                              {item.description}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {activeCase.currentStage === 'COMPLETED' && (
                  <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex items-center gap-3 text-emerald-900">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                    <div className="text-xs font-semibold">
                      All post-selection stages completed! You are ready for departure and campus arrival.
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* Create Onboarding Case Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-lg p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-indigo-600" />
                <h3 className="text-lg font-extrabold text-slate-900">
                  Start Post-Selection Onboarding
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateCase} className="space-y-4">
              {offeredTrackerItems.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Import from Accepted / Offered Tracker Item (Optional)
                  </label>
                  <select
                    value={trackerItemId}
                    onChange={(e) => handleSelectTrackerOffer(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium"
                  >
                    <option value="">-- Enter Offer Manually --</option>
                    {offeredTrackerItems.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.itemType}: {item.programId || item.opportunityId}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Institution / Sponsor Name *
                </label>
                <input
                  type="text"
                  required
                  value={institutionName}
                  onChange={(e) => setInstitutionName(e.target.value)}
                  placeholder="e.g. Technical University of Munich (TUM)"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Program / Scholarship Title *
                </label>
                <input
                  type="text"
                  required
                  value={programTitle}
                  onChange={(e) => setProgramTitle(e.target.value)}
                  placeholder="e.g. B.Sc. Computer Science / DAAD Scholar"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Destination Country *
                  </label>
                  <select
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-sm"
                  >
                    {COUNTRY_OPTIONS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Intake Term
                  </label>
                  <input
                    type="text"
                    value={intake}
                    onChange={(e) => setIntake(e.target.value)}
                    placeholder="e.g. Fall 2026"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-60 cursor-pointer"
                >
                  {creating ? 'Creating...' : 'Create Onboarding Case'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
