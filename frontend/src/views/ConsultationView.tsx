import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Briefcase,
  Calendar,
  CheckCircle2,
  CheckSquare,
  GraduationCap,
  Heart,
  Landmark,
  Phone,
  Sparkles,
  Square,
  TrendingUp,
  Video
} from 'lucide-react';
import {
  AiAnalyticsReport,
  AiIntakePayload,
  buildMockAiAnalyticsReport,
  buildMockCareerReport,
  buildMockPostSessionReport,
  CAREER_QUIZ_QUESTIONS,
  CareerAnalyticsReport,
  CounsellingMode,
  EXPERT_SPECIALIZATIONS,
  ExpertBookingRecord,
  ExpertCounselor,
  ExpertSpecialization,
  loadExpertBookings,
  loadSavedExpertIds,
  MOCK_EXPERT_COUNSELORS,
  PostSessionAnalyticsReport,
  saveExpertBookings,
  saveSavedExpertIds
} from '../data/mockCounselling';
import { ExpertCard } from '../components/counselling/ExpertCard';
import { SlotBookingDrawer } from '../components/counselling/SlotBookingDrawer';
import { useAuth } from '../context/AuthContext';
import { NavItemKey } from '../types/navigation';

interface ConsultationViewProps {
  onNavigate?: (view: NavItemKey) => void;
  initialMode?: CounsellingMode;
}

const AI_FIELDS = [
  'Computer Science & AI',
  'Data Science & Analytics',
  'Engineering & Robotics',
  'Business & MBA',
  'Healthcare & Biotech',
  'Law & Public Policy'
];

const AI_BUDGETS = [
  'Under INR 5 Lakhs / yr',
  'INR 5–15 Lakhs / yr',
  'INR 15–30 Lakhs / yr',
  'Full Scholarship / Public Tuition Only'
];

const AI_STUDY_MODES = ['On Campus (Full-Time)', 'Hybrid', 'Online / Flexible'];

export const ConsultationView: React.FC<ConsultationViewProps> = ({
  onNavigate,
  initialMode = 'ai'
}) => {
  const { user } = useAuth();
  const activeUserId = user?.id || 'guest';
  const [activeMode, setActiveMode] = useState<CounsellingMode>(initialMode);
  const [expertTab, setExpertTab] = useState<'admissions' | 'career'>(
    initialMode === 'career' ? 'career' : 'admissions'
  );
  const [careerSubView, setCareerSubView] = useState<'experts' | 'quiz'>('experts');

  useEffect(() => {
    setActiveMode(initialMode);
    if (initialMode === 'career') {
      setExpertTab('career');
    } else if (initialMode === 'expert') {
      setExpertTab('admissions');
    }
    setExpertListFilter('all');
    setSelectedSpec('All');
    setCareerSubView('experts');
    setBookingCounselor(null);
    setRescheduleTarget(null);
    setExpertReport(null);
  }, [initialMode]);

  // Mode 1: AI Counselling (5-step intake)
  const [aiStep, setAiStep] = useState<number>(1);
  const [aiIntake, setAiIntake] = useState<AiIntakePayload>({
    interestField: 'Computer Science & AI',
    budgetRange: 'INR 5–15 Lakhs / yr',
    studyMode: 'On Campus (Full-Time)',
    scope: 'Abroad',
    preferredLocation: 'Germany / Europe'
  });
  const [aiReport, setAiReport] = useState<AiAnalyticsReport | null>(null);

  // Mode 2: Expert Counselling (1-on-1 flow)
  const [selectedSpec, setSelectedSpec] = useState<ExpertSpecialization>('All');
  const [expertListFilter, setExpertListFilter] = useState<'all' | 'bookings' | 'saved'>('all');
  const [savedExpertIds, setSavedExpertIds] = useState<string[]>(() =>
    loadSavedExpertIds(activeUserId)
  );
  const [bookings, setBookings] = useState<ExpertBookingRecord[]>(() =>
    loadExpertBookings(activeUserId)
  );
  const [bookingCounselor, setBookingCounselor] = useState<ExpertCounselor | null>(null);
  const [rescheduleTarget, setRescheduleTarget] = useState<ExpertBookingRecord | null>(null);
  const [expertReport, setExpertReport] = useState<PostSessionAnalyticsReport | null>(null);
  const [checkedActionIds, setCheckedActionIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setSavedExpertIds(loadSavedExpertIds(activeUserId));
    setBookings(loadExpertBookings(activeUserId));
    setBookingCounselor(null);
    setRescheduleTarget(null);
    setExpertReport(null);
    setExpertListFilter('all');
  }, [activeUserId]);

  // Mode 3: Career Guidance Counselling (quiz flow)
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [careerReport, setCareerReport] = useState<CareerAnalyticsReport | null>(null);

  const categoryExperts = useMemo(
    () => MOCK_EXPERT_COUNSELORS.filter((c) => c.category === expertTab),
    [expertTab]
  );

  const filteredCounselors = useMemo(() => {
    if (expertTab === 'career' || selectedSpec === 'All') return categoryExperts;
    return categoryExperts.filter((c) => c.specialization === selectedSpec);
  }, [categoryExperts, expertTab, selectedSpec]);

  const savedExpertsInTab = useMemo(
    () => categoryExperts.filter((c) => savedExpertIds.includes(c.id)),
    [categoryExperts, savedExpertIds]
  );

  const bookingsInTab = useMemo(
    () => bookings.filter((b) => b.category === expertTab),
    [bookings, expertTab]
  );

  const handleToggleSaveExpert = (expertId: string) => {
    setSavedExpertIds((prev) => {
      const next = prev.includes(expertId)
        ? prev.filter((id) => id !== expertId)
        : [...prev, expertId];
      saveSavedExpertIds(next, activeUserId);
      return next;
    });
  };

  const handleBookingConfirmed = (record: ExpertBookingRecord) => {
    setBookings((prev) => {
      const exists = prev.some((b) => b.bookingId === record.bookingId);
      const next = exists
        ? prev.map((b) => (b.bookingId === record.bookingId ? record : b))
        : [record, ...prev];
      saveExpertBookings(next, activeUserId);
      return next;
    });
  };

  const handleCancelBooking = (bookingId: string) => {
    setBookings((prev) => {
      const next = prev.map((b) =>
        b.bookingId === bookingId ? { ...b, status: 'cancelled' as const } : b
      );
      saveExpertBookings(next, activeUserId);
      return next;
    });
  };

  const handleRescheduleBooking = (booking: ExpertBookingRecord) => {
    const expert = MOCK_EXPERT_COUNSELORS.find((c) => c.id === booking.expertId);
    if (!expert) return;
    setRescheduleTarget(booking);
    setBookingCounselor(expert);
  };

  const handleViewBookingReport = (booking: ExpertBookingRecord) => {
    const expert =
      MOCK_EXPERT_COUNSELORS.find((c) => c.id === booking.expertId) ?? MOCK_EXPERT_COUNSELORS[0];
    if (!expert) return;
    setExpertReport(
      buildMockPostSessionReport(
        expert,
        `${booking.dateLabel}, ${booking.timeSlot} (${
          booking.mode === 'audio' ? 'Audio Call' : 'Video Call'
        })`
      )
    );
    setCheckedActionIds({});
  };

  const handleSubmitCareerQuiz = (e: React.FormEvent) => {
    e.preventDefault();
    setCareerReport(buildMockCareerReport(quizAnswers));
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-10">
      {/* ================================================================ */}
      {/* MODE 1: AI COUNSELLING (INSTANT FLOW)                            */}
      {/* ================================================================ */}
      {activeMode === 'ai' && (
        <div className="space-y-6">
          {!aiReport ? (
            <div className="bg-white rounded-3xl border border-violet-200/80 p-5 sm:p-7 shadow-xs space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-violet-700">
                    Step {aiStep} of 5
                  </span>
                  <h3 className="text-lg font-extrabold text-indigo-950">
                    {aiStep === 1 && 'What is your primary Interest / Field?'}
                    {aiStep === 2 && 'What is your target annual Budget Range?'}
                    {aiStep === 3 && 'Which Study Mode do you prefer?'}
                    {aiStep === 4 && 'Domestic (India) or Abroad?'}
                    {aiStep === 5 && 'Preferred Location or Country'}
                  </h3>
                </div>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <span
                      key={s}
                      className={`h-2 w-6 rounded-full ${
                        s <= aiStep ? 'bg-violet-700' : 'bg-slate-200'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {aiStep === 1 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {AI_FIELDS.map((field) => (
                    <button
                      key={field}
                      type="button"
                      onClick={() => setAiIntake((p) => ({ ...p, interestField: field }))}
                      className={`p-3.5 rounded-xl border text-left text-xs sm:text-sm font-bold cursor-pointer transition-colors ${
                        aiIntake.interestField === field
                          ? 'bg-violet-700 text-white border-violet-700'
                          : 'bg-slate-50 text-indigo-950 border-slate-200 hover:border-violet-300'
                      }`}
                    >
                      {field}
                    </button>
                  ))}
                </div>
              )}

              {aiStep === 2 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {AI_BUDGETS.map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setAiIntake((p) => ({ ...p, budgetRange: b }))}
                      className={`p-3.5 rounded-xl border text-left text-xs sm:text-sm font-bold cursor-pointer transition-colors ${
                        aiIntake.budgetRange === b
                          ? 'bg-violet-700 text-white border-violet-700'
                          : 'bg-slate-50 text-indigo-950 border-slate-200 hover:border-violet-300'
                      }`}
                    >
                      {b}
                    </button>
                  ))}
                </div>
              )}

              {aiStep === 3 && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {AI_STUDY_MODES.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setAiIntake((p) => ({ ...p, studyMode: m }))}
                      className={`p-3.5 rounded-xl border text-left text-xs sm:text-sm font-bold cursor-pointer transition-colors ${
                        aiIntake.studyMode === m
                          ? 'bg-violet-700 text-white border-violet-700'
                          : 'bg-slate-50 text-indigo-950 border-slate-200 hover:border-violet-300'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              )}

              {aiStep === 4 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(['Abroad', 'Domestic'] as const).map((sc) => (
                    <button
                      key={sc}
                      type="button"
                      onClick={() =>
                        setAiIntake((p) => ({
                          ...p,
                          scope: sc,
                          preferredLocation: sc === 'Abroad' ? 'Germany / UK' : 'Kerala / Bengaluru'
                        }))
                      }
                      className={`p-4 rounded-xl border text-left cursor-pointer transition-colors ${
                        aiIntake.scope === sc
                          ? 'bg-violet-700 text-white border-violet-700'
                          : 'bg-slate-50 text-indigo-950 border-slate-200 hover:border-violet-300'
                      }`}
                    >
                      <div className="text-sm font-extrabold">
                        {sc === 'Abroad' ? 'Study Abroad' : 'Domestic (India)'}
                      </div>
                      <div
                        className={`text-xs mt-1 ${
                          aiIntake.scope === sc ? 'text-violet-100' : 'text-slate-500'
                        }`}
                      >
                        {sc === 'Abroad'
                          ? 'Germany, UK, Canada, Japan, Ireland & USA'
                          : 'Kerala (CUSAT/KEAM), IITs, NITs & Central Universities'}
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {aiStep === 5 && (
                <div className="space-y-3">
                  <label className="text-xs font-bold text-slate-600 block">
                    Enter Preferred Country / City / State
                  </label>
                  <input
                    type="text"
                    value={aiIntake.preferredLocation}
                    onChange={(e) =>
                      setAiIntake((p) => ({ ...p, preferredLocation: e.target.value }))
                    }
                    placeholder="e.g., Germany, UK, Canada or Kerala"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-indigo-950 focus:outline-none focus:ring-2 focus:ring-violet-600"
                  />
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={aiStep === 1}
                  onClick={() => setAiStep((s) => Math.max(1, s - 1))}
                  className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Previous</span>
                </button>

                {aiStep < 5 ? (
                  <button
                    type="button"
                    onClick={() => setAiStep((s) => Math.min(5, s + 1))}
                    className="px-5 py-2.5 rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>Next Step</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setAiReport(buildMockAiAnalyticsReport(aiIntake))}
                    className="px-5 py-2.5 rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Generate AI Analytics Report</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 bg-violet-50/70 border border-violet-200 rounded-2xl p-4">
                <div>
                  <span className="text-[11px] font-bold uppercase text-violet-700">
                    AI Counselling Analytics
                  </span>
                  <h3 className="text-base font-extrabold text-indigo-950">
                    {aiReport.intake.interestField} • {aiReport.intake.scope} (
                    {aiReport.intake.preferredLocation})
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAiReport(null);
                    setAiStep(1);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-white border border-violet-200 text-xs font-bold text-violet-700 cursor-pointer"
                >
                  Re-run 5-Step Intake
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Match Score % across Top 3 Clusters */}
                <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
                  <div className="flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-violet-700" />
                    <h4 className="text-base font-extrabold text-indigo-950">
                      Top 3 Degree / Career Clusters
                    </h4>
                  </div>
                  <div className="space-y-4">
                    {aiReport.clusters.map((c) => (
                      <div key={c.name} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-indigo-950">{c.name}</span>
                          <span className="font-extrabold text-violet-700">{c.matchScore}%</span>
                        </div>
                        <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-violet-700"
                            style={{ width: `${c.matchScore}%` }}
                          />
                        </div>
                        <p className="text-[11px] text-slate-500">{c.summary}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* ROI vs Tuition vs Job Demand */}
                <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-violet-700" />
                      <h4 className="text-base font-extrabold text-indigo-950">
                        ROI vs. Tuition vs. Job Demand
                      </h4>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold">
                      Payback: {aiReport.roiComparison.paybackYears}
                    </span>
                  </div>
                  <div className="space-y-3 text-xs">
                    {[
                      {
                        label: 'Estimated ROI Score',
                        val: aiReport.roiComparison.roiScore,
                        color: 'bg-emerald-500'
                      },
                      {
                        label: 'Tuition Cost Index (Lower = More Affordable)',
                        val: aiReport.roiComparison.tuitionIndex,
                        color: 'bg-amber-500'
                      },
                      {
                        label: 'Global Job Demand',
                        val: aiReport.roiComparison.jobDemandIndex,
                        color: 'bg-violet-700'
                      }
                    ].map((metric) => (
                      <div key={metric.label} className="space-y-1">
                        <div className="flex justify-between font-semibold text-slate-700">
                          <span>{metric.label}</span>
                          <span>{metric.val}/100</span>
                        </div>
                        <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${metric.color}`}
                            style={{ width: `${metric.val}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                  <p className="text-xs text-slate-600 bg-violet-50/70 border border-violet-100 rounded-xl p-3">
                    {aiReport.roiComparison.highlight}
                  </p>
                </div>
              </div>

              {/* Recommended Courses Shortlist */}
              <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
                <h4 className="text-base font-extrabold text-indigo-950">
                  Recommended Courses Shortlist ({aiReport.recommendedCourses.length})
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {aiReport.recommendedCourses.map((course) => (
                    <div
                      key={course.id}
                      className="rounded-2xl border border-violet-100 bg-slate-50/70 p-4 flex flex-col justify-between space-y-3"
                    >
                      <div className="space-y-1.5">
                        <h5 className="text-sm font-extrabold text-indigo-950">{course.title}</h5>
                        <p className="text-xs font-semibold text-violet-700">
                          {course.university} • {course.location}
                        </p>
                        <p className="text-xs text-slate-600">Tuition: {course.tuition}</p>
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {course.whyFitsTags.map((tag) => (
                            <span
                              key={tag}
                              className="px-2 py-0.5 rounded-full bg-white border border-violet-200 text-[10px] font-bold text-violet-800"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onNavigate?.('admissions')}
                        className="w-full py-2 rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Landmark className="w-3.5 h-3.5" />
                        <span>View in Admissions</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================================================================ */}
      {/* MODE 2: EXPERT COUNSELLING (1-ON-1 FLOW)                         */}
      {/* ================================================================ */}
      {(activeMode === 'expert' || activeMode === 'career') && (
        <div className="space-y-6">
          {activeMode === 'career' && !expertReport && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-indigo-950">Career Guidance</h2>
                <p className="text-xs text-slate-500">
                  Book a 1-on-1 career strategist or take the 6-trait aptitude quiz.
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCareerSubView('experts')}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                    careerSubView === 'experts'
                      ? 'bg-violet-700 text-white'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-violet-50'
                  }`}
                >
                  1-on-1 Career Experts
                </button>
                <button
                  type="button"
                  onClick={() => setCareerSubView('quiz')}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                    careerSubView === 'quiz'
                      ? 'bg-violet-700 text-white'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-violet-50'
                  }`}
                >
                  6-Trait Aptitude Quiz
                </button>
              </div>
            </div>
          )}

          {activeMode === 'career' && careerSubView === 'quiz' ? null : !expertReport ? (
            <>
              {/* Compact Filter & My Bookings / Saved Sub-Navigation */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                {expertTab === 'admissions' && expertListFilter === 'all' ? (
                  <div className="flex flex-wrap gap-2">
                    {EXPERT_SPECIALIZATIONS.filter((s) => s !== 'Career Pivot').map((spec) => (
                      <button
                        key={spec}
                        type="button"
                        onClick={() => setSelectedSpec(spec)}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                          selectedSpec === spec
                            ? 'bg-violet-700 text-white'
                            : 'bg-white border border-slate-200 text-slate-700 hover:bg-violet-50'
                        }`}
                      >
                        {spec}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div />
                )}

                <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-full p-1">
                  {(
                    [
                      { id: 'all', label: 'All Experts' },
                      { id: 'bookings', label: `My Bookings (${bookingsInTab.length})` },
                      { id: 'saved', label: `Saved (${savedExpertsInTab.length})` }
                    ] as const
                  ).map((pill) => {
                    const active = expertListFilter === pill.id;
                    return (
                      <button
                        key={pill.id}
                        type="button"
                        onClick={() => setExpertListFilter(pill.id)}
                        className={`px-3 py-1 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                          active
                            ? 'bg-violet-700 text-white'
                            : 'text-slate-600 hover:text-violet-700 hover:bg-violet-50'
                        }`}
                      >
                        {pill.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {expertListFilter === 'bookings' ? (
                bookingsInTab.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
                    <Calendar className="w-8 h-8 text-violet-400 mx-auto" />
                    <p className="text-sm font-bold text-slate-800">No bookings yet</p>
                    <p className="text-xs text-slate-500">
                      Select an expert and book a 1-on-1 audio or video session to see it here.
                    </p>
                    <button
                      type="button"
                      onClick={() => setExpertListFilter('all')}
                      className="px-4 py-2 rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-xs font-bold cursor-pointer"
                    >
                      Browse All Experts
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {bookingsInTab.map((booking) => {
                      const initials = booking.expertName
                        .replace(/^Dr\.\s*/i, '')
                        .split(/\s+/)
                        .filter(Boolean)
                        .slice(0, 2)
                        .map((p) => p[0]?.toUpperCase() || '')
                        .join('');
                      const statusBadge =
                        booking.status === 'completed'
                          ? 'bg-emerald-100 text-emerald-800'
                          : booking.status === 'cancelled'
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-violet-100 text-violet-800';
                      const statusLabel =
                        booking.status === 'completed'
                          ? 'Completed'
                          : booking.status === 'cancelled'
                            ? 'Cancelled'
                            : 'Upcoming';

                      return (
                        <div
                          key={booking.bookingId}
                          className="bg-white rounded-2xl border border-violet-200/80 p-5 shadow-xs space-y-4"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-12 h-12 rounded-xl bg-violet-100 text-violet-800 flex items-center justify-center font-extrabold text-sm shrink-0">
                                {initials}
                              </div>
                              <div className="min-w-0">
                                <h4 className="text-sm font-extrabold text-slate-900 truncate">
                                  {booking.expertName}
                                </h4>
                                <p className="text-xs text-slate-500 truncate">
                                  {booking.expertRole}
                                </p>
                                <p className="text-[11px] font-semibold text-slate-400 mt-0.5">
                                  ID: {booking.bookingId}
                                </p>
                              </div>
                            </div>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${statusBadge}`}
                            >
                              {statusLabel}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 border border-slate-200/80 px-3.5 py-2.5 text-xs">
                            <span className="font-bold text-slate-800 inline-flex items-center gap-1.5">
                              <Calendar className="w-3.5 h-3.5 text-violet-700" />
                              {booking.dateLabel}, {booking.timeSlot}
                            </span>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 font-semibold">
                              {booking.mode === 'audio' ? (
                                <Phone className="w-3 h-3 text-emerald-700" />
                              ) : (
                                <Video className="w-3 h-3 text-emerald-700" />
                              )}
                              {booking.mode === 'audio' ? 'Audio Call' : 'Video Call'}
                            </span>
                            <span className="font-extrabold text-slate-900">
                              ₹{booking.amountPaid.toLocaleString()}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center justify-end gap-2">
                            {booking.status === 'upcoming' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleCancelBooking(booking.bookingId)}
                                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-xs font-bold cursor-pointer"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRescheduleBooking(booking)}
                                  className="px-3.5 py-1.5 rounded-lg bg-violet-50 hover:bg-violet-100 border border-violet-200 text-violet-700 text-xs font-bold cursor-pointer"
                                >
                                  Reschedule
                                </button>
                              </>
                            )}
                            {booking.status === 'completed' && (
                              <button
                                type="button"
                                onClick={() => handleViewBookingReport(booking)}
                                className="px-3.5 py-1.5 rounded-lg bg-violet-700 hover:bg-violet-800 text-white text-xs font-bold cursor-pointer"
                              >
                                View Report
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )
              ) : expertListFilter === 'saved' ? (
                savedExpertsInTab.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
                    <Heart className="w-8 h-8 text-violet-400 mx-auto" />
                    <p className="text-sm font-bold text-slate-800">No saved experts yet</p>
                    <p className="text-xs text-slate-500">
                      Tap the heart icon on any expert card to shortlist them for later.
                    </p>
                    <button
                      type="button"
                      onClick={() => setExpertListFilter('all')}
                      className="px-4 py-2 rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-xs font-bold cursor-pointer"
                    >
                      Browse All Experts
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {savedExpertsInTab.map((mentor) => (
                      <ExpertCard
                        key={mentor.id}
                        expert={mentor}
                        isSaved={true}
                        onToggleSave={handleToggleSaveExpert}
                        onSelectSlot={(expert) => {
                          setRescheduleTarget(null);
                          setBookingCounselor(expert);
                        }}
                      />
                    ))}
                  </div>
                )
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {filteredCounselors.map((mentor) => (
                    <ExpertCard
                      key={mentor.id}
                      expert={mentor}
                      isSaved={savedExpertIds.includes(mentor.id)}
                      onToggleSave={handleToggleSaveExpert}
                      onSelectSlot={(expert) => {
                        setRescheduleTarget(null);
                        setBookingCounselor(expert);
                      }}
                    />
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="space-y-6">
              <div className="bg-violet-50/70 border border-violet-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-[11px] font-bold uppercase text-violet-700">
                    Post-Session Analytics Report (Mock Preview)
                  </span>
                  <h3 className="text-base font-extrabold text-indigo-950">
                    Session with {expertReport.counselorName} • {expertReport.bookedSlot}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setExpertReport(null)}
                  className="px-3.5 py-2 rounded-xl bg-white border border-violet-200 text-xs font-bold text-violet-700 cursor-pointer"
                >
                  Back to Specialists
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Profile Readiness Score */}
                <div className="bg-white rounded-3xl border border-slate-200 p-6 flex flex-col items-center justify-center text-center space-y-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Profile Readiness Score
                  </span>
                  <div className="w-28 h-28 rounded-full border-8 border-violet-700 bg-violet-50 flex items-center justify-center">
                    <div>
                      <span className="text-3xl font-extrabold text-indigo-950">
                        {expertReport.readinessScore}
                      </span>
                      <span className="text-xs font-bold text-slate-500 block">/ 100</span>
                    </div>
                  </div>
                  <p className="text-xs font-bold text-violet-800">{expertReport.readinessLabel}</p>
                </div>

                {/* 4-Pillar Gap Analysis */}
                <div className="lg:col-span-2 bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
                  <h4 className="text-base font-extrabold text-indigo-950">
                    4-Pillar Gap Analysis
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {expertReport.gaps.map((g) => (
                      <div
                        key={g.pillar}
                        className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1.5"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-extrabold text-indigo-950">{g.pillar}</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              g.status === 'Strong'
                                ? 'bg-emerald-100 text-emerald-800'
                                : g.status === 'Needs Focus'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {g.score}% • {g.status}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600">{g.note}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Timeline Action Plan Checklist */}
              <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
                <h4 className="text-base font-extrabold text-indigo-950">
                  Timeline Action Plan Checklist
                </h4>
                <div className="space-y-2.5">
                  {expertReport.actionPlan.map((item) => {
                    const done = Boolean(checkedActionIds[item.id]);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() =>
                          setCheckedActionIds((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                        }
                        className={`w-full text-left p-3.5 rounded-xl border flex items-center justify-between gap-3 cursor-pointer ${
                          done
                            ? 'bg-emerald-50/70 border-emerald-200'
                            : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <div className="flex items-start gap-2.5 text-xs">
                          {done ? (
                            <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                          )}
                          <div>
                            <span className="font-bold text-violet-700 mr-2">
                              [{item.timeframe}]
                            </span>
                            <span className={done ? 'line-through text-slate-500' : 'font-semibold text-indigo-950'}>
                              {item.task}
                            </span>
                          </div>
                        </div>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-600 shrink-0">
                          {item.priority}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Slide-Over Booking Drawer */}
          <SlotBookingDrawer
            expert={bookingCounselor}
            rescheduleBooking={rescheduleTarget}
            onClose={() => {
              setBookingCounselor(null);
              setRescheduleTarget(null);
            }}
            onBookingConfirmed={handleBookingConfirmed}
            onViewBookings={() => setExpertListFilter('bookings')}
            onProceedToReport={(booking) => {
              setExpertReport(
                buildMockPostSessionReport(
                  booking.expert,
                  `${booking.dateLabel}, ${booking.timeSlot} (${booking.consultMode})`
                )
              );
              setBookingCounselor(null);
              setRescheduleTarget(null);
              setCheckedActionIds({});
            }}
          />
        </div>
      )}

      {/* ================================================================ */}
      {/* MODE 3: CAREER GUIDANCE COUNSELLING (QUIZ FLOW)                  */}
      {/* ================================================================ */}
      {activeMode === 'career' && careerSubView === 'quiz' && (
        <div className="space-y-6">
          {!careerReport ? (
            <form
              onSubmit={handleSubmitCareerQuiz}
              className="bg-white rounded-3xl border border-violet-200/80 p-5 sm:p-7 shadow-xs space-y-6"
            >
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-violet-700">
                  6-Trait Aptitude &amp; Interest Quiz
                </span>
                <h3 className="text-lg font-extrabold text-indigo-950">
                  Discover Your Top Career Pathways
                </h3>
              </div>

              <div className="space-y-5">
                {CAREER_QUIZ_QUESTIONS.map((q, idx) => (
                  <div
                    key={q.id}
                    className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-indigo-950">
                        {idx + 1}. {q.prompt}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-violet-100 text-violet-800 text-[10px] font-bold shrink-0">
                        {q.trait}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {q.options.map((opt) => {
                        const chosen = quizAnswers[q.id] === opt.score;
                        return (
                          <button
                            key={opt.label}
                            type="button"
                            onClick={() =>
                              setQuizAnswers((prev) => ({ ...prev, [q.id]: opt.score }))
                            }
                            className={`px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                              chosen
                                ? 'bg-violet-700 text-white border-violet-700'
                                : 'bg-white text-slate-700 border-slate-200 hover:border-violet-300'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Generate Career Analytics Report</span>
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-6">
              <div className="bg-violet-50/70 border border-violet-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-[11px] font-bold uppercase text-violet-700">
                    Career Guidance Analytics (Mock Preview)
                  </span>
                  <h3 className="text-base font-extrabold text-indigo-950">
                    Your 6-Trait Profile &amp; Recommended Career Pathways
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setCareerReport(null)}
                  className="px-3.5 py-2 rounded-xl bg-white border border-violet-200 text-xs font-bold text-violet-700 cursor-pointer"
                >
                  Retake Quiz
                </button>
              </div>

              {/* Trait Breakdown */}
              <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4">
                <h4 className="text-base font-extrabold text-indigo-950">
                  Trait Breakdown Chart
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {careerReport.traits.map((t) => (
                    <div key={t.trait} className="space-y-1.5">
                      <div className="flex justify-between text-xs font-bold">
                        <span className="text-indigo-950">{t.trait}</span>
                        <span className="text-violet-700">{t.score}%</span>
                      </div>
                      <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-violet-700"
                          style={{ width: `${t.score}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Top 3 Recommended Career Paths */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                {careerReport.topPaths.map((path) => (
                  <div
                    key={path.title}
                    className="bg-white rounded-2xl border border-violet-100 p-5 shadow-xs flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
                          {path.fitScore}% Fit
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 text-[11px] font-bold">
                          Skill Gap: {path.skillGapScore}%
                        </span>
                      </div>

                      <div>
                        <h5 className="text-base font-extrabold text-indigo-950 flex items-center gap-1.5">
                          <Briefcase className="w-4 h-4 text-violet-700 shrink-0" />
                          <span>{path.title}</span>
                        </h5>
                        <p className="text-xs text-slate-600 mt-1">{path.summary}</p>
                      </div>

                      <div className="rounded-xl bg-violet-50/60 border border-violet-100 p-3 space-y-1.5 text-xs">
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">Domestic Starting:</span>
                          <span className="font-bold text-indigo-950">{path.salaryDomestic}</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">Abroad Starting:</span>
                          <span className="font-bold text-indigo-950">{path.salaryAbroad}</span>
                        </div>
                        <div className="pt-1 border-t border-violet-100">
                          <span className="text-slate-500 block text-[11px]">Degree Pathway:</span>
                          <span className="font-bold text-violet-800">{path.degreePathway}</span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onNavigate?.('admissions')}
                      className="w-full py-2.5 rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <GraduationCap className="w-4 h-4" />
                      <span>Explore in Admissions</span>
                    </button>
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
