import React, { useEffect, useMemo, useState } from 'react';
import type { AssessmentResultDTO, ScholarshipCourseSummaryDTO } from '@geniuspie/shared';
import {
  Award,
  BookOpen,
  Calendar,
  Compass,
  Download,
  Eye,
  FileText,
  Loader2,
  Printer,
  Sparkles,
  X
} from 'lucide-react';
import {
  AssessmentHistoryItemDTO,
  fetchAssessmentHistory,
  fetchAssessmentResultByAttemptId,
  fetchLmsCourses,
  openDiagnosticReportHtml
} from '../api/unified-os.api';
import {
  CareerQuizHistoryItemDTO,
  fetchCareerQuizHistory,
  openCareerQuizReportHtml
} from '../api/counselling.api';

type ReportsTab = 'genius' | 'career' | 'lms';

function formatShortDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  } catch {
    return iso;
  }
}

export const MyReportsView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ReportsTab>('genius');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [geniusHistory, setGeniusHistory] = useState<AssessmentHistoryItemDTO[]>([]);
  const [careerHistory, setCareerHistory] = useState<CareerQuizHistoryItemDTO[]>([]);
  const [lmsCourses, setLmsCourses] = useState<ScholarshipCourseSummaryDTO[]>([]);

  const [selectedAttempt, setSelectedAttempt] = useState<AssessmentResultDTO | null>(null);
  const [loadingAttemptId, setLoadingAttemptId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    Promise.all([
      fetchAssessmentHistory().catch(() => ({ count: 0, history: [] })),
      fetchCareerQuizHistory().catch(() => ({ count: 0, history: [] })),
      fetchLmsCourses().catch(() => ({ count: 0, courses: [] }))
    ])
      .then(([gRes, cRes, lRes]) => {
        if (!active) return;
        setGeniusHistory(gRes.history);
        setCareerHistory(cRes.history);
        setLmsCourses(lRes.courses);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load past test results.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const completedLmsMocks = useMemo(
    () =>
      lmsCourses.filter(
        (c) => c.bestMockScore !== null && c.bestMockScore !== undefined
      ),
    [lmsCourses]
  );

  const handleViewAttemptDetails = async (attemptId: string) => {
    setLoadingAttemptId(attemptId);
    setError(null);
    try {
      const detail = await fetchAssessmentResultByAttemptId(attemptId);
      setSelectedAttempt(detail);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load attempt details.');
    } finally {
      setLoadingAttemptId(null);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-10">
      {/* Header */}
      <div className="rounded-3xl border border-violet-200/80 bg-gradient-to-br from-violet-50/70 via-white to-white p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-violet-100 text-violet-800 text-[11px] font-bold uppercase tracking-wide">
              <Sparkles className="w-3.5 h-3.5" />
              Past Tests &amp; Results
            </span>
            <h2 className="text-2xl font-extrabold text-indigo-950 tracking-tight">
              My Assessment &amp; Report History
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">
              Review all previous Genius Test attempts, 6-Trait Career Quizzes, and LMS Mock Tests saved to your account.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-bold text-violet-800 bg-white border border-violet-200 rounded-2xl px-4 py-2.5 shrink-0">
            <span>{geniusHistory.length + careerHistory.length + completedLmsMocks.length}</span>
            <span className="text-slate-500 font-medium">Total Records</span>
          </div>
        </div>

        {/* Sub-navigation tabs */}
        <div className="flex flex-wrap gap-2 mt-5 pt-4 border-t border-violet-100">
          <button
            type="button"
            onClick={() => setActiveTab('genius')}
            className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${activeTab === 'genius'
              ? 'bg-violet-700 text-white shadow-xs'
              : 'bg-white border border-slate-200 text-slate-700 hover:border-violet-300'
              }`}
          >
            <Award className="w-3.5 h-3.5" />
            <span>Genius Tests ({geniusHistory.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('career')}
            className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${activeTab === 'career'
              ? 'bg-violet-700 text-white shadow-xs'
              : 'bg-white border border-slate-200 text-slate-700 hover:border-violet-300'
              }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>Career Quizzes ({careerHistory.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('lms')}
            className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${activeTab === 'lms'
              ? 'bg-violet-700 text-white shadow-xs'
              : 'bg-white border border-slate-200 text-slate-700 hover:border-violet-300'
              }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>LMS Mock Tests ({completedLmsMocks.length})</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-3xl bg-white border border-slate-200 p-12 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-violet-700" />
          <span>Loading your test &amp; report history...</span>
        </div>
      ) : (
        <>
          {/* TAB 1: GENIUS TESTS */}
          {activeTab === 'genius' && (
            <div className="space-y-4">
              {geniusHistory.length === 0 ? (
                <div className="rounded-3xl bg-white border border-slate-200 p-10 text-center space-y-2">
                  <FileText className="w-8 h-8 text-violet-400 mx-auto" />
                  <h3 className="text-base font-extrabold text-indigo-950">
                    No Genius Tests Taken Yet
                  </h3>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Complete a Genius Cognitive &amp; Aptitude Diagnostic to see your verified scores and printable 12-page report here.
                  </p>
                </div>
              ) : (
                geniusHistory.map((item) => (
                  <div
                    key={item.attemptId}
                    className="rounded-2xl bg-white border border-slate-200 p-5 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-violet-100 text-violet-800 text-[11px] font-bold">
                          {item.overallPercentage}% &bull; {item.tier}
                        </span>
                        <span className="text-xs font-mono text-slate-500">{item.attemptId}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-violet-600" />
                          <span>{formatShortDate(item.createdAt)}</span>
                        </span>
                        {item.topStrengths.length > 0 && (
                          <span>
                            Top Strengths:{' '}
                            <strong className="text-indigo-950">
                              {item.topStrengths.slice(0, 3).join(', ')}
                            </strong>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={loadingAttemptId === item.attemptId}
                        onClick={() => void handleViewAttemptDetails(item.attemptId)}
                        className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:border-violet-300 text-xs font-bold text-indigo-950 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {loadingAttemptId === item.attemptId ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-violet-700" />
                        ) : (
                          <Eye className="w-3.5 h-3.5 text-violet-700" />
                        )}
                        <span>View Results</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setError(null);
                          openDiagnosticReportHtml().catch((err) => {
                            setError(
                              err instanceof Error
                                ? err.message
                                : 'Failed to open printable diagnostic report.'
                            );
                          });
                        }}
                        className="px-3.5 py-2 rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Print / Save PDF</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 2: CAREER QUIZZES */}
          {activeTab === 'career' && (
            <div className="space-y-4">
              {careerHistory.length === 0 ? (
                <div className="rounded-3xl bg-white border border-slate-200 p-10 text-center space-y-2">
                  <Compass className="w-8 h-8 text-violet-400 mx-auto" />
                  <h3 className="text-base font-extrabold text-indigo-950">
                    No Career Quizzes Taken Yet
                  </h3>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Take the 6-Trait Career Guidance Quiz under Counselling to track your trait profile and career path matches here.
                  </p>
                </div>
              ) : (
                careerHistory.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl bg-white border border-slate-200 p-5 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
                          {item.fitScore}% Fit
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 text-[11px] font-bold">
                          Skill Gap: {item.skillGapScore}%
                        </span>
                        <span className="text-xs font-bold text-indigo-950">
                          Top Traits: {item.topTrait} &amp; {item.secondTrait}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-violet-600" />
                          <span>{formatShortDate(item.createdAt)}</span>
                        </span>
                        {item.uniformProfileNote && (
                          <span className="text-violet-800">{item.uniformProfileNote}</span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        openCareerQuizReportHtml().catch((err) => {
                          setError(
                            err instanceof Error
                              ? err.message
                              : 'Failed to open printable career quiz report.'
                          );
                        });
                      }}
                      className="px-3.5 py-2 rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Print / Save PDF</span>
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 3: LMS MOCK TESTS */}
          {activeTab === 'lms' && (
            <div className="space-y-4">
              {completedLmsMocks.length === 0 ? (
                <div className="rounded-3xl bg-white border border-slate-200 p-10 text-center space-y-2">
                  <BookOpen className="w-8 h-8 text-violet-400 mx-auto" />
                  <h3 className="text-base font-extrabold text-indigo-950">
                    No LMS Mock Tests Completed Yet
                  </h3>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Complete any scholarship mock test inside LMS &amp; Coaching to track your scores here.
                  </p>
                </div>
              ) : (
                completedLmsMocks.map((course) => (
                  <div
                    key={course.courseId}
                    className="rounded-2xl bg-white border border-slate-200 p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-violet-100 text-violet-800 text-[11px] font-bold">
                          {course.examTag}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
                          Best Mock: {course.bestMockScore}%
                        </span>
                      </div>
                      <h3 className="text-sm font-extrabold text-indigo-950">{course.title}</h3>
                      <p className="text-xs text-slate-500">
                        Modules completed: {course.completedModuleIds.length} / {course.modules.length}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </>
      )}

      {/* Attempt Detail Modal */}
      {selectedAttempt && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-violet-200 max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 space-y-5 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[11px] font-bold uppercase text-violet-700">
                  Attempt {selectedAttempt.attemptId}
                </span>
                <h3 className="text-xl font-extrabold text-indigo-950">
                  {selectedAttempt.overallPercentage}% &bull; {selectedAttempt.overallTier}
                </h3>
                <p className="text-xs text-slate-500">
                  Generated {formatShortDate(selectedAttempt.generatedAt)} &bull;{' '}
                  {selectedAttempt.correctCount}/{selectedAttempt.totalQuestions} correct
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAttempt(null)}
                className="p-2 rounded-xl border border-slate-200 text-slate-500 hover:text-indigo-950 cursor-pointer"
                aria-label="Close result details"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {selectedAttempt.dimensionBreakdown.length > 0 && (
              <div className="space-y-2.5">
                <h4 className="text-xs font-extrabold uppercase text-slate-500">
                  Dimension Breakdown
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {selectedAttempt.dimensionBreakdown.map((dim) => (
                    <div
                      key={dim.dimension}
                      className="p-3 rounded-xl bg-violet-50/60 border border-violet-100 space-y-1"
                    >
                      <div className="flex justify-between text-xs font-bold">
                        <span className="text-indigo-950 capitalize">
                          {dim.dimension.replace(/_/g, ' ')}
                        </span>
                        <span className="text-violet-700">
                          {dim.percentage}% ({dim.proficiencyTier})
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-white overflow-hidden">
                        <div
                          className="h-full bg-violet-700 rounded-full"
                          style={{ width: `${dim.percentage}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-100 space-y-1">
                <span className="font-extrabold text-emerald-800 block">Top Strengths</span>
                <p className="text-slate-700">
                  {selectedAttempt.topStrengths.join(', ') || 'None recorded'}
                </p>
              </div>
              <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-100 space-y-1">
                <span className="font-extrabold text-amber-800 block">Growth Areas</span>
                <p className="text-slate-700">
                  {selectedAttempt.growthAreas.join(', ') || 'None recorded'}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
