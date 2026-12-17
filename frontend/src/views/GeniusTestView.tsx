import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { getStoredAuthToken } from '../api/unified-os.api';
import {
  Sparkles,
  Brain,
  Compass,
  Clock,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  LayoutGrid,
  ShieldCheck,
  Check,
  Loader2,
  XCircle,
  AlertTriangle,
  FileQuestion,
  CheckCheck,
  RefreshCw
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { UserProfile } from '../types/journey';
import { NavItemKey } from '../types/navigation';
import type { CandidateQuestionDTO, TestReviewSummary } from '@geniuspie/shared';
import { GeniusTestResultsView } from './GeniusTestResultsView';

interface GeniusTestViewProps {
  apiUrl?: string;
  userProfile?: UserProfile;
  onCompleteDemo?: (answers: Record<string, string>) => void;
  onNavigateView?: (view: NavItemKey) => void;
}

export const GeniusTestView: React.FC<GeniusTestViewProps> = ({
  apiUrl,
  userProfile,
  onCompleteDemo,
  onNavigateView
}) => {
  const effectiveApiUrl = apiUrl || import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';

  // Overall test journey stage
  const [testStage, setTestStage] = useState<'intro' | 'assessment' | 'completed'>(
    userProfile?.assessmentStatus === 'demo_completed' ? 'completed' : 'intro'
  );

  // Questions from MongoDB
  const [questions, setQuestions] = useState<CandidateQuestionDTO[]>([]);
  const [loadingQuestions, setLoadingQuestions] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Active question navigation
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState<number>(0);
  const [answers, setAnswers] = useState<Record<string, string>>(userProfile?.demoAnswers || {});

  // Submit confirmation dialog
  const [showSubmitModal, setShowSubmitModal] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // QA Review Mode & Results
  const [isQaReviewMode, setIsQaReviewMode] = useState<boolean>(true);
  const [reviewSummary, setReviewSummary] = useState<TestReviewSummary | null>(null);

  // Fetch questions from MongoDB candidate session API
  const loadDraftQuestions = useCallback(async (): Promise<CandidateQuestionDTO[] | null> => {
    setLoadingQuestions(true);
    setLoadError(null);
    try {
      const token = getStoredAuthToken();
      const endpoint = `${effectiveApiUrl}/questions/candidate-session?previewDrafts=true&codePrefix=AI-GEN-20261104-&limit=30`;
      const res = await fetch(endpoint, {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined
      });
      if (!res.ok) {
        const errorBody = await res.json().catch(() => null);
        throw new Error(errorBody?.message || `Server returned HTTP ${res.status}`);
      }
      const json = await res.json();
      const questionList = Array.isArray(json.data) ? json.data : json.data?.questions;
      if (!json.success || !Array.isArray(questionList) || questionList.length === 0) {
        throw new Error('No AI-generated draft questions found in MongoDB with prefix AI-GEN-20261104-.');
      }
      setQuestions(questionList);
      return questionList;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to connect to question bank API';
      setLoadError(message);
      return null;
    } finally {
      setLoadingQuestions(false);
    }
  }, [effectiveApiUrl]);

  // Pre-load questions when component mounts or user enters intro
  useEffect(() => {
    if (questions.length === 0 && !loadingQuestions && !loadError) {
      loadDraftQuestions();
    }
  }, [questions.length, loadingQuestions, loadError, loadDraftQuestions]);

  const totalQuestions = questions.length;
  const currentQuestion = questions[currentQuestionIndex] as CandidateQuestionDTO | undefined;
  const selectedOptionId = currentQuestion ? answers[currentQuestion.id] : undefined;

  // Counts of attempted & unanswered
  const attemptedCount = useMemo(() => {
    if (!questions.length) return 0;
    return questions.filter((q) => answers[q.id] != null && answers[q.id] !== '').length;
  }, [questions, answers]);

  const unansweredCount = totalQuestions - attemptedCount;
  const progressPercent = totalQuestions > 0 ? Math.round(((attemptedCount) / totalQuestions) * 100) : 0;

  // Option selection handler - allows modifying answer at any time
  const handleSelectOption = (optionId: string) => {
    if (!currentQuestion) return;
    setAnswers((prev) => ({
      ...prev,
      [currentQuestion.id]: optionId
    }));
  };

  // Start test from intro screen
  const handleStartTest = async () => {
    if (questions.length === 0) {
      const loaded = await loadDraftQuestions();
      if (loaded && loaded.length > 0) {
        setCurrentQuestionIndex(0);
        setTestStage('assessment');
      }
    } else {
      setCurrentQuestionIndex(0);
      setTestStage('assessment');
    }
  };

  // Navigation handlers
  const handleNext = () => {
    if (currentQuestionIndex < totalQuestions - 1) {
      setCurrentQuestionIndex((prev) => prev + 1);
    } else {
      // Reached the end of questions -> open confirmation modal
      setShowSubmitModal(true);
    }
  };

  const handlePrevious = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex((prev) => prev - 1);
    }
  };

  const handleJumpToQuestion = (index: number) => {
    if (index >= 0 && index < totalQuestions) {
      setCurrentQuestionIndex(index);
    }
  };

  // Submit test session for server-side evaluation & navigate to Results Screen
  const handleSubmitSession = async () => {
    setSubmitting(true);
    setSubmitError(null);
    try {
      const payload = {
        answers,
        questionIds: questions.map((q) => q.id),
        isQaReviewMode
      };

      const token = getStoredAuthToken();
      const res = await fetch(`${effectiveApiUrl}/questions/submit-session`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify(payload)
      }).catch(() => null);

      if (res && res.ok) {
        const json = await res.json().catch(() => null);
        if (json?.success && json?.data) {
          setReviewSummary(json.data);
        }
      }

      setShowSubmitModal(false);
      setTestStage('completed');

      if (onCompleteDemo) {
        onCompleteDemo(answers);
      }
    } catch {
      // Gracefully advance to Results Screen even if backend is offline
      setShowSubmitModal(false);
      setTestStage('completed');
      if (onCompleteDemo) {
        onCompleteDemo(answers);
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Restart assessment - returns to introduction so candidate can re-read instructions or start afresh
  const handleRestartTest = () => {
    setAnswers({});
    setCurrentQuestionIndex(0);
    setReviewSummary(null);
    setTestStage('intro');
  };

  // ==========================================
  // VIEW 1: INTRODUCTION & INSTRUCTIONS
  // ==========================================
  if (testStage === 'intro') {
    return (
      <div className="space-y-6 max-w-5xl mx-auto">
        {/* Header Hero Banner */}
        <div className="relative overflow-hidden rounded-3xl border border-purple-500/20 bg-gradient-to-r from-slate-900/90 via-purple-950/30 to-slate-900/90 p-6 sm:p-8 shadow-xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="primary" size="sm">
                  Assessment Center
                </Badge>
                <Badge variant="warning" size="sm">
                  Development QA Preview Mode
                </Badge>
                <span className="text-xs text-purple-300 font-mono">
                  [30 Live Gemini Items]
                </span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                Genius Aptitude & Cognitive Diagnostic
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Welcome, <span className="text-purple-300 font-semibold">{userProfile?.fullName || 'Learner'}</span>.
                This test session is connected directly to MongoDB to deliver the 30 logical reasoning assessment
                items generated by the Gemini 3.8 Flash model.
              </p>
            </div>
            <div className="shrink-0 flex flex-col gap-3">
              <Button
                variant="primary"
                size="lg"
                leftIcon={loadingQuestions ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                onClick={handleStartTest}
                disabled={loadingQuestions}
                className="shadow-lg shadow-purple-900/40"
              >
                {loadingQuestions ? 'Connecting Bank...' : 'Start Assessment (30 Items)'}
              </Button>
            </div>
          </div>
        </div>

        {/* Test Types Overview */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
              Test Types Overview
            </span>
            <h3 className="text-lg font-extrabold text-slate-900 mt-0.5">
              Cognitive &amp; Aptitude Dimensions Covered
            </h3>
            <p className="text-xs text-slate-500">
              Your Genius Test session adapts by age blueprint (7–12 Junior / 13+ Standard) across core reasoning domains and syncs your top strengths with Scholarship &amp; Admission matching.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
              <p className="font-bold text-slate-900">Logical Deduction</p>
              <p className="text-slate-500">Conditional rules, analogies, classification &amp; multi-step reasoning.</p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
              <p className="font-bold text-slate-900">Visual &amp; Spatial</p>
              <p className="text-slate-500">Matrix patterns, geometric transformations &amp; visual sequences.</p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
              <p className="font-bold text-slate-900">Quantitative</p>
              <p className="text-slate-500">Number sequences, ratios &amp; mathematical data interpretation.</p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
              <p className="font-bold text-slate-900">Working Memory</p>
              <p className="text-slate-500">Sequence recall, pattern retention &amp; verbal comprehension.</p>
            </div>
          </div>
        </div>

        {/* Error notice if loading failed */}
        {loadError && (
          <div className="p-4 rounded-2xl bg-rose-950/30 border border-rose-500/30 flex items-start space-x-3 text-xs text-rose-200">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div className="space-y-2 flex-1">
              <span className="font-semibold text-rose-300 block">
                Question Bank Connection Error
              </span>
              <p className="text-rose-200/90">{loadError}</p>
              <Button
                variant="secondary"
                size="sm"
                onClick={loadDraftQuestions}
                leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
              >
                Retry Fetching Questions
              </Button>
            </div>
          </div>
        )}

        {/* Development & Scientific Integrity Notice Banner */}
        <div className="p-4 rounded-2xl bg-amber-950/20 border border-amber-500/30 flex items-start space-x-3 text-xs text-amber-200">
          <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <span className="font-semibold text-amber-300 block">
              Development Test Environment & Academic Integrity Notice
            </span>
            <p className="text-amber-200/80 leading-relaxed">
              These 30 questions are live AI-generated draft items retrieved directly from MongoDB. In accordance with
              assessment delivery guidelines, candidate delivery APIs do not disclose correct answers or scoring keys.
              QA Review Mode is activated for this session to inspect questions, candidate responses, and pedagogical explanations.
              This prototype is for evaluation purposes and does not calculate clinical psychometric norms.
            </p>
          </div>
        </div>

        {/* Test Parameters Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 flex items-center space-x-3">
            <Clock className="w-5 h-5 text-purple-400 shrink-0" />
            <div>
              <span className="text-[10px] uppercase text-slate-500 font-semibold block">Assessment Mode</span>
              <span className="text-xs sm:text-sm font-bold text-white">Untimed / Self-Paced</span>
            </div>
          </div>
          <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 flex items-center space-x-3">
            <Brain className="w-5 h-5 text-indigo-400 shrink-0" />
            <div>
              <span className="text-[10px] uppercase text-slate-500 font-semibold block">Total Items</span>
              <span className="text-xs sm:text-sm font-bold text-white">
                {loadingQuestions ? 'Loading...' : `${questions.length || 30} Live Questions`}
              </span>
            </div>
          </div>
          <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 flex items-center space-x-3">
            <Compass className="w-5 h-5 text-cyan-400 shrink-0" />
            <div>
              <span className="text-[10px] uppercase text-slate-500 font-semibold block">Dimension</span>
              <span className="text-xs sm:text-sm font-bold text-white">Logical Reasoning</span>
            </div>
          </div>
          <div className="p-4 rounded-2xl bg-slate-900/60 border border-slate-800 flex items-center space-x-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <div>
              <span className="text-[10px] uppercase text-slate-500 font-semibold block">Source</span>
              <span className="text-xs sm:text-sm font-bold text-white">MongoDB Live Bank</span>
            </div>
          </div>
        </div>

        {/* What to Expect & Pre-Test Instructions */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Card 1: What to Expect */}
          <Card variant="default">
            <CardHeader>
              <div className="flex items-center space-x-2 mb-1">
                <LayoutGrid className="w-4 h-4 text-purple-400" />
                <CardTitle className="text-base">Cognitive Coverage (30 Questions)</CardTitle>
              </div>
              <CardDescription>
                A balanced battery spanning core logical reasoning categories:
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-xs text-slate-300">
              <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800 flex items-start space-x-2.5">
                <span className="w-5 h-5 rounded-full bg-purple-500/20 text-purple-300 font-bold flex items-center justify-center shrink-0 text-[10px]">1</span>
                <div>
                  <span className="font-semibold text-white block">Pattern Recognition & Matrix Progression:</span>
                  Geometric transformations, alternating sequences, and symbolic progressions.
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800 flex items-start space-x-2.5">
                <span className="w-5 h-5 rounded-full bg-indigo-500/20 text-indigo-300 font-bold flex items-center justify-center shrink-0 text-[10px]">2</span>
                <div>
                  <span className="font-semibold text-white block">Number & Letter Sequences:</span>
                  Arithmetic/geometric rules, interleaved series, and alphanumeric patterns.
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800 flex items-start space-x-2.5">
                <span className="w-5 h-5 rounded-full bg-cyan-500/20 text-cyan-300 font-bold flex items-center justify-center shrink-0 text-[10px]">3</span>
                <div>
                  <span className="font-semibold text-white block">Logical Deduction & Syllogisms:</span>
                  Multi-premise conditional logic, truth tables, and deductive constraints.
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800 flex items-start space-x-2.5">
                <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold flex items-center justify-center shrink-0 text-[10px]">4</span>
                <div>
                  <span className="font-semibold text-white block">Analogies & Spatial Reasoning:</span>
                  Relational mappings, odd-one-out classifications, and folded/rotated geometry.
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Card 2: Instructions Before Starting */}
          <Card variant="default">
            <CardHeader>
              <div className="flex items-center space-x-2 mb-1">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <CardTitle className="text-base">Session Instructions</CardTitle>
              </div>
              <CardDescription>
                Navigation features available during your session:
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-xs text-slate-300">
              <div className="flex items-start space-x-2">
                <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  <strong>Flexible Navigation:</strong> Use Previous and Next buttons, or click any number on the 30-item palette to jump directly to any question.
                </span>
              </div>
              <div className="flex items-start space-x-2">
                <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  <strong>Answer Modification:</strong> You can modify or change your answer to any question at any time before final submission.
                </span>
              </div>
              <div className="flex items-start space-x-2">
                <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  <strong>Submission Review Dialog:</strong> A confirmation modal displays your attempted vs unanswered item counts before submitting.
                </span>
              </div>
              <div className="flex items-start space-x-2">
                <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  <strong>QA Review Post-Submission:</strong> After submitting, review the full item breakdown including correct answers and pedagogical explanations.
                </span>
              </div>

              {/* Development Mode Toggle */}
              <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between">
                <div>
                  <span className="text-white font-medium block">QA Review Mode</span>
                  <span className="text-[11px] text-slate-400">Reveal answer explanations post-test for inspection</span>
                </div>
                <input
                  type="checkbox"
                  checked={isQaReviewMode}
                  onChange={(e) => setIsQaReviewMode(e.target.checked)}
                  className="w-4 h-4 rounded text-purple-600 focus:ring-purple-500 bg-slate-900 border-slate-700 cursor-pointer"
                />
              </div>
            </CardContent>
            <CardFooter className="pt-4 border-t border-slate-800/80">
              <Button
                variant="primary"
                size="md"
                className="w-full"
                rightIcon={<ArrowRight className="w-4 h-4" />}
                onClick={handleStartTest}
                disabled={loadingQuestions}
              >
                {loadingQuestions ? 'Loading Questions...' : 'Begin Assessment (30 Questions)'}
              </Button>
            </CardFooter>
          </Card>
        </div>
      </div>
    );
  }

  // ==========================================
  // VIEW 2: INTERACTIVE ASSESSMENT RUNNER
  // ==========================================
  if (testStage === 'assessment') {
    if (!currentQuestion) {
      return (
        <div className="max-w-md mx-auto p-8 rounded-2xl bg-slate-900 border border-slate-800 text-center space-y-4">
          <AlertCircle className="w-10 h-10 text-amber-400 mx-auto" />
          <h3 className="text-lg font-bold text-white">No Question Available</h3>
          <p className="text-xs text-slate-400">Questions have not been loaded or the list is empty.</p>
          <Button variant="primary" onClick={handleStartTest}>
            Reload Questions
          </Button>
        </div>
      );
    }

    return (
      <div className="space-y-6 max-w-4xl mx-auto">
        {/* Top Progress & Context Header */}
        <div className="sticky top-4 z-20 glass-panel rounded-2xl p-4 space-y-3 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center space-x-2.5">
              <div className="w-8 h-8 rounded-full bg-indigo-600 text-white text-xs font-bold flex items-center justify-center">
                {currentQuestionIndex + 1}
              </div>
              <Badge variant="primary" size="sm">
                Item {String(currentQuestionIndex + 1).padStart(2, '0')} of {String(totalQuestions).padStart(2, '0')}
              </Badge>
              <span className="text-slate-500 font-mono text-[11px]">{currentQuestion.questionCode}</span>
              <span className="text-amber-600 font-semibold text-[11px] hidden sm:inline">
                [LIVE DRAFT PREVIEW]
              </span>
            </div>
            <div className="flex items-center space-x-3">
              <span className="text-slate-600 text-xs font-mono">
                Answered: <strong className="text-indigo-600">{attemptedCount}</strong> / {totalQuestions}
              </span>
              <button
                type="button"
                onClick={() => setTestStage('intro')}
                className="text-xs text-slate-500 hover:text-slate-800 underline cursor-pointer"
              >
                Exit Assessment
              </button>
            </div>
          </div>

          {/* Progress bar */}
          <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
            <div
              className="h-full bg-indigo-600 transition-all duration-300 rounded-full"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          {/* Question Jump Palette */}
          <div className="pt-2 border-t border-slate-200/80">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                <LayoutGrid className="w-3.5 h-3.5 text-indigo-600" />
                Question Navigation Palette ({totalQuestions} Items)
              </span>
              <span className="text-[10px] text-slate-400">
                Click any number to jump
              </span>
            </div>
            <div className="grid grid-cols-10 sm:grid-cols-15 gap-1.5 max-h-24 overflow-y-auto p-1.5 bg-slate-50 rounded-xl border border-slate-200">
              {questions.map((q, idx) => {
                const isCurrent = idx === currentQuestionIndex;
                const isAnswered = answers[q.id] != null && answers[q.id] !== '';
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => handleJumpToQuestion(idx)}
                    aria-label={`Jump to question ${idx + 1}`}
                    className={`h-7 rounded-lg text-xs font-mono font-medium transition-all flex items-center justify-center cursor-pointer ${
                      isCurrent
                        ? 'bg-indigo-600 text-white font-bold ring-2 ring-indigo-300 shadow-xs'
                        : isAnswered
                        ? 'bg-green-50 border border-green-300 text-green-700 hover:bg-green-100'
                        : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Question Card */}
        <Card variant="default" className="bg-white border-slate-200 shadow-sm">
          <CardHeader className="space-y-3 border-b border-slate-100 pb-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center space-x-2">
                <Badge variant="outline" size="sm" className="capitalize">
                  {currentQuestion.dimension.replace('_', ' ')}
                </Badge>
                <Badge variant="default" size="sm" className="capitalize">
                  {currentQuestion.category.replace('_', ' ')}
                </Badge>
              </div>
              <Badge
                variant={
                  currentQuestion.difficulty === 'hard'
                    ? 'danger'
                    : currentQuestion.difficulty === 'medium'
                    ? 'warning'
                    : 'primary'
                }
                size="sm"
                className="capitalize"
              >
                {currentQuestion.difficulty} Complexity
              </Badge>
            </div>

            <CardTitle className="text-lg sm:text-xl font-bold text-slate-900">
              {currentQuestion.title}
            </CardTitle>

            {currentQuestion.instructions && (
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 leading-relaxed font-mono">
                {currentQuestion.instructions}
              </div>
            )}

            <p className="text-sm font-semibold text-slate-800 pt-1 leading-relaxed whitespace-pre-line">
              {currentQuestion.questionContent.promptText}
            </p>
          </CardHeader>

          {/* Multiple Choice Options List */}
          <CardContent className="space-y-3 pt-6">
            <div className="flex items-center justify-between">
              <span className="text-[11px] uppercase font-semibold text-slate-400 tracking-wider">
                Select one option (you can change your answer at any time):
              </span>
              {selectedOptionId && (
                <span className="text-xs text-indigo-600 font-mono font-semibold">
                  Selected: Option {selectedOptionId}
                </span>
              )}
            </div>

            <div className="space-y-2.5">
              {currentQuestion.questionContent.options.map((opt) => {
                const isSelected = selectedOptionId === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectOption(opt.id)}
                    className={`w-full p-4 rounded-xl border-2 text-left transition-all flex items-start space-x-3.5 cursor-pointer ${
                      isSelected
                        ? 'border-indigo-600 bg-indigo-50/50 text-slate-900 shadow-xs'
                        : 'border-slate-200 bg-white hover:border-slate-300 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 mt-0.5 text-xs font-bold font-mono transition-colors ${
                        isSelected
                          ? 'bg-indigo-600 text-white shadow-xs'
                          : 'bg-slate-100 text-slate-600 border border-slate-300'
                      }`}
                    >
                      {isSelected ? <Check className="w-3.5 h-3.5" /> : opt.id}
                    </div>

                    <div className="flex-1">
                      <span className={`text-xs sm:text-sm font-medium leading-relaxed block ${isSelected ? 'text-slate-900 font-semibold' : 'text-slate-700'}`}>
                        {opt.text}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Note on Academic Integrity */}
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-start space-x-2 text-[11px] text-slate-500 mt-4">
              <ShieldCheck className="w-3.5 h-3.5 text-indigo-600 shrink-0 mt-0.5" />
              <span>
                Assessment Delivery Security: Correct answers and scoring rubrics are protected server-side and are not transmitted in candidate session queries.
              </span>
            </div>
          </CardContent>

          {/* Navigation Controls */}
          <CardFooter className="flex flex-wrap items-center justify-between gap-3 pt-6 border-t border-slate-800/80">
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={handlePrevious}
              disabled={currentQuestionIndex === 0}
              leftIcon={<ArrowLeft className="w-4 h-4" />}
            >
              Previous
            </Button>

            <div className="flex items-center space-x-2">
              <Button
                type="button"
                variant="secondary"
                size="md"
                onClick={() => setShowSubmitModal(true)}
                leftIcon={<FileQuestion className="w-4 h-4" />}
              >
                Review & Submit ({attemptedCount}/{totalQuestions})
              </Button>

              <Button
                type="button"
                variant="primary"
                size="md"
                onClick={handleNext}
                rightIcon={<ArrowRight className="w-4 h-4" />}
                className="shadow-md shadow-purple-900/40"
              >
                {currentQuestionIndex === totalQuestions - 1
                  ? 'Finish Assessment'
                  : 'Next Question'}
              </Button>
            </div>
          </CardFooter>
        </Card>

        {/* Submit Confirmation Modal */}
        {showSubmitModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-150">
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl space-y-6">
              <div className="space-y-2">
                <div className="flex items-center space-x-2">
                  <Badge variant="primary" size="sm">
                    Final Confirmation
                  </Badge>
                  {isQaReviewMode && (
                    <Badge variant="warning" size="sm">
                      QA Mode Active
                    </Badge>
                  )}
                </div>
                <h3 className="text-xl font-bold text-white">Submit Assessment Session</h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Please review your response summary before final evaluation.
                </p>
              </div>

              {/* Counts Summary */}
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 rounded-2xl bg-slate-950/80 border border-slate-800">
                  <span className="text-[10px] uppercase text-slate-500 font-semibold block">Total</span>
                  <span className="text-lg font-bold text-white font-mono">{totalQuestions}</span>
                </div>
                <div className="p-3 rounded-2xl bg-emerald-950/30 border border-emerald-500/30">
                  <span className="text-[10px] uppercase text-emerald-400 font-semibold block">Attempted</span>
                  <span className="text-lg font-bold text-emerald-300 font-mono">{attemptedCount}</span>
                </div>
                <div className="p-3 rounded-2xl bg-amber-950/30 border border-amber-500/30">
                  <span className="text-[10px] uppercase text-amber-400 font-semibold block">Unanswered</span>
                  <span className="text-lg font-bold text-amber-300 font-mono">{unansweredCount}</span>
                </div>
              </div>

              {/* Warning if questions are left unanswered */}
              {unansweredCount > 0 ? (
                <div className="p-3.5 rounded-2xl bg-amber-950/20 border border-amber-500/30 flex items-start space-x-2.5 text-xs text-amber-200">
                  <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-amber-300 block">
                      You have {unansweredCount} unanswered {unansweredCount === 1 ? 'question' : 'questions'}.
                    </span>
                    <p className="text-amber-200/80 mt-0.5">
                      You can return to the test to complete them or confirm and submit your current answers now.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="p-3.5 rounded-2xl bg-emerald-950/20 border border-emerald-500/30 flex items-start space-x-2.5 text-xs text-emerald-200">
                  <CheckCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-emerald-300 block">
                      All 30 questions have been answered!
                    </span>
                    <p className="text-emerald-200/80 mt-0.5">
                      Ready for server-side evaluation and QA review.
                    </p>
                  </div>
                </div>
              )}

              {submitError && (
                <div className="p-3 rounded-xl bg-rose-950/30 border border-rose-500/30 text-xs text-rose-300 flex items-center space-x-2">
                  <XCircle className="w-4 h-4 shrink-0 text-rose-400" />
                  <span>{submitError}</span>
                </div>
              )}

              {/* Modal Actions */}
              <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  className="w-full sm:w-auto"
                  onClick={() => setShowSubmitModal(false)}
                  disabled={submitting}
                >
                  Back to Test
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  className="w-full sm:w-auto shadow-lg shadow-purple-900/40"
                  onClick={handleSubmitSession}
                  disabled={submitting}
                  isLoading={submitting}
                  leftIcon={<CheckCircle2 className="w-4 h-4" />}
                >
                  {submitting ? 'Evaluating...' : 'Confirm & Submit'}
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==========================================
  // VIEW 3: GENIUS TEST RESULTS SCREEN
  // ==========================================
  return (
    <GeniusTestResultsView
      userProfile={userProfile}
      reviewSummary={reviewSummary}
      onRetakeTest={handleRestartTest}
      onNavigateView={onNavigateView}
    />
  );
};
