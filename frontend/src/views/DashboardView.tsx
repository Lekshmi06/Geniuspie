import React, { useEffect, useState, useCallback } from 'react';
import type {
  HealthCheckResponse,
  OpportunityMatchResult,
  StudentProfileDTO
} from '@geniuspie/shared';
import {
  GraduationCap,
  Sparkles,
  Bot,
  FileUp,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  ShieldAlert,
  Calendar,
  Award
} from 'lucide-react';
import { NavItemKey } from '../types/navigation';
import { UserProfile } from '../types/journey';
import {
  getMatchedOpportunities,
  getMyProfile,
  updateMyProfile
} from '../api/unified-os.api';

interface DashboardViewProps {
  onNavigate: (view: NavItemKey) => void;
  healthData: HealthCheckResponse | null;
  healthLoading: boolean;
  healthError: string | null;
  healthLatency: number | null;
  onRefreshHealth: () => void;
  userProfile?: UserProfile;
  onEligibleCountChange?: (count: number) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  onNavigate,
  healthData,
  healthError,
  healthLatency,
  onRefreshHealth,
  onEligibleCountChange
}) => {
  const [profile, setProfile] = useState<StudentProfileDTO | null>(null);
  const [linkedScore, setLinkedScore] = useState<string | null>(null);
  const [requiresConsent, setRequiresConsent] = useState<boolean>(false);
  const [matches, setMatches] = useState<OpportunityMatchResult[]>([]);
  const [eligibleCount, setEligibleCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [uploadingDoc, setUploadingDoc] = useState<string | null>(null);

  const loadDashboardData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [profileBundle, matchData] = await Promise.all([
        getMyProfile(),
        getMatchedOpportunities()
      ]);
      setProfile(profileBundle.profile);
      setLinkedScore(
        profileBundle.assessmentResult
          ? `${profileBundle.assessmentResult.overallPercentage}% (${profileBundle.assessmentResult.overallTier})`
          : null
      );
      setRequiresConsent(profileBundle.requiresParentalConsent);
      setMatches(matchData.matches);
      setEligibleCount(matchData.eligibleCount);
      onEligibleCountChange?.(matchData.eligibleCount);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load live dashboard data.');
    } finally {
      setLoading(false);
    }
  }, [onEligibleCountChange]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  const missingMandatoryDocs = Array.from(
    new Set(
      matches
        .filter((m) => !m.isFullyEligible && m.missingDocuments.length > 0)
        .flatMap((m) => m.missingDocuments)
    )
  ).slice(0, 3);

  const handleSimulatedDocUpload = async (docName: string) => {
    if (!profile) return;
    setUploadingDoc(docName);
    try {
      const nextDocs = Array.from(new Set([...(profile.uploadedDocuments || []), docName]));
      await updateMyProfile({ uploadedDocuments: nextDocs });
      await loadDashboardData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload document.');
    } finally {
      setUploadingDoc(null);
    }
  };

  const topMatches = matches.slice(0, 4);
  const upcomingDeadlines = matches
    .filter((m) => m.opportunity.deadline)
    .slice(0, 3);

  const formatDateTile = (deadline?: string) => {
    if (!deadline) return { month: 'TBD', day: '--' };
    const d = new Date(deadline);
    if (Number.isNaN(d.getTime())) return { month: 'SOON', day: '•' };
    return {
      month: d.toLocaleString('en-US', { month: 'short' }).toUpperCase(),
      day: String(d.getDate()).padStart(2, '0')
    };
  };

  return (
    <div className="space-y-6 lg:space-y-8 max-w-7xl mx-auto">
      {/* Minor Protection Banner */}
      {requiresConsent && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start space-x-3">
            <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <h4 className="text-sm font-bold text-amber-900">
                Guardian Consent Required (Under-18 Profile)
              </h4>
              <p className="text-xs text-amber-700">
                Verify parental consent in Profile Settings to enable external application tracking.
              </p>
            </div>
          </div>
          <button
            onClick={() => onNavigate('profile')}
            className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer shrink-0"
          >
            Verify Consent
          </button>
        </div>
      )}

      {/* Hero Insight Banner */}
      <div className="relative overflow-hidden bg-gradient-to-r from-indigo-900 via-indigo-800 to-indigo-700 rounded-3xl p-6 lg:p-8 text-white shadow-xl shadow-indigo-200/50">
        <GraduationCap className="w-48 h-48 text-white/10 absolute -right-6 -bottom-8 pointer-events-none" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-white/15 text-indigo-100 text-xs font-semibold backdrop-blur-xs">
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI Match Engine Active</span>
            </span>
            <h2 className="text-2xl lg:text-3xl font-extrabold tracking-tight">
              {loading
                ? 'Evaluating verified opportunities...'
                : `You are 100% eligible for ${eligibleCount} opportunities.`}
            </h2>
            <p className="text-sm text-indigo-100/90 leading-relaxed">
              {missingMandatoryDocs.length > 0
                ? `Upload ${missingMandatoryDocs[0]} to unlock additional high-value scholarships in our verified Knowledge Graph.`
                : 'Your student profile and uploaded documents are evaluated deterministically against active Kerala, Indian, and International scholarships.'}
            </p>
          </div>
          <button
            onClick={() => onNavigate('career-scholarships')}
            className="bg-white hover:bg-indigo-50 text-indigo-900 px-5 py-3 rounded-xl text-sm font-bold shadow-sm transition-colors inline-flex items-center space-x-2 shrink-0 cursor-pointer"
          >
            <span>Review Matches</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center justify-between">
          <span>{error}</span>
          <button onClick={loadDashboardData} className="font-semibold underline cursor-pointer">
            Retry
          </button>
        </div>
      )}

      {/* 2/3 + 1/3 Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
        {/* Left 2/3 */}
        <div className="lg:col-span-2 space-y-6">
          {/* Action Required Card */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 text-red-500" />
                <h3 className="text-sm font-bold text-slate-800">Action Required</h3>
              </div>
              <span className="text-xs font-semibold text-slate-400">
                {missingMandatoryDocs.length} Pending
              </span>
            </div>

            <div className="divide-y divide-slate-100">
              {missingMandatoryDocs.map((docName) => (
                <div
                  key={docName}
                  className="p-4 sm:px-6 border-l-4 border-red-500 bg-red-50/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-800">
                      Upload {docName}
                    </p>
                    <p className="text-xs text-slate-500">
                      Mandatory document required to unlock scholarship submission.
                    </p>
                  </div>
                  <button
                    disabled={uploadingDoc === docName}
                    onClick={() => handleSimulatedDocUpload(docName)}
                    className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    <FileUp className="w-3.5 h-3.5" />
                    <span>{uploadingDoc === docName ? 'Uploading...' : 'Upload Now'}</span>
                  </button>
                </div>
              ))}

              <div className="p-4 sm:px-6 border-l-4 border-indigo-500 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-800">
                    {linkedScore
                      ? `Genius Test Linked (${linkedScore})`
                      : 'Complete Genius Test & Sync Academic Profile'}
                  </p>
                  <p className="text-xs text-slate-500">
                    {linkedScore
                      ? 'Your latest cognitive strengths are synced with Knowledge Graph matching.'
                      : 'Link your cognitive assessment strengths with Knowledge Graph matching.'}
                  </p>
                </div>
                <button
                  onClick={() => onNavigate('genius-test')}
                  className="px-3.5 py-2 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold transition-colors cursor-pointer shrink-0"
                >
                  Open Test →
                </button>
              </div>
            </div>
          </div>

          {/* Top Matches for You */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-800">Top Matches for You</h3>
              <button
                onClick={() => onNavigate('career-scholarships')}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
              >
                View all ({matches.length}) →
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {topMatches.map((match) => (
                <div
                  key={match.opportunity.code}
                  className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col justify-between hover:border-indigo-300 transition-colors"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                        <Award className="w-5 h-5" />
                      </div>
                      <span
                        className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                          match.isFullyEligible
                            ? 'bg-green-100 text-green-700'
                            : 'bg-amber-100 text-amber-700'
                        }`}
                      >
                        {match.matchPercentage}% Match
                      </span>
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-900 line-clamp-2">
                        {match.opportunity.title}
                      </h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {match.opportunity.provider} • {match.opportunity.country}
                      </p>
                    </div>
                    <p className="text-xs font-semibold text-indigo-600">
                      {match.opportunity.benefits.amountText || match.opportunity.benefits.summary}
                    </p>
                  </div>

                  <div className="pt-3 mt-4 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="text-slate-400">
                      Due: {match.opportunity.deadline || 'Rolling'}
                    </span>
                    <button
                      onClick={() => onNavigate('career-scholarships')}
                      className="font-bold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                    >
                      Apply →
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right 1/3 */}
        <div className="lg:col-span-1 space-y-6">
          {/* Upcoming Deadlines */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-indigo-600" />
                <span>Upcoming Deadlines</span>
              </h3>
            </div>
            <div className="space-y-3">
              {upcomingDeadlines.map((m) => {
                const tile = formatDateTile(m.opportunity.deadline);
                return (
                  <div
                    key={m.opportunity.code}
                    className="flex items-center space-x-3 p-2.5 rounded-xl hover:bg-slate-50 transition-colors"
                  >
                    <div className="w-12 h-12 rounded-lg bg-red-50 text-red-600 flex flex-col items-center justify-center shrink-0 border border-red-100">
                      <span className="text-[10px] font-bold leading-none">{tile.month}</span>
                      <span className="text-base font-extrabold leading-tight">{tile.day}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-800 truncate">
                        {m.opportunity.title}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {m.nextAction.label}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* AI Counselor Quick Card */}
          <div className="bg-gradient-to-br from-slate-900 to-slate-800 rounded-2xl p-5 text-white shadow-md space-y-3">
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center">
                <Bot className="w-4 h-4 text-white" />
              </div>
              <div>
                <h4 className="text-sm font-bold">AI Scholarship Counselor</h4>
                <span className="text-[11px] text-green-400 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
                  Online • Grounded KG
                </span>
              </div>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Tell our AI your marks, state, or family income to discover verified scholarships instantly.
            </p>
            <button
              onClick={() => onNavigate('ai-counselor')}
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-colors cursor-pointer"
            >
              Ask Question
            </button>
          </div>

          {/* Subtle API Status */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex items-center justify-between text-xs text-slate-500">
            <span className="flex items-center gap-2">
              <CheckCircle2
                className={`w-4 h-4 ${
                  healthData ? 'text-green-500' : healthError ? 'text-red-500' : 'text-amber-500'
                }`}
              />
              {healthData ? `API Connected (${healthLatency ?? 0}ms)` : healthError || 'Checking API...'}
            </span>
            <button onClick={onRefreshHealth} className="text-indigo-600 font-semibold cursor-pointer">
              Ping
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
