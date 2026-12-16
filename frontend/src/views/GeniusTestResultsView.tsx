import React, { useState } from 'react';
import {
  Trophy,
  Brain,
  AlertCircle,
  RotateCcw,
  ArrowRight,
  Sparkles,
  Compass,
  TrendingUp,
  Target,
  BookOpen,
  Award,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
  FileQuestion,
  GraduationCap,
  Info
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { UserProfile } from '../types/journey';
import { NavItemKey } from '../types/navigation';
import { StaticTestResultsData } from '../types/testResults';
import { MOCK_GENIUS_TEST_RESULTS } from '../data/mockTestResults';
import type { TestReviewSummary } from '@geniuspie/shared';

interface GeniusTestResultsViewProps {
  userProfile?: UserProfile;
  resultsData?: StaticTestResultsData;
  reviewSummary?: TestReviewSummary | null;
  onRetakeTest: () => void;
  onNavigateView?: (view: NavItemKey) => void;
}

export const GeniusTestResultsView: React.FC<GeniusTestResultsViewProps> = ({
  userProfile,
  resultsData = MOCK_GENIUS_TEST_RESULTS,
  reviewSummary,
  onRetakeTest,
  onNavigateView
}) => {
  const [showFullReport, setShowFullReport] = useState<boolean>(false);
  const [showDeveloperQa, setShowDeveloperQa] = useState<boolean>(false);
  const [qaFilter, setQaFilter] = useState<'all' | 'correct' | 'incorrect' | 'unanswered'>('all');

  const candidateName = userProfile?.fullName || resultsData.candidateName;
  const { performanceSummary, dimensions, strengths, areasForImprovement, recommendations } = resultsData;

  // SVG Circular Gauge Calculations (radius = 58, circumference ~ 364.4)
  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const scorePercent = resultsData.overallScore / resultsData.maxScore;
  const strokeDashoffset = circumference - scorePercent * circumference;

  // Filter items for discrete Developer QA inspection if enabled
  const qaItems = reviewSummary?.items || [];
  const filteredQaItems = qaItems.filter((item) => {
    if (qaFilter === 'all') return true;
    if (qaFilter === 'correct') return item.isCorrect;
    if (qaFilter === 'incorrect') return !item.isCorrect && item.selectedOptionId != null;
    if (qaFilter === 'unanswered') return item.selectedOptionId == null;
    return true;
  });

  return (
    <div className="space-y-8 max-w-5xl mx-auto pb-12 animate-in fade-in duration-200">
      {/* =========================================================================
          SECTION A: HERO BANNER & RESULT OVERVIEW
          ========================================================================= */}
      <div className="relative overflow-hidden rounded-3xl border border-purple-500/25 bg-gradient-to-br from-slate-900/95 via-purple-950/30 to-slate-900/95 p-6 sm:p-8 shadow-2xl">
        {/* Glow backdrop decorative accent */}
        <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 rounded-full bg-purple-500/10 blur-3xl pointer-events-none" />

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
          <div className="space-y-3 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="primary" size="sm">
                Cognitive Diagnostic Report
              </Badge>
              <Badge variant="warning" size="sm">
                Demonstration Result (Mock Data)
              </Badge>
              <span className="text-xs text-purple-300 font-mono">
                {resultsData.assessmentVersion}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-white tracking-tight">
              Your Genius Test Results
            </h1>

            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Assessment completed for <strong className="text-white font-semibold">{candidateName}</strong> on{' '}
              <span className="text-purple-300 font-mono">{resultsData.completionDate}</span>. Below is your detailed
              diagnostic evaluation spanning key cognitive dimensions, strengths, and recommended practice domains.
            </p>
          </div>

          {/* Action buttons in hero */}
          <div className="shrink-0 flex flex-wrap items-center gap-3">
            <Button
              variant="outline"
              size="md"
              leftIcon={<RotateCcw className="w-4 h-4" />}
              onClick={onRetakeTest}
            >
              Retake Test
            </Button>
            {onNavigateView && (
              <Button
                variant="secondary"
                size="md"
                rightIcon={<ArrowRight className="w-4 h-4" />}
                onClick={() => onNavigateView('dashboard')}
              >
                Back to Dashboard
              </Button>
            )}
            <Button
              variant="primary"
              size="md"
              leftIcon={<Award className="w-4 h-4" />}
              onClick={() => setShowFullReport(!showFullReport)}
              className="shadow-md shadow-purple-900/40"
            >
              {showFullReport ? 'Hide Full Report' : 'View Full Report'}
            </Button>
          </div>
        </div>

        {/* Mock Data Disclaimer Banner */}
        <div className="mt-6 p-3.5 rounded-2xl bg-amber-950/20 border border-amber-500/30 flex items-start space-x-3 text-xs text-amber-200">
          <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong className="text-amber-300">Demonstration Notice:</strong> {resultsData.disclaimer}
          </p>
        </div>
      </div>

      {/* =========================================================================
          SECTIONS A & B: SCORE INDICATOR & PERFORMANCE SUMMARY
          ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* A. Visual Circular Score Indicator Card */}
        <Card variant="elevated" className="lg:col-span-5 border-purple-500/20 bg-slate-900/90 shadow-xl flex flex-col justify-between p-6">
          <CardHeader className="p-0 pb-4 border-b border-slate-800">
            <div className="flex items-center justify-between">
              <span className="text-xs uppercase font-bold text-purple-400 tracking-wider flex items-center gap-1.5">
                <Trophy className="w-4 h-4" />
                Overall Cognitive Score
              </span>
              <Badge variant="warning" size="sm">
                Illustrative Mock Tier
              </Badge>
            </div>
            <CardTitle className="text-xl font-bold text-white mt-1">
              Composite Evaluation
            </CardTitle>
          </CardHeader>

          <CardContent className="p-0 py-6 flex flex-col items-center justify-center">
            {/* Circular SVG Gauge */}
            <div className="relative w-44 h-44 flex items-center justify-center">
              <svg className="w-full h-full transform -rotate-90" viewBox="0 0 140 140">
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  stroke="currentColor"
                  strokeWidth="10"
                  className="text-slate-800"
                  fill="transparent"
                />
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  stroke="url(#purpleGradient)"
                  strokeWidth="10"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  strokeLinecap="round"
                  className="transition-all duration-1000 ease-out"
                  fill="transparent"
                />
                <defs>
                  <linearGradient id="purpleGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#8b5cf6" />
                    <stop offset="100%" stopColor="#6366f1" />
                  </linearGradient>
                </defs>
              </svg>

              {/* Inside Gauge Text */}
              <div className="absolute flex flex-col items-center justify-center text-center">
                <span className="text-4xl font-extrabold text-white tracking-tight">
                  {resultsData.overallScore}
                </span>
                <span className="text-xs font-semibold text-slate-400">
                  / {resultsData.maxScore}
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-purple-400 mt-1">
                  Overall Index
                </span>
              </div>
            </div>

            {/* Performance Label Pill */}
            <div className="mt-4 text-center space-y-1.5">
              <span className="inline-block px-3.5 py-1 rounded-full text-sm font-bold bg-purple-950/60 border border-purple-500/40 text-purple-200">
                {resultsData.performanceLabel}
              </span>
              <p className="text-[11px] text-amber-300/80 font-medium">
                [Illustrative Mock Performance Interpretation]
              </p>
            </div>
          </CardContent>

          <CardFooter className="p-0 pt-4 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
            <span className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-purple-400" />
              {resultsData.completionDate}
            </span>
            <span className="font-mono text-purple-300">
              Diagnostic v1.0
            </span>
          </CardFooter>
        </Card>

        {/* B. Assessment Performance Summary Card */}
        <Card variant="elevated" className="lg:col-span-7 border-slate-800 bg-slate-900/90 shadow-xl flex flex-col justify-between p-6">
          <CardHeader className="p-0 pb-4 border-b border-slate-800">
            <div className="flex items-center justify-between">
              <span className="text-xs uppercase font-bold text-slate-400 tracking-wider flex items-center gap-1.5">
                <Target className="w-4 h-4 text-emerald-400" />
                Response Distribution
              </span>
              <span className="text-xs font-mono text-slate-400">
                {performanceSummary.attemptedRate}% Attempted
              </span>
            </div>
            <CardTitle className="text-xl font-bold text-white mt-1">
              Assessment Performance
            </CardTitle>
            <CardDescription className="text-xs text-slate-400">
              Breakdown of 30 logical reasoning assessment items evaluated in this battery.
            </CardDescription>
          </CardHeader>

          <CardContent className="p-0 py-6 space-y-6">
            {/* Visual Segmented Progress Bar */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-medium">
                <span className="text-slate-300">Question Outcome Distribution</span>
                <span className="text-emerald-400 font-mono">
                  {performanceSummary.accuracyRate}% Accuracy on Attempted
                </span>
              </div>
              <div className="h-3.5 w-full rounded-full bg-slate-800 overflow-hidden flex">
                <div
                  className="bg-emerald-500 transition-all duration-700"
                  style={{ width: `${(performanceSummary.correct / performanceSummary.totalQuestions) * 100}%` }}
                  title={`Correct: ${performanceSummary.correct}`}
                />
                <div
                  className="bg-rose-500 transition-all duration-700"
                  style={{ width: `${(performanceSummary.incorrect / performanceSummary.totalQuestions) * 100}%` }}
                  title={`Incorrect: ${performanceSummary.incorrect}`}
                />
                <div
                  className="bg-amber-500 transition-all duration-700"
                  style={{ width: `${(performanceSummary.unanswered / performanceSummary.totalQuestions) * 100}%` }}
                  title={`Unanswered: ${performanceSummary.unanswered}`}
                />
              </div>

              {/* Progress Bar Legend */}
              <div className="flex flex-wrap items-center gap-4 text-xs pt-1">
                <div className="flex items-center space-x-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
                  <span className="text-slate-300">Correct ({performanceSummary.correct})</span>
                </div>
                <div className="flex items-center space-x-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shrink-0" />
                  <span className="text-slate-300">Incorrect ({performanceSummary.incorrect})</span>
                </div>
                <div className="flex items-center space-x-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0" />
                  <span className="text-slate-300">Unanswered ({performanceSummary.unanswered})</span>
                </div>
              </div>
            </div>

            {/* 4 Performance Metric Cards Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 text-left">
                <span className="text-[10px] uppercase font-semibold text-slate-500 block">Total Items</span>
                <span className="text-xl font-bold text-white font-mono mt-0.5 block">
                  {performanceSummary.totalQuestions}
                </span>
                <span className="text-[10px] text-slate-400 mt-1 block">Full Battery</span>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 text-left">
                <span className="text-[10px] uppercase font-semibold text-purple-400 block">Attempted</span>
                <span className="text-xl font-bold text-purple-300 font-mono mt-0.5 block">
                  {performanceSummary.attempted}
                </span>
                <span className="text-[10px] text-purple-400/80 mt-1 block">
                  {performanceSummary.attemptedRate}% Completed
                </span>
              </div>

              <div className="p-3.5 rounded-2xl bg-emerald-950/30 border border-emerald-500/30 text-left">
                <span className="text-[10px] uppercase font-semibold text-emerald-400 block">Correct</span>
                <span className="text-xl font-bold text-emerald-300 font-mono mt-0.5 block">
                  {performanceSummary.correct}
                </span>
                <span className="text-[10px] text-emerald-400/80 mt-1 block">
                  {Math.round((performanceSummary.correct / performanceSummary.totalQuestions) * 100)}% Total
                </span>
              </div>

              <div className="p-3.5 rounded-2xl bg-rose-950/30 border border-rose-500/30 text-left">
                <span className="text-[10px] uppercase font-semibold text-rose-400 block">Incorrect</span>
                <span className="text-xl font-bold text-rose-300 font-mono mt-0.5 block">
                  {performanceSummary.incorrect}
                </span>
                <span className="text-[10px] text-rose-400/80 mt-1 block">
                  {Math.round((performanceSummary.incorrect / performanceSummary.totalQuestions) * 100)}% Error
                </span>
              </div>
            </div>
          </CardContent>

          <CardFooter className="p-0 pt-4 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
            <span>Untimed Administration</span>
            <span className="text-amber-400 font-medium">
              {performanceSummary.unanswered} Unanswered Items
            </span>
          </CardFooter>
        </Card>
      </div>

      {/* =========================================================================
          SECTION C: COGNITIVE DIMENSION BREAKDOWN
          ========================================================================= */}
      <Card variant="elevated" className="border-slate-800 bg-slate-900/90 shadow-xl p-6">
        <CardHeader className="p-0 pb-4 border-b border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs uppercase font-bold text-purple-400 tracking-wider flex items-center gap-1.5">
                <Brain className="w-4 h-4" />
                Cognitive Subscale Profile
              </span>
              <CardTitle className="text-xl font-bold text-white mt-1">
                Cognitive Dimension Breakdown
              </CardTitle>
            </div>
            <Badge variant="warning" size="sm">
              Illustrative Mock Data
            </Badge>
          </div>
          <CardDescription className="text-xs text-slate-400 mt-1">
            Illustrative mock subscale scores and competency tiers displayed for interface demonstration only.
          </CardDescription>
        </CardHeader>

        <CardContent className="p-0 pt-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {dimensions.map((dim) => {
              const isAdvanced = dim.level === 'Advanced';
              return (
                <div
                  key={dim.id}
                  className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800/80 hover:border-slate-700 transition-all space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-white">
                      {dim.name}
                    </span>
                    <div className="flex items-center space-x-2">
                      <Badge
                        variant={isAdvanced ? 'success' : 'primary'}
                        size="sm"
                      >
                        Mock: {dim.level}
                      </Badge>
                      <span className="text-sm font-extrabold text-white font-mono">
                        {dim.score}
                        <span className="text-slate-500 text-xs font-normal">/100</span>
                      </span>
                    </div>
                  </div>

                  {/* Dimension Horizontal Progress Bar */}
                  <div className="h-2.5 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-700 ${
                        isAdvanced
                          ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                          : 'bg-gradient-to-r from-violet-500 to-indigo-400'
                      }`}
                      style={{ width: `${dim.score}%` }}
                    />
                  </div>

                  <p className="text-xs text-slate-400 leading-relaxed">
                    {dim.description}
                  </p>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* =========================================================================
          SECTIONS D & E: STRENGTHS & AREAS FOR IMPROVEMENT
          ========================================================================= */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* D. Strengths Card */}
        <Card variant="elevated" className="border-emerald-500/20 bg-slate-900/90 shadow-xl p-6">
          <CardHeader className="p-0 pb-4 border-b border-slate-800">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <span className="p-2 rounded-xl bg-emerald-950/50 text-emerald-400 border border-emerald-500/30">
                  <Sparkles className="w-4 h-4" />
                </span>
                <div>
                  <CardTitle className="text-lg font-bold text-white">
                    Identified Strengths
                  </CardTitle>
                  <CardDescription className="text-xs text-slate-400">
                    Illustrative sample strengths generated from mock demonstration data
                  </CardDescription>
                </div>
              </div>
              <Badge variant="warning" size="sm">
                Mock Insights
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="p-0 pt-5 space-y-3.5">
            {strengths.map((item) => (
              <div
                key={item.id}
                className="p-3.5 rounded-2xl bg-emerald-950/20 border border-emerald-500/30 flex items-start space-x-3 text-xs"
              >
                <div className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0 mt-0.5">
                  <Check className="w-3.5 h-3.5" />
                </div>
                <div className="space-y-1">
                  <h4 className="font-bold text-white text-xs sm:text-sm">
                    {item.title}
                  </h4>
                  <p className="text-slate-300 leading-relaxed text-xs">
                    {item.context}
                  </p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* E. Areas for Improvement Card */}
        <Card variant="elevated" className="border-amber-500/20 bg-slate-900/90 shadow-xl p-6">
          <CardHeader className="p-0 pb-4 border-b border-slate-800">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <span className="p-2 rounded-xl bg-amber-950/50 text-amber-400 border border-amber-500/30">
                  <TrendingUp className="w-4 h-4" />
                </span>
                <div>
                  <CardTitle className="text-lg font-bold text-white">
                    Areas for Improvement
                  </CardTitle>
                  <CardDescription className="text-xs text-slate-400">
                    Illustrative sample improvement areas based on demonstration mock scoring
                  </CardDescription>
                </div>
              </div>
              <Badge variant="warning" size="sm">
                Mock Guidance
              </Badge>
            </div>
          </CardHeader>

          <CardContent className="p-0 pt-5 space-y-3.5">
            {areasForImprovement.map((item) => (
              <div
                key={item.id}
                className="p-3.5 rounded-2xl bg-amber-950/20 border border-amber-500/30 flex items-start space-x-3 text-xs"
              >
                <div className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
                  <Target className="w-3.5 h-3.5" />
                </div>
                <div className="space-y-1">
                  <h4 className="font-bold text-white text-xs sm:text-sm">
                    {item.title}
                  </h4>
                  <p className="text-slate-300 leading-relaxed text-xs">
                    {item.action}
                  </p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* =========================================================================
          SECTION F: RECOMMENDATIONS
          ========================================================================= */}
      <Card variant="elevated" className="border-slate-800 bg-slate-900/90 shadow-xl p-6">
        <CardHeader className="p-0 pb-4 border-b border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center space-x-2">
              <span className="p-2 rounded-xl bg-indigo-950/50 text-indigo-400 border border-indigo-500/30">
                <BookOpen className="w-4 h-4" />
              </span>
              <div>
                <CardTitle className="text-lg font-bold text-white">
                  Recommended Learning Activities
                </CardTitle>
                <CardDescription className="text-xs text-slate-400">
                  Tailored exercises to further sharpen and balance your aptitude profile
                </CardDescription>
              </div>
            </div>
            <Badge variant="outline" size="sm">
              Self-Directed Practice
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="p-0 pt-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {recommendations.map((rec) => (
              <div
                key={rec.id}
                className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 hover:border-purple-500/40 transition-all flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Badge variant="primary" size="sm" className="text-[10px]">
                      {rec.focusArea}
                    </Badge>
                    <span className="text-[10px] text-slate-500 font-mono">
                      {rec.difficulty}
                    </span>
                  </div>
                  <h4 className="font-bold text-white text-sm">
                    {rec.activity}
                  </h4>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    {rec.description}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs text-purple-300">
                  <span className="font-medium text-[11px]">Recommended Workout</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </div>
            ))}
          </div>

          {/* Recommendations disclaimer */}
          <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80 text-[11px] text-slate-400 flex items-center gap-2">
            <AlertCircle className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span>
              These suggested exercises are illustrative guidance for cognitive enrichment and do not constitute validated psychological conclusions or academic prescriptions.
            </span>
          </div>
        </CardContent>
      </Card>

      {/* =========================================================================
          SECTION G: EXPANDED FULL REPORT SECTION (ACCORDION / MODAL CONTENT)
          ========================================================================= */}
      {showFullReport && (
        <Card variant="default" className="border-purple-500/30 bg-slate-950/80 shadow-2xl p-6 space-y-6 animate-in slide-in-from-top-4 duration-200">
          <div className="flex items-center justify-between border-b border-slate-800 pb-4">
            <div className="flex items-center space-x-2">
              <span className="p-2 rounded-xl bg-purple-950 text-purple-300 border border-purple-500/30">
                <GraduationCap className="w-5 h-5" />
              </span>
              <div>
                <h3 className="text-lg font-bold text-white">Full Comprehensive Diagnostic Dossier</h3>
                <p className="text-xs text-slate-400">
                  Advanced psychometric norm mapping, career alignment indicators, and methodology documentation
                </p>
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowFullReport(false)}
            >
              Close Dossier
            </Button>
          </div>

          {/* Academic & University Stream Alignment */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-xs uppercase font-bold text-purple-400 tracking-wider flex items-center gap-1.5">
                  <Compass className="w-4 h-4" />
                  General Career & Academic Pathways for Exploration
                </h4>
                <p className="text-xs text-slate-400 mt-1">
                  These domains represent general exploration suggestions to inspire learning and discovery. They are <strong>not</strong> conclusions or definitive suitability determinations established by the assessment.
                </p>
              </div>
              <Badge variant="outline" size="sm">
                Exploration Suggestions Only
              </Badge>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {resultsData.careerAlignments.map((ca, idx) => (
                <div key={idx} className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <Badge variant="primary" size="sm">
                      {ca.explorationCategory}
                    </Badge>
                  </div>
                  <h5 className="font-bold text-white text-xs sm:text-sm">
                    {ca.domain}
                  </h5>
                  <div className="space-y-1 pt-1">
                    <span className="text-[10px] uppercase text-slate-500 font-semibold block">Sample Pathways to Explore:</span>
                    <ul className="text-xs text-slate-300 space-y-0.5">
                      {ca.sampleRoles.map((role, rIdx) => (
                        <li key={rIdx} className="flex items-center gap-1">
                          <span className="w-1 h-1 rounded-full bg-purple-400" />
                          {role}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <span className="text-[10px] text-slate-500 italic block pt-1 border-t border-slate-800/60">
                    Exploratory domain suggestion — not an assessment conclusion.
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Psychometric Architecture & Future Calibration Note */}
          <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 text-xs space-y-2 text-slate-300">
            <span className="font-semibold text-white block flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              Methodology & Scoring Architecture Note (Demonstration Status)
            </span>
            <p className="leading-relaxed text-slate-400">
              This demonstration report displays static unweighted mock scores for interface and user-experience evaluation.
              Advanced psychometric models such as Item Response Theory (IRT), Computerized Adaptive Testing (CAT), and standardized normative population tables are future development considerations and are <strong>not</strong> currently implemented or active in this evaluation.
              All displayed values are illustrative and do not reflect psychometric calibration or clinical analysis.
            </p>
          </div>
        </Card>
      )}

      {/* =========================================================================
          SECTION H: ACTION BUTTONS (RETAKE, DASHBOARD, VIEW REPORT)
          ========================================================================= */}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4 border-t border-slate-800">
        <Button
          variant="primary"
          size="lg"
          leftIcon={<RotateCcw className="w-4 h-4" />}
          onClick={onRetakeTest}
          className="w-full sm:w-auto shadow-lg shadow-purple-900/40"
        >
          Retake Assessment
        </Button>

        {onNavigateView && (
          <Button
            variant="secondary"
            size="lg"
            rightIcon={<ArrowRight className="w-4 h-4" />}
            onClick={() => onNavigateView('dashboard')}
            className="w-full sm:w-auto"
          >
            Return to Dashboard
          </Button>
        )}

        <Button
          variant="outline"
          size="lg"
          leftIcon={<Award className="w-4 h-4" />}
          onClick={() => setShowFullReport(!showFullReport)}
          className="w-full sm:w-auto"
        >
          {showFullReport ? 'Collapse Full Report' : 'View Full Report'}
        </Button>
      </div>

      {/* =========================================================================
          OPTIONAL DISCRETE DEVELOPER QA REVIEW
          "Ensure the engineering-only QA toggle is unavailable in production builds."
          Visible ONLY in local development environments (import.meta.env.DEV).
          ========================================================================= */}
      {import.meta.env.DEV && reviewSummary?.items && reviewSummary.items.length > 0 && (
        <div className="pt-8 border-t border-slate-800/60">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setShowDeveloperQa(!showDeveloperQa)}
              className="text-xs text-slate-500 hover:text-slate-400 font-mono flex items-center gap-2 cursor-pointer transition-colors"
            >
              <FileQuestion className="w-3.5 h-3.5" />
              <span>[Engineering Only] Toggle QA Question-by-Question DB Inspection ({reviewSummary.items.length} items)</span>
              {showDeveloperQa ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>

          {showDeveloperQa && (
            <div className="mt-4 p-4 rounded-2xl bg-slate-950/80 border border-slate-800/80 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800 text-xs">
                <div>
                  <span className="font-semibold text-amber-300 block">Developer QA Review Breakdown</span>
                  <span className="text-[11px] text-slate-400">
                    Live candidate responses evaluated against stored MongoDB answer keys and pedagogical rationales.
                  </span>
                </div>
                <div className="flex items-center space-x-1 bg-slate-900 p-1 rounded-lg border border-slate-800">
                  <button
                    type="button"
                    onClick={() => setQaFilter('all')}
                    className={`px-2 py-0.5 rounded text-[11px] ${qaFilter === 'all' ? 'bg-purple-600 text-white' : 'text-slate-400'}`}
                  >
                    All ({qaItems.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setQaFilter('correct')}
                    className={`px-2 py-0.5 rounded text-[11px] ${qaFilter === 'correct' ? 'bg-emerald-600 text-white' : 'text-slate-400'}`}
                  >
                    Correct ({reviewSummary.correctCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setQaFilter('incorrect')}
                    className={`px-2 py-0.5 rounded text-[11px] ${qaFilter === 'incorrect' ? 'bg-rose-600 text-white' : 'text-slate-400'}`}
                  >
                    Incorrect ({reviewSummary.attemptedCount - reviewSummary.correctCount})
                  </button>
                </div>
              </div>

              <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                {filteredQaItems.map((item) => (
                  <div
                    key={item.questionId}
                    className="p-3 rounded-xl bg-slate-900/60 border border-slate-800/80 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-purple-300">{item.questionCode}</span>
                      <Badge variant={item.isCorrect ? 'success' : 'danger'} size="sm">
                        {item.isCorrect ? 'Correct' : 'Incorrect'}
                      </Badge>
                    </div>
                    <p className="text-white font-medium">{item.title}</p>
                    <p className="text-slate-400 text-[11px]">{item.promptText}</p>
                    <div className="text-[11px] space-x-3 pt-1">
                      <span className="text-slate-400">
                        Selected: <strong className="text-white">{item.selectedOptionId || 'None'}</strong>
                      </span>
                      <span className="text-emerald-400">
                        Correct: <strong className="font-mono">{item.correctOptionId}</strong>
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 italic pt-1 border-t border-slate-800">
                      Rationale: {item.explanation}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
