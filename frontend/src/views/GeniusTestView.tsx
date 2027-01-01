import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  startCandidateSession,
  fetchActiveAttempt,
  saveAttemptAnswersApi,
  submitAttemptApi,
  fetchLatestAssessmentResult,
  ApiClientError
} from '../api/unified-os.api';
import {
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
  RefreshCw,
  WifiOff,
  PlayCircle
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { UserProfile } from '../types/journey';
import { NavItemKey } from '../types/navigation';
import type {
  AssessmentResultDTO,
  AttemptAnswerItem,
  AttemptTimingState,
  CandidateQuestionDTO,
  ResumeAttemptDTO,
  TestReviewSummary
} from '@geniuspie/shared';
import { GeniusTestResultsView } from './GeniusTestResultsView';
import { PreTestWizard } from '../components/assessment/PreTestWizard';
import { useAuth } from '../context/AuthContext';

interface GeniusTestViewProps {
  apiUrl?: string;
  userProfile?: UserProfile;
  onCompleteDemo?: (answers: Record<string, string>) => void;
  onNavigateView?: (view: NavItemKey) => void;
}

type SaveStatus = 'idle' | 'saving' | 'saved' | 'offline' | 'error';

interface ScopedAttemptDraft {
  answers: Record<string, string>;
  timeSpentMsByQuestion: Record<string, number>;
  lastVisitedIndex: number;
  updatedAt: string;
}

function getScopedDraftKey(userId: string | undefined, attemptId: string): string {
  return `geniuspie_attempt_draft:${userId || 'guest'}:${attemptId}`;
}

function readScopedDraft(userId: string | undefined, attemptId: string): ScopedAttemptDraft | null {
  try {
    const raw = window.localStorage.getItem(getScopedDraftKey(userId, attemptId));
    if (!raw) return null;
    return JSON.parse(raw) as ScopedAttemptDraft;
  } catch {
    return null;
  }
}

function writeScopedDraft(
  userId: string | undefined,
  attemptId: string,
  draft: ScopedAttemptDraft
): void {
  try {
    window.localStorage.setItem(getScopedDraftKey(userId, attemptId), JSON.stringify(draft));
  } catch {
    // Ignore storage quota errors
  }
}

function clearScopedDraft(userId: string | undefined, attemptId: string): void {
  try {
    window.localStorage.removeItem(getScopedDraftKey(userId, attemptId));
  } catch {
    // Ignore storage errors
  }
}

function formatCountdownMs(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const GeniusTestView: React.FC<GeniusTestViewProps> = ({
  userProfile,
  onCompleteDemo,
  onNavigateView
}) => {
  const { user: authUser } = useAuth();
  const scopedUserId = authUser?.id || 'guest';
  // Overall test journey stage
  const [testStage, setTestStage] = useState<'intro' | 'pretest' | 'assessment' | 'completed'>(
    userProfile?.assessmentStatus === 'demo_completed' ? 'completed' : 'intro'
  );

  // Active blueprint age group & persisted attempt/result
  const [selectedAgeGroup, setSelectedAgeGroup] = useState<'7-12' | '13-plus'>('13-plus');
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [persistedResult, setPersistedResult] = useState<AssessmentResultDTO | null>(null);
  const [activeResumeAttempt, setActiveResumeAttempt] = useState<ResumeAttemptDTO | null>(null);
  const [checkingActiveAttempt, setCheckingActiveAttempt] = useState<boolean>(false);
  const [timingState, setTimingState] = useState<AttemptTimingState | null>(null);
  const [remainingMs, setRemainingMs] = useState<number | null>(null);
  const [attemptExpiredNotice, setAttemptExpiredNotice] = useState<string | null>(null);

  // Questions from MongoDB
  const [questions, setQuestions] = useState<CandidateQuestionDTO[]>([]);
  const [loadingQuestions, setLoadingQuestions] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Active question navigation & answers
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState<number>(0);
  const [answers, setAnswers] = useState<Record<string, string>>(userProfile?.demoAnswers || {});
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');

  // Auto-save & active time tracking refs
  const dirtyQuestionIdsRef = useRef<Set<string>>(new Set());
  const latestAnswersRef = useRef<Record<string, string>>(answers);
  const timeSpentMsRef = useRef<Record<string, number>>({});
  const currentIndexRef = useRef<number>(0);
  const saveSequenceRef = useRef<number>(0);
  const latestAppliedSeqRef = useRef<number>(0);
  const debounceTimerRef = useRef<number | null>(null);
  const retryTimerRef = useRef<number | null>(null);
  const isSavingRef = useRef<boolean>(false);
  const questionActiveStartRef = useRef<number | null>(null);
  const serverClockOffsetMsRef = useRef<number>(0);

  // Submit confirmation dialog
  const [showSubmitModal, setShowSubmitModal] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // QA Review Mode & Results
  const [isQaReviewMode, setIsQaReviewMode] = useState<boolean>(false);
  const [reviewSummary, setReviewSummary] = useState<TestReviewSummary | null>(null);

  useEffect(() => {
    latestAnswersRef.current = answers;
  }, [answers]);

  useEffect(() => {
    currentIndexRef.current = currentQuestionIndex;
  }, [currentQuestionIndex]);

  // Fetch latest persisted result if returning to completed view
  useEffect(() => {
    if (testStage === 'completed' && !persistedResult) {
      fetchLatestAssessmentResult()
        .then((res) => setPersistedResult(res))
        .catch(() => {});
    }
  }, [testStage, persistedResult]);

  // Discover any active in-progress attempt on intro mount (without creating a duplicate attempt)
  useEffect(() => {
    if (testStage !== 'intro') return;
    let cancelled = false;
    setCheckingActiveAttempt(true);
    fetchActiveAttempt({ assessmentType: 'genius_test_v1' })
      .then((res) => {
        if (!cancelled) {
          setActiveResumeAttempt(res.activeAttempt);
        }
      })
      .catch(() => {
        if (!cancelled) setActiveResumeAttempt(null);
      })
      .finally(() => {
        if (!cancelled) setCheckingActiveAttempt(false);
      });
    return () => {
      cancelled = true;
    };
  }, [testStage]);

  const flushActiveQuestionTime = useCallback((questionId: string | undefined) => {
    if (!questionId || questionActiveStartRef.current === null) return;
    const elapsed = Math.max(0, Math.round(performance.now() - questionActiveStartRef.current));
    if (elapsed > 0) {
      timeSpentMsRef.current[questionId] =
        (timeSpentMsRef.current[questionId] ?? 0) + elapsed;
    }
    questionActiveStartRef.current = document.hidden ? null : performance.now();
  }, []);

  // Track active interaction time (pauses when tab is hidden or window loses focus)
  useEffect(() => {
    if (testStage !== 'assessment') {
      questionActiveStartRef.current = null;
      return;
    }
    const activeQId = questions[currentQuestionIndex]?.id;
    questionActiveStartRef.current = document.hidden ? null : performance.now();

    const handleVisibility = () => {
      if (document.hidden) {
        flushActiveQuestionTime(activeQId);
        questionActiveStartRef.current = null;
      } else {
        questionActiveStartRef.current = performance.now();
      }
    };
    const handleBlur = () => {
      flushActiveQuestionTime(activeQId);
      questionActiveStartRef.current = null;
    };
    const handleFocus = () => {
      if (!document.hidden && questionActiveStartRef.current === null) {
        questionActiveStartRef.current = performance.now();
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('blur', handleBlur);
    window.addEventListener('focus', handleFocus);

    return () => {
      flushActiveQuestionTime(activeQId);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('focus', handleFocus);
    };
  }, [testStage, currentQuestionIndex, questions, flushActiveQuestionTime]);

  // Persist scoped draft locally for crash/offline recovery
  const persistLocalDraft = useCallback(
    (targetAttemptId: string) => {
      writeScopedDraft(scopedUserId, targetAttemptId, {
        answers: latestAnswersRef.current,
        timeSpentMsByQuestion: timeSpentMsRef.current,
        lastVisitedIndex: currentIndexRef.current,
        updatedAt: new Date().toISOString()
      });
    },
    [scopedUserId]
  );

  // Incremental auto-save with retry & out-of-order guard
  const performAutoSave = useCallback(
    async (retryAttempt = 0): Promise<void> => {
      if (!attemptId || testStage !== 'assessment') return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setSaveStatus('offline');
        return;
      }
      if (isSavingRef.current && retryAttempt === 0) return;

      const dirtyIds = Array.from(dirtyQuestionIdsRef.current);
      const currentQ = questions[currentIndexRef.current];
      const payloadAnswers: AttemptAnswerItem[] = [];

      for (const qId of dirtyIds) {
        const selectedOptionId = latestAnswersRef.current[qId];
        if (selectedOptionId) {
          payloadAnswers.push({
            questionId: qId,
            selectedOptionId,
            timeSpentMs: timeSpentMsRef.current[qId]
          });
        }
      }

      if (payloadAnswers.length === 0 && !currentQ) return;

      isSavingRef.current = true;
      setSaveStatus('saving');
      const seq = ++saveSequenceRef.current;

      try {
        const res = await saveAttemptAnswersApi(attemptId, {
          ...(payloadAnswers.length > 0 ? { answers: payloadAnswers } : {}),
          ...(currentQ ? { lastVisitedQuestionId: currentQ.id } : {}),
          lastVisitedQuestionIndex: currentIndexRef.current,
          clientSequence: seq
        });

        for (const saved of payloadAnswers) {
          if (latestAnswersRef.current[saved.questionId] === saved.selectedOptionId) {
            dirtyQuestionIdsRef.current.delete(saved.questionId);
          }
        }
        if (seq >= latestAppliedSeqRef.current) {
          latestAppliedSeqRef.current = seq;
          setTimingState(res.timing);
          setSaveStatus(dirtyQuestionIdsRef.current.size > 0 ? 'saving' : 'saved');
        }
        persistLocalDraft(attemptId);
      } catch (err) {
        if (err instanceof ApiClientError && err.code === 'ATTEMPT_EXPIRED') {
          setAttemptExpiredNotice(err.message);
          setSaveStatus('error');
          return;
        }
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          setSaveStatus('offline');
        } else if (retryAttempt < 2) {
          const delay = 1000 * Math.pow(2, retryAttempt);
          retryTimerRef.current = window.setTimeout(() => {
            performAutoSave(retryAttempt + 1).catch(() => {});
          }, delay);
        } else {
          setSaveStatus('error');
        }
      } finally {
        isSavingRef.current = false;
      }
    },
    [attemptId, testStage, questions, persistLocalDraft]
  );

  const scheduleAutoSave = useCallback(
    (delayMs = 400) => {
      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = window.setTimeout(() => {
        performAutoSave(0).catch(() => {});
      }, delayMs);
    },
    [performAutoSave]
  );

  // Retry pending saves automatically when returning online
  useEffect(() => {
    const handleOnline = () => {
      if (testStage === 'assessment' && dirtyQuestionIdsRef.current.size > 0) {
        performAutoSave(0).catch(() => {});
      }
    };
    const handleOffline = () => {
      if (testStage === 'assessment') setSaveStatus('offline');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [testStage, performAutoSave]);

  // Countdown tick for timed assessments (server-authoritative expiresAt)
  useEffect(() => {
    if (testStage !== 'assessment' || timingState?.mode !== 'assessment_timed' || !timingState.expiresAt) {
      setRemainingMs(null);
      return;
    }
    const serverTime = new Date(timingState.serverNow).getTime();
    serverClockOffsetMsRef.current = serverTime - Date.now();
    const expiresAtMs = new Date(timingState.expiresAt).getTime();

    const updateTick = () => {
      const approxServerNow = Date.now() + serverClockOffsetMsRef.current;
      const rem = Math.max(0, expiresAtMs - approxServerNow);
      setRemainingMs(rem);
    };
    updateTick();
    const interval = window.setInterval(updateTick, 1000);
    return () => window.clearInterval(interval);
  }, [testStage, timingState]);

  const hydrateFromSession = useCallback(
    (data: {
      attemptId: string;
      ageGroup: '7-12' | '13-plus';
      questions: CandidateQuestionDTO[];
      answers?: AttemptAnswerItem[];
      lastVisitedQuestionIndex?: number;
      timing?: AttemptTimingState;
    }) => {
      setAttemptId(data.attemptId);
      setSelectedAgeGroup(data.ageGroup);
      setQuestions(data.questions);
      setAttemptExpiredNotice(null);

      const serverAnswers: Record<string, string> = {};
      const serverTimeSpent: Record<string, number> = {};
      for (const ans of data.answers || []) {
        if (ans.selectedOptionId) {
          serverAnswers[ans.questionId] = ans.selectedOptionId;
        }
        if (typeof ans.timeSpentMs === 'number') {
          serverTimeSpent[ans.questionId] = ans.timeSpentMs;
        }
      }

      // Merge any unsaved scoped local draft for this attempt
      const localDraft = readScopedDraft(scopedUserId, data.attemptId);
      const mergedAnswers = { ...serverAnswers, ...(localDraft?.answers || {}) };
      const mergedTime = { ...serverTimeSpent, ...(localDraft?.timeSpentMsByQuestion || {}) };

      // Mark locally-diverged answers dirty so they sync immediately
      dirtyQuestionIdsRef.current = new Set(
        Object.keys(mergedAnswers).filter((qId) => mergedAnswers[qId] !== serverAnswers[qId])
      );

      latestAnswersRef.current = mergedAnswers;
      timeSpentMsRef.current = mergedTime;
      setAnswers(mergedAnswers);

      const targetIndex =
        localDraft?.lastVisitedIndex ??
        data.lastVisitedQuestionIndex ??
        0;
      const boundedIdx = Math.max(0, Math.min(targetIndex, Math.max(0, data.questions.length - 1)));
      setCurrentQuestionIndex(boundedIdx);
      currentIndexRef.current = boundedIdx;

      if (data.timing) {
        setTimingState(data.timing);
      }
      setSaveStatus(Object.keys(mergedAnswers).length > 0 ? 'saved' : 'idle');
    },
    [scopedUserId]
  );

  const handleResumeActiveAttempt = () => {
    if (!activeResumeAttempt) return;
    hydrateFromSession(activeResumeAttempt);
    setTestStage('assessment');
  };

  // Fetch questions from MongoDB candidate session API (creates TestAttempt under JWT userId)
  const loadDraftQuestions = useCallback(
    async (
      ageGroupOverride?: '7-12' | '13-plus',
      options?: { startNew?: boolean; clientRequestId?: string }
    ): Promise<CandidateQuestionDTO[] | null> => {
      const targetGroup = ageGroupOverride ?? selectedAgeGroup;
      setLoadingQuestions(true);
      setLoadError(null);
      try {
        const data = await startCandidateSession({
          ageGroup: targetGroup,
          limit: 30,
          startNew: options?.startNew,
          clientRequestId: options?.clientRequestId
        });
        if (!Array.isArray(data.questions) || data.questions.length === 0) {
          throw new Error('No eligible approved questions found for this assessment.');
        }
        hydrateFromSession(data);
        return data.questions;
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Failed to load assessment questions.';
        setLoadError(message);
        throw new Error(message);
      } finally {
        setLoadingQuestions(false);
      }
    },
    [selectedAgeGroup, hydrateFromSession]
  );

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

  // Option selection handler - allows modifying answer at any time + triggers auto-save
  const handleSelectOption = (optionId: string) => {
    if (!currentQuestion) return;
    flushActiveQuestionTime(currentQuestion.id);
    const next = {
      ...latestAnswersRef.current,
      [currentQuestion.id]: optionId
    };
    latestAnswersRef.current = next;
    setAnswers(next);
    dirtyQuestionIdsRef.current.add(currentQuestion.id);
    if (attemptId) {
      persistLocalDraft(attemptId);
      scheduleAutoSave(400);
    }
  };

  // Start pre-test 5-step registration wizard from intro screen
  const handleStartTest = () => {
    setTestStage('pretest');
  };

  // Launch live questions after completing 5-step pre-test intake
  const handleLaunchFromWizard = async (ageGroup: '7-12' | '13-plus') => {
    setSelectedAgeGroup(ageGroup);
    const clientRequestId = `launch_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const loaded = await loadDraftQuestions(ageGroup, {
      startNew: true,
      clientRequestId
    });
    if (loaded && loaded.length > 0) {
      setTestStage('assessment');
    } else {
      throw new Error('No eligible approved questions found for this assessment.');
    }
  };

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    const mainEl = document.querySelector('main');
    if (mainEl) {
      mainEl.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      mainEl.scrollTop = 0;
    }
  }, [testStage]);

  // Navigation handlers
  const handleNext = () => {
    flushActiveQuestionTime(currentQuestion?.id);
    if (currentQuestionIndex < totalQuestions - 1) {
      const nextIdx = currentQuestionIndex + 1;
      setCurrentQuestionIndex(nextIdx);
      currentIndexRef.current = nextIdx;
      if (attemptId) {
        persistLocalDraft(attemptId);
        scheduleAutoSave(250);
      }
    } else {
      // Reached the end of questions -> open confirmation modal
      setShowSubmitModal(true);
    }
  };

  const handlePrevious = () => {
    flushActiveQuestionTime(currentQuestion?.id);
    if (currentQuestionIndex > 0) {
      const prevIdx = currentQuestionIndex - 1;
      setCurrentQuestionIndex(prevIdx);
      currentIndexRef.current = prevIdx;
      if (attemptId) {
        persistLocalDraft(attemptId);
        scheduleAutoSave(250);
      }
    }
  };

  const handleJumpToQuestion = (index: number) => {
    if (index >= 0 && index < totalQuestions) {
      flushActiveQuestionTime(currentQuestion?.id);
      setCurrentQuestionIndex(index);
      currentIndexRef.current = index;
      if (attemptId) {
        persistLocalDraft(attemptId);
        scheduleAutoSave(250);
      }
    }
  };

  // Submit test session to /attempts/:attemptId/submit to persist AssessmentResult & link StudentProfile
  const handleSubmitSession = async () => {
    setSubmitting(true);
    setSubmitError(null);
    if (debounceTimerRef.current) {
      window.clearTimeout(debounceTimerRef.current);
    }
    if (retryTimerRef.current) {
      window.clearTimeout(retryTimerRef.current);
    }
    flushActiveQuestionTime(currentQuestion?.id);

    try {
      let activeAttemptId = attemptId;
      if (!activeAttemptId) {
        const session = await startCandidateSession({
          ageGroup: selectedAgeGroup,
          limit: 30
        });
        activeAttemptId = session.attemptId;
        setAttemptId(activeAttemptId);
      }

      const structuredAnswers: AttemptAnswerItem[] = Object.entries(latestAnswersRef.current)
        .filter(([, opt]) => Boolean(opt))
        .map(([qId, selectedOptionId]) => ({
          questionId: qId,
          selectedOptionId,
          ...(timeSpentMsRef.current[qId] !== undefined
            ? { timeSpentMs: timeSpentMsRef.current[qId] }
            : {})
        }));

      const result = await submitAttemptApi(activeAttemptId, {
        answers: structuredAnswers,
        questionIds: questions.map((q) => q.id)
      });

      clearScopedDraft(scopedUserId, activeAttemptId);
      dirtyQuestionIdsRef.current.clear();
      setActiveResumeAttempt(null);
      setPersistedResult(result);
      if (result.items) {
        setReviewSummary({
          totalQuestions: result.totalQuestions,
          attemptedCount: result.attemptedCount,
          correctCount: result.correctCount,
          incorrectCount: result.incorrectCount,
          unansweredCount: result.unansweredCount,
          overallPercentage: result.overallPercentage,
          isIllustrative: false,
          dimensionBreakdown: result.dimensionBreakdown.map((d) => ({
            dimension: d.dimension,
            total: d.total,
            attempted: d.attempted,
            correct: d.correct,
            incorrect: d.incorrect,
            unanswered: d.unanswered,
            percentage: d.percentage
          })),
          isQaReviewMode: true,
          items: result.items
        });
      }

      setShowSubmitModal(false);
      setTestStage('completed');

      if (onCompleteDemo) {
        onCompleteDemo(latestAnswersRef.current);
      }
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'ATTEMPT_EXPIRED') {
        setAttemptExpiredNotice(err.message);
      }
      setSubmitError(
        err instanceof Error ? err.message : 'Failed to submit and persist assessment result.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Restart assessment - returns to introduction so candidate can re-read instructions or start afresh
  const handleRestartTest = () => {
    setAnswers({});
    setAttemptId(null);
    setPersistedResult(null);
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
        <div className="relative overflow-hidden rounded-3xl border border-violet-200 bg-gradient-to-br from-violet-50/80 via-white to-white p-6 sm:p-8 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-3 py-1 rounded-full bg-violet-100 text-violet-800 text-xs font-bold">
                  Assessment Center
                </span>
                <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                  Verified Assessment
                </span>
                <span className="text-xs text-violet-700 font-mono font-semibold">
                  [{questions.length || 30} Assessment Items]
                </span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-indigo-950 tracking-tight">
                Genius Aptitude &amp; Cognitive Diagnostic
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Welcome, <span className="text-violet-700 font-bold">{userProfile?.fullName || 'Candidate'}</span>.
                Begin your 5-step assessment registration and complete your cognitive evaluation to receive your personalized cognitive profile and report.
              </p>
            </div>
            <div className="shrink-0 flex flex-col gap-2.5">
              {activeResumeAttempt ? (
                <Button
                  variant="primary"
                  size="lg"
                  leftIcon={<PlayCircle className="w-4 h-4" />}
                  onClick={handleResumeActiveAttempt}
                  className="!bg-violet-700 hover:!bg-violet-800 !text-white shadow-md shadow-violet-200"
                >
                  Resume Assessment ({activeResumeAttempt.progress.answeredCount}/{activeResumeAttempt.totalQuestions})
                </Button>
              ) : (
                <Button
                  variant="primary"
                  size="lg"
                  leftIcon={loadingQuestions ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
                  onClick={handleStartTest}
                  disabled={loadingQuestions || checkingActiveAttempt}
                  className="!bg-violet-700 hover:!bg-violet-800 !text-white shadow-md shadow-violet-200"
                >
                  {loadingQuestions
                    ? 'Loading Assessment...'
                    : `Start Assessment (${questions.length || 30} Items)`}
                </Button>
              )}
              {activeResumeAttempt && (
                <Button
                  variant="outline"
                  size="md"
                  onClick={handleStartTest}
                  className="!border-violet-200 !text-violet-800 hover:!bg-violet-50"
                >
                  Start New Assessment
                </Button>
              )}
              {onNavigateView && (
                <Button
                  variant="outline"
                  size="md"
                  onClick={() => onNavigateView('my-reports')}
                  className="!border-violet-200 !text-violet-800 hover:!bg-violet-50"
                >
                  View Past Results
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Active In-Progress Attempt Resume Banner */}
        {activeResumeAttempt && (
          <div className="rounded-2xl border border-violet-300 bg-violet-50/80 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-violet-700 text-white text-[11px] font-bold">
                  In-Progress Session Found
                </span>
                <span className="text-xs font-mono text-violet-800">
                  {activeResumeAttempt.ageGroup === '7-12' ? 'Junior (7–12)' : 'Standard (13+)'}
                </span>
              </div>
              <h3 className="text-base font-bold text-indigo-950">
                Continue where you left off ({activeResumeAttempt.progress.answeredCount} of {activeResumeAttempt.totalQuestions} answered)
              </h3>
              <p className="text-xs text-slate-600">
                Your original questions, saved responses, and progress are preserved.
                {activeResumeAttempt.timing.mode === 'assessment_timed' && activeResumeAttempt.timing.remainingMs !== null && (
                  <span className="font-semibold text-violet-800 ml-1">
                    Remaining time: {formatCountdownMs(activeResumeAttempt.timing.remainingMs)}
                  </span>
                )}
              </p>
            </div>
            <Button
              variant="primary"
              size="md"
              leftIcon={<PlayCircle className="w-4 h-4" />}
              onClick={handleResumeActiveAttempt}
              className="!bg-violet-700 hover:!bg-violet-800 !text-white shrink-0"
            >
              Resume Assessment
            </Button>
          </div>
        )}

        {/* Available & Upcoming Assessment Programs */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                Select Assessment Blueprint
              </span>
              <h3 className="text-lg font-extrabold text-slate-900 mt-0.5">
                Available GeniusPie Assessments
              </h3>
            </div>
            <span className="text-xs text-slate-500">
              Select an available assessment below to get started.
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            {/* Active: Standard 13+ */}
            <button
              type="button"
              onClick={() => {
                setSelectedAgeGroup('13-plus');
              }}
              className={`text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                selectedAgeGroup === '13-plus'
                  ? 'border-indigo-600 bg-indigo-50/70 ring-2 ring-indigo-100'
                  : 'border-slate-200 bg-white hover:border-indigo-300'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                  Active
                </span>
                <span className="text-[11px] font-semibold text-indigo-600">13+ Standard</span>
              </div>
              <p className="font-bold text-slate-900 text-sm">Genius Test (13+ Standard)</p>
              <p className="text-slate-500 mt-1">
                Logical deduction, visual-spatial, quantitative &amp; working memory.
              </p>
            </button>

            {/* Active: Junior 7-12 */}
            <button
              type="button"
              onClick={() => {
                setSelectedAgeGroup('7-12');
              }}
              className={`text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                selectedAgeGroup === '7-12'
                  ? 'border-indigo-600 bg-indigo-50/70 ring-2 ring-indigo-100'
                  : 'border-slate-200 bg-white hover:border-indigo-300'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                  Active
                </span>
                <span className="text-[11px] font-semibold text-indigo-600">Ages 7–12</span>
              </div>
              <p className="font-bold text-slate-900 text-sm">Genius Test (Junior 7–12)</p>
              <p className="text-slate-500 mt-1">
                Age-calibrated spatial, sequence, memory &amp; verbal reasoning.
              </p>
            </button>

            {/* Coming Soon: Early Kit / STEM / Cognitive */}
            {[
              {
                title: 'Genius Early Kit (Ages 3–6)',
                desc: 'Play-based motor & audio-visual readiness screening.'
              },
              {
                title: 'STEM Diagnostic',
                desc: 'Subject-level physics, math & scientific inquiry benchmark.'
              },
              {
                title: 'Cognitive Deep-Dive Kit',
                desc: 'Extended N-back & executive-function battery.'
              }
            ].map((upcoming) => (
              <div
                key={upcoming.title}
                aria-disabled="true"
                className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 opacity-65 cursor-not-allowed"
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-600 text-[10px] font-bold">
                    Coming Soon
                  </span>
                </div>
                <p className="font-bold text-slate-700 text-sm">{upcoming.title}</p>
                <p className="text-slate-500 mt-1">{upcoming.desc}</p>
              </div>
            ))}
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
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex items-start space-x-3 text-xs text-rose-800">
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div className="space-y-2 flex-1">
              <span className="font-bold text-rose-900 block">
                Question Bank Connection Error
              </span>
              <p className="text-rose-700">{loadError}</p>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => { loadDraftQuestions().catch(() => {}); }}
                leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
              >
                Retry Fetching Questions
              </Button>
            </div>
          </div>
        )}

        {/* Academic Integrity & Non-Clinical Notice Banner */}
        <div className="p-4 rounded-2xl bg-violet-50/70 border border-violet-200 flex items-start space-x-3 text-xs text-slate-700">
          <AlertCircle className="w-4 h-4 text-violet-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <span className="font-bold text-indigo-950 block">
              Assessment Integrity &amp; Non-Clinical Evaluation Notice
            </span>
            <p className="text-slate-600 leading-relaxed">
              Answer keys are securely protected during your session. Your scores reflect objective accuracy across cognitive domains to support personalized educational guidance.
            </p>
          </div>
        </div>

        {/* Test Parameters Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-4 rounded-2xl bg-white border border-slate-200 flex items-center space-x-3 shadow-xs">
            <Clock className="w-5 h-5 text-violet-600 shrink-0" />
            <div>
              <span className="text-[10px] uppercase text-slate-400 font-semibold block">Assessment Mode</span>
              <span className="text-xs sm:text-sm font-bold text-indigo-950">Guided / Self-Paced</span>
            </div>
          </div>
          <div className="p-4 rounded-2xl bg-white border border-slate-200 flex items-center space-x-3 shadow-xs">
            <Brain className="w-5 h-5 text-indigo-600 shrink-0" />
            <div>
              <span className="text-[10px] uppercase text-slate-400 font-semibold block">Total Items</span>
              <span className="text-xs sm:text-sm font-bold text-indigo-950">
                {loadingQuestions ? 'Loading...' : `${questions.length || 30} Questions`}
              </span>
            </div>
          </div>
          <div className="p-4 rounded-2xl bg-white border border-slate-200 flex items-center space-x-3 shadow-xs">
            <Compass className="w-5 h-5 text-violet-600 shrink-0" />
            <div>
              <span className="text-[10px] uppercase text-slate-400 font-semibold block">Blueprint</span>
              <span className="text-xs sm:text-sm font-bold text-indigo-950">
                {selectedAgeGroup === '7-12' ? 'Junior (7–12)' : 'Standard (13+)'}
              </span>
            </div>
          </div>
          <div className="p-4 rounded-2xl bg-white border border-slate-200 flex items-center space-x-3 shadow-xs">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <div>
              <span className="text-[10px] uppercase text-slate-400 font-semibold block">Format</span>
              <span className="text-xs sm:text-sm font-bold text-indigo-950">Multiple Choice</span>
            </div>
          </div>
        </div>

        {/* What to Expect & Pre-Test Instructions */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Card 1: What to Expect */}
          <Card variant="default">
            <CardHeader>
              <div className="flex items-center space-x-2 mb-1">
                <LayoutGrid className="w-4 h-4 text-violet-600" />
                <CardTitle className="text-base text-indigo-950">Cognitive Coverage</CardTitle>
              </div>
              <CardDescription>
                A balanced battery spanning core cognitive reasoning categories:
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-xs text-slate-600">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-start space-x-2.5">
                <span className="w-5 h-5 rounded-full bg-violet-100 text-violet-700 font-bold flex items-center justify-center shrink-0 text-[10px]">1</span>
                <div>
                  <span className="font-bold text-indigo-950 block">Pattern Recognition &amp; Matrix Progression:</span>
                  Geometric transformations, alternating sequences, and symbolic progressions.
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-start space-x-2.5">
                <span className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center shrink-0 text-[10px]">2</span>
                <div>
                  <span className="font-bold text-indigo-950 block">Number &amp; Letter Sequences:</span>
                  Arithmetic/geometric rules, interleaved series, and alphanumeric patterns.
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-start space-x-2.5">
                <span className="w-5 h-5 rounded-full bg-violet-100 text-violet-700 font-bold flex items-center justify-center shrink-0 text-[10px]">3</span>
                <div>
                  <span className="font-bold text-indigo-950 block">Logical Deduction &amp; Syllogisms:</span>
                  Multi-premise conditional logic, truth tables, and deductive constraints.
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-start space-x-2.5">
                <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 font-bold flex items-center justify-center shrink-0 text-[10px]">4</span>
                <div>
                  <span className="font-bold text-indigo-950 block">Analogies &amp; Spatial Reasoning:</span>
                  Relational mappings, odd-one-out classifications, and rotated geometry.
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Card 2: Instructions Before Starting */}
          <Card variant="default">
            <CardHeader>
              <div className="flex items-center space-x-2 mb-1">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <CardTitle className="text-base text-indigo-950">Session Instructions</CardTitle>
              </div>
              <CardDescription>
                Navigation features available during your session:
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-xs text-slate-600">
              <div className="flex items-start space-x-2">
                <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-indigo-950">Flexible Navigation:</strong> Use Previous and Next buttons, or click any number on the question palette to jump directly.
                </span>
              </div>
              <div className="flex items-start space-x-2">
                <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-indigo-950">Answer Modification:</strong> Modify or change your answer to any question at any time before final submission.
                </span>
              </div>
              <div className="flex items-start space-x-2">
                <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-indigo-950">Submission Review Dialog:</strong> A confirmation modal displays your attempted vs unanswered item counts before submitting.
                </span>
              </div>
              <div className="flex items-start space-x-2">
                <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong className="text-indigo-950">12-Page Diagnostic Report:</strong> After submitting, view your scores and download your full 12-page PDF diagnostic dossier.
                </span>
              </div>

              {import.meta.env.DEV && (
                <div className="mt-4 pt-3 border-t border-slate-200 flex items-center justify-between">
                  <div>
                    <span className="text-indigo-950 font-semibold block">QA Review Mode (Dev)</span>
                    <span className="text-[11px] text-slate-500">Reveal answer explanations post-test for inspection</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={isQaReviewMode}
                    onChange={(e) => setIsQaReviewMode(e.target.checked)}
                    className="w-4 h-4 rounded text-violet-600 focus:ring-violet-500 border-slate-300 cursor-pointer"
                  />
                </div>
              )}
            </CardContent>
            <CardFooter className="pt-4 border-t border-slate-200">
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
  // VIEW 1B: 5-STEP PRE-TEST REGISTRATION WIZARD
  // ==========================================
  if (testStage === 'pretest') {
    return (
      <PreTestWizard
        initialAgeGroup={selectedAgeGroup}
        questionCount={questions.length || 30}
        onBackToOverview={() => setTestStage('intro')}
        onLaunchAssessment={handleLaunchFromWizard}
      />
    );
  }

  // ==========================================
  // VIEW 2: INTERACTIVE ASSESSMENT RUNNER
  // ==========================================
  if (testStage === 'assessment') {
    if (!currentQuestion) {
      return (
        <div className="max-w-md mx-auto p-8 rounded-2xl bg-white border border-slate-200 text-center space-y-4 shadow-sm">
          <AlertCircle className="w-10 h-10 text-amber-500 mx-auto" />
          <h3 className="text-lg font-bold text-indigo-950">No Question Available</h3>
          <p className="text-xs text-slate-500">Questions have not been loaded or the list is empty.</p>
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
            <div className="flex flex-wrap items-center gap-3">
              {/* Auto-Save Status Indicator */}
              {saveStatus === 'saving' && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-violet-50 border border-violet-200 text-violet-700 text-[11px] font-semibold">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  Saving...
                </span>
              )}
              {saveStatus === 'saved' && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-semibold">
                  <CheckCircle2 className="w-3 h-3" />
                  Progress saved
                </span>
              )}
              {saveStatus === 'offline' && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-semibold">
                  <WifiOff className="w-3 h-3" />
                  Offline — changes pending
                </span>
              )}
              {saveStatus === 'error' && (
                <button
                  type="button"
                  onClick={() => { performAutoSave(0).catch(() => {}); }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-semibold hover:bg-rose-100 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  Unable to save — retry
                </button>
              )}

              {/* Server-Authoritative Countdown Timer (for timed assessments) */}
              {remainingMs !== null && (
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-mono font-bold ${
                    remainingMs <= 60000
                      ? 'bg-rose-50 border-rose-300 text-rose-700'
                      : 'bg-indigo-50 border-indigo-200 text-indigo-800'
                  }`}
                >
                  <Clock className="w-3 h-3" />
                  {formatCountdownMs(remainingMs)}
                </span>
              )}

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

          {attemptExpiredNotice && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between gap-3 text-xs text-rose-800">
              <span className="font-semibold">{attemptExpiredNotice}</span>
              <Button
                variant="outline"
                size="sm"
                onClick={handleRestartTest}
                className="!border-rose-300 !text-rose-800"
              >
                Return to Assessment Center
              </Button>
            </div>
          )}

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
                  {currentQuestion.dimension.replace(/_/g, ' ')}
                </Badge>
                {currentQuestion.category.toLowerCase() !== currentQuestion.dimension.toLowerCase() && (
                  <Badge variant="default" size="sm" className="capitalize">
                    {currentQuestion.category.replace(/_/g, ' ')}
                  </Badge>
                )}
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
              {selectedOptionId && (() => {
                const selectedIdx = currentQuestion.questionContent.options.findIndex(
                  (o) => o.id === selectedOptionId
                );
                const selectedLabel =
                  selectedIdx >= 0 ? String.fromCharCode(65 + selectedIdx) : selectedOptionId;
                return (
                  <span className="text-xs text-indigo-600 font-mono font-semibold">
                    Selected: Option {selectedLabel}
                  </span>
                );
              })()}
            </div>

            <div className="space-y-2.5">
              {currentQuestion.questionContent.options.map((opt, optIdx) => {
                const isSelected = selectedOptionId === opt.id;
                const optionLetter = String.fromCharCode(65 + optIdx);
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
                      {isSelected ? <Check className="w-3.5 h-3.5" /> : optionLetter}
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
                Assessment Integrity: Responses are securely recorded and scored automatically upon submission.
              </span>
            </div>
          </CardContent>

          {/* Navigation Controls */}
          <CardFooter className="flex flex-wrap items-center justify-between gap-3 pt-6 border-t border-slate-200">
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
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-150">
            <div className="bg-white border border-violet-200 rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl space-y-6">
              <div className="space-y-2">
                <div className="flex items-center space-x-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-violet-100 text-violet-800 text-[11px] font-bold">
                    Final Confirmation
                  </span>
                  {import.meta.env.DEV && isQaReviewMode && (
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold">
                      QA Mode Active
                    </span>
                  )}
                </div>
                <h3 className="text-xl font-extrabold text-indigo-950">Submit Assessment Session</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Please review your response summary before final evaluation.
                </p>
              </div>

              {/* Counts Summary */}
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] uppercase text-slate-500 font-semibold block">Total</span>
                  <span className="text-lg font-extrabold text-indigo-950 font-mono">{totalQuestions}</span>
                </div>
                <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
                  <span className="text-[10px] uppercase text-emerald-700 font-semibold block">Attempted</span>
                  <span className="text-lg font-extrabold text-emerald-800 font-mono">{attemptedCount}</span>
                </div>
                <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200">
                  <span className="text-[10px] uppercase text-amber-700 font-semibold block">Unanswered</span>
                  <span className="text-lg font-extrabold text-amber-800 font-mono">{unansweredCount}</span>
                </div>
              </div>

              {/* Warning if questions are left unanswered */}
              {unansweredCount > 0 ? (
                <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 flex items-start space-x-2.5 text-xs text-amber-900">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-amber-950 block">
                      You have {unansweredCount} unanswered {unansweredCount === 1 ? 'question' : 'questions'}.
                    </span>
                    <p className="text-amber-800 mt-0.5">
                      You can return to the test to complete them or confirm and submit your current answers now.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-start space-x-2.5 text-xs text-emerald-900">
                  <CheckCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-emerald-950 block">
                      All {totalQuestions} questions have been answered!
                    </span>
                    <p className="text-emerald-800 mt-0.5">
                      Ready to generate your personalized 12-page diagnostic report.
                    </p>
                  </div>
                </div>
              )}

              {submitError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center space-x-2">
                  <XCircle className="w-4 h-4 shrink-0 text-rose-600" />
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
      persistedResult={persistedResult}
      reviewSummary={reviewSummary}
      onRetakeTest={handleRestartTest}
      onNavigateView={onNavigateView}
    />
  );
};
