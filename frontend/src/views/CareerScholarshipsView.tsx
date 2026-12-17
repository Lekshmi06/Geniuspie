import React, { useEffect, useState, useCallback } from 'react';
import type { OpportunityMatchResult } from '@geniuspie/shared';
import {
  Search,
  CheckCircle2,
  XCircle,
  ExternalLink,
  BookmarkPlus,
  Sparkles,
  RotateCcw,
  Eye,
  X,
  BookOpen
} from 'lucide-react';
import {
  fetchMatchedOpportunities,
  addToTracker,
  getMyProfile,
  updateMyProfile
} from '../api/unified-os.api';
import { NavItemKey } from '../types/navigation';
import { detectCountryInQuery } from '../utils/countrySearch';

type FilterTab = 'all' | 'eligible' | 'close' | 'india-kerala' | 'international';
const COUNTRY_PILLS = ['', 'India', 'USA', 'Germany', 'Japan', 'UK', 'Canada'];

interface CareerScholarshipsViewProps {
  onNavigate?: (view: NavItemKey) => void;
  onEligibleCountChange?: (count: number) => void;
  onPrepForScholarship?: (examTag: string) => void;
  initialSearch?: string;
  compactHeader?: boolean;
}

function inferExamTagForOpportunity(match: OpportunityMatchResult): string {
  const hay = `${match.opportunity.code} ${match.opportunity.title}`.toLowerCase();
  if (hay.includes('mext') || hay.includes('jasso')) return 'MEXT';
  if (hay.includes('nmms') || hay.includes('lss') || hay.includes('uss') || hay.includes('cm kids')) {
    return 'NMMS';
  }
  if (match.opportunity.country && match.opportunity.country.toLowerCase() !== 'india') {
    return 'IELTS';
  }
  return 'APTITUDE';
}

export const CareerScholarshipsView: React.FC<CareerScholarshipsViewProps> = ({
  onNavigate,
  onEligibleCountChange,
  onPrepForScholarship,
  initialSearch = '',
  compactHeader = false
}) => {
  const [matches, setMatches] = useState<OpportunityMatchResult[]>([]);
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [search, setSearch] = useState<string>(initialSearch);
  const [selectedCountry, setSelectedCountry] = useState<string>('');
  const [aiMode, setAiMode] = useState<'gemini' | 'rule-fallback' | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [savedMap, setSavedMap] = useState<Record<string, boolean>>({});
  const [selectedMatch, setSelectedMatch] = useState<OpportunityMatchResult | null>(null);

  useEffect(() => {
    if (initialSearch) setSearch(initialSearch);
  }, [initialSearch]);

  const loadMatches = useCallback(
    async (opts?: { q?: string; country?: string; live?: boolean }) => {
      setLoading(true);
      setError(null);
      try {
        const data = await fetchMatchedOpportunities({
          q: opts?.q,
          country: opts?.country,
          live: opts?.live
        });
        setMatches(data.matches);
        setAiMode(data.aiMode ?? null);
        onEligibleCountChange?.(data.eligibleCount);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load scholarship matches.');
      } finally {
        setLoading(false);
      }
    },
    [onEligibleCountChange]
  );

  useEffect(() => {
    loadMatches();
  }, [loadMatches]);

  const handleLiveSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const detected = detectCountryInQuery(search);
    if (detected) {
      setSelectedCountry(detected);
      loadMatches({ q: search.trim(), country: detected, live: true });
    } else {
      loadMatches({ q: search.trim(), country: selectedCountry || undefined, live: true });
    }
  };

  const handleResetFilters = () => {
    setSelectedCountry('');
    setActiveTab('all');
    loadMatches({ q: search.trim() || undefined, live: Boolean(search.trim()) });
  };

  const dynamicCountryPills = Array.from(
    new Set([
      ...COUNTRY_PILLS,
      ...matches.map((m) => m.opportunity.country).filter(Boolean),
      ...(selectedCountry ? [selectedCountry] : [])
    ])
  );

  const handleCountryPill = (country: string) => {
    setSelectedCountry(country);
    loadMatches({
      q: search.trim() || undefined,
      country: country || undefined,
      live: Boolean(country || search.trim())
    });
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
      setError(err instanceof Error ? err.message : 'Failed to save scholarship.');
    }
  };

  const handleUploadDoc = async (docName: string) => {
    try {
      const bundle = await getMyProfile();
      const nextDocs = Array.from(
        new Set([...(bundle.profile.uploadedDocuments || []), docName])
      );
      await updateMyProfile({ uploadedDocuments: nextDocs });
      await loadMatches({
        q: search.trim() || undefined,
        country: selectedCountry || undefined,
        live: Boolean(selectedCountry || search.trim())
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload document.');
    }
  };

  const filtered = matches.filter((m) => {
    if (activeTab === 'eligible') return m.isFullyEligible;
    if (activeTab === 'close') return !m.isFullyEligible && m.matchPercentage >= 40;
    if (activeTab === 'india-kerala') return m.opportunity.country.toLowerCase() === 'india';
    if (activeTab === 'international') return m.opportunity.country.toLowerCase() !== 'india';
    return true;
  });

  const tabs: Array<{ id: FilterTab; label: string }> = [
    { id: 'all', label: `My Matches (${matches.length})` },
    { id: 'eligible', label: `Fully Eligible (${matches.filter((m) => m.isFullyEligible).length})` },
    { id: 'close', label: 'Close Matches' },
    { id: 'india-kerala', label: 'India / Kerala' },
    { id: 'international', label: 'International' }
  ];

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
      {/* Header + Live Scholarship Search Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className={`${compactHeader ? 'text-xl' : 'text-2xl'} font-extrabold text-slate-900 tracking-tight`}>
              Scholarship Matcher
            </h2>
            {aiMode === 'gemini' && (
              <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-xs font-bold inline-flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                Live Gemini Active
              </span>
            )}
          </div>
          <p className="text-sm text-slate-500">
            Search live scholarships worldwide or filter your verified Knowledge Graph matches.
          </p>
        </div>

        <form onSubmit={handleLiveSearch} className="flex items-center gap-2 w-full lg:w-auto">
          <div className="relative flex-1 lg:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="e.g., undergraduate scholarships in Japan..."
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

      {/* Country Quick-Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-slate-400 mr-1">Country:</span>
        {dynamicCountryPills.map((c) => (
          <button
            key={c || 'all-countries'}
            onClick={() => handleCountryPill(c)}
            className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
              selectedCountry === c
                ? 'bg-slate-900 text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {c || 'All Countries'}
          </button>
        ))}
      </div>

      {/* Eligibility Filter Pill Bar */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === tab.id
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">
          Searching &amp; evaluating scholarships...
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3 shadow-xs">
          <p className="text-sm font-semibold text-slate-800">
            No matching scholarships found for the current search and filter combination.
          </p>
          <p className="text-xs text-slate-500">
            Try resetting your country or eligibility tab filters to view all results.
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
        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
          {filtered.map((match) => (
            <div
              key={match.opportunity.code}
              className="relative bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col justify-between p-6 pt-8"
            >
              <div
                className={`absolute top-0 right-0 text-white text-xs font-bold px-3 py-1 rounded-bl-lg ${
                  match.isFullyEligible ? 'bg-green-500' : 'bg-indigo-500'
                }`}
              >
                {match.matchPercentage}% MATCH
              </div>

              <div className="space-y-4">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5 mb-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                      {match.opportunity.level} • {match.opportunity.country}
                    </span>
                    {renderSourceBadge(match.opportunity.source)}
                  </div>
                  <h3 className="text-base font-bold text-slate-900 leading-snug">
                    {match.opportunity.title}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">{match.opportunity.provider}</p>
                </div>

                <div className="bg-slate-50 rounded-xl p-3.5 space-y-1.5 text-xs border border-slate-100">
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Benefit:</span>
                    <span className="font-bold text-slate-800 text-right">
                      {match.opportunity.benefits.amountText || match.opportunity.benefits.summary}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">Deadline:</span>
                    <span className="font-semibold text-slate-700">
                      {match.opportunity.deadline || 'Rolling'}
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    ELIGIBILITY CHECKLIST
                  </p>
                  {match.metCriteria.map((c, idx) => (
                    <div key={`met-${idx}`} className="flex items-start gap-2 text-xs text-slate-700">
                      <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0 mt-0.5" />
                      <span>{c.label}</span>
                    </div>
                  ))}
                  {match.missingCriteria.map((c, idx) => (
                    <div key={`miss-${idx}`} className="flex items-start gap-2 text-xs text-red-600">
                      <XCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                      <span>{c.label}</span>
                    </div>
                  ))}
                  {match.missingDocuments.map((doc) => (
                    <div key={`doc-${doc}`} className="flex items-start gap-2 text-xs text-red-600">
                      <XCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                      <span>Missing: {doc}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-4 mt-5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedMatch(match)}
                    className="px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>View Details</span>
                  </button>
                  <button
                    onClick={() => handleSave(match)}
                    className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    <span>{savedMap[match.opportunity.code] ? 'Saved' : 'Save'}</span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  {match.opportunity.applicationUrl && (
                    <a
                      href={match.opportunity.applicationUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1 transition-colors"
                    >
                      <span>Apply Now</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  {match.nextAction.type === 'UPLOAD_DOCUMENT' && match.missingDocuments[0] && (
                    <button
                      onClick={() => handleUploadDoc(match.missingDocuments[0]!)}
                      className="px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      {match.nextAction.label}
                    </button>
                  )}
                  {match.nextAction.type === 'COMPLETE_PROFILE' && !match.opportunity.applicationUrl && (
                    <button
                      onClick={() => onNavigate?.('profile')}
                      className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Complete Profile
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Scholarship Details Modal */}
      {selectedMatch && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-xl w-full max-h-[85vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                  {selectedMatch.opportunity.level} • {selectedMatch.opportunity.country}
                </span>
                <h3 className="text-lg font-extrabold text-slate-900 mt-0.5">
                  {selectedMatch.opportunity.title}
                </h3>
                <p className="text-xs text-slate-500">{selectedMatch.opportunity.provider}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMatch(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                aria-label="Close details"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-slate-50 rounded-xl p-4 space-y-2 text-xs border border-slate-100">
              <p className="text-slate-700 leading-relaxed">
                {selectedMatch.opportunity.benefits.summary}
              </p>
              <div className="flex justify-between pt-2 border-t border-slate-200/70">
                <span className="text-slate-500">Award</span>
                <span className="font-bold text-indigo-700">
                  {selectedMatch.opportunity.benefits.amountText || 'See Official Portal'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Deadline</span>
                <span className="font-semibold text-slate-800">
                  {selectedMatch.opportunity.deadline || 'Rolling'}
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Eligibility &amp; Required Documents
              </p>
              {selectedMatch.metCriteria.map((c, idx) => (
                <div key={`m-met-${idx}`} className="flex items-center gap-2 text-xs text-slate-700">
                  <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0" />
                  <span>{c.label}</span>
                </div>
              ))}
              {selectedMatch.missingCriteria.map((c, idx) => (
                <div key={`m-miss-${idx}`} className="flex items-center gap-2 text-xs text-red-600">
                  <XCircle className="w-4 h-4 text-red-500 shrink-0" />
                  <span>{c.label}</span>
                </div>
              ))}
              {selectedMatch.opportunity.documentRequirements.map((d, idx) => (
                <div key={`m-doc-${idx}`} className="text-xs text-slate-600 pl-6">
                  • {d.documentName} ({d.isMandatory ? 'Mandatory' : 'Optional'})
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  const tag = inferExamTagForOpportunity(selectedMatch);
                  setSelectedMatch(null);
                  if (onPrepForScholarship) {
                    onPrepForScholarship(tag);
                  } else if (onNavigate) {
                    onNavigate('learn-practice');
                  }
                }}
                className="px-4 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Prep for this Scholarship</span>
              </button>
              <button
                type="button"
                onClick={() => handleSave(selectedMatch)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                {savedMap[selectedMatch.opportunity.code] ? 'Saved to Tracker' : 'Save to Tracker'}
              </button>
              {selectedMatch.opportunity.applicationUrl && (
                <a
                  href={selectedMatch.opportunity.applicationUrl}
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
