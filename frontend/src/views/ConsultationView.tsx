import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AiCounsellingFocusArea,
  AiCounsellingMessageDTO,
  AiCounsellingSessionSummaryDTO,
  CareerQuizQuestionDTO,
  CareerQuizReportDTO,
  CounsellingBookingDTO,
  ExpertCounselorDTO
} from '@geniuspie/shared';
import {
  Bot,
  Briefcase,
  Calendar,
  CheckCircle2,
  CheckSquare,
  GraduationCap,
  Heart,
  Loader2,
  MessageSquarePlus,
  Phone,
  Printer,
  Send,
  Sparkles,
  Square,
  Video
} from 'lucide-react';
import {
  buildMockPostSessionReport,
  CounsellingMode,
  EXPERT_SPECIALIZATIONS,
  ExpertCounselor,
  ExpertSpecialization,
  PostSessionAnalyticsReport
} from '../data/mockCounselling';
import {
  cancelCounsellingBooking,
  fetchCareerQuizQuestions,
  fetchCounsellingExperts,
  fetchLatestCareerQuiz,
  fetchMyCounsellingBookings,
  fetchSavedExperts,
  getAiCounsellingSession,
  getAiCounsellingSessions,
  openCareerQuizReportHtml,
  removeSavedCounsellingExpert,
  saveCounsellingExpert,
  sendAiCounsellingMessage,
  submitCareerQuiz
} from '../api/counselling.api';
import { ApiClientError } from '../api/unified-os.api';
import { ExpertCard } from '../components/counselling/ExpertCard';
import { SlotBookingDrawer } from '../components/counselling/SlotBookingDrawer';
import { useAuth } from '../context/AuthContext';
import { NavItemKey } from '../types/navigation';

interface ConsultationViewProps {
  onNavigate?: (view: NavItemKey) => void;
  initialMode?: CounsellingMode;
}

const AI_COUNSELLING_STARTERS: Array<{ label: string; prompt: string }> = [
  {
    label: 'Analyze my Genius Test scores',
    prompt: 'Analyze my Genius Test scores, strengths, and growth areas, and tell me what to focus on next.'
  },
  {
    label: 'Explain my Career Quiz matches',
    prompt: 'Explain my 6-Trait Career Quiz matches and which degree or career path fits my profile best.'
  },
  {
    label: 'Build a study plan for my weak areas',
    prompt: 'Build a practical study plan to improve my growth areas based on my assessment results.'
  },
  {
    label: 'Explore study abroad options',
    prompt: "I'm exploring Master's programs abroad in Computer Science and want help narrowing countries."
  },
  {
    label: 'Scholarship & funding plan',
    prompt: 'I need help finding scholarships and planning my budget for an undergraduate degree.'
  },
  {
    label: 'Visa or final shortlist help',
    prompt: 'I am stressed about my visa application and final university shortlist—can you help me decide?'
  }
];

function mapExpertDtoToCardModel(dto: ExpertCounselorDTO): ExpertCounselor {
  return {
    id: dto.expertId,
    category: dto.category,
    name: dto.name,
    title: dto.title,
    affiliation: dto.affiliation,
    experienceYears: dto.experienceYears,
    credential: dto.credential,
    specialization: (dto.specializations[0] || 'Abroad Admissions') as ExpertCounselor['specialization'],
    specializationTags: dto.specializations,
    rating: dto.rating.toFixed(2),
    starRating: dto.rating,
    reviews: dto.reviewCount,
    ratingPercent: dto.ratingPercent,
    consultCount: dto.consultCount,
    languages: dto.languages,
    mrp: dto.mrpInr,
    price: dto.feeInr,
    discountPercent: dto.discountPercent,
    nextAvailable: dto.nextAvailable,
    availableSlots: dto.availableSlots,
    dateSlots: [{ dateLabel: 'Today', times: dto.availableSlots }],
    avatarBg: dto.avatarBg,
    bio: dto.bio
  };
}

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

  // Mode 1: AI Counselling (MongoDB-backed multi-turn counselor)
  const [aiSessionId, setAiSessionId] = useState<string | null>(null);
  const [aiFocusArea, setAiFocusArea] = useState<AiCounsellingFocusArea>('GENERAL');
  const [aiMessages, setAiMessages] = useState<AiCounsellingMessageDTO[]>([]);
  const [aiSessions, setAiSessions] = useState<AiCounsellingSessionSummaryDTO[]>([]);
  const [aiInput, setAiInput] = useState<string>('');
  const [aiSending, setAiSending] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiHandoff, setAiHandoff] = useState<{
    shouldHandoffToExpert: boolean;
    handoffReason?: string;
    suggestedExperts: ExpertCounselor[];
    summaryForBooking?: string;
  } | null>(null);
  const aiChatEndRef = useRef<HTMLDivElement | null>(null);
  const [bookingPrefill, setBookingPrefill] = useState<{
    topic?: string;
    notes?: string;
  } | null>(null);

  // Mode 2: Expert Counselling (1-on-1 flow)
  const [selectedSpec, setSelectedSpec] = useState<ExpertSpecialization>('All');
  const [expertListFilter, setExpertListFilter] = useState<'all' | 'bookings' | 'saved'>('all');
  const [expertsList, setExpertsList] = useState<ExpertCounselor[]>([]);
  const [expertsLoading, setExpertsLoading] = useState<boolean>(false);
  const [savedExpertIds, setSavedExpertIds] = useState<string[]>([]);
  const [bookings, setBookings] = useState<CounsellingBookingDTO[]>([]);
  const [bookingCounselor, setBookingCounselor] = useState<ExpertCounselor | null>(null);
  const [rescheduleTarget, setRescheduleTarget] = useState<CounsellingBookingDTO | null>(null);
  const [expertReport, setExpertReport] = useState<PostSessionAnalyticsReport | null>(null);
  const [checkedActionIds, setCheckedActionIds] = useState<Record<string, boolean>>({});
  const [counsellingError, setCounsellingError] = useState<string | null>(null);

  // Mode 3: Career Guidance Counselling (MongoDB-backed 6-trait quiz)
  const [careerQuestions, setCareerQuestions] = useState<CareerQuizQuestionDTO[]>([]);
  const [careerQuestionsLoading, setCareerQuestionsLoading] = useState(false);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [careerReport, setCareerReport] = useState<CareerQuizReportDTO | null>(null);
  const [careerSubmitting, setCareerSubmitting] = useState(false);
  const [careerError, setCareerError] = useState<string | null>(null);

  const loadExpertsAndUserState = useCallback(async () => {
    setExpertsLoading(true);
    setCounsellingError(null);
    try {
      const expertsRes = await fetchCounsellingExperts({ category: expertTab });
      setExpertsList(expertsRes.experts.map(mapExpertDtoToCardModel));
    } catch (err) {
      setCounsellingError(
        err instanceof Error ? err.message : 'Failed to load counselling experts.'
      );
    } finally {
      setExpertsLoading(false);
    }

    if (user?.id) {
      try {
        const [bookingsRes, savedRes, aiSessionsRes, latestCareerRes] = await Promise.all([
          fetchMyCounsellingBookings(),
          fetchSavedExperts(),
          getAiCounsellingSessions(),
          fetchLatestCareerQuiz().catch(() => ({ report: null }))
        ]);
        setBookings(bookingsRes.bookings);
        setSavedExpertIds(savedRes.savedExperts.map((s) => s.expertId));
        setAiSessions(aiSessionsRes.sessions);
        setCareerReport(latestCareerRes.report);
      } catch {
        // Keep existing state if user-scoped fetch fails transiently
      }
    } else {
      setBookings([]);
      setSavedExpertIds([]);
      setAiSessions([]);
      setCareerReport(null);
    }
  }, [expertTab, user?.id]);

  useEffect(() => {
    void loadExpertsAndUserState();
  }, [loadExpertsAndUserState]);

  useEffect(() => {
    let active = true;
    setCareerQuestionsLoading(true);
    fetchCareerQuizQuestions()
      .then((res) => {
        if (active) {
          setCareerQuestions(res.questions);
        }
      })
      .catch((err) => {
        if (active) {
          setCareerError(
            err instanceof Error ? err.message : 'Failed to load career quiz questions.'
          );
        }
      })
      .finally(() => {
        if (active) {
          setCareerQuestionsLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setBookingCounselor(null);
    setRescheduleTarget(null);
    setBookingPrefill(null);
    setExpertReport(null);
    setExpertListFilter('all');
    setAiSessionId(null);
    setAiMessages([]);
    setAiHandoff(null);
    setAiError(null);
    setQuizAnswers({});
    setCareerReport(null);
    setCareerError(null);
  }, [activeUserId]);

  useEffect(() => {
    if (activeMode === 'ai' && aiMessages.length > 0) {
      aiChatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [activeMode, aiMessages.length]);

  const handleStartNewAiSession = () => {
    setAiSessionId(null);
    setAiMessages([]);
    setAiHandoff(null);
    setAiError(null);
  };

  const handleSelectAiSession = async (sessionId: string) => {
    setAiError(null);
    try {
      const res = await getAiCounsellingSession(sessionId);
      setAiSessionId(res.session.sessionId);
      setAiFocusArea(res.session.focusArea);
      setAiMessages(res.session.messages);
      setAiHandoff(null);
    } catch (err) {
      setAiError(
        err instanceof ApiClientError ? err.message : 'Unable to load counselling session.'
      );
    }
  };

  const handleSendAiMessage = async (textOverride?: string) => {
    const text = (textOverride ?? aiInput).trim();
    if (!text || aiSending) return;
    if (!user?.id) {
      setAiError('Please sign in to chat with the AI Counselor.');
      return;
    }

    const optimisticUserMsg: AiCounsellingMessageDTO = {
      role: 'user',
      content: text,
      timestamp: new Date().toISOString()
    };
    setAiMessages((prev) => [...prev, optimisticUserMsg]);
    if (!textOverride) setAiInput('');
    setAiSending(true);
    setAiError(null);

    try {
      const res = await sendAiCounsellingMessage({
        ...(aiSessionId ? { sessionId: aiSessionId } : {}),
        message: text,
        focusArea: aiFocusArea
      });
      setAiSessionId(res.sessionId);
      const assistantMsg: AiCounsellingMessageDTO = {
        role: 'assistant',
        content: res.reply,
        timestamp: new Date().toISOString()
      };
      setAiMessages((prev) => [...prev, assistantMsg]);
      if (res.shouldHandoffToExpert && res.suggestedExperts.length > 0) {
        setAiHandoff({
          shouldHandoffToExpert: true,
          handoffReason: res.handoffReason,
          suggestedExperts: res.suggestedExperts.map(mapExpertDtoToCardModel),
          summaryForBooking: res.summaryForBooking
        });
      }
      getAiCounsellingSessions()
        .then((list) => setAiSessions(list.sessions))
        .catch(() => { });
    } catch (err) {
      setAiError(
        err instanceof ApiClientError
          ? err.message
          : 'Failed to reach AI Counselor. Please try again.'
      );
    } finally {
      setAiSending(false);
    }
  };

  const categoryExperts = expertsList;

  const filteredCounselors = useMemo(() => {
    if (expertTab === 'career' || selectedSpec === 'All') return categoryExperts;
    return categoryExperts.filter(
      (c) =>
        c.specialization === selectedSpec ||
        c.specializationTags.some((t) => t.toLowerCase().includes(selectedSpec.toLowerCase()))
    );
  }, [categoryExperts, expertTab, selectedSpec]);

  const savedExpertsInTab = useMemo(
    () => categoryExperts.filter((c) => savedExpertIds.includes(c.id)),
    [categoryExperts, savedExpertIds]
  );

  const bookingsInTab = useMemo(
    () => bookings.filter((b) => b.category === expertTab),
    [bookings, expertTab]
  );

  const handleToggleSaveExpert = async (expertId: string) => {
    if (!user?.id) {
      setCounsellingError('Please sign in to save experts for later.');
      return;
    }
    const alreadySaved = savedExpertIds.includes(expertId);
    setSavedExpertIds((prev) =>
      alreadySaved ? prev.filter((id) => id !== expertId) : [...prev, expertId]
    );
    try {
      if (alreadySaved) {
        await removeSavedCounsellingExpert(expertId);
      } else {
        await saveCounsellingExpert(expertId);
      }
    } catch (err) {
      setSavedExpertIds((prev) =>
        alreadySaved ? [...prev, expertId] : prev.filter((id) => id !== expertId)
      );
      setCounsellingError(err instanceof Error ? err.message : 'Failed to update saved expert.');
    }
  };

  const handleBookingConfirmed = (record: CounsellingBookingDTO) => {
    setBookings((prev) => {
      const exists = prev.some((b) => b.bookingId === record.bookingId);
      return exists
        ? prev.map((b) => (b.bookingId === record.bookingId ? record : b))
        : [record, ...prev];
    });
  };

  const handleCancelBooking = async (bookingId: string) => {
    try {
      const res = await cancelCounsellingBooking(bookingId);
      setBookings((prev) =>
        prev.map((b) => (b.bookingId === bookingId ? res.booking : b))
      );
    } catch (err) {
      setCounsellingError(err instanceof Error ? err.message : 'Failed to cancel booking.');
    }
  };

  const handleRescheduleBooking = (booking: CounsellingBookingDTO) => {
    const expert = expertsList.find((c) => c.id === booking.expertId);
    if (!expert) return;
    setRescheduleTarget(booking);
    setBookingCounselor(expert);
  };

  const handleViewBookingReport = (booking: CounsellingBookingDTO) => {
    const expert = expertsList.find((c) => c.id === booking.expertId) ?? expertsList[0];
    if (!expert) return;
    setExpertReport(
      buildMockPostSessionReport(
        expert,
        `${booking.slotDate}, ${booking.slotTime} (${booking.mode === 'AUDIO' ? 'Audio Call' : 'Video Call'
        })`
      )
    );
    setCheckedActionIds({});
  };

  const handleSubmitCareerQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    setCareerError(null);
    const missing = careerQuestions.filter((q) => quizAnswers[q.id] === undefined);
    if (missing.length > 0) {
      setCareerError(`Please answer all ${careerQuestions.length} questions before generating your report.`);
      return;
    }

    setCareerSubmitting(true);
    try {
      const res = await submitCareerQuiz({
        answers: quizAnswers
      });
      setCareerReport(res.report);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setCareerError(err.message);
      } else {
        setCareerError(
          err instanceof Error ? err.message : 'Failed to submit career quiz.'
        );
      }
    } finally {
      setCareerSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-10">
      {/* ================================================================ */}
      {/* MODE 1: AI COUNSELLING (MULTI-TURN MONGODB CHAT)                 */}
      {/* ================================================================ */}
      {activeMode === 'ai' && (
        <div className="bg-white rounded-3xl border border-violet-200/80 shadow-xs overflow-hidden flex flex-col min-h-[540px]">
          {/* Compact Chat Header */}
          <div className="px-5 py-4 border-b border-slate-100 bg-violet-50/40 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-violet-700 text-white flex items-center justify-center shrink-0">
                <Bot className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm sm:text-base font-extrabold text-indigo-950">
                  AI Counselling
                </h2>
                <p className="text-[11px] text-slate-500">
                  AI guidance helps you explore options, though it won&apos;t replace a human counselor for final decisions.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {aiSessions.length > 0 && (
                <select
                  value={aiSessionId || ''}
                  onChange={(e) => {
                    if (e.target.value) {
                      void handleSelectAiSession(e.target.value);
                    } else {
                      handleStartNewAiSession();
                    }
                  }}
                  aria-label="Past AI counselling sessions"
                  className="bg-white border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-slate-700 max-w-[190px]"
                >
                  <option value="">New session</option>
                  {aiSessions.map((s) => (
                    <option key={s.sessionId} value={s.sessionId}>
                      {s.focusArea}: {s.lastMessagePreview.slice(0, 28) || 'Session'}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                onClick={handleStartNewAiSession}
                className="px-3 py-1.5 rounded-xl bg-white border border-violet-200 hover:bg-violet-50 text-violet-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <MessageSquarePlus className="w-3.5 h-3.5" />
                <span>New Chat</span>
              </button>
            </div>
          </div>

          {/* Focus Area Selector */}
          <div className="px-5 py-2.5 border-b border-slate-100 flex flex-wrap items-center gap-1.5 bg-white">
            <span className="text-[11px] font-bold text-slate-400 mr-1">Focus:</span>
            {(['GENERAL', 'ADMISSIONS', 'SCHOLARSHIPS', 'CAREER'] as const).map((area) => (
              <button
                key={area}
                type="button"
                onClick={() => setAiFocusArea(area)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer transition-colors ${aiFocusArea === area
                  ? 'bg-violet-700 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-violet-50'
                  }`}
              >
                {area === 'GENERAL'
                  ? 'General'
                  : area === 'ADMISSIONS'
                    ? 'Admissions'
                    : area === 'SCHOLARSHIPS'
                      ? 'Scholarships'
                      : 'Career'}
              </button>
            ))}
          </div>

          {/* Message Thread */}
          <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[480px] bg-slate-50/40">
            {aiMessages.length === 0 ? (
              <div className="py-8 text-center space-y-4 max-w-lg mx-auto">
                <div className="w-12 h-12 rounded-2xl bg-violet-100 text-violet-700 flex items-center justify-center mx-auto">
                  <Sparkles className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-extrabold text-indigo-950">
                    Start a Conversation
                  </h3>
                  <p className="text-xs text-slate-500">
                    Ask about university shortlists, scholarships, career pivots, or visa steps—we&apos;ll work through it step by step.
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  {AI_COUNSELLING_STARTERS.map((starter) => (
                    <button
                      key={starter.label}
                      type="button"
                      onClick={() => void handleSendAiMessage(starter.prompt)}
                      className="px-3.5 py-2 rounded-xl bg-white border border-violet-200 hover:border-violet-400 hover:bg-violet-50/50 text-xs font-semibold text-indigo-950 cursor-pointer transition-colors"
                    >
                      {starter.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              aiMessages.map((msg, idx) => (
                <div
                  key={`${msg.timestamp}-${idx}`}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] sm:max-w-[75%] rounded-2xl px-4 py-3 text-xs sm:text-sm leading-relaxed ${msg.role === 'user'
                      ? 'bg-violet-700 text-white rounded-br-xs'
                      : 'bg-white border border-slate-200 text-slate-800 rounded-bl-xs shadow-2xs'
                      }`}
                  >
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                  </div>
                </div>
              ))
            )}

            {aiSending && (
              <div className="flex justify-start">
                <div className="bg-white border border-slate-200 rounded-2xl px-4 py-3 text-xs text-slate-500 inline-flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-violet-700" />
                  <span>Thinking...</span>
                </div>
              </div>
            )}

            {/* Inline Expert Handoff Cards */}
            {aiHandoff?.shouldHandoffToExpert && aiHandoff.suggestedExperts.length > 0 && (
              <div className="rounded-2xl border border-violet-200 bg-violet-50/70 p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-violet-700">
                      Recommended Human Specialists
                    </span>
                    {aiHandoff.handoffReason && (
                      <p className="text-xs text-slate-700 font-medium mt-0.5">
                        {aiHandoff.handoffReason}
                      </p>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {aiHandoff.suggestedExperts.map((expert) => (
                    <div
                      key={expert.id}
                      className="bg-white rounded-xl border border-violet-200/80 p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <h4 className="text-xs font-extrabold text-slate-900 truncate">
                          {expert.name}
                        </h4>
                        <p className="text-[11px] text-slate-500 truncate">{expert.title}</p>
                        <p className="text-[11px] font-bold text-violet-700 mt-0.5">
                          ₹{expert.price.toLocaleString()} &bull; {expert.starRating.toFixed(1)}★
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setRescheduleTarget(null);
                          setBookingPrefill({
                            topic: `${aiFocusArea} Consultation`,
                            notes: aiHandoff.summaryForBooking
                          });
                          setBookingCounselor(expert);
                        }}
                        className="px-3 py-2 rounded-lg bg-violet-700 hover:bg-violet-800 text-white text-[11px] font-bold shrink-0 cursor-pointer"
                      >
                        Book Expert
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div ref={aiChatEndRef} />
          </div>

          {aiError && (
            <div className="mx-5 mb-2 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2 text-xs text-rose-700 font-medium">
              {aiError}
            </div>
          )}

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSendAiMessage();
            }}
            className="p-4 border-t border-slate-100 bg-white flex items-center gap-2"
          >
            <input
              type="text"
              value={aiInput}
              onChange={(e) => setAiInput(e.target.value)}
              placeholder="Ask your counselor anything (e.g., German MS deadlines, visa prep, career pivot)..."
              disabled={aiSending}
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs sm:text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-violet-600 focus:bg-white disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={aiSending || !aiInput.trim()}
              className="px-4 py-2.5 rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
            >
              <Send className="w-4 h-4" />
              <span>Send</span>
            </button>
          </form>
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
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-colors ${careerSubView === 'experts'
                    ? 'bg-violet-700 text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-violet-50'
                    }`}
                >
                  1-on-1 Career Experts
                </button>
                <button
                  type="button"
                  onClick={() => setCareerSubView('quiz')}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-colors ${careerSubView === 'quiz'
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
                        className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${selectedSpec === spec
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
                        className={`px-3 py-1 rounded-full text-xs font-bold transition-colors cursor-pointer ${active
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

              {counsellingError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-700 font-medium">
                  {counsellingError}
                </div>
              )}

              {expertsLoading ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500 font-medium">
                  Loading verified specialists...
                </div>
              ) : expertListFilter === 'bookings' ? (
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
                        booking.status === 'CANCELLED'
                          ? 'bg-rose-100 text-rose-700'
                          : booking.status === 'RESCHEDULED'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-violet-100 text-violet-800';
                      const statusLabel =
                        booking.status === 'CANCELLED'
                          ? 'Cancelled'
                          : booking.status === 'RESCHEDULED'
                            ? 'Rescheduled'
                            : 'Confirmed';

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
                              {booking.slotDate}, {booking.slotTime}
                            </span>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 font-semibold">
                              {booking.mode === 'AUDIO' ? (
                                <Phone className="w-3 h-3 text-emerald-700" />
                              ) : (
                                <Video className="w-3 h-3 text-emerald-700" />
                              )}
                              {booking.mode === 'AUDIO' ? 'Audio Call' : 'Video Call'}
                            </span>
                            <span className="font-extrabold text-slate-900">
                              ₹{booking.finalFeeInr.toLocaleString()}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center justify-end gap-2">
                            {booking.status !== 'CANCELLED' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => void handleCancelBooking(booking.bookingId)}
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
                                <button
                                  type="button"
                                  onClick={() => handleViewBookingReport(booking)}
                                  className="px-3.5 py-1.5 rounded-lg bg-violet-700 hover:bg-violet-800 text-white text-xs font-bold cursor-pointer"
                                >
                                  View Report
                                </button>
                              </>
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
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${g.status === 'Strong'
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
                        className={`w-full text-left p-3.5 rounded-xl border flex items-center justify-between gap-3 cursor-pointer ${done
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

              {careerError && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700 font-medium">
                  {careerError}
                </div>
              )}

              {careerQuestionsLoading ? (
                <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-500">
                  <Loader2 className="w-4 h-4 animate-spin text-violet-700" />
                  <span>Loading 6-trait career quiz...</span>
                </div>
              ) : (
                <div className="space-y-5">
                  {careerQuestions.map((q, idx) => (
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
                              className={`px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${chosen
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
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={careerSubmitting || careerQuestionsLoading || careerQuestions.length === 0}
                  className="px-6 py-2.5 rounded-xl bg-violet-700 hover:bg-violet-800 disabled:opacity-60 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  {careerSubmitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  <span>
                    {careerSubmitting
                      ? 'Generating Career Analytics...'
                      : 'Generate Career Analytics Report'}
                  </span>
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-6">
              <div className="bg-violet-50/70 border border-violet-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-[11px] font-bold uppercase text-violet-700">
                    Career Guidance Analytics &bull; Saved to Profile
                  </span>
                  <h3 className="text-base font-extrabold text-indigo-950">
                    Your 6-Trait Profile &amp; Recommended Career Pathways
                  </h3>
                  {careerReport.uniformProfileNote && (
                    <p className="text-xs text-violet-800 mt-1">
                      {careerReport.uniformProfileNote}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCareerError(null);
                      openCareerQuizReportHtml().catch((err) => {
                        setCareerError(
                          err instanceof Error
                            ? err.message
                            : 'Failed to open printable career report.'
                        );
                      });
                    }}
                    className="px-3.5 py-2 rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Download / Print Report</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCareerReport(null)}
                    className="px-3.5 py-2 rounded-xl bg-white border border-violet-200 text-xs font-bold text-violet-700 cursor-pointer"
                  >
                    Retake Quiz
                  </button>
                </div>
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

      {/* Slide-Over Booking Drawer (shared by AI Counselling handoff & Expert tabs) */}
      <SlotBookingDrawer
        expert={bookingCounselor}
        rescheduleBooking={rescheduleTarget}
        initialTopic={bookingPrefill?.topic}
        initialNotes={bookingPrefill?.notes}
        onClose={() => {
          setBookingCounselor(null);
          setRescheduleTarget(null);
          setBookingPrefill(null);
        }}
        onBookingConfirmed={handleBookingConfirmed}
        onViewBookings={() => {
          setExpertTab('admissions');
          setActiveMode('expert');
          setExpertListFilter('bookings');
        }}
        onProceedToReport={(booking) => {
          setExpertReport(
            buildMockPostSessionReport(
              booking.expert,
              `${booking.dateLabel}, ${booking.timeSlot} (${booking.consultMode})`
            )
          );
          setBookingCounselor(null);
          setRescheduleTarget(null);
          setBookingPrefill(null);
          setCheckedActionIds({});
        }}
      />
    </div>
  );
};
