import React, { useEffect, useState, useCallback, useRef } from 'react';
import type { UniversityProgramDTO } from '@geniuspie/shared';
import { Search, ExternalLink, Sparkles, BookmarkPlus, RotateCcw, Eye, X } from 'lucide-react';
import { fetchAdmissionsPrograms, addToTracker } from '../api/unified-os.api';
import { detectCountryInQuery } from '../utils/countrySearch';

const BASE_COUNTRY_OPTIONS = [
  'India',
  'Germany',
  'Japan',
  'Canada',
  'USA',
  'United Kingdom',
  'France',
  'Australia',
  'Ireland',
  'Netherlands',
  'Sweden',
  'Singapore'
];

interface AdmissionsViewProps {
  initialSearch?: string;
  compactHeader?: boolean;
  onSelectProgram?: (program: UniversityProgramDTO) => void;
  externalSync?: {
    syncId: number;
    query: string;
    programs: UniversityProgramDTO[];
    aiMode?: 'gemini' | 'rule-fallback';
  } | null;
}

const MONOGRAM_COLORS = [
  'bg-indigo-600 text-white',
  'bg-emerald-600 text-white',
  'bg-amber-600 text-white',
  'bg-slate-800 text-white'
];

export const AdmissionsView: React.FC<AdmissionsViewProps> = ({
  initialSearch = '',
  compactHeader = false,
  onSelectProgram,
  externalSync
}) => {
  const [programs, setPrograms] = useState<UniversityProgramDTO[]>([]);
  const [search, setSearch] = useState<string>(initialSearch);
  const [country, setCountry] = useState<string>('');
  const [degreeLevel, setDegreeLevel] = useState<string>('');
  const [intakeFilter, setIntakeFilter] = useState<string>('');
  const [nriOnly, setNriOnly] = useState<boolean>(false);
  const [aiMode, setAiMode] = useState<'gemini' | 'rule-fallback' | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [savedMap, setSavedMap] = useState<Record<string, boolean>>({});
  const [selectedProgram, setSelectedProgram] = useState<UniversityProgramDTO | null>(null);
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
      try {
        const res = await fetchAdmissionsPrograms({
          q: search.trim() || undefined,
          country: effectiveCountry || undefined,
          degreeLevel: degreeLevel || undefined,
          nriOnly: nriOnly ? true : undefined,
          page: effectivePage,
          limit: 12,
          live: opts?.live
        });
        setPrograms((prev) => (opts?.append ? [...prev, ...res.programs] : res.programs));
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
    [search, country, degreeLevel, nriOnly]
  );

  useEffect(() => {
    if (skipNextFilterLoadRef.current) {
      skipNextFilterLoadRef.current = false;
      return;
    }
    loadPrograms();
  }, [country, degreeLevel, nriOnly]);

  useEffect(() => {
    if (!externalSync) return;
    setPrograms(externalSync.programs);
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
    setCountry('');
    setDegreeLevel('');
    setIntakeFilter('');
    setNriOnly(false);
  };

  const dynamicCountries = Array.from(
    new Set([
      ...BASE_COUNTRY_OPTIONS,
      ...programs.map((p) => p.country).filter(Boolean),
      ...(country ? [country] : [])
    ])
  ).sort();

  const handleSaveToTracker = async (prog: UniversityProgramDTO) => {
    try {
      await addToTracker({
        itemType: 'ADMISSION',
        programId: prog.programCode,
        programData: prog
      });
      setSavedMap((prev) => ({ ...prev, [prog.programCode]: true }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save program to tracker.');
    }
  };

  const filtered = programs.filter((prog) => {
    if (
      intakeFilter &&
      !prog.intakeMonths.some((m) => m.toLowerCase().includes(intakeFilter.toLowerCase()))
    ) {
      return false;
    }
    return true;
  });

  const getMonogram = (name: string) =>
    name
      .split(' ')
      .filter((w) => w.length > 2)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join('') || 'UN';

  const renderSourceBadge = (source: string) => {
    if (source === 'LIVE_WEB_GROUNDED') {
      return (
        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
          Live Web Verified
        </span>
      );
    }
    if (source === 'GEMINI_LIVE_KNOWLEDGE') {
      return (
        <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold">
          Live Gemini AI
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-semibold">
        Verified KG
      </span>
    );
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className={`${compactHeader ? 'text-xl' : 'text-2xl'} font-extrabold text-slate-900 tracking-tight`}>
              {compactHeader ? 'Admission Recommendations' : 'Global Admissions'}
            </h2>
            {aiMode === 'gemini' && (
              <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-xs font-bold inline-flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                Live Gemini Active
              </span>
            )}
          </div>
          <p className="text-sm text-slate-500">
            Search live universities &amp; courses worldwide or explore Kerala NRI quotas (CUSAT, KAU).
          </p>
        </div>

        <form onSubmit={handleLiveSearch} className="flex items-center gap-2 w-full lg:w-auto">
          <div className="relative flex-1 lg:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="e.g., computer science universities in Germany..."
              className="w-full bg-white border border-slate-200 rounded-xl pl-9 pr-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{loading ? 'Searching...' : 'Search Live'}</span>
          </button>
        </form>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center gap-3 shadow-xs">
        <select
          value={country}
          onChange={(e) => setCountry(e.target.value)}
          aria-label="Filter by Country"
          className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <option value="">All Countries</option>
          {dynamicCountries.map((c) => (
            <option key={c} value={c}>
              {c === 'India' ? 'India (Kerala)' : c}
            </option>
          ))}
        </select>

        <select
          value={degreeLevel}
          onChange={(e) => setDegreeLevel(e.target.value)}
          aria-label="Degree Level"
          className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <option value="">All Degree Levels</option>
          <option value="UG">Undergraduate (UG)</option>
          <option value="PG">Postgraduate (PG)</option>
        </select>

        <select
          value={intakeFilter}
          onChange={(e) => setIntakeFilter(e.target.value)}
          aria-label="Intake"
          className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <option value="">All Intakes</option>
          <option value="July">July / August</option>
          <option value="September">September</option>
          <option value="October">October / April</option>
        </select>

        <label className="inline-flex items-center space-x-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={nriOnly}
            onChange={(e) => setNriOnly(e.target.checked)}
            className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          <span>NRI Quota Only</span>
        </label>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">
          Searching university programs...
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3 shadow-xs">
          <p className="text-sm font-semibold text-slate-800">
            No matching programs found for the current search and filter combination.
          </p>
          <p className="text-xs text-slate-500">
            Try resetting your country or intake filters, or search with a broader keyword.
          </p>
          <button
            type="button"
            onClick={handleResetFilters}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Filters</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((prog, idx) => (
            <div
              key={prog.programCode}
              className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col justify-between space-y-5"
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div
                    className={`w-16 h-16 rounded-2xl flex items-center justify-center text-lg font-extrabold shrink-0 shadow-xs ${
                      MONOGRAM_COLORS[idx % MONOGRAM_COLORS.length]
                    }`}
                  >
                    {getMonogram(prog.universityName)}
                  </div>
                  <div className="flex flex-wrap justify-end gap-1.5">
                    <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold">
                      {prog.degreeLevel}
                    </span>
                    {prog.nriQuotaAvailable && (
                      <span className="px-2.5 py-0.5 rounded-full bg-green-100 text-green-700 text-[11px] font-bold">
                        NRI Quota
                      </span>
                    )}
                    {renderSourceBadge(prog.source)}
                  </div>
                </div>

                <div>
                  <h3 className="text-base font-bold text-slate-900 leading-snug">
                    {prog.universityName}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {prog.state ? `${prog.state}, ${prog.country}` : prog.country}
                  </p>
                </div>

                <div className="bg-slate-50 rounded-xl p-4 space-y-2 text-xs border border-slate-100">
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Program</span>
                    <span className="font-semibold text-slate-800 text-right">
                      {prog.programName}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Intakes</span>
                    <span className="font-semibold text-slate-800 text-right">
                      {prog.intakeMonths.join(', ') || 'Annual'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Tuition</span>
                    <span className="font-bold text-indigo-700 text-right">
                      {prog.tuitionFee.currency} {prog.tuitionFee.amount.toLocaleString()} /{' '}
                      {prog.tuitionFee.period.replace('per_', '')}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2 pt-1 border-t border-slate-200/70 text-[11px] text-slate-500">
                    <span>Source: {prog.source}</span>
                    <span>
                      Verified:{' '}
                      {prog.lastVerifiedAt
                        ? new Date(prog.lastVerifiedAt).toLocaleDateString()
                        : 'Recent'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      onSelectProgram ? onSelectProgram(prog) : setSelectedProgram(prog)
                    }
                    className="px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>View Details</span>
                  </button>
                  <button
                    onClick={() => handleSaveToTracker(prog)}
                    className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    <span>{savedMap[prog.programCode] ? 'Saved' : 'Save'}</span>
                  </button>
                </div>

                {prog.applicationUrl ? (
                  <a
                    href={prog.applicationUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1 transition-colors"
                  >
                    <span>Apply Now</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      onSelectProgram ? onSelectProgram(prog) : setSelectedProgram(prog)
                    }
                    className="px-3 py-2 rounded-xl bg-indigo-50 text-indigo-700 text-xs font-bold cursor-pointer"
                  >
                    Details
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && hasMore && (
        <div className="flex items-center justify-center pt-2">
          <button
            type="button"
            onClick={() => loadPrograms({ pageOverride: page + 1, append: true })}
            className="px-5 py-2.5 rounded-xl bg-white border border-slate-200 hover:border-indigo-300 text-xs font-bold text-indigo-700 shadow-xs cursor-pointer"
          >
            Load More Programs ({programs.length} of {totalCount})
          </button>
        </div>
      )}

      {/* Program Details Modal */}
      {selectedProgram && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-xl w-full max-h-[85vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                    {selectedProgram.degreeLevel} •{' '}
                    {selectedProgram.state
                      ? `${selectedProgram.state}, ${selectedProgram.country}`
                      : selectedProgram.country}
                  </span>
                  {selectedProgram.nriQuotaAvailable && (
                    <span className="px-2 py-0.5 rounded-full bg-green-100 text-green-700 text-[10px] font-bold">
                      NRI Quota Available
                    </span>
                  )}
                </div>
                <h3 className="text-lg font-extrabold text-slate-900 mt-1">
                  {selectedProgram.universityName}
                </h3>
                <p className="text-sm font-semibold text-indigo-600">
                  {selectedProgram.programName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedProgram(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                aria-label="Close program details"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-slate-50 rounded-xl p-4 space-y-2 text-xs border border-slate-100">
              <div className="flex justify-between">
                <span className="text-slate-500">Tuition Fee</span>
                <span className="font-bold text-indigo-700">
                  {selectedProgram.tuitionFee.currency}{' '}
                  {selectedProgram.tuitionFee.amount.toLocaleString()} /{' '}
                  {selectedProgram.tuitionFee.period.replace('per_', '')}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Intakes</span>
                <span className="font-semibold text-slate-800">
                  {selectedProgram.intakeMonths.join(', ') || 'Annual'}
                </span>
              </div>
            </div>

            {selectedProgram.examRequirements.length > 0 && (
              <div className="space-y-1">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Exam Requirements
                </p>
                {selectedProgram.examRequirements.map((ex, i) => (
                  <p key={i} className="text-xs text-slate-700">
                    • {ex.examName} {ex.minScore ? `(${ex.minScore})` : ''}
                  </p>
                ))}
              </div>
            )}

            {selectedProgram.documentRequirements.length > 0 && (
              <div className="space-y-1">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Required Documents
                </p>
                {selectedProgram.documentRequirements.map((doc, i) => (
                  <p key={i} className="text-xs text-slate-700">
                    • {doc.documentName} ({doc.isMandatory ? 'Mandatory' : 'Optional'})
                  </p>
                ))}
              </div>
            )}

            <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => handleSaveToTracker(selectedProgram)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                {savedMap[selectedProgram.programCode] ? 'Saved to Tracker' : 'Save to Tracker'}
              </button>
              {selectedProgram.applicationUrl && (
                <a
                  href={selectedProgram.applicationUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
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
