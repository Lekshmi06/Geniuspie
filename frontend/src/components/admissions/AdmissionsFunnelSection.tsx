import React, { useEffect, useMemo, useState } from 'react';
import type { UniversityProgramDTO } from '@geniuspie/shared';
import {
  BookmarkPlus,
  Check,
  CheckSquare,
  Globe,
  Landmark,
  MapPin,
  Scale,
  Square
} from 'lucide-react';
import { addToTracker, fetchAdmissionsPrograms, getMyProfile } from '../../api/unified-os.api';
import {
  DomesticSubScope,
  FunnelProgramRecord,
  FunnelScope,
  FunnelTier,
  mapLiveProgramToFunnelRecord
} from '../../utils/admissionsMappers';

interface AdmissionsFunnelSectionProps {
  onSelectProgram?: (program: UniversityProgramDTO) => void;
}

export const AdmissionsFunnelSection: React.FC<AdmissionsFunnelSectionProps> = ({
  onSelectProgram
}) => {
  const [livePrograms, setLivePrograms] = useState<FunnelProgramRecord[]>([]);
  const [studentAcademicPct, setStudentAcademicPct] = useState<number | undefined>(undefined);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Step 1: Destination + Dealbreakers
  const [scope, setScope] = useState<FunnelScope>('DOMESTIC');
  const [domesticSub, setDomesticSub] = useState<DomesticSubScope>('KERALA');
  const [degreeFilter, setDegreeFilter] = useState<string>('ALL');
  const [maxBudgetLakhs, setMaxBudgetLakhs] = useState<number>(100);
  const [examStatusFilter, setExamStatusFilter] = useState<'ANY' | 'EXAM_READY' | 'NO_EXAM'>('ANY');

  // Step 2: Tier Filter
  const [tierFilter, setTierFilter] = useState<'ALL' | FunnelTier>('ALL');

  // Step 3: Side-by-Side Comparison (up to 4)
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});
  const [trackerError, setTrackerError] = useState<string | null>(null);

  useEffect(() => {
    getMyProfile()
      .then((res) => {
        if (typeof res.profile?.academicPercentage === 'number') {
          setStudentAcademicPct(res.profile.academicPercentage);
        }
      })
      .catch(() => {});
  }, []);

  const loadFunnelPrograms = React.useCallback(
    async (liveSearch = false) => {
      setLoading(true);
      setLoadError(null);
      try {
        const res = await fetchAdmissionsPrograms({
          q: scope === 'DOMESTIC' && domesticSub === 'KERALA' ? 'Kerala' : undefined,
          country: scope === 'DOMESTIC' ? 'India' : undefined,
          degreeLevel:
            degreeFilter !== 'ALL'
              ? degreeFilter === 'MBA'
                ? 'PG'
                : degreeFilter
              : undefined,
          limit: 25,
          live: liveSearch
        });
        setLivePrograms(
          res.programs.map((p) => mapLiveProgramToFunnelRecord(p, studentAcademicPct))
        );
      } catch (err) {
        setLoadError(
          err instanceof Error ? err.message : 'Failed to load live programs for funnel.'
        );
      } finally {
        setLoading(false);
      }
    },
    [scope, domesticSub, degreeFilter, studentAcademicPct]
  );

  useEffect(() => {
    loadFunnelPrograms(false);
  }, [scope, domesticSub, degreeFilter, studentAcademicPct]);

  const allRecords = useMemo(() => {
    const seen = new Set<string>();
    const combined: FunnelProgramRecord[] = [];
    for (const item of livePrograms) {
      const key = item.programCode.toUpperCase();
      if (!seen.has(key)) {
        seen.add(key);
        combined.push(item);
      }
    }
    return combined;
  }, [livePrograms]);

  const activeDestinationGroup = scope === 'ABROAD' ? 'ABROAD' : domesticSub;

  const step1Filtered = useMemo(() => {
    return allRecords.filter((rec) => {
      if (rec.destinationGroup !== activeDestinationGroup) return false;
      if (degreeFilter !== 'ALL' && rec.degreeLevel !== degreeFilter) return false;
      if (rec.annualBudgetInrLakhs > maxBudgetLakhs) return false;
      if (examStatusFilter === 'NO_EXAM' && rec.examRequired) return false;
      return true;
    });
  }, [allRecords, activeDestinationGroup, degreeFilter, maxBudgetLakhs, examStatusFilter]);

  const step2Visible = useMemo(() => {
    if (tierFilter === 'ALL') return step1Filtered;
    return step1Filtered.filter((r) => r.tier === tierFilter);
  }, [step1Filtered, tierFilter]);

  const comparedPrograms = useMemo(
    () => allRecords.filter((r) => compareIds.includes(r.id)).slice(0, 4),
    [allRecords, compareIds]
  );

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 4) return prev;
      return [...prev, id];
    });
  };

  const handleMoveToTracker = async (rec: FunnelProgramRecord) => {
    setTrackerError(null);
    try {
      await addToTracker({
        itemType: 'ADMISSION',
        programId: rec.programCode,
        programData: rec.rawProgram ?? {
          id: rec.id,
          schemaVersion: 1,
          source: 'DEMO_FUNNEL',
          lastVerifiedAt: new Date().toISOString(),
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          status: 'ACTIVE',
          programCode: rec.programCode,
          universityName: rec.universityName,
          programName: rec.programName,
          country: rec.country,
          degreeLevel: rec.degreeLevel === 'MBA' ? 'PG' : rec.degreeLevel,
          nriQuotaAvailable: false,
          intakeMonths: ['September'],
          tuitionFee: {
            amount: Math.round(rec.annualBudgetInrLakhs * 100000),
            currency: 'INR',
            period: 'per_year'
          },
          eligibilityCriteria: [],
          examRequirements: [],
          documentRequirements: []
        }
      });
      setSavedIds((prev) => ({ ...prev, [rec.programCode]: true }));
    } catch (err) {
      setTrackerError(err instanceof Error ? err.message : 'Failed to move to tracker.');
    }
  };

  const tierBadgeClass = (tier: FunnelTier) =>
    tier === 'Safe'
      ? 'bg-emerald-100 text-emerald-800'
      : tier === 'Target'
        ? 'bg-violet-100 text-violet-800'
        : 'bg-amber-100 text-amber-800';

  return (
    <div className="bg-white rounded-3xl border border-violet-200/80 p-5 sm:p-6 shadow-xs space-y-6">
      {/* Top Header + Domestic vs Abroad Split */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-violet-700">
            3-Step Decision Funnel
          </span>
          <h3 className="text-lg sm:text-xl font-extrabold text-indigo-950">
            Domestic vs. Abroad Narrow-Down Funnel
          </h3>
          <p className="text-xs text-slate-500">
            Filter dealbreakers → bucket into Safe / Target / Ambitious → compare up to 4 programs side-by-side.
          </p>
        </div>

        {/* Primary Destination Split */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setScope('DOMESTIC');
              setTierFilter('ALL');
            }}
            className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              scope === 'DOMESTIC'
                ? 'bg-violet-700 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-violet-50'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>Domestic (India)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setScope('ABROAD');
              setTierFilter('ALL');
            }}
            className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              scope === 'ABROAD'
                ? 'bg-violet-700 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-violet-50'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Abroad (Global)</span>
          </button>
        </div>
      </div>

      {/* Domestic Sub-Toggle (Kerala vs Outside Kerala) */}
      {scope === 'DOMESTIC' && (
        <div className="flex flex-wrap items-center justify-between gap-3 bg-violet-50/70 border border-violet-100 rounded-2xl p-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setDomesticSub('KERALA')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                domesticSub === 'KERALA'
                  ? 'bg-indigo-950 text-white'
                  : 'bg-white text-indigo-950 border border-violet-200'
              }`}
            >
              Kerala (KTU / MG / Calicut / CUSAT)
            </button>
            <button
              type="button"
              onClick={() => setDomesticSub('OUTSIDE_KERALA')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                domesticSub === 'OUTSIDE_KERALA'
                  ? 'bg-indigo-950 text-white'
                  : 'bg-white text-indigo-950 border border-violet-200'
              }`}
            >
              Outside Kerala (NIRF / JEE / CUET / CAT)
            </button>
          </div>
          <span className="text-[11px] font-semibold text-violet-800">
            {domesticSub === 'KERALA'
              ? 'Showing KEAM, Merit vs. Management & Campus Placement Cell insights'
              : 'Showing NIRF Ranking, National Entrance, Hostel Cost & City Hub'}
          </span>
        </div>
      )}

      {/* STEP 1: Filter Dealbreakers */}
      <div className="space-y-2.5">
        <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Step 1 — Filter Dealbreakers
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="text-[11px] font-bold text-slate-500 block mb-1">Degree Level</label>
            <select
              value={degreeFilter}
              onChange={(e) => setDegreeFilter(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-indigo-950"
            >
              <option value="ALL">All Degrees</option>
              <option value="UG">UG / Bachelors</option>
              <option value="PG">PG / Masters</option>
              <option value="MBA">MBA</option>
              <option value="PHD">PhD</option>
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-500 block mb-1">
              Max Annual Budget
            </label>
            <select
              value={maxBudgetLakhs}
              onChange={(e) => setMaxBudgetLakhs(Number(e.target.value))}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-indigo-950"
            >
              <option value={100}>Any Budget</option>
              <option value={2}>Under INR 2 Lakhs / yr</option>
              <option value={12}>Under INR 12 Lakhs / yr</option>
              <option value={30}>Under INR 30 Lakhs / yr</option>
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-500 block mb-1">
              Exam / Test Status
            </label>
            <select
              value={examStatusFilter}
              onChange={(e) =>
                setExamStatusFilter(e.target.value as 'ANY' | 'EXAM_READY' | 'NO_EXAM')
              }
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-indigo-950"
            >
              <option value="ANY">All Entrance Modes</option>
              <option value="EXAM_READY">Entrance / IELTS Ready</option>
              <option value="NO_EXAM">Direct Merit / No Exam</option>
            </select>
          </div>
        </div>
      </div>

      {/* STEP 2: Tier Bucketing */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Step 2 — Tier Bucketing ({step2Visible.length} matching)
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(['ALL', 'Safe', 'Target', 'Ambitious'] as const).map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => setTierFilter(tier)}
                className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer ${
                  tierFilter === tier
                    ? 'bg-violet-700 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-violet-50'
                }`}
              >
                {tier === 'ALL' ? 'All Tiers' : tier}
              </button>
            ))}
          </div>
        </div>

        {loadError && (
          <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center justify-between gap-2">
            <span>{loadError}</span>
            <button
              type="button"
              onClick={() => loadFunnelPrograms(false)}
              className="px-2.5 py-1 rounded-lg bg-white border border-rose-200 font-bold cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {trackerError && (
          <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
            {trackerError}
          </div>
        )}

        {loading ? (
          <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-500">
            Loading live programs for your funnel criteria...
          </div>
        ) : step2Visible.length === 0 ? (
          <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 text-center space-y-2.5">
            <p className="text-xs text-slate-600 font-medium">
              No live programs in the catalog match the selected dealbreakers yet.
            </p>
            <button
              type="button"
              onClick={() => loadFunnelPrograms(true)}
              className="px-4 py-2 rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-xs font-bold cursor-pointer"
            >
              Search Live with AI
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {step2Visible.map((rec) => {
              const isCompared = compareIds.includes(rec.id);
              const isSaved = Boolean(savedIds[rec.programCode]);
              return (
                <div
                  key={rec.id}
                  className={`rounded-2xl border p-4 flex flex-col justify-between space-y-3 transition-colors ${
                    isCompared ? 'border-violet-400 bg-violet-50/30' : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        title={rec.tierNote}
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${tierBadgeClass(
                          rec.tier
                        )}`}
                      >
                        {rec.tier}
                      </span>
                      <span className="text-[11px] font-bold text-slate-500">
                        {rec.overallRank}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-400">{rec.tierNote}</p>

                    <div>
                      <h4
                        onClick={() => rec.rawProgram && onSelectProgram?.(rec.rawProgram)}
                        className={`text-sm font-extrabold text-indigo-950 leading-snug ${
                          rec.rawProgram ? 'hover:text-violet-700 cursor-pointer' : ''
                        }`}
                      >
                        {rec.programName}
                      </h4>
                      <p className="text-xs font-semibold text-violet-700">{rec.universityName}</p>
                      <p className="text-[11px] text-slate-500">{rec.cityOrState}</p>
                    </div>

                    <div className="rounded-xl bg-slate-50 border border-slate-100 p-2.5 space-y-1 text-[11px]">
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500">Course Rank:</span>
                        <span className="font-bold text-indigo-950 text-right">{rec.courseRank}</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500">Total Cost:</span>
                        <span className="font-bold text-indigo-950 text-right">
                          {rec.totalCostDisplay}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500">Outcome:</span>
                        <span className="font-semibold text-slate-700 text-right">
                          {rec.pswOrPlacement}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500">Intake:</span>
                        <span className="font-semibold text-slate-700 text-right">
                          {rec.intakeAndDeadline}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => toggleCompare(rec.id)}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-violet-700 hover:text-violet-900 cursor-pointer"
                    >
                      {isCompared ? (
                        <CheckSquare className="w-4 h-4" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-400" />
                      )}
                      <span>{isCompared ? 'In Compare' : 'Compare'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleMoveToTracker(rec)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                        isSaved
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-violet-700 hover:bg-violet-800 text-white'
                      }`}
                    >
                      {isSaved ? <Check className="w-3.5 h-3.5" /> : <BookmarkPlus className="w-3.5 h-3.5" />}
                      <span>{isSaved ? 'In Tracker' : 'Move to Tracker'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* STEP 3: Side-by-Side Comparison (up to 4) */}
      <div className="space-y-3 pt-4 border-t border-slate-100">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
            <Scale className="w-4 h-4 text-violet-700" />
            <span>Step 3 — Side-by-Side Comparison ({comparedPrograms.length}/4 selected)</span>
          </div>
          {comparedPrograms.length > 0 && (
            <button
              type="button"
              onClick={() => setCompareIds([])}
              className="text-xs font-bold text-slate-500 hover:text-rose-600 cursor-pointer"
            >
              Clear Comparison
            </button>
          )}
        </div>

        {comparedPrograms.length === 0 ? (
          <div className="p-5 rounded-2xl bg-violet-50/50 border border-violet-100 text-xs text-slate-600">
            Tick <strong>Compare</strong> on up to 4 programs above to compare Overall Rank, Course Rank, Total Cost, Scholarship Odds, PSW / Placement Outcome, and Deadlines side by side.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-violet-200">
            <table className="w-full text-left text-xs border-collapse min-w-[640px]">
              <thead>
                <tr className="bg-violet-50/80 border-b border-violet-100">
                  <th className="p-3.5 font-extrabold text-indigo-950 w-40">Criteria</th>
                  {comparedPrograms.map((p) => (
                    <th key={p.id} className="p-3.5 font-extrabold text-indigo-950">
                      <div>{p.universityName}</div>
                      <div className="text-[11px] font-semibold text-violet-700">
                        {p.programName}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {[
                  { label: 'Tier', render: (p: FunnelProgramRecord) => p.tier },
                  { label: 'Overall Rank', render: (p: FunnelProgramRecord) => p.overallRank },
                  { label: 'Course Rank', render: (p: FunnelProgramRecord) => p.courseRank },
                  { label: 'Total Cost', render: (p: FunnelProgramRecord) => p.totalCostDisplay },
                  {
                    label: 'Scholarship Odds',
                    render: (p: FunnelProgramRecord) => `${p.scholarshipOdds} (${p.scholarshipNote})`
                  },
                  {
                    label: 'PSW / Placement',
                    render: (p: FunnelProgramRecord) => p.pswOrPlacement
                  },
                  {
                    label: 'Intake & Deadline',
                    render: (p: FunnelProgramRecord) => p.intakeAndDeadline
                  }
                ].map((row) => (
                  <tr key={row.label}>
                    <td className="p-3.5 font-bold text-slate-500 bg-slate-50/60">{row.label}</td>
                    {comparedPrograms.map((p) => (
                      <td key={`${row.label}-${p.id}`} className="p-3.5 font-semibold text-indigo-950">
                        {row.render(p)}
                      </td>
                    ))}
                  </tr>
                ))}
                <tr>
                  <td className="p-3.5 font-bold text-slate-500 bg-slate-50/60">Action</td>
                  {comparedPrograms.map((p) => (
                    <td key={`act-${p.id}`} className="p-3.5">
                      <button
                        type="button"
                        onClick={() => handleMoveToTracker(p)}
                        className="px-3 py-1.5 rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Landmark className="w-3.5 h-3.5" />
                        <span>{savedIds[p.programCode] ? 'In Tracker' : 'Move to Tracker'}</span>
                      </button>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
