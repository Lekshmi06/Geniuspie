import React, { useEffect, useState, useCallback } from 'react';
import type {
  OpportunityDTO,
  OpportunityMatchResult,
  RecommendedFilters,
  UpsertStudentProfileInput
} from '@geniuspie/shared';
import {
  Search,
  ExternalLink,
  BookmarkPlus,
  Sparkles,
  RotateCcw,
  Eye,
  Bot,
  GraduationCap,
  BookOpen,
  Globe,
  Award,
  Clock,
  Check,
  SlidersHorizontal
} from 'lucide-react';
import {
  fetchMatchedOpportunities,
  addToTracker
} from '../api/unified-os.api';
import { NavItemKey } from '../types/navigation';
import { detectCountryInQuery } from '../utils/countrySearch';

const DEGREE_PILLS = [
  { id: '', label: 'All Degrees', queryHint: '' },
  { id: 'UG', label: 'Bachelors (UG)', queryHint: '' },
  { id: 'PG', label: 'Masters (PG)', queryHint: '' },
  { id: 'MBA', label: 'MBA', queryHint: 'MBA' },
  { id: 'MEDICINE', label: 'Medicine', queryHint: 'Medicine' },
  { id: 'PHD', label: 'PhD', queryHint: '' }
];

const FIELD_PILLS = [
  { id: '', label: 'All Fields' },
  { id: 'Computer Science', label: 'Computer Science' },
  { id: 'Engineering', label: 'Engineering' },
  { id: 'Business & Management', label: 'Business & Management' },
  { id: 'Law', label: 'Law' },
  { id: 'Healthcare & Life Sciences', label: 'Healthcare & Life Sciences' }
];

const COUNTRY_OPTIONS = ['', 'India', 'USA', 'Germany', 'Japan', 'UK', 'Canada', 'Australia', 'Poland', 'Global'];

interface CareerScholarshipsViewProps {
  onNavigate?: (view: NavItemKey) => void;
  onEligibleCountChange?: (count: number) => void;
  onPrepForScholarship?: (examTag: string) => void;
  onSelectScholarship?: (opportunity: OpportunityDTO) => void;
  onCheckEligibility?: (opportunity: OpportunityDTO) => void;
  initialSearch?: string;
  compactHeader?: boolean;
  externalSync?: {
    syncId: number;
    query: string;
    matches: OpportunityMatchResult[];
    recommendedFilters?: RecommendedFilters;
    extractedProfile?: Partial<UpsertStudentProfileInput>;
    aiMode?: 'gemini' | 'rule-fallback';
  } | null;
}

function getFundingBadge(opp: OpportunityDTO): { label: string; className: string } {
  const b = opp.benefits;
  const text = `${b?.summary ?? ''} ${b?.amountText ?? ''} ${b?.tuitionCovered ?? ''} ${b?.stipend ?? ''}`.toLowerCase();
  const isFull =
    (Boolean(b?.coversTuition) && (b?.stipendMonthly ?? 0) > 0) ||
    text.includes('full') ||
    text.includes('100%');
  if (isFull) {
    return {
      label: 'Full Funding',
      className: 'bg-emerald-50 text-emerald-700 border-emerald-200'
    };
  }
  if (b?.coversTuition || b?.tuitionCovered || text.includes('tuition')) {
    return {
      label: 'Tuition Only',
      className: 'bg-violet-50 text-violet-700 border-violet-200'
    };
  }
  return {
    label: 'Partial Funding',
    className: 'bg-amber-50 text-amber-700 border-amber-200'
  };
}

function getUrgencyBadge(opp: OpportunityDTO): { label: string; className: string } {
  if (opp.status === 'CLOSED') {
    return { label: 'Closed', className: 'bg-slate-100 text-slate-600 border-slate-200' };
  }
  if (opp.status === 'UPCOMING') {
    return { label: 'Upcoming', className: 'bg-indigo-50 text-indigo-700 border-indigo-200' };
  }
  const dl = opp.timeline?.deadline || opp.deadline;
  if (!dl || /rolling/i.test(dl)) {
    return { label: 'Rolling deadline', className: 'bg-violet-50 text-violet-700 border-violet-200' };
  }
  const parsed = new Date(dl);
  if (Number.isNaN(parsed.getTime())) {
    return { label: `Due: ${dl}`, className: 'bg-slate-100 text-slate-700 border-slate-200' };
  }
  const diffDays = Math.ceil((parsed.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) {
    return { label: 'Closed', className: 'bg-rose-50 text-rose-700 border-rose-200' };
  }
  if (diffDays <= 21) {
    return {
      label: `Expires in ${diffDays} day${diffDays === 1 ? '' : 's'}`,
      className: 'bg-rose-50 text-rose-700 border-rose-200'
    };
  }
  return {
    label: `Expires in ${diffDays} days`,
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200'
  };
}

export const CareerScholarshipsView: React.FC<CareerScholarshipsViewProps> = ({
  onNavigate,
  onEligibleCountChange,
  onSelectScholarship,
  onCheckEligibility,
  initialSearch = '',
  compactHeader = false,
  externalSync
}) => {
  const [matches, setMatches] = useState<OpportunityMatchResult[]>([]);
  const [closeMatches, setCloseMatches] = useState<OpportunityMatchResult[]>([]);
  const [search, setSearch] = useState<string>(initialSearch);
  const [selectedDegree, setSelectedDegree] = useState<string>('');
  const [selectedField, setSelectedField] = useState<string>('');
  const [selectedCountry, setSelectedCountry] = useState<string>('');
  const [nationality, setNationality] = useState<string>('indian');
  const [fundingType, setFundingType] = useState<string>('');
  const [examRequired, setExamRequired] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'relevance' | 'deadline' | 'verified'>('relevance');

  const [page, setPage] = useState<number>(1);
  const [hasMore, setHasMore] = useState<boolean>(false);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [aiMode, setAiMode] = useState<'gemini' | 'rule-fallback' | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [savedMap, setSavedMap] = useState<Record<string, boolean>>({});
  const [selectedMatch, setSelectedMatch] = useState<OpportunityMatchResult | null>(null);

  useEffect(() => {
    if (initialSearch) setSearch(initialSearch);
  }, [initialSearch]);

  const buildCombinedQuery = useCallback(
    (qVal: string, degreeVal: string, fieldVal: string) => {
      const parts: string[] = [];
      if (qVal.trim()) parts.push(qVal.trim());
      if (degreeVal === 'MBA' && !qVal.toLowerCase().includes('mba')) parts.push('MBA');
      if (degreeVal === 'MEDICINE' && !qVal.toLowerCase().includes('medicine')) parts.push('Medicine');
      if (fieldVal) parts.push(fieldVal);
      return parts.join(' ').trim();
    },
    []
  );

  const loadMatches = useCallback(
    async (opts?: {
      q?: string;
      country?: string;
      level?: string;
      fundingType?: string;
      nationality?: string;
      examRequired?: string;
      status?: string;
      sortBy?: 'relevance' | 'deadline' | 'verified';
      live?: boolean;
      page?: number;
      append?: boolean;
    }) => {
      setLoading(true);
      setError(null);
      const effectivePage = opts?.page ?? 1;
      const effectiveDegree = opts?.level !== undefined ? opts.level : selectedDegree;
      const mappedLevel =
        effectiveDegree === 'MBA'
          ? 'PG'
          : effectiveDegree === 'MEDICINE'
            ? ''
            : effectiveDegree;
      const effectiveField = opts?.q !== undefined ? opts.q : buildCombinedQuery(search, effectiveDegree, selectedField);

      try {
        const data = await fetchMatchedOpportunities({
          q: effectiveField || undefined,
          country: (opts?.country !== undefined ? opts.country : selectedCountry) || undefined,
          level: mappedLevel || undefined,
          fundingType: (opts?.fundingType !== undefined ? opts.fundingType : fundingType) || undefined,
          nationality: (opts?.nationality !== undefined ? opts.nationality : nationality) || undefined,
          examRequired: (opts?.examRequired !== undefined ? opts.examRequired : examRequired) || undefined,
          status: (opts?.status !== undefined ? opts.status : statusFilter) || undefined,
          sortBy: opts?.sortBy ?? sortBy,
          page: effectivePage,
          limit: 12,
          live: opts?.live
        });
        setMatches((prev) => (opts?.append ? [...prev, ...data.matches] : data.matches));
        setCloseMatches(data.closeMatches ?? []);
        setPage(data.page ?? effectivePage);
        setHasMore(Boolean(data.hasMore));
        setTotalCount(data.totalCount ?? data.matches.length);
        setAiMode(data.aiMode ?? null);
        onEligibleCountChange?.(data.eligibleCount);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load scholarship matches.');
      } finally {
        setLoading(false);
      }
    },
    [
      buildCombinedQuery,
      examRequired,
      fundingType,
      nationality,
      onEligibleCountChange,
      search,
      selectedCountry,
      selectedDegree,
      selectedField,
      sortBy,
      statusFilter
    ]
  );

  useEffect(() => {
    loadMatches();
  }, [selectedDegree, selectedField, selectedCountry, nationality, fundingType, examRequired, statusFilter, sortBy]);

  useEffect(() => {
    if (!externalSync) return;
    const rf = externalSync.recommendedFilters;
    const nextDegree =
      rf?.degree ||
      (externalSync.extractedProfile?.targetLevel &&
      ['UG', 'PG', 'PHD'].includes(externalSync.extractedProfile.targetLevel)
        ? externalSync.extractedProfile.targetLevel
        : '');
    const nextField = rf?.field || '';
    const detected = rf?.country || detectCountryInQuery(externalSync.query) || '';
    const nextExam = rf?.examRequired ?? '';
    const nextFunding = rf?.fundingType ?? '';

    setSelectedDegree(nextDegree);
    setSelectedField(nextField);
    setSelectedCountry(detected);
    setExamRequired(nextExam);
    setFundingType(nextFunding);
    setSearch(externalSync.query);
    setError(null);
    if (externalSync.aiMode) {
      setAiMode(externalSync.aiMode);
    }

    // Fetch full directory matches for the synced filters and merge with counselor picks
    const mappedLevel = nextDegree === 'MBA' ? 'PG' : nextDegree === 'MEDICINE' ? '' : nextDegree;
    fetchMatchedOpportunities({
      q: buildCombinedQuery(externalSync.query, nextDegree, nextField) || undefined,
      country: detected || undefined,
      level: mappedLevel || undefined,
      fundingType: nextFunding || undefined,
      examRequired: nextExam || undefined,
      nationality: nationality || undefined,
      status: statusFilter || undefined,
      sortBy,
      page: 1,
      limit: 12
    })
      .then((data) => {
        const seen = new Set<string>();
        const merged: OpportunityMatchResult[] = [];
        for (const item of [...externalSync.matches, ...data.matches]) {
          if (!seen.has(item.opportunity.code)) {
            seen.add(item.opportunity.code);
            merged.push(item);
          }
        }
        setMatches(merged);
        setCloseMatches(data.closeMatches ?? []);
        setTotalCount(Math.max(merged.length, data.totalCount ?? merged.length));
        setHasMore(Boolean(data.hasMore));
        setPage(1);
        onEligibleCountChange?.(merged.filter((m) => m.isFullyEligible).length);
      })
      .catch(() => {
        setMatches(externalSync.matches);
        setCloseMatches([]);
        setTotalCount(externalSync.matches.length);
        setHasMore(false);
        setPage(1);
        onEligibleCountChange?.(externalSync.matches.filter((m) => m.isFullyEligible).length);
      });
  }, [externalSync]);

  const handleLiveSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const detected = detectCountryInQuery(search);
    if (detected) {
      setSelectedCountry(detected);
      loadMatches({
        q: buildCombinedQuery(search, selectedDegree, selectedField),
        country: detected,
        live: true
      });
    } else {
      loadMatches({
        q: buildCombinedQuery(search, selectedDegree, selectedField),
        country: selectedCountry || undefined,
        live: true
      });
    }
  };

  const handleResetFilters = () => {
    setSearch('');
    setSelectedDegree('');
    setSelectedField('');
    setSelectedCountry('');
    setNationality('indian');
    setFundingType('');
    setExamRequired('');
    setStatusFilter('ALL');
    setSortBy('relevance');
  };

  const handleSave = async (match: OpportunityMatchResult) => {
    try {
      await addToTracker({
        itemType: 'SCHOLARSHIP',
        opportunityId: match.opportunity.code,
        opportunityData: match.opportunity
      });
      setSavedMap((prev) => ({ ...prev, [match.opportunity.code]: true }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to shortlist scholarship.');
    }
  };

  const handleCheckEligibilityClick = (opp: OpportunityDTO) => {
    if (onCheckEligibility) {
      onCheckEligibility(opp);
      return;
    }
    onNavigate?.('ai-counselor');
  };

  const dynamicCountries = Array.from(
    new Set([
      ...COUNTRY_OPTIONS,
      ...matches.map((m) => m.opportunity.country).filter(Boolean),
      ...(selectedCountry ? [selectedCountry] : [])
    ])
  );

  const renderCard = (match: OpportunityMatchResult) => {
    const opp = match.opportunity;
    const fundingBadge = getFundingBadge(opp);
    const urgencyBadge = getUrgencyBadge(opp);
    const amountText =
      opp.benefits?.stipend ||
      opp.benefits?.amountText ||
      opp.benefits?.tuitionCovered ||
      opp.benefits?.summary ||
      'See Official Portal';
    const degreeLabel =
      opp.eligibility?.degreeLevels && opp.eligibility.degreeLevels.length > 0
        ? opp.eligibility.degreeLevels.join(', ')
        : opp.level;
    const coursesLabel =
      opp.eligibility?.fieldsOfStudy && opp.eligibility.fieldsOfStudy.length > 0
        ? opp.eligibility.fieldsOfStudy.join(', ')
        : opp.tags && opp.tags.length > 0
          ? opp.tags.slice(0, 3).join(', ')
          : 'All Eligible Disciplines';
    const nationalityLabel = opp.eligibility?.nationality || 'Indian & International / Check Portal';
    const destinationLabel = opp.state ? `${opp.state}, ${opp.country}` : opp.country;

    return (
      <div
        key={opp.code}
        className="bg-white rounded-2xl border border-violet-100 hover:border-violet-300 shadow-xs transition-all flex flex-col justify-between p-5 space-y-4"
      >
        <div className="space-y-3.5">
          {/* Top Row: Funding Badge + Urgency Countdown + Match % */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${fundingBadge.className}`}
              >
                {fundingBadge.label}
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border inline-flex items-center gap-1 ${urgencyBadge.className}`}
              >
                <Clock className="w-3 h-3" />
                {urgencyBadge.label}
              </span>
            </div>

            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                match.isFullyEligible
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-violet-100 text-violet-800'
              }`}
            >
              {match.matchPercentage}% Match
            </span>
          </div>

          {/* Title & Provider */}
          <div>
            <h3
              onClick={() => (onSelectScholarship ? onSelectScholarship(opp) : setSelectedMatch(match))}
              className="text-base font-extrabold text-indigo-950 leading-snug hover:text-violet-700 cursor-pointer transition-colors"
            >
              {opp.title}
            </h3>
            <p className="text-xs font-medium text-slate-500 mt-0.5">{opp.provider}</p>
            {match.matchReason && (
              <p className="text-[11px] font-semibold text-violet-700 mt-1">{match.matchReason}</p>
            )}
          </div>

          {/* WeMakeScholars-style structured key-value grid */}
          <div className="rounded-xl bg-violet-50/50 border border-violet-100/80 p-3.5 space-y-2 text-xs">
            <div className="flex items-start gap-2">
              <Award className="w-3.5 h-3.5 text-violet-700 shrink-0 mt-0.5" />
              <div>
                <span className="text-slate-500 font-medium">Scholarship Amount: </span>
                <span className="font-bold text-indigo-950">{amountText}</span>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <GraduationCap className="w-3.5 h-3.5 text-violet-700 shrink-0 mt-0.5" />
              <div>
                <span className="text-slate-500 font-medium">Eligible Degrees: </span>
                <span className="font-semibold text-slate-800">{degreeLabel}</span>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <BookOpen className="w-3.5 h-3.5 text-violet-700 shrink-0 mt-0.5" />
              <div>
                <span className="text-slate-500 font-medium">Eligible Courses: </span>
                <span className="font-semibold text-slate-800">{coursesLabel}</span>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Globe className="w-3.5 h-3.5 text-violet-700 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <div>
                  <span className="text-slate-500 font-medium">Eligible Nationalities: </span>
                  <span className="font-semibold text-slate-800">{nationalityLabel}</span>
                </div>
                <div>
                  <span className="text-slate-500 font-medium">Can be taken at: </span>
                  <span className="font-semibold text-slate-800">{destinationLabel}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Subtle Source & Verified Lineage */}
          <div className="flex items-center justify-between text-[11px] text-slate-400 px-0.5">
            <span>Source: {opp.sourcePortalName || opp.source}</span>
            <span>
              Verified:{' '}
              {opp.lastVerifiedAt ? new Date(opp.lastVerifiedAt).toLocaleDateString() : 'Recent'}
            </span>
          </div>
        </div>

        {/* Bottom Actions */}
        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => (onSelectScholarship ? onSelectScholarship(opp) : setSelectedMatch(match))}
              className="px-3 py-2 rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>More Details</span>
            </button>
            <button
              type="button"
              onClick={() => handleSave(match)}
              className={`px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                savedMap[opp.code]
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
              }`}
            >
              {savedMap[opp.code] ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <BookmarkPlus className="w-3.5 h-3.5" />
              )}
              <span>{savedMap[opp.code] ? 'Shortlisted' : 'Shortlist'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => handleCheckEligibilityClick(opp)}
            className="px-3 py-2 rounded-xl bg-violet-50 hover:bg-violet-100 text-violet-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Bot className="w-3.5 h-3.5" />
            <span>Check Eligibility</span>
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
              Scholarships Directory &amp; Matcher
            </h2>
            {aiMode === 'gemini' && (
              <span className="px-2.5 py-0.5 rounded-full bg-violet-100 text-violet-800 text-xs font-bold inline-flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                Live Gemini Active
              </span>
            )}
          </div>
          <p className="text-sm text-slate-500">
            Filter by degree, field, funding type, and nationality — or search live worldwide.
          </p>
        </div>

        <form onSubmit={handleLiveSearch} className="flex items-center gap-2 w-full lg:w-auto">
          <div className="relative flex-1 lg:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="e.g., MEXT, DAAD, Computer Science in Germany..."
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

      {/* Quick-Filter Pill Bars (WeMakeScholars Style) */}
      <div className="bg-white rounded-2xl border border-violet-100 p-4 sm:p-5 space-y-4 shadow-xs">
        {/* Choose Your Degree */}
        <div className="space-y-2">
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-950 block">
            Choose Your Degree
          </span>
          <div className="flex flex-wrap gap-2">
            {DEGREE_PILLS.map((deg) => (
              <button
                key={deg.id || 'all-deg'}
                type="button"
                onClick={() => setSelectedDegree(deg.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  selectedDegree === deg.id
                    ? 'bg-violet-700 text-white shadow-xs'
                    : 'bg-violet-50/70 text-indigo-950 hover:bg-violet-100 border border-violet-100'
                }`}
              >
                {deg.label}
              </button>
            ))}
          </div>
        </div>

        {/* Choose Your Field */}
        <div className="space-y-2">
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-950 block">
            Choose Your Field
          </span>
          <div className="flex flex-wrap gap-2">
            {FIELD_PILLS.map((field) => (
              <button
                key={field.id || 'all-field'}
                type="button"
                onClick={() => setSelectedField(field.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  selectedField === field.id
                    ? 'bg-violet-700 text-white shadow-xs'
                    : 'bg-slate-50 text-slate-700 hover:bg-violet-50 border border-slate-200'
                }`}
              >
                {field.label}
              </button>
            ))}
          </div>
        </div>

        {/* Advanced Filter & Sort Controls */}
        <div className="pt-3 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          <div>
            <label className="text-[11px] font-bold text-slate-500 block mb-1">
              Country / Destination
            </label>
            <select
              value={selectedCountry}
              onChange={(e) => setSelectedCountry(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-violet-600"
            >
              <option value="">All Countries</option>
              {dynamicCountries
                .filter(Boolean)
                .map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-500 block mb-1">Nationality</label>
            <select
              value={nationality}
              onChange={(e) => setNationality(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-violet-600"
            >
              <option value="indian">Indian / Global</option>
              <option value="all">All Nationalities</option>
              <option value="global">International / Global</option>
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-500 block mb-1">Funding Type</label>
            <select
              value={fundingType}
              onChange={(e) => setFundingType(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-violet-600"
            >
              <option value="">All Funding</option>
              <option value="full">Full Funding</option>
              <option value="partial">Partial Funding</option>
              <option value="tuition">Tuition Waiver</option>
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-500 block mb-1">Exam Required</label>
            <select
              value={examRequired}
              onChange={(e) => setExamRequired(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-violet-600"
            >
              <option value="">Any</option>
              <option value="false">No Exam</option>
              <option value="true">Exam Required</option>
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-500 block mb-1">Status</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-violet-600"
            >
              <option value="ALL">All Open &amp; Upcoming</option>
              <option value="ACTIVE">Open Now</option>
              <option value="CLOSING_SOON">Closing Soon (21d)</option>
              <option value="UPCOMING">Upcoming</option>
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-500 flex items-center gap-1 mb-1">
              <SlidersHorizontal className="w-3 h-3" />
              <span>Sort By</span>
            </label>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'relevance' | 'deadline' | 'verified')}
              className="w-full bg-violet-50/70 border border-violet-200 rounded-xl px-2.5 py-2 text-xs font-bold text-indigo-950 focus:outline-none focus:ring-2 focus:ring-violet-600"
            >
              <option value="relevance">Most Relevant</option>
              <option value="deadline">Deadline (Soonest First)</option>
              <option value="verified">Recently Verified</option>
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
          Searching &amp; evaluating scholarships...
        </div>
      ) : matches.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3 shadow-xs">
          <p className="text-sm font-semibold text-indigo-950">
            No matching scholarships found for the current filter combination.
          </p>
          <p className="text-xs text-slate-500">
            Try resetting your degree, field, or funding filters to view all available scholarships.
          </p>
          <button
            type="button"
            onClick={handleResetFilters}
            className="px-4 py-2 rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset All Filters</span>
          </button>
        </div>
      ) : (
        <div className="space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-5">
            {matches.map(renderCard)}
          </div>

          {closeMatches.length > 0 && (
            <div className="space-y-4 pt-4 border-t border-violet-100">
              <div>
                <h3 className="text-base font-extrabold text-indigo-950">
                  Related &amp; Upcoming-Cycle Scholarships ({closeMatches.length})
                </h3>
                <p className="text-xs text-slate-500">
                  Additional verified opportunities that may match alternate destinations, degrees, or upcoming cycles.
                </p>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-5">
                {closeMatches.map(renderCard)}
              </div>
            </div>
          )}
        </div>
      )}

      {!loading && hasMore && (
        <div className="flex items-center justify-center pt-2">
          <button
            type="button"
            onClick={() => loadMatches({ page: page + 1, append: true })}
            className="px-5 py-2.5 rounded-xl bg-white border border-violet-200 hover:border-violet-400 text-xs font-bold text-violet-700 shadow-xs cursor-pointer"
          >
            Load More Scholarships ({matches.length} of {totalCount})
          </button>
        </div>
      )}

      {/* Fallback Quick Modal if rendered standalone without onSelectScholarship */}
      {selectedMatch && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-violet-200 shadow-xl max-w-xl w-full p-6 space-y-4">
            <h3 className="text-lg font-extrabold text-indigo-950">
              {selectedMatch.opportunity.title}
            </h3>
            <p className="text-xs text-slate-600">{selectedMatch.opportunity.benefits.summary}</p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelectedMatch(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
              >
                Close
              </button>
              {selectedMatch.opportunity.applicationUrl && (
                <a
                  href={selectedMatch.opportunity.applicationUrl}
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
