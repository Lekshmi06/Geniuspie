import React, { useState, useEffect, useRef } from 'react';
import type {
  OpportunityDTO,
  OpportunityMatchResult,
  RecommendedFilters,
  UniversityProgramDTO,
  UpsertStudentProfileInput
} from '@geniuspie/shared';
import {
  Bot,
  Send,
  CheckCircle2,
  XCircle,
  ExternalLink,
  BookmarkPlus,
  Sparkles,
  Landmark,
  Mic,
  Square,
  Paperclip,
  Eye,
  Trash2
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  sendScholarshipChat,
  getMyProfile,
  addTrackerItem,
  updateMyProfile
} from '../api/unified-os.api';
import { NavItemKey } from '../types/navigation';

interface ChatMessageItem {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  clarifyingQuestion?: string | null;
  needsClarification?: boolean;
  matches?: OpportunityMatchResult[];
  closeMatches?: OpportunityMatchResult[];
  matchedPrograms?: UniversityProgramDTO[];
}

const MISSING_SLOT_CHIP_PROMPTS: Record<string, { label: string; prompt: string }> = {
  educationLevel: { label: '+ Add education level', prompt: 'My education level is ' },
  fieldOfStudy: { label: '+ Add field of study', prompt: 'My field of study is ' },
  state: { label: '+ Add state', prompt: 'My home state is ' },
  annualIncome: { label: '+ Add family income', prompt: 'My annual family income is ₹' },
  familyIncome: { label: '+ Add family income', prompt: 'My annual family income is ₹' },
  category: { label: '+ Add category', prompt: 'My category is ' },
  targetCountry: { label: '+ Add target country', prompt: 'I want to study in ' },
  academicPercentage: { label: '+ Add academic marks', prompt: 'My academic score is ' },
  examPreference: { label: '+ Add exam preference', prompt: 'My exam preference is ' },
  degree: { label: '+ Add degree level', prompt: 'I am applying for ' },
  field: { label: '+ Add field of study', prompt: 'My field of study is ' }
};

export interface CounselorResultsSyncPayload {
  query: string;
  matches: OpportunityMatchResult[];
  closeMatches: OpportunityMatchResult[];
  matchedPrograms: UniversityProgramDTO[];
  recommendedFilters?: RecommendedFilters;
  extractedProfile?: Partial<UpsertStudentProfileInput>;
  aiMode?: 'gemini' | 'rule-fallback';
}

interface AiCounselorViewProps {
  latestAttemptId?: string;
  onNavigate?: (view: NavItemKey) => void;
  compact?: boolean;
  scope?: 'SCHOLARSHIPS' | 'ADMISSIONS';
  initialPrompt?: string;
  onClearInitialPrompt?: () => void;
  onCounselorResults?: (payload: CounselorResultsSyncPayload) => void;
  onSelectScholarship?: (opportunity: OpportunityDTO) => void;
  onSelectProgram?: (program: UniversityProgramDTO) => void;
}

const SCHOLARSHIP_STARTER_PROMPTS = [
  'I am from Kerala with 88% in Class 12 and my family income is 3 lakh.',
  'Looking for fully funded undergraduate scholarships in Poland.',
  'I am 18 years old looking for scholarship program in Japan.'
];

const ADMISSIONS_STARTER_PROMPTS = [
  'Show me B.Tech colleges in Kerala with NRI quota',
  'Suggest top universities in Germany for Computer Science',
  'Find undergraduate engineering universities in Japan'
];

export const AiCounselorView: React.FC<AiCounselorViewProps> = ({
  latestAttemptId,
  onNavigate,
  compact = false,
  scope = 'SCHOLARSHIPS',
  initialPrompt,
  onClearInitialPrompt,
  onCounselorResults,
  onSelectScholarship,
  onSelectProgram
}) => {
  const starterPrompts =
    scope === 'ADMISSIONS' ? ADMISSIONS_STARTER_PROMPTS : SCHOLARSHIP_STARTER_PROMPTS;

  const { user } = useAuth();
  const storageKey = `geniuspie_counselor_chat_${user?.id || 'guest'}_${scope}`;
  const welcomeMessage: ChatMessageItem = {
    id: 'welcome-msg',
    role: 'assistant',
    content:
      scope === 'ADMISSIONS'
        ? 'Hi! I am your GeniusPie Admissions AI Counselor. Ask about colleges, universities, B.Tech NRI quotas in Kerala, or degree programs abroad (Germany, Japan, USA, Canada) and I will find live verified programs.'
        : 'Hi! I am your GeniusPie AI Scholarship Counselor. Share your academic marks, state, family income, or target country, and I will match you against live and verified scholarships.'
  };

  const [messages, setMessages] = useState<ChatMessageItem[]>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as { messages?: ChatMessageItem[] };
        if (Array.isArray(parsed.messages) && parsed.messages.length > 0) {
          return parsed.messages;
        }
      }
    } catch {
      // Ignore malformed storage
    }
    return [welcomeMessage];
  });
  const [input, setInput] = useState<string>('');
  const [sending, setSending] = useState<boolean>(false);
  const [extractedChips, setExtractedChips] = useState<Partial<UpsertStudentProfileInput>>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          extractedChips?: Partial<UpsertStudentProfileInput>;
        };
        if (parsed.extractedChips) return parsed.extractedChips;
      }
    } catch {
      // Ignore
    }
    return {};
  });
  const [aiMode, setAiMode] = useState<'gemini' | 'rule-fallback' | null>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as { aiMode?: 'gemini' | 'rule-fallback' | null };
        return parsed.aiMode ?? null;
      }
    } catch {
      // Ignore
    }
    return null;
  });
  const [aiFallbackReason, setAiFallbackReason] = useState<string | null>(null);
  const [missingInfo, setMissingInfo] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as { missingInfo?: string[] };
        if (Array.isArray(parsed.missingInfo)) return parsed.missingInfo;
      }
    } catch {
      // Ignore
    }
    return [];
  });
  const [geniusSummary, setGeniusSummary] = useState<{
    overallPercentage: number;
    overallTier: string;
    topStrengths: string[];
  } | null>(null);
  const [savedCodes, setSavedCodes] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);
  const [recording, setRecording] = useState<boolean>(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const audioFileInputRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({ messages, extractedChips, aiMode, missingInfo })
      );
    } catch {
      // Ignore quota errors
    }
  }, [storageKey, messages, extractedChips, aiMode, missingInfo]);

  const handleClearChat = () => {
    try {
      localStorage.removeItem(storageKey);
    } catch {
      // Ignore
    }
    setMessages([welcomeMessage]);
    setExtractedChips({});
    setMissingInfo([]);
    setAiMode(null);
    setAiFallbackReason(null);
    setError(null);
  };

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  useEffect(() => {
    if (initialPrompt && initialPrompt.trim()) {
      setInput(initialPrompt);
      onClearInitialPrompt?.();
    }
  }, [initialPrompt, onClearInitialPrompt]);

  useEffect(() => {
    getMyProfile(latestAttemptId)
      .then((res) => {
        setExtractedChips({
          educationLevel: res.profile.educationLevel,
          stream: res.profile.stream,
          academicPercentage: res.profile.academicPercentage,
          familyIncome: res.profile.familyIncome,
          state: res.profile.state,
          targetCountries: res.profile.targetCountries
        });
        if (res.assessmentResult) {
          setGeniusSummary({
            overallPercentage: res.assessmentResult.overallPercentage,
            overallTier: res.assessmentResult.overallTier,
            topStrengths: res.assessmentResult.topStrengths
          });
        }
      })
      .catch(() => {});
  }, [latestAttemptId]);

  const handleSend = async (textOverride?: string) => {
    const trimmed = (textOverride ?? input).trim();
    if (!trimmed || sending) return;

    const userMsg: ChatMessageItem = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!textOverride) setInput('');
    setSending(true);
    setError(null);

    try {
      const history = messages.map((m) => ({ role: m.role, content: m.content }));
      const response = await sendScholarshipChat({
        message: trimmed,
        scope,
        conversationHistory: history,
        attemptId: latestAttemptId
      });

      setExtractedChips((prev) => ({
        ...prev,
        ...response.extractedProfile
      }));
      if (response.aiMode) {
        setAiMode(response.aiMode);
      }
      setAiFallbackReason(response.aiFallbackReason ?? null);
      if (response.assessmentSummary) {
        setGeniusSummary(response.assessmentSummary);
      }

      const scopedMatches = scope === 'SCHOLARSHIPS' ? response.matches : [];
      const scopedCloseMatches = scope === 'SCHOLARSHIPS' ? response.closeMatches : [];
      const scopedPrograms = scope === 'ADMISSIONS' ? response.matchedPrograms ?? [] : [];

      setMissingInfo(response.missingInfo ?? []);
      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: response.assistantMessage,
          clarifyingQuestion: response.clarifyingQuestion ?? null,
          needsClarification: Boolean(response.needsClarification),
          matches: scopedMatches,
          closeMatches: scopedCloseMatches,
          matchedPrograms: scopedPrograms
        }
      ]);

      onCounselorResults?.({
        query: trimmed,
        matches: scopedMatches,
        closeMatches: scopedCloseMatches,
        matchedPrograms: scopedPrograms,
        recommendedFilters: response.recommendedFilters,
        extractedProfile: response.extractedProfile,
        aiMode: response.aiMode
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reach AI Counselor.');
    } finally {
      setSending(false);
    }
  };

  const handleSendAudio = async (
    audioBase64: string,
    audioMimeType: string,
    placeholderLabel: string
  ) => {
    if (sending) return;

    const userMsgId = `user-${Date.now()}`;
    const userMsg: ChatMessageItem = {
      id: userMsgId,
      role: 'user',
      content: placeholderLabel
    };

    setMessages((prev) => [...prev, userMsg]);
    setSending(true);
    setError(null);

    try {
      const history = messages.map((m) => ({ role: m.role, content: m.content }));
      const response = await sendScholarshipChat({
        message: '',
        audioBase64,
        audioMimeType,
        scope,
        conversationHistory: history,
        attemptId: latestAttemptId
      });

      if (response.transcribedText) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === userMsgId ? { ...m, content: `🎙️ "${response.transcribedText}"` } : m
          )
        );
      }

      setExtractedChips((prev) => ({
        ...prev,
        ...response.extractedProfile
      }));
      if (response.aiMode) {
        setAiMode(response.aiMode);
      }
      setAiFallbackReason(response.aiFallbackReason ?? null);
      if (response.assessmentSummary) {
        setGeniusSummary(response.assessmentSummary);
      }

      const scopedMatches = scope === 'SCHOLARSHIPS' ? response.matches : [];
      const scopedCloseMatches = scope === 'SCHOLARSHIPS' ? response.closeMatches : [];
      const scopedPrograms = scope === 'ADMISSIONS' ? response.matchedPrograms ?? [] : [];

      setMissingInfo(response.missingInfo ?? []);
      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: response.assistantMessage,
          clarifyingQuestion: response.clarifyingQuestion ?? null,
          needsClarification: Boolean(response.needsClarification),
          matches: scopedMatches,
          closeMatches: scopedCloseMatches,
          matchedPrograms: scopedPrograms
        }
      ]);

      onCounselorResults?.({
        query: response.transcribedText || placeholderLabel,
        matches: scopedMatches,
        closeMatches: scopedCloseMatches,
        matchedPrograms: scopedPrograms,
        recommendedFilters: response.recommendedFilters,
        extractedProfile: response.extractedProfile,
        aiMode: response.aiMode
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process audio message.');
    } finally {
      setSending(false);
    }
  };

  const blobToBase64 = (blob: Blob): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = typeof reader.result === 'string' ? reader.result : '';
        const commaIdx = result.indexOf(',');
        resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
      };
      reader.onerror = () => reject(new Error('Failed to read audio data.'));
      reader.readAsDataURL(blob);
    });

  const handleToggleRecording = async () => {
    if (sending) return;

    if (recording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecording(false);
      return;
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setError('Audio recording is not supported in this browser. Try uploading an audio file instead.');
      return;
    }

    try {
      setError(null);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : '';
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      audioChunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        const recordedBlob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || 'audio/webm'
        });
        if (recordedBlob.size === 0) return;
        if (recordedBlob.size > 8 * 1024 * 1024) {
          setError('Recorded audio is too large (max 8 MB). Please record a shorter clip.');
          return;
        }
        try {
          const base64 = await blobToBase64(recordedBlob);
          await handleSendAudio(
            base64,
            recorder.mimeType || 'audio/webm',
            '🎙️ Voice message (transcribing...)'
          );
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Failed to encode voice recording.');
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch (err) {
      setError(
        err instanceof Error
          ? `Microphone access error: ${err.message}`
          : 'Could not access microphone.'
      );
    }
  };

  const handleAudioFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || sending) return;

    if (file.size > 8 * 1024 * 1024) {
      setError('Audio file is too large (max 8 MB).');
      return;
    }

    try {
      setError(null);
      const base64 = await blobToBase64(file);
      await handleSendAudio(
        base64,
        file.type || 'audio/mpeg',
        `🎵 Audio clip: ${file.name}`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to read uploaded audio file.');
    }
  };

  const handleSaveTracker = async (match: OpportunityMatchResult) => {
    try {
      await addTrackerItem(match.opportunity.code, 'SAVED', undefined, match.opportunity);
      setSavedCodes((prev) => ({ ...prev, [match.opportunity.code]: true }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save to tracker.');
    }
  };

  const handleQuickUploadDoc = async (docName: string) => {
    try {
      const bundle = await getMyProfile();
      const updatedDocs = Array.from(
        new Set([...(bundle.profile.uploadedDocuments || []), docName])
      );
      await updateMyProfile({ uploadedDocuments: updatedDocs });
      await handleSend(`I have uploaded ${docName}. Please re-check my eligibility.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload document.');
    }
  };

  const renderProgramCard = (prog: UniversityProgramDTO) => (
    <div
      key={prog.programCode}
      onClick={() => onSelectProgram?.(prog)}
      className={`p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5 transition-colors ${
        onSelectProgram ? 'hover:border-indigo-300 hover:bg-indigo-50/30 cursor-pointer' : ''
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5">
            <span className="inline-block text-[11px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
              {prog.degreeLevel}
            </span>
            {prog.nriQuotaAvailable && (
              <span className="inline-block text-[11px] font-bold px-2 py-0.5 rounded-full bg-green-100 text-green-700">
                NRI Quota Available
              </span>
            )}
            {prog.source === 'LIVE_WEB_GROUNDED' && (
              <span className="inline-block text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                Live Web Verified
              </span>
            )}
            {prog.source === 'GEMINI_LIVE_KNOWLEDGE' && (
              <span className="inline-block text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                Live Gemini AI
              </span>
            )}
          </div>
          <h4 className="text-sm font-bold text-slate-900 mt-1 flex items-center gap-1.5">
            <Landmark className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
            <span>{prog.universityName}</span>
          </h4>
          <p className="text-xs font-semibold text-indigo-600">{prog.programName}</p>
        </div>
        <span className="text-[11px] text-slate-500">
          {prog.state ? `${prog.state}, ${prog.country}` : prog.country}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs bg-white p-2.5 rounded-lg border border-slate-200/70">
        <div>
          <span className="text-slate-400 block text-[11px]">Tuition Fee</span>
          <span className="font-bold text-slate-800">
            {prog.tuitionFee.currency} {prog.tuitionFee.amount.toLocaleString()} /{' '}
            {prog.tuitionFee.period.replace('per_', '')}
          </span>
        </div>
        <div>
          <span className="text-slate-400 block text-[11px]">Intakes</span>
          <span className="font-semibold text-slate-800">
            {prog.intakeMonths.join(', ') || 'Annual'}
          </span>
        </div>
      </div>

      <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {onSelectProgram ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelectProgram(prog);
              }}
              className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>View Full Details</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onNavigate?.('admissions');
              }}
              className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
            >
              View in Admissions
            </button>
          )}
        </div>
        {prog.applicationUrl && (
          <a
            href={prog.applicationUrl}
            target="_blank"
            rel="noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-semibold inline-flex items-center gap-1"
          >
            <span>Official Portal</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        )}
      </div>
    </div>
  );

  const renderMatchCard = (match: OpportunityMatchResult) => (
    <div
      key={match.opportunity.code}
      onClick={() => onSelectScholarship?.(match.opportunity)}
      className={`p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5 transition-colors ${
        onSelectScholarship ? 'hover:border-indigo-300 hover:bg-indigo-50/30 cursor-pointer' : ''
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-block text-[11px] font-bold px-2 py-0.5 rounded-full ${
                match.isFullyEligible
                  ? 'bg-green-100 text-green-700'
                  : 'bg-amber-100 text-amber-700'
              }`}
            >
              {match.matchPercentage}% Match
            </span>
            {match.opportunity.source === 'LIVE_WEB_GROUNDED' && (
              <span className="inline-block text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                Live Web Verified
              </span>
            )}
            {match.opportunity.source === 'GEMINI_LIVE_KNOWLEDGE' && (
              <span className="inline-block text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                Live Gemini AI
              </span>
            )}
          </div>
          <h4 className="text-sm font-bold text-slate-900 mt-1">{match.opportunity.title}</h4>
          <p className="text-xs font-semibold text-indigo-600">
            {match.opportunity.benefits.amountText || match.opportunity.benefits.summary}
          </p>
        </div>
        <span className="text-[11px] text-slate-500">
          Due: {match.opportunity.deadline || 'Rolling'}
        </span>
      </div>

      <div className="space-y-1">
        {match.metCriteria.map((c, idx) => (
          <div key={`met-${idx}`} className="flex items-center gap-1.5 text-xs text-slate-700">
            <CheckCircle2 className="w-3.5 h-3.5 text-green-500 shrink-0" />
            <span>{c.label}</span>
          </div>
        ))}
        {match.missingCriteria.map((c, idx) => (
          <div key={`miss-${idx}`} className="flex items-center gap-1.5 text-xs text-red-600">
            <XCircle className="w-3.5 h-3.5 text-red-500 shrink-0" />
            <span>{c.label}</span>
          </div>
        ))}
        {match.missingDocuments.map((doc) => (
          <div key={`doc-${doc}`} className="flex items-center gap-1.5 text-xs text-red-600">
            <XCircle className="w-3.5 h-3.5 text-red-500 shrink-0" />
            <span>Missing: {doc}</span>
          </div>
        ))}
      </div>

      <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {onSelectScholarship && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelectScholarship(match.opportunity);
              }}
              className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>View Full Details</span>
            </button>
          )}
          {match.nextAction.type === 'UPLOAD_DOCUMENT' && match.missingDocuments[0] ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleQuickUploadDoc(match.missingDocuments[0]!);
              }}
              className="px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold cursor-pointer"
            >
              {match.nextAction.label}
            </button>
          ) : match.nextAction.type === 'APPLY_EXTERNAL' && match.nextAction.url ? (
            <a
              href={match.nextAction.url}
              target="_blank"
              rel="noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold inline-flex items-center gap-1"
            >
              <span>{match.nextAction.label}</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onNavigate?.('profile');
              }}
              className="px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold cursor-pointer"
            >
              {match.nextAction.label}
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {match.opportunity.applicationUrl && (
            <a
              href={match.opportunity.applicationUrl}
              target="_blank"
              rel="noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-indigo-700 text-xs font-semibold inline-flex items-center gap-1"
            >
              <span>Official Portal</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleSaveTracker(match);
            }}
            className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <BookmarkPlus className="w-3.5 h-3.5" />
            <span>{savedCodes[match.opportunity.code] ? 'Saved' : 'Save to Tracker'}</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div
      className={`max-w-7xl mx-auto flex flex-col ${
        compact ? 'h-[480px]' : 'max-w-5xl h-[calc(100vh-8.5rem)]'
      }`}
    >
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm flex-1 flex flex-col overflow-hidden">
        {/* Chat Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
              <Bot className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                {scope === 'ADMISSIONS'
                  ? 'Admissions AI Counselor'
                  : 'Scholarship AI Counselor'}
              </h2>
              <p className="text-xs text-green-600 font-medium flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                <span>
                  {aiMode === 'gemini'
                    ? 'Live Gemini AI • Grounded KG'
                    : aiMode === 'rule-fallback'
                    ? 'Smart Rule Engine • Grounded KG'
                    : 'Online • Expert Mode'}
                </span>
              </p>
            </div>
          </div>

          {/* Learned Profile & Genius Test Chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            {geniusSummary && (
              <span className="px-2.5 py-1 rounded-full bg-green-50 border border-green-200 text-green-700 text-[11px] font-bold flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                Genius Test Linked •{' '}
                {geniusSummary.topStrengths[0] || `${geniusSummary.overallPercentage}% (${geniusSummary.overallTier})`}
              </span>
            )}
            {extractedChips.educationLevel && (
              <span className="px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 text-[11px] font-semibold flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                {extractedChips.educationLevel}
                {extractedChips.stream ? ` • ${extractedChips.stream}` : ''}
              </span>
            )}
            {typeof extractedChips.academicPercentage === 'number' && (
              <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-[11px] font-semibold">
                {extractedChips.academicPercentage}%
              </span>
            )}
            {typeof extractedChips.familyIncome === 'number' && (
              <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-[11px] font-semibold">
                ₹{extractedChips.familyIncome.toLocaleString('en-IN')}
              </span>
            )}
            {extractedChips.state && (
              <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-[11px] font-semibold">
                {extractedChips.state}
              </span>
            )}
            <button
              type="button"
              onClick={handleClearChat}
              className="px-2.5 py-1 rounded-full bg-white border border-slate-200 hover:border-violet-300 hover:text-violet-700 text-slate-600 text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
              title="Clear conversation history"
            >
              <Trash2 className="w-3 h-3" />
              <span>Clear Chat</span>
            </button>
          </div>
        </div>

        {/* Fallback Reason Notice Bar */}
        {aiMode === 'rule-fallback' && aiFallbackReason && (
          <div className="px-6 py-2 bg-amber-50 border-b border-amber-200 text-xs text-amber-800 flex items-center justify-between gap-2 shrink-0">
            <span>
              <strong>Offline / Rule Fallback Active:</strong> {aiFallbackReason}
            </span>
          </div>
        )}

        {/* Chat Scroll Area */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 bg-slate-50/50">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-2xl p-4 space-y-3 text-sm leading-relaxed shadow-xs ${
                  msg.role === 'user'
                    ? 'bg-indigo-600 text-white rounded-2xl rounded-tr-none'
                    : 'bg-white border border-slate-200 text-slate-800 rounded-2xl rounded-tl-none'
                }`}
              >
                <p>{msg.content}</p>

                {msg.role === 'assistant' && msg.clarifyingQuestion && (
                  <div
                    className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                      msg.needsClarification
                        ? 'bg-amber-50/90 border-amber-300 text-amber-950'
                        : 'bg-violet-50/80 border-violet-200/80 text-indigo-950'
                    }`}
                  >
                    <span
                      className={`font-bold ${
                        msg.needsClarification ? 'text-amber-800' : 'text-violet-700'
                      }`}
                    >
                      {msg.needsClarification ? 'Clarification needed: ' : 'Follow-up: '}
                    </span>
                    {msg.clarifyingQuestion}
                  </div>
                )}

                {scope === 'ADMISSIONS' && msg.matchedPrograms && msg.matchedPrograms.length > 0 && (
                  <div className="space-y-2.5 pt-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                      Matching Universities &amp; Colleges ({msg.matchedPrograms.length})
                    </p>
                    {msg.matchedPrograms.map(renderProgramCard)}
                  </div>
                )}

                {scope === 'SCHOLARSHIPS' && msg.matches && msg.matches.length > 0 && (
                  <div className="space-y-2.5 pt-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-green-600">
                      100% Eligible Matches ({msg.matches.length})
                    </p>
                    {msg.matches.map(renderMatchCard)}
                  </div>
                )}

                {scope === 'SCHOLARSHIPS' && msg.closeMatches && msg.closeMatches.length > 0 && (
                  <div className="space-y-2.5 pt-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-amber-600">
                      All Possible Scholarships — Pending Details / Documents ({msg.closeMatches.length})
                    </p>
                    {msg.closeMatches.map(renderMatchCard)}
                  </div>
                )}
              </div>
            </div>
          ))}
          {sending && (
            <div className="flex justify-start">
              <div className="px-4 py-3 rounded-2xl rounded-tl-none bg-white border border-slate-200 text-xs text-slate-500 shadow-xs">
                Searching &amp; evaluating opportunities...
              </div>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        {/* Quick Suggestions + Composer */}
        <div className="p-4 border-t border-slate-100 bg-white space-y-3 shrink-0">
          {error && (
            <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          {missingInfo.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-400 mr-1">
                Missing details:
              </span>
              {missingInfo.map((slot) => {
                const cfg = MISSING_SLOT_CHIP_PROMPTS[slot] || {
                  label: `+ Add ${slot}`,
                  prompt: `My ${slot} is `
                };
                return (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setInput(cfg.prompt)}
                    className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-violet-50 hover:bg-violet-100 border border-violet-200 text-violet-800 transition-colors cursor-pointer"
                  >
                    {cfg.label}
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            {starterPrompts.map((prompt, idx) => (
              <button
                key={idx}
                onClick={() => handleSend(prompt)}
                className="text-left text-xs px-3 py-1.5 rounded-full bg-slate-100 hover:bg-indigo-50 text-slate-600 hover:text-indigo-700 transition-colors cursor-pointer"
              >
                {prompt}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-2"
          >
            <input
              ref={audioFileInputRef}
              type="file"
              accept="audio/*"
              onChange={handleAudioFileUpload}
              className="hidden"
              aria-label="Upload audio question"
            />
            <button
              type="button"
              onClick={() => audioFileInputRef.current?.click()}
              disabled={sending || recording}
              title="Upload an audio file (.mp3, .wav, .m4a, .webm)"
              aria-label="Upload audio file"
              className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors cursor-pointer disabled:opacity-50"
            >
              <Paperclip className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleToggleRecording}
              disabled={sending}
              title={recording ? 'Stop recording & send' : 'Record voice question'}
              aria-label={recording ? 'Stop recording' : 'Record voice question'}
              className={`p-2.5 rounded-xl transition-colors cursor-pointer disabled:opacity-50 ${
                recording
                  ? 'bg-red-600 hover:bg-red-700 text-white animate-pulse'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
              }`}
            >
              {recording ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                recording
                  ? 'Recording voice question... click stop to send'
                  : 'Ask about scholarships, income limits, or record/upload audio...'
              }
              className="flex-1 bg-slate-100 rounded-xl px-4 py-2.5 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white"
            />
            <button
              type="submit"
              disabled={sending || recording}
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              <span>{sending ? 'Sending...' : 'Send'}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
