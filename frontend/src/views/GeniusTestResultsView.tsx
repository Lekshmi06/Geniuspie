import React, { useState } from 'react';
import type {
  AssessmentResultDTO,
  DiagnosticReportDTO,
  TestReviewSummary
} from '@geniuspie/shared';
import {
  AlertCircle,
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  Check,
  Compass,
  Download,
  FileText,
  Info,
  Loader2,
  Printer,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
  X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  downloadDiagnosticReport,
  fetchDiagnosticReport,
  openDiagnosticReportHtml
} from '../api/unified-os.api';
import { UserProfile } from '../types/journey';
import { NavItemKey } from '../types/navigation';
import { StaticTestResultsData } from '../types/testResults';

interface GeniusTestResultsViewProps {
  userProfile?: UserProfile;
  resultsData?: StaticTestResultsData;
  persistedResult?: AssessmentResultDTO | null;
  reviewSummary?: TestReviewSummary | null;
  onRetakeTest: () => void;
  onNavigateView?: (view: NavItemKey) => void;
}

export const GeniusTestResultsView: React.FC<GeniusTestResultsViewProps> = ({
  userProfile,
  resultsData,
  persistedResult,
  reviewSummary,
  onRetakeTest,
  onNavigateView
}) => {
  const { user, profile } = useAuth();
  const [showDeveloperQa, setShowDeveloperQa] = useState<boolean>(false);
  const [qaFilter, setQaFilter] = useState<'all' | 'correct' | 'incorrect' | 'unanswered'>('all');

  // 12-Page Diagnostic Report Modal State
  const [reportModalOpen, setReportModalOpen] = useState<boolean>(false);
  const [reportLoading, setReportLoading] = useState<boolean>(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [diagnosticReport, setDiagnosticReport] = useState<DiagnosticReportDTO | null>(null);
  const [printing, setPrinting] = useState<boolean>(false);
  const [downloading, setDownloading] = useState<boolean>(false);

  const isIllustrative = !persistedResult;

  const activeResultsData: StaticTestResultsData | null = persistedResult
    ? {
      candidateName:
        user?.fullName || profile?.fullName || userProfile?.fullName || 'Candidate',
      assessmentName: `Genius Cognitive & Aptitude Diagnostic (${persistedResult.ageGroup})`,
      assessmentVersion: 'v1.0',
      careerAlignments: [],
      disclaimer:
        'Deterministic raw/percentage proficiency summary based on completed assessment responses. Non-clinical educational guidance only.',
      overallScore: persistedResult.overallPercentage,
      maxScore: 100,
      performanceLabel: persistedResult.overallTier,
      completionDate: new Date(persistedResult.generatedAt).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      }),
      performanceSummary: {
        totalQuestions: persistedResult.totalQuestions,
        attempted: persistedResult.attemptedCount,
        correct: persistedResult.correctCount,
        incorrect: persistedResult.incorrectCount,
        unanswered: persistedResult.unansweredCount,
        attemptedRate:
          persistedResult.totalQuestions > 0
            ? Math.round((persistedResult.attemptedCount / persistedResult.totalQuestions) * 100)
            : 0,
        accuracyRate:
          persistedResult.attemptedCount > 0
            ? Math.round((persistedResult.correctCount / persistedResult.attemptedCount) * 100)
            : 0
      },
      dimensions: persistedResult.dimensionBreakdown.map((d) => ({
        id: d.dimension,
        name: d.dimension.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
        score: d.percentage,
        maxScore: 100,
        level:
          d.proficiencyTier === 'Exceptional' || d.proficiencyTier === 'Advanced'
            ? ('Advanced' as const)
            : d.proficiencyTier === 'Proficient'
              ? ('Proficient' as const)
              : ('Developing' as const),
        description: d.insightSummary
      })),
      strengths: persistedResult.topStrengths.map((s, idx) => ({
        id: `str-${idx}`,
        title: s,
        context: 'Observed from deterministic dimension accuracy.'
      })),
      areasForImprovement: persistedResult.growthAreas.map((g, idx) => ({
        id: `imp-${idx}`,
        title: g,
        action: 'Focus practice sessions in this cognitive dimension.'
      })),
      recommendations: persistedResult.recommendedFocus.map((r, idx) => ({
        id: `rec-${idx}`,
        activity: r,
        focusArea: 'Cognitive Skill Building',
        description: r,
        difficulty: 'Intermediate' as const
      }))
    }
    : resultsData || null;

  if (!activeResultsData) {
    return (
      <div className="max-w-3xl mx-auto py-12 px-4">
        <div className="rounded-3xl border border-violet-200 bg-white p-8 text-center space-y-4 shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-violet-100 text-violet-700 flex items-center justify-center mx-auto">
            <Trophy className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-extrabold text-indigo-950">
            No Completed Assessment Results Yet
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Complete the Genius Cognitive &amp; Aptitude Diagnostic to unlock your verified dimension scores and 12-page diagnostic report.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={onRetakeTest}
              className="px-5 py-2.5 rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Start Genius Test</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const candidateName =
    user?.fullName ||
    profile?.fullName ||
    userProfile?.fullName ||
    (isIllustrative ? activeResultsData.candidateName : 'Candidate');

  const { performanceSummary, dimensions, strengths, areasForImprovement, recommendations } =
    activeResultsData;

  // SVG Circular Gauge Calculations (radius = 58, circumference ~ 364.4)
  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const scorePercent =
    activeResultsData.maxScore > 0
      ? Math.max(0, Math.min(1, activeResultsData.overallScore / activeResultsData.maxScore))
      : 0;
  const strokeDashoffset = circumference - scorePercent * circumference;

  const qaItems = reviewSummary?.items || [];
  const filteredQaItems = qaItems.filter((item) => {
    if (qaFilter === 'all') return true;
    if (qaFilter === 'correct') return item.isCorrect;
    if (qaFilter === 'incorrect') return !item.isCorrect && item.selectedOptionId != null;
    if (qaFilter === 'unanswered') return item.selectedOptionId == null;
    return true;
  });

  const handleOpen65PageReport = async () => {
    setReportModalOpen(true);
    setReportLoading(true);
    setReportError(null);
    try {
      const report = await fetchDiagnosticReport();
      setDiagnosticReport(report);
    } catch (err) {
      setReportError(
        err instanceof Error
          ? err.message
          : 'Unable to load diagnostic report. Complete an assessment first.'
      );
    } finally {
      setReportLoading(false);
    }
  };

  const handlePrintPdf = async () => {
    setPrinting(true);
    setReportError(null);
    try {
      await openDiagnosticReportHtml();
    } catch (err) {
      setReportError(err instanceof Error ? err.message : 'Unable to open print preview.');
    } finally {
      setPrinting(false);
    }
  };

  const handleDownloadHtml = async () => {
    setDownloading(true);
    setReportError(null);
    try {
      await downloadDiagnosticReport();
    } catch (err) {
      setReportError(err instanceof Error ? err.message : 'Unable to download report.');
    } finally {
      setDownloading(false);
    }
  };

  const totalForBar = Math.max(1, performanceSummary.totalQuestions);
  const correctPctBar = Math.round((performanceSummary.correct / totalForBar) * 100);
  const incorrectPctBar = Math.round((performanceSummary.incorrect / totalForBar) * 100);

  return (
    <div className="space-y-7 max-w-5xl mx-auto pb-12 font-sans text-slate-800">
      {/* SECTION A: CLEAN LAVENDER/WHITE RESULT HERO */}
      <div className="rounded-3xl border border-violet-200/80 bg-gradient-to-br from-violet-50/70 via-white to-white p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="space-y-4 flex-1 text-center md:text-left">
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
              <span className="px-3 py-1 rounded-full bg-violet-100 text-violet-800 text-xs font-bold inline-flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5" />
                Assessment Complete
              </span>
              {isIllustrative ? (
                <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">
                  Illustrative Preview
                </span>
              ) : (
                <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                  Verified Assessment Score
                </span>
              )}
            </div>

            <div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-indigo-950 tracking-tight">
                Your Genius Test Results
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                {activeResultsData.assessmentName}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center md:justify-start gap-3 text-xs text-slate-600">
              <div className="flex items-center gap-2 bg-white px-3.5 py-2 rounded-xl border border-slate-200">
                <span className="text-slate-400">Candidate:</span>
                <span className="text-indigo-950 font-bold">{candidateName}</span>
              </div>
              <div className="flex items-center gap-1.5 bg-white px-3.5 py-2 rounded-xl border border-slate-200">
                <Calendar className="w-3.5 h-3.5 text-violet-600" />
                <span>{activeResultsData.completionDate}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center md:justify-start gap-3 pt-1">
              <button
                type="button"
                onClick={handleOpen65PageReport}
                className="px-5 py-2.5 rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 shadow-md shadow-violet-200 cursor-pointer transition-all"
              >
                <FileText className="w-4 h-4" />
                <span>View / Download 12-Page Report (PDF)</span>
              </button>
              <button
                type="button"
                onClick={onRetakeTest}
                className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Retake Assessment</span>
              </button>
            </div>
          </div>

          {/* Centered SVG Score Ring */}
          <div className="shrink-0 flex flex-col items-center justify-center p-6 rounded-2xl bg-white border border-violet-100 shadow-sm min-w-[210px]">
            <div className="relative w-36 h-36 flex items-center justify-center">
              <svg className="w-36 h-36 -rotate-90" viewBox="0 0 140 140">
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  stroke="#EDE9FE"
                  strokeWidth="12"
                  fill="none"
                />
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  stroke="#6D28D9"
                  strokeWidth="12"
                  strokeLinecap="round"
                  fill="none"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  className="transition-all duration-700 ease-out"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-3xl font-black text-indigo-950 leading-none">
                  {activeResultsData.overallScore}
                </span>
                <span className="text-[11px] font-bold text-slate-400 mt-1">
                  / {activeResultsData.maxScore}
                </span>
              </div>
            </div>

            <div className="mt-3 text-center">
              <span className="inline-block px-3 py-1 rounded-full bg-violet-100 text-violet-800 text-xs font-bold">
                {activeResultsData.performanceLabel}
              </span>
              <span className="block text-[10px] text-slate-400 uppercase tracking-wider mt-1.5 font-semibold">
                Overall Cognitive Score
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Illustrative Notice ONLY if isIllustrative === true */}
      {isIllustrative && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-start gap-3 text-xs text-amber-900">
          <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold block">Demonstration Notice</span>
            <p className="text-amber-800 mt-0.5">
              Showing illustrative sample metrics because no submitted attempt was attached. Complete an active Genius Test to generate your persisted diagnostic report.
            </p>
          </div>
        </div>
      )}

      {/* SECTION B: HIGH-CONTRAST RESPONSE SUMMARY */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-extrabold text-indigo-950">
              Assessment Performance Summary
            </h3>
            <p className="text-xs text-slate-500">
              Item completion and objective accuracy breakdown
            </p>
          </div>
          <span className="text-xs font-semibold text-violet-700 bg-violet-50 px-3 py-1 rounded-full border border-violet-100">
            Attempt Rate: {performanceSummary.attemptedRate}% • Accuracy: {performanceSummary.accuracyRate}%
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-center">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
              Total Items
            </span>
            <span className="text-2xl font-black text-indigo-950 mt-1 block">
              {performanceSummary.totalQuestions}
            </span>
          </div>
          <div className="p-4 rounded-2xl bg-violet-50 border border-violet-200 text-center">
            <span className="text-[10px] font-bold uppercase tracking-wider text-violet-700 block">
              Attempted
            </span>
            <span className="text-2xl font-black text-violet-900 mt-1 block">
              {performanceSummary.attempted}
            </span>
          </div>
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-center">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 block">
              Correct
            </span>
            <span className="text-2xl font-black text-emerald-900 mt-1 block">
              {performanceSummary.correct}
            </span>
          </div>
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-center">
            <span className="text-[10px] font-bold uppercase tracking-wider text-rose-700 block">
              Incorrect
            </span>
            <span className="text-2xl font-black text-rose-900 mt-1 block">
              {performanceSummary.incorrect}
            </span>
          </div>
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-center col-span-2 sm:col-span-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
              Unanswered
            </span>
            <span className="text-2xl font-black text-slate-700 mt-1 block">
              {performanceSummary.unanswered}
            </span>
          </div>
        </div>

        {/* Clean High-Contrast Response Distribution Bar */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>Response Distribution</span>
            <span>
              {performanceSummary.correct} Correct • {performanceSummary.incorrect} Incorrect •{' '}
              {performanceSummary.unanswered} Unanswered
            </span>
          </div>
          <div className="h-3 w-full rounded-full bg-slate-200 overflow-hidden flex">
            <div
              className="h-full bg-violet-700 transition-all duration-500"
              style={{ width: `${correctPctBar}%` }}
            />
            <div
              className="h-full bg-slate-400 transition-all duration-500"
              style={{ width: `${incorrectPctBar}%` }}
            />
          </div>
        </div>
      </div>

      {/* SECTION C: COGNITIVE DIMENSION BREAKDOWN */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-5">
        <div>
          <h3 className="text-base font-extrabold text-indigo-950">
            Cognitive Dimension Breakdown
          </h3>
          <p className="text-xs text-slate-500">
            Percentage accuracy across evaluated cognitive domains
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {dimensions.map((dim) => (
            <div
              key={dim.id}
              className="p-4 rounded-2xl bg-slate-50/70 border border-slate-200 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-indigo-950">{dim.name}</span>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full bg-violet-100 text-violet-800 text-[10px] font-bold">
                    {dim.level}
                  </span>
                  <span className="text-sm font-extrabold text-violet-700">{dim.score}%</span>
                </div>
              </div>
              <div className="h-2.5 w-full rounded-full bg-violet-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-violet-700 transition-all duration-500"
                  style={{ width: `${Math.max(0, Math.min(100, dim.score))}%` }}
                />
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">{dim.description}</p>
            </div>
          ))}
        </div>
      </div>

      {/* SECTION D & E: STRENGTHS & GROWTH AREAS */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <h3 className="text-base font-extrabold text-indigo-950">Top Strengths</h3>
          </div>
          <div className="space-y-3">
            {strengths.map((s) => (
              <div
                key={s.id}
                className="p-3.5 rounded-2xl bg-emerald-50/50 border border-emerald-200/70 space-y-1"
              >
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-950">
                  <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>{s.title}</span>
                </div>
                <p className="text-xs text-slate-600 pl-5">{s.context}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-violet-50 text-violet-700 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
            <h3 className="text-base font-extrabold text-indigo-950">Growth Opportunities</h3>
          </div>
          <div className="space-y-3">
            {areasForImprovement.map((a) => (
              <div
                key={a.id}
                className="p-3.5 rounded-2xl bg-violet-50/50 border border-violet-200/70 space-y-1"
              >
                <div className="flex items-center gap-2 text-xs font-bold text-indigo-950">
                  <Target className="w-3.5 h-3.5 text-violet-600 shrink-0" />
                  <span>{a.title}</span>
                </div>
                <p className="text-xs text-slate-600 pl-5">{a.action}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* SECTION F: RECOMMENDATIONS */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-violet-50 text-violet-700 flex items-center justify-center">
            <BookOpen className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-base font-extrabold text-indigo-950">Recommended Focus Areas</h3>
            <p className="text-xs text-slate-500">
              Targeted practice habits to strengthen your baseline score
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {recommendations.map((rec) => (
            <div
              key={rec.id}
              className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1"
            >
              <div className="text-xs font-bold text-indigo-950">{rec.activity}</div>
              <p className="text-xs text-slate-600">{rec.description}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl border border-slate-200 p-4">
        <div className="flex flex-wrap items-center gap-2">
          {onNavigateView && (
            <button
              type="button"
              onClick={() => onNavigateView('dashboard')}
              className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Back to Dashboard</span>
            </button>
          )}
          {import.meta.env.DEV && qaItems.length > 0 && (
            <button
              type="button"
              onClick={() => setShowDeveloperQa((prev) => !prev)}
              className="px-4 py-2 rounded-xl border border-amber-200 bg-amber-50 text-xs font-semibold text-amber-800 hover:bg-amber-100 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{showDeveloperQa ? 'Hide Dev QA Review' : `Dev QA Review (${qaItems.length})`}</span>
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={handleOpen65PageReport}
          className="px-5 py-2.5 rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
        >
          <FileText className="w-4 h-4" />
          <span>View / Download 65-Page Report (PDF)</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Dev-only QA Review Table */}
      {import.meta.env.DEV && showDeveloperQa && qaItems.length > 0 && (
        <div className="bg-white rounded-3xl border border-amber-200 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-slate-900">
              Development QA Item Review
            </h3>
            <div className="flex gap-1.5 text-xs">
              {(['all', 'correct', 'incorrect', 'unanswered'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setQaFilter(f)}
                  className={`px-2.5 py-1 rounded-lg font-semibold capitalize ${qaFilter === f
                    ? 'bg-violet-700 text-white'
                    : 'bg-slate-100 text-slate-600'
                    }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-2.5 max-h-96 overflow-y-auto">
            {filteredQaItems.map((item) => (
              <div
                key={item.questionId}
                className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 text-xs space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-violet-700">{item.questionCode}</span>
                  <span
                    className={`font-bold ${item.isCorrect ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                  >
                    {item.isCorrect ? 'Correct' : item.selectedOptionId ? 'Incorrect' : 'Unanswered'}
                  </span>
                </div>
                <p className="font-semibold text-slate-900">{item.promptText}</p>
                <p className="text-slate-600">
                  Selected: <strong>{item.selectedOptionId || 'None'}</strong> • Key:{' '}
                  <strong>{item.correctOptionId}</strong>
                </p>
                <p className="text-slate-500">{item.explanation}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 12-PAGE DIAGNOSTIC REPORT MODAL */}
      {reportModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-violet-200 shadow-2xl w-full max-w-2xl p-6 sm:p-7 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <span className="px-2.5 py-0.5 rounded-full bg-violet-100 text-violet-800 text-[10px] font-bold uppercase tracking-wider">
                  Universal Diagnostic Dossier
                </span>
                <h3 className="text-xl font-extrabold text-indigo-950">
                  12-Page GeniusPie Diagnostic Report
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReportModalOpen(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                aria-label="Close report modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {reportLoading ? (
              <div className="py-12 flex flex-col items-center justify-center gap-3 text-slate-500">
                <Loader2 className="w-6 h-6 animate-spin text-violet-700" />
                <p className="text-xs font-semibold">
                  Compiling your 12-page diagnostic dossier...
                </p>
              </div>
            ) : reportError ? (
              <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-xs text-rose-800">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{reportError}</span>
              </div>
            ) : diagnosticReport ? (
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-3">
                  <div className="p-3.5 rounded-2xl bg-violet-50 border border-violet-100 text-center">
                    <span className="text-[10px] font-bold uppercase text-violet-700 block">
                      Overall Score
                    </span>
                    <span className="text-xl font-black text-indigo-950">
                      {diagnosticReport.assessment.overallPercentage}%
                    </span>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-center">
                    <span className="text-[10px] font-bold uppercase text-slate-500 block">
                      Proficiency Tier
                    </span>
                    <span className="text-sm font-extrabold text-indigo-950 mt-1 block">
                      {diagnosticReport.assessment.overallTier}
                    </span>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-center">
                    <span className="text-[10px] font-bold uppercase text-slate-500 block">
                      Page Count
                    </span>
                    <span className="text-xl font-black text-indigo-950">
                      {diagnosticReport.pageCount} Pages
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200 space-y-1.5">
                    <div className="font-bold text-emerald-950 flex items-center gap-1.5">
                      <Award className="w-4 h-4 text-emerald-600" />
                      Top Strengths
                    </div>
                    <ul className="space-y-1 text-slate-700">
                      {diagnosticReport.assessment.topStrengths.map((s, i) => (
                        <li key={i}>• {s}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="p-4 rounded-2xl bg-violet-50/60 border border-violet-200 space-y-1.5">
                    <div className="font-bold text-indigo-950 flex items-center gap-1.5">
                      <Target className="w-4 h-4 text-violet-600" />
                      Growth Areas
                    </div>
                    <ul className="space-y-1 text-slate-700">
                      {diagnosticReport.assessment.growthAreas.map((g, i) => (
                        <li key={i}>• {g}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    disabled={downloading}
                    onClick={handleDownloadHtml}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>{downloading ? 'Downloading...' : 'Download Report (.html)'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={printing}
                    onClick={handlePrintPdf}
                    className="px-5 py-2.5 rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-xs font-bold inline-flex items-center gap-2 shadow-md shadow-violet-200 cursor-pointer"
                  >
                    <Printer className="w-4 h-4" />
                    <span>{printing ? 'Preparing Print...' : 'Open & Print / Save as PDF'}</span>
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
};
