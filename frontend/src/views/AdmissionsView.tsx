import React, { useEffect, useState, useCallback, useRef } from 'react';
import type { UniversityProgramDTO } from '@geniuspie/shared';
import {
  Search,
  ExternalLink,
  Sparkles,
  BookmarkPlus,
  RotateCcw,
  Eye,
  Award,
  Check,
  SlidersHorizontal
} from 'lucide-react';
import { fetchAdmissionsPrograms, addToTracker } from '../api/unified-os.api';
import { detectCountryInQuery } from '../utils/countrySearch';

const COUNTRY_PILLS = ['', 'UK', 'USA', 'Canada', 'Germany', 'Australia', 'Ireland', 'Japan', 'India'];
const DEGREE_PILLS = [
  { id: '', label: 'All Degrees' },
  { id: 'UG', label: 'UG / Bachelors' },
  { id: 'PG', label: 'PG / Masters' },
  { id: 'MBA', label: 'MBA' },
  { id: 'PHD', label: 'PhD' }
];

interface AdmissionsViewProps {
  initialSearch?: string;
  compactHeader?: boolean;
  onSelectProgram?: (program: UniversityProgramDTO) => void;
  onCheckScholarships?: (country?: string, degreeLevel?: string) => void;
  externalSync?: {
    syncId: number;
    query: string;
    programs: UniversityProgramDTO[];
    aiMode?: 'gemini' | 'rule-fallback';
  } | null;
}

const MONOGRAM_COLORS = [
  'bg-violet-700 text-white',
  'bg-indigo-600 text-white',
  'bg-emerald-600 text-white',
  'bg-slate-800 text-white'
];

export const AdmissionsView: React.FC<AdmissionsViewProps> = ({
  initialSearch = '',
  compactHeader = false,
  onSelectProgram,
  onCheckScholarships,
  externalSync
}) => {
  const [programs, setPrograms] = useState<UniversityProgramDTO[]>([]);
  const [closeMatches, setCloseMatches] = useState<UniversityProgramDTO[]>([]);
  const [search, setSearch] = useState<string>(initialSearch);
  const [country, setCountry] = useState<string>('');
  const [degreeLevel, setDegreeLevel] = useState<string>('');
  const [intakeFilter, setIntakeFilter] = useState<string>('');
  const [studyMode, setStudyMode] = useState<string>('');
  const [nriOnly, setNriOnly] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<'relevance' | 'tuition_asc' | 'tuition_desc' | 'deadline_asc'>('relevance');
  const [aiMode, setAiMode] = useState<'gemini' | 'rule-fallback' | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [savedMap, setSavedMap] = useState<Record<string, boolean>>({});
  const [selectedProgramModal, setSelectedProgramModal] = useState<UniversityProgramDTO | null>(null);
  const [page, setPage] = useState<number>(1);
  const [hasMore, setHasMore] = useState<boolean>(false);
  const [totalCount, setTotalCount] = useState<number>(0);
  const skipNextFilterLoadRef = useRef<boolean>(false);

  useEffect(() => {
    if (initialSearch) setSearch(initialSearch);
  }, [initialSearch]);

  const loadPrograms = useCallback(
    async (opts?: { live?: boolean; countryOverride?: string; pageOverride?: number; append?: boolean }) => {
      setLoading(true);
      setError(null);
      const effectiveCountry =
        opts?.countryOverride !== undefined ? opts.countryOverride : country;
      const effectivePage = opts?.pageOverride ?? 1;
      const mappedDegree = degreeLevel === 'MBA' ? 'PG' : degreeLevel;
      const combinedQuery =
        degreeLevel === 'MBA' && !search.toLowerCase().includes('mba')
          ? `${search} MBA`.trim()
          : search.trim();

      try {
        const res = await fetchAdmissionsPrograms({
          q: combinedQuery || undefined,
          country: effectiveCountry || undefined,
          degreeLevel: mappedDegree || undefined,
          nriOnly: nriOnly ? true : undefined,
          intake: intakeFilter || undefined,
          studyMode: studyMode || undefined,
          sort: sortBy,
          page: effectivePage,
          limit: 12,
          live: opts?.live
        });
        setPrograms((prev) => (opts?.append ? [...prev, ...res.programs] : res.programs));
        setCloseMatches(res.closeMatches ?? []);
        setPage(res.page ?? effectivePage);
        setHasMore(Boolean(res.hasMore));
        setTotalCount(res.totalCount ?? res.programs.length);
        setAiMode(res.aiMode ?? null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load university programs.');
      } finally {
        setLoading(false);
      }
    },
    [search, country, degreeLevel, intakeFilter, studyMode, nriOnly, sortBy]
  );

  useEffect(() => {
    if (skipNextFilterLoadRef.current) {
      skipNextFilterLoadRef.current = false;
      return;
    }
    loadPrograms();
  }, [country, degreeLevel, intakeFilter, studyMode, nriOnly, sortBy]);

  useEffect(() => {
    if (!externalSync) return;
    setPrograms(externalSync.programs);
    setCloseMatches([]);
    setSearch(externalSync.query);
    const detected = detectCountryInQuery(externalSync.query);
    const nextCountry = detected || '';
    if (nextCountry !== country) {
      skipNextFilterLoadRef.current = true;
      setCountry(nextCountry);
    }
    setTotalCount(externalSync.programs.length);
    setHasMore(false);
    setPage(1);
    setError(null);
    if (externalSync.aiMode) {
      setAiMode(externalSync.aiMode);
    }
  }, [externalSync]);

  const handleLiveSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const detected = detectCountryInQuery(search);
    if (detected) {
      setCountry(detected);
      loadPrograms({ live: true, countryOverride: detected });
    } else {
      loadPrograms({ live: true });
    }
  };

  const handleResetFilters = () => {
    setSearch('');
    setCountry('');
    setDegreeLevel('');
    setIntakeFilter('');
    setStudyMode('');
    setNriOnly(false);
    setSortBy('relevance');
  };

  const handleSaveToTracker = async (prog: UniversityProgramDTO) => {
    try {
      await addToTracker({
        itemType: 'ADMISSION',
        programId: prog.programCode,
        programData: prog
      });
      setSavedMap((prev) => ({ ...prev, [prog.programCode]: true }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to shortlist program.');
    }
  };

  const getMonogram = (name: string) =>
    name
      .split(' ')
      .filter((w) => w.length > 2)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join('') || 'UN';

  const renderProgramCard = (prog: UniversityProgramDTO, idx: number) => {
    const tuitionText =
      prog.tuitionFee.amount === 0
        ? 'Public / No Tuition'
        : `${prog.tuitionFee.currency} ${prog.tuitionFee.amount.toLocaleString()}/${prog.tuitionFee.period.replace('per_', '')}`;
    const intakeText = prog.intakeMonths.length > 0 ? prog.intakeMonths.slice(0, 2).join(', ') : 'Annual';
    const studyModeLabel = prog.studyMode ? prog.studyMode.replace('_', ' ') : 'On Campus';

    return (
      <div
        key={prog.programCode}
        className="bg-white rounded-2xl border border-violet-100 hover:border-violet-300 shadow-xs p-5 flex flex-col justify-between space-y-4 transition-all"
      >
        <div className="space-y-3.5">
          {/* University Header + QS Ranking */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-11 h-11 rounded-xl flex items-center justify-center font-extrabold text-sm shrink-0 ${
                  MONOGRAM_COLORS[idx % MONOGRAM_COLORS.length]
                }`}
              >
                {getMonogram(prog.universityName)}
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-extrabold text-indigo-950 truncate">
                  {prog.universityName}
                </h3>
                <p className="text-xs text-slate-500">
                  {prog.state ? `${prog.state}, ${prog.country}` : prog.country}
                </p>
              </div>
            </div>

            <div className="flex flex-col items-end gap-1 shrink-0">
              {prog.qsRanking != null && (
                <span className="px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold">
                  QS #{prog.qsRanking}
                </span>
              )}
              {prog.nriQuotaAvailable && (
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold">
                  NRI Quota
                </span>
              )}
            </div>
          </div>

          {/* Program Title */}
          <div>
            <h4
              onClick={() =>
                onSelectProgram ? onSelectProgram(prog) : setSelectedProgramModal(prog)
              }
              className="text-base font-extrabold text-violet-800 hover:text-violet-950 cursor-pointer leading-snug transition-colors"
            >
              {prog.programName}
            </h4>
            {prog.matchReason && (
              <p className="text-[11px] font-semibold text-indigo-600 mt-1">{prog.matchReason}</p>
            )}
          </div>

          {/* Snapshot Chips */}
          <div className="grid grid-cols-2 gap-2 text-xs bg-violet-50/50 border border-violet-100/80 rounded-xl p-3">
            <div>
              <span className="text-[10px] font-bold uppercase text-slate-400 block">Tuition</span>
              <span className="font-bold text-indigo-950">{tuitionText}</span>
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase text-slate-400 block">Intake</span>
              <span className="font-semibold text-slate-800">{intakeText}</span>
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase text-slate-400 block">Duration</span>
              <span className="font-semibold text-slate-800">
                {prog.duration || (prog.degreeLevel === 'UG' ? '3–4 Years' : '1–2 Years')}
              </span>
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase text-slate-400 block">Study Mode</span>
              <span className="font-semibold text-slate-800">{studyModeLabel}</span>
            </div>
          </div>

          {/* Exam / Waiver Badges */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-bold">
              {prog.degreeLevel}
            </span>
            {prog.examRequirements && prog.examRequirements.length > 0 ? (
              prog.examRequirements.slice(0, 3).map((ex, i) => (
                <span
                  key={i}
                  className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-semibold"
                >
                  {ex.examName}
                  {ex.minScore ? ` ${ex.minScore}` : ''}
                </span>
              ))
            ) : (
              <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-semibold">
                Test / Waiver Check Portal
              </span>
            )}
            {prog.scholarshipsAvailable && (
              <span className="px-2 py-0.5 rounded-full bg-violet-100 text-violet-800 text-[10px] font-bold">
                Scholarships Available
              </span>
            )}
          </div>
        </div>

        {/* Bottom Actions */}
        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                onSelectProgram ? onSelectProgram(prog) : setSelectedProgramModal(prog)
              }
              className="px-3 py-2 rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>More Details</span>
            </button>
            <button
              type="button"
              onClick={() => handleSaveToTracker(prog)}
              className={`px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                savedMap[prog.programCode]
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
              }`}
            >
              {savedMap[prog.programCode] ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <BookmarkPlus className="w-3.5 h-3.5" />
              )}
              <span>{savedMap[prog.programCode] ? 'Shortlisted' : 'Shortlist'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => onCheckScholarships?.(prog.country, prog.degreeLevel)}
            className="px-3 py-2 rounded-xl bg-violet-50 hover:bg-violet-100 text-violet-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Award className="w-3.5 h-3.5" />
            <span>Check Scholarships</span>
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      {/* Header + Live Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2
              className={`${
                compactHeader ? 'text-xl' : 'text-2xl'
              } font-extrabold text-indigo-950 tracking-tight`}
            >
              {compactHeader ? 'Global Admissions & Program Finder' : 'Global Admissions'}
            </h2>
            {aiMode === 'gemini' && (
              <span className="px-2.5 py-0.5 rounded-full bg-violet-100 text-violet-800 text-xs font-bold inline-flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                Live Gemini Active
              </span>
            )}
          </div>
          <p className="text-sm text-slate-500">
            Explore degree programs abroad, compare tuition &amp; intakes, and shortlist universities to your Kanban board.
          </p>
        </div>

        <form onSubmit={handleLiveSearch} className="flex items-center gap-2 w-full lg:w-auto">
          <div className="relative flex-1 lg:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="e.g., MSc Computer Science in Germany..."
              className="w-full bg-white border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-violet-600"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-4 py-2 rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{loading ? 'Searching...' : 'Search Live'}</span>
          </button>
        </form>
      </div>

      {/* Quick-Filter Pills & Sort Controls (Leverage Edu Style) */}
      <div className="bg-white rounded-2xl border border-violet-100 p-4 sm:p-5 space-y-4 shadow-xs">
        {/* Destination Country Pills */}
        <div className="space-y-2">
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-950 block">
            Destination Country
          </span>
          <div className="flex flex-wrap gap-2">
            {COUNTRY_PILLS.map((c) => (
              <button
                key={c || 'all-dest'}
                type="button"
                onClick={() => setCountry(c)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  country.toLowerCase() === c.toLowerCase()
                    ? 'bg-violet-700 text-white shadow-xs'
                    : 'bg-violet-50/70 text-indigo-950 hover:bg-violet-100 border border-violet-100'
                }`}
              >
                {c || 'All Destinations'}
              </button>
            ))}
          </div>
        </div>

        {/* Degree Level Pills */}
        <div className="space-y-2">
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-950 block">
            Degree Level
          </span>
          <div className="flex flex-wrap gap-2">
            {DEGREE_PILLS.map((deg) => (
              <button
                key={deg.id || 'all-deg'}
                type="button"
                onClick={() => setDegreeLevel(deg.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  degreeLevel === deg.id
                    ? 'bg-violet-700 text-white shadow-xs'
                    : 'bg-slate-50 text-slate-700 hover:bg-violet-50 border border-slate-200'
                }`}
              >
                {deg.label}
              </button>
            ))}
          </div>
        </div>

        {/* Secondary Filters & Sort */}
        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <label className="text-[11px] font-bold text-slate-500 block mb-1">Intake</label>
              <select
                value={intakeFilter}
                onChange={(e) => setIntakeFilter(e.target.value)}
                className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-violet-600"
              >
                <option value="">All Intakes</option>
                <option value="September">Fall / September</option>
                <option value="October">Winter / October</option>
                <option value="January">Spring / January</option>
                <option value="April">April</option>
              </select>
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-500 block mb-1">Study Mode</label>
              <select
                value={studyMode}
                onChange={(e) => setStudyMode(e.target.value)}
                className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-violet-600"
              >
                <option value="">All Modes</option>
                <option value="ON_CAMPUS">On Campus</option>
                <option value="HYBRID">Hybrid</option>
                <option value="ONLINE">Online</option>
              </select>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl cursor-pointer mt-4">
              <input
                type="checkbox"
                checked={nriOnly}
                onChange={(e) => setNriOnly(e.target.checked)}
                className="rounded text-violet-700 focus:ring-violet-600"
              />
              <span>NRI Quota Only</span>
            </label>
          </div>

          <div className="min-w-[180px]">
            <label className="text-[11px] font-bold text-slate-500 flex items-center gap-1 mb-1">
              <SlidersHorizontal className="w-3 h-3" />
              <span>Sort By</span>
            </label>
            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(
                  e.target.value as 'relevance' | 'tuition_asc' | 'tuition_desc' | 'deadline_asc'
                )
              }
              className="w-full bg-violet-50/70 border border-violet-200 rounded-xl px-3 py-2 text-xs font-bold text-indigo-950 focus:outline-none focus:ring-2 focus:ring-violet-600"
            >
              <option value="relevance">Relevance</option>
              <option value="tuition_asc">Lowest Tuition</option>
              <option value="tuition_desc">Highest Tuition</option>
              <option value="deadline_asc">Nearest Deadline</option>
            </select>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">
          Searching &amp; ranking university programs...
        </div>
      ) : programs.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3 shadow-xs">
          <p className="text-sm font-semibold text-indigo-950">
            No matching programs found for the current search and filter combination.
          </p>
          <p className="text-xs text-slate-500">
            Try resetting your destination, degree, or intake filters to view all available programs.
          </p>
          <button
            type="button"
            onClick={handleResetFilters}
            className="px-4 py-2 rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Filters</span>
          </button>
        </div>
      ) : (
        <div className="space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-5">
            {programs.map(renderProgramCard)}
          </div>

          {closeMatches.length > 0 && (
            <div className="space-y-4 pt-4 border-t border-violet-100">
              <div>
                <h3 className="text-base font-extrabold text-indigo-950">
                  Related Programs ({closeMatches.length})
                </h3>
                <p className="text-xs text-slate-500">
                  Additional verified university options in related regions or degree levels.
                </p>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-5">
                {closeMatches.map(renderProgramCard)}
              </div>
            </div>
          )}
        </div>
      )}

      {!loading && hasMore && (
        <div className="flex items-center justify-center pt-2">
          <button
            type="button"
            onClick={() => loadPrograms({ pageOverride: page + 1, append: true })}
            className="px-5 py-2.5 rounded-xl bg-white border border-violet-200 hover:border-violet-400 text-xs font-bold text-violet-700 shadow-xs cursor-pointer"
          >
            Load More Programs ({programs.length} of {totalCount})
          </button>
        </div>
      )}

      {/* Fallback Quick Modal if rendered standalone */}
      {selectedProgramModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-violet-200 shadow-xl max-w-lg w-full p-6 space-y-4">
            <h3 className="text-lg font-extrabold text-indigo-950">
              {selectedProgramModal.programName}
            </h3>
            <p className="text-xs text-slate-600">{selectedProgramModal.universityName}</p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelectedProgramModal(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
              >
                Close
              </button>
              {selectedProgramModal.applicationUrl && (
                <a
                  href={selectedProgramModal.applicationUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-4 py-2 rounded-xl bg-violet-700 text-white text-xs font-bold inline-flex items-center gap-1"
                >
                  <span>Apply Now</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
