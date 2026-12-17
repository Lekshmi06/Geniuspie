import React, { useCallback, useEffect, useState } from 'react';
import type {
  MockSubmitResponseDTO,
  ScholarshipCourseCategory,
  ScholarshipCourseSummaryDTO
} from '@geniuspie/shared';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileCheck2,
  Globe,
  Loader2,
  Play,
  RotateCcw,
  Sparkles,
  X,
  XCircle
} from 'lucide-react';
import {
  fetchLmsCourseDetail,
  fetchLmsCourses,
  submitLmsMockTest,
  toggleLmsModule
} from '../api/unified-os.api';

type FilterTab =
  | 'ALL'
  | 'RECOMMENDED'
  | ScholarshipCourseCategory;

const FILTER_TABS: Array<{ id: FilterTab; label: string }> = [
  { id: 'ALL', label: 'All' },
  { id: 'RECOMMENDED', label: 'Recommended for You' },
  { id: 'SCHOLARSHIP_EXAM', label: 'Scholarship Exams' },
  { id: 'LANGUAGE_TEST', label: 'Language Tests' },
  { id: 'APTITUDE_TEST', label: 'Aptitude' },
  { id: 'APPLICATION_PREP', label: 'Application & Interview Prep' }
];

const CATEGORY_LABELS: Record<ScholarshipCourseCategory, string> = {
  SCHOLARSHIP_EXAM: 'Scholarship Exam',
  LANGUAGE_TEST: 'Language Test',
  APTITUDE_TEST: 'Aptitude Test',
  APPLICATION_PREP: 'Application & Interview'
};

interface LearnPracticeViewProps {
  initialExamTag?: string;
  onClearExamTag?: () => void;
}

export const LearnPracticeView: React.FC<LearnPracticeViewProps> = ({
  initialExamTag,
  onClearExamTag
}) => {
  const [activeTab, setActiveTab] = useState<FilterTab>('ALL');
  const [examTagFilter, setExamTagFilter] = useState<string | undefined>(initialExamTag);
  const [courses, setCourses] = useState<ScholarshipCourseSummaryDTO[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Selected course detail modal state
  const [selectedCourse, setSelectedCourse] = useState<ScholarshipCourseSummaryDTO | null>(null);
  const [detailLoading, setDetailLoading] = useState<boolean>(false);
  const [modalTab, setModalTab] = useState<'syllabus' | 'mock'>('syllabus');
  const [togglingModuleId, setTogglingModuleId] = useState<string | null>(null);

  // Mock test state
  const [mockAnswers, setMockAnswers] = useState<Record<string, number>>({});
  const [submittingMock, setSubmittingMock] = useState<boolean>(false);
  const [mockResult, setMockResult] = useState<MockSubmitResponseDTO | null>(null);

  useEffect(() => {
    setExamTagFilter(initialExamTag);
    if (initialExamTag) {
      setActiveTab('ALL');
    }
  }, [initialExamTag]);

  const loadCourses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params: {
        category?: ScholarshipCourseCategory;
        examTag?: string;
        recommended?: boolean;
      } = {};
      if (activeTab === 'RECOMMENDED') {
        params.recommended = true;
      } else if (activeTab !== 'ALL') {
        params.category = activeTab;
      }
      if (examTagFilter) {
        params.examTag = examTagFilter;
      }
      const res = await fetchLmsCourses(params);
      setCourses(res.courses);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load scholarship coaching courses.');
    } finally {
      setLoading(false);
    }
  }, [activeTab, examTagFilter]);

  useEffect(() => {
    loadCourses();
  }, [loadCourses]);

  const openCourse = async (courseId: string, initialModalTab: 'syllabus' | 'mock' = 'syllabus') => {
    setDetailLoading(true);
    setModalTab(initialModalTab);
    setMockAnswers({});
    setMockResult(null);
    try {
      const res = await fetchLmsCourseDetail(courseId);
      setSelectedCourse(res.course);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load course details.');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleToggleModule = async (courseId: string, moduleId: string) => {
    setTogglingModuleId(moduleId);
    try {
      const res = await toggleLmsModule(courseId, moduleId);
      setSelectedCourse((prev) =>
        prev && prev.courseId === courseId
          ? {
              ...prev,
              completedModuleIds: res.completedModuleIds,
              modules: prev.modules.map((m) =>
                m.moduleId === moduleId ? { ...m, completed: res.completed } : m
              )
            }
          : prev
      );
      setCourses((prev) =>
        prev.map((c) =>
          c.courseId === courseId
            ? {
                ...c,
                completedModuleIds: res.completedModuleIds,
                modules: c.modules.map((m) =>
                  m.moduleId === moduleId ? { ...m, completed: res.completed } : m
                )
              }
            : c
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update module progress.');
    } finally {
      setTogglingModuleId(null);
    }
  };

  const handleSubmitMock = async () => {
    if (!selectedCourse) return;
    setSubmittingMock(true);
    try {
      const answers = selectedCourse.mockQuestions.map((q) => ({
        questionId: q.questionId,
        selectedIndex: mockAnswers[q.questionId] ?? -1
      }));
      const res = await submitLmsMockTest(selectedCourse.courseId, answers);
      setMockResult(res);
      setSelectedCourse((prev) =>
        prev ? { ...prev, bestMockScore: res.bestMockScore } : prev
      );
      setCourses((prev) =>
        prev.map((c) =>
          c.courseId === selectedCourse.courseId
            ? { ...c, bestMockScore: res.bestMockScore }
            : c
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit mock test.');
    } finally {
      setSubmittingMock(false);
    }
  };

  const handleClearExamTag = () => {
    setExamTagFilter(undefined);
    if (onClearExamTag) onClearExamTag();
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Scholarship LMS &amp; Coaching
          </h2>
          <p className="text-sm text-slate-500">
            Targeted preparation for scholarship written exams, IELTS, aptitude screenings, SOP essays, and panel interviews.
          </p>
        </div>

        {examTagFilter && (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-indigo-50 border border-indigo-200 text-xs font-semibold text-indigo-700 self-start">
            <span>Filtered by Exam: {examTagFilter}</span>
            <button
              type="button"
              onClick={handleClearExamTag}
              className="hover:text-indigo-950"
              aria-label="Clear exam filter"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Category Tabs */}
      <div className="flex flex-wrap gap-2">
        {FILTER_TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                active
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300 hover:text-indigo-700'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      {/* Course Cards Grid */}
      {loading ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-12 flex flex-col items-center justify-center gap-3 text-slate-500">
          <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
          <p className="text-sm font-medium">Loading your personalized scholarship prep courses...</p>
        </div>
      ) : courses.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-3">
          <p className="text-sm font-semibold text-slate-700">
            No scholarship coaching courses matched the current filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setActiveTab('ALL');
              handleClearExamTag();
            }}
            className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700"
          >
            Show All Courses
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {courses.map((course) => {
            const totalModules = course.modules.length;
            const completedCount = course.completedModuleIds.length;
            const progressPct =
              totalModules > 0 ? Math.round((completedCount / totalModules) * 100) : 0;

            return (
              <div
                key={course.courseId}
                className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md hover:border-indigo-200 transition-all p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[11px] font-bold">
                        {course.examTag}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-semibold">
                        {CATEGORY_LABELS[course.category]}
                      </span>
                    </div>
                    {typeof course.bestMockScore === 'number' && (
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold">
                        Best Mock: {course.bestMockScore}%
                      </span>
                    )}
                  </div>

                  {course.isRecommended && (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-[11px] font-semibold text-amber-800">
                      <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                      <span>{course.recommendationReason || 'Recommended for your profile'}</span>
                    </div>
                  )}

                  <h3 className="text-base font-extrabold text-slate-900 leading-snug">
                    {course.title}
                  </h3>
                  <p className="text-xs text-slate-500 leading-relaxed line-clamp-3">
                    {course.description}
                  </p>
                </div>

                <div className="space-y-3 pt-2 border-t border-slate-100">
                  <div className="flex items-center justify-between text-[11px] text-slate-500 font-medium">
                    <span className="inline-flex items-center gap-1">
                      <Globe className="w-3.5 h-3.5" />
                      {course.country} • {course.level}
                    </span>
                    <span>
                      {totalModules} Modules • {course.mockQuestions.length} Mock Qs
                    </span>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-semibold">
                      <span className="text-slate-600">
                        {completedCount} of {totalModules} modules completed
                      </span>
                      <span className="text-indigo-600">{progressPct}%</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-indigo-600 transition-all duration-300"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => openCourse(course.courseId, 'syllabus')}
                      className="py-2 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>Syllabus</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openCourse(course.courseId, 'mock')}
                      className="py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Mock Test</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Course Detail & Mock Runner Modal */}
      {(selectedCourse || detailLoading) && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
            {detailLoading || !selectedCourse ? (
              <div className="p-12 flex items-center justify-center gap-3 text-slate-500">
                <Loader2 className="w-5 h-5 animate-spin text-indigo-600" />
                <span className="text-sm font-medium">Loading course...</span>
              </div>
            ) : (
              <>
                {/* Modal Header */}
                <div className="px-6 py-5 border-b border-slate-100 flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[11px] font-bold">
                        {selectedCourse.examTag}
                      </span>
                      <span className="text-xs font-medium text-slate-500">
                        {selectedCourse.country} • {selectedCourse.level}
                      </span>
                      {typeof selectedCourse.bestMockScore === 'number' && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
                          Best Score: {selectedCourse.bestMockScore}%
                        </span>
                      )}
                    </div>
                    <h3 className="text-lg font-extrabold text-slate-900">
                      {selectedCourse.title}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedCourse(null)}
                    className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                    aria-label="Close modal"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Modal Tabs */}
                <div className="px-6 pt-3 border-b border-slate-100 flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => setModalTab('syllabus')}
                    className={`pb-3 text-xs font-bold border-b-2 transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
                      modalTab === 'syllabus'
                        ? 'border-indigo-600 text-indigo-700'
                        : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <BookOpen className="w-4 h-4" />
                    <span>
                      Syllabus &amp; Modules ({selectedCourse.completedModuleIds.length}/
                      {selectedCourse.modules.length})
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setModalTab('mock')}
                    className={`pb-3 text-xs font-bold border-b-2 transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
                      modalTab === 'mock'
                        ? 'border-indigo-600 text-indigo-700'
                        : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <FileCheck2 className="w-4 h-4" />
                    <span>Practice Mock Test ({selectedCourse.mockQuestions.length} Qs)</span>
                  </button>
                </div>

                {/* Modal Body */}
                <div className="p-6 overflow-y-auto space-y-4">
                  {modalTab === 'syllabus' ? (
                    <div className="space-y-3">
                      {selectedCourse.modules.map((mod) => {
                        const completed = selectedCourse.completedModuleIds.includes(
                          mod.moduleId
                        );
                        const toggling = togglingModuleId === mod.moduleId;
                        return (
                          <div
                            key={mod.moduleId}
                            className={`rounded-2xl border p-4 transition-all ${
                              completed
                                ? 'bg-emerald-50/40 border-emerald-200'
                                : 'bg-slate-50/60 border-slate-200'
                            }`}
                          >
                            <div className="flex items-start gap-3">
                              <button
                                type="button"
                                disabled={toggling}
                                onClick={() =>
                                  handleToggleModule(selectedCourse.courseId, mod.moduleId)
                                }
                                className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 cursor-pointer ${
                                  completed
                                    ? 'bg-emerald-600 border-emerald-600 text-white'
                                    : 'bg-white border-slate-300 hover:border-indigo-500'
                                }`}
                                aria-label={`Toggle ${mod.title}`}
                              >
                                {toggling ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : completed ? (
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                ) : null}
                              </button>

                              <div className="flex-1 space-y-1.5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <h4
                                    className={`text-sm font-bold ${
                                      completed
                                        ? 'text-emerald-950 line-through decoration-emerald-400'
                                        : 'text-slate-900'
                                    }`}
                                  >
                                    {mod.title}
                                  </h4>
                                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                                    <Clock className="w-3 h-3" />
                                    {mod.durationMinutes} mins
                                  </span>
                                </div>
                                <p className="text-xs text-slate-600 leading-relaxed">
                                  {mod.summary}
                                </p>
                                <div className="flex flex-wrap gap-1.5 pt-1">
                                  {mod.syllabusTopics.map((topic) => (
                                    <span
                                      key={topic}
                                      className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[10px] font-semibold text-slate-600"
                                    >
                                      {topic}
                                    </span>
                                  ))}
                                </div>
                                {mod.resourceUrl && (
                                  <a
                                    href={mod.resourceUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 pt-1"
                                  >
                                    <span>Official Exam Reference</span>
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="space-y-5">
                      {mockResult && (
                        <div className="rounded-2xl bg-indigo-50 border border-indigo-200 p-4 flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
                              <Award className="w-5 h-5" />
                            </div>
                            <div>
                              <p className="text-sm font-extrabold text-indigo-950">
                                Score: {mockResult.score} / {mockResult.total} (
                                {mockResult.percentage}%)
                              </p>
                              <p className="text-xs text-indigo-700">
                                Personal Best: {mockResult.bestMockScore}%
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setMockAnswers({});
                              setMockResult(null);
                            }}
                            className="px-3 py-1.5 rounded-xl bg-white border border-indigo-200 text-xs font-bold text-indigo-700 hover:bg-indigo-100 inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Retake Mock</span>
                          </button>
                        </div>
                      )}

                      {selectedCourse.mockQuestions.map((q, qIdx) => {
                        const resultItem = mockResult?.results.find(
                          (r) => r.questionId === q.questionId
                        );
                        return (
                          <div
                            key={q.questionId}
                            className="rounded-2xl border border-slate-200 p-4 space-y-3"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                                Question {qIdx + 1} • {q.topic}
                              </span>
                              {resultItem && (
                                <span
                                  className={`inline-flex items-center gap-1 text-xs font-bold ${
                                    resultItem.isCorrect
                                      ? 'text-emerald-700'
                                      : 'text-red-600'
                                  }`}
                                >
                                  {resultItem.isCorrect ? (
                                    <>
                                      <CheckCircle2 className="w-3.5 h-3.5" /> Correct
                                    </>
                                  ) : (
                                    <>
                                      <XCircle className="w-3.5 h-3.5" /> Incorrect
                                    </>
                                  )}
                                </span>
                              )}
                            </div>

                            <p className="text-sm font-semibold text-slate-900">{q.prompt}</p>

                            <div className="space-y-2">
                              {q.options.map((opt, optIdx) => {
                                const selected = mockAnswers[q.questionId] === optIdx;
                                const isCorrectOption = resultItem?.correctIndex === optIdx;
                                const isWrongSelected =
                                  resultItem &&
                                  selected &&
                                  !resultItem.isCorrect;

                                let optClass =
                                  'border-slate-200 bg-white hover:border-indigo-300 text-slate-700';
                                if (resultItem) {
                                  if (isCorrectOption) {
                                    optClass =
                                      'border-emerald-400 bg-emerald-50 text-emerald-900 font-semibold';
                                  } else if (isWrongSelected) {
                                    optClass =
                                      'border-red-300 bg-red-50 text-red-800';
                                  }
                                } else if (selected) {
                                  optClass =
                                    'border-indigo-600 bg-indigo-50 text-indigo-900 font-semibold';
                                }

                                return (
                                  <button
                                    key={optIdx}
                                    type="button"
                                    disabled={Boolean(mockResult)}
                                    onClick={() =>
                                      setMockAnswers((prev) => ({
                                        ...prev,
                                        [q.questionId]: optIdx
                                      }))
                                    }
                                    className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-xs transition-all cursor-pointer ${optClass}`}
                                  >
                                    {opt}
                                  </button>
                                );
                              })}
                            </div>

                            {resultItem && (
                              <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs text-slate-700">
                                <span className="font-bold text-slate-900">Explanation: </span>
                                {resultItem.explanation}
                              </div>
                            )}
                          </div>
                        );
                      })}

                      {!mockResult && (
                        <button
                          type="button"
                          disabled={submittingMock}
                          onClick={handleSubmitMock}
                          className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold disabled:opacity-60 cursor-pointer"
                        >
                          {submittingMock ? 'Grading Mock Test...' : 'Submit Mock Test'}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
