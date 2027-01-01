import { Types } from 'mongoose';
import type {
  AiCounsellingChatInput,
  AiCounsellingFocusArea,
  AiCounsellingResponseDTO,
  AiCounsellingSessionDetailDTO,
  AiCounsellingSessionSummaryDTO,
  ExpertCounselorDTO
} from '@geniuspie/shared';
import { LiveGeminiClient } from '../ai-generation/gemini.client';
import { AssessmentResult, TestAttempt } from '../results';
import {
  AiCounsellingSessionModel,
  CareerQuizResultModel,
  ExpertCounselorModel,
  IAiCounsellingSessionDocument
} from './counselling.model';
import { ensureCounsellingSeeded } from './counselling.seed';
import { CounsellingServiceError } from './counselling.service';

interface ParsedAiCounselorPayload {
  reply?: string;
  shouldHandoffToExpert?: boolean;
  handoffReason?: string;
  summaryForBooking?: string;
}

const HIGH_STAKES_REGEX =
  /\b(visa\s*reject|rejection|refusal|appeal|burnout|overwhelmed|anxious|stress|final\s*shortlist|financial\s*plan|loan|scholarship\s*eligibility|complex|human\s*counselor|talk\s*to\s*an?\s*expert|book\s*expert)\b/i;

function toSessionSummaryDTO(doc: IAiCounsellingSessionDocument): AiCounsellingSessionSummaryDTO {
  const lastMsg = doc.messages[doc.messages.length - 1];
  const preview = lastMsg ? lastMsg.content.slice(0, 120) : '';
  return {
    sessionId: doc._id.toString(),
    focusArea: doc.focusArea,
    lastMessagePreview: preview,
    messageCount: doc.messages.length,
    lastHandoffSuggestedAt: doc.lastHandoffSuggestedAt
      ? doc.lastHandoffSuggestedAt.toISOString()
      : null,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString()
  };
}

function toSessionDetailDTO(doc: IAiCounsellingSessionDocument): AiCounsellingSessionDetailDTO {
  return {
    sessionId: doc._id.toString(),
    focusArea: doc.focusArea,
    messages: doc.messages.map((m) => ({
      role: m.role,
      content: m.content,
      timestamp: m.timestamp
    })),
    lastHandoffSuggestedAt: doc.lastHandoffSuggestedAt
      ? doc.lastHandoffSuggestedAt.toISOString()
      : null,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString()
  };
}

async function fetchSuggestedExperts(
  focusArea: AiCounsellingFocusArea,
  message: string
): Promise<ExpertCounselorDTO[]> {
  await ensureCounsellingSeeded();
  const lower = message.toLowerCase();
  const query: Record<string, unknown> = { isActive: true };

  if (focusArea === 'CAREER' || /\b(career|pivot|job|placement|design|product)\b/i.test(lower)) {
    query.category = 'career';
  } else if (
    focusArea === 'ADMISSIONS' ||
    focusArea === 'SCHOLARSHIPS' ||
    /\b(visa|admission|scholarship|sop|university|abroad|kerala|keam)\b/i.test(lower)
  ) {
    query.category = 'admissions';
  }

  const docs = await ExpertCounselorModel.find(query)
    .sort({ consultCount: -1, rating: -1 })
    .limit(2);

  return docs.map((d) => d.toJSON() as unknown as ExpertCounselorDTO);
}

interface StudentAssessmentContext {
  hasAssessment: boolean;
  hasCareerQuiz: boolean;
  contextBlock: string;
  fallbackSummary: string;
}

async function loadStudentAssessmentContext(userId: string): Promise<StudentAssessmentContext> {
  const [recentAttempts, latestQuiz] = await Promise.all([
    TestAttempt.find({ candidateId: userId, status: 'submitted' })
      .sort({ submittedAt: -1, createdAt: -1 })
      .limit(5)
      .select('attemptId')
      .lean(),
    CareerQuizResultModel.findOne({ userId }).sort({ createdAt: -1 }).lean()
  ]);

  const attemptIds = recentAttempts.map((a) => a.attemptId);
  const latestAssessment =
    attemptIds.length > 0
      ? await AssessmentResult.findOne({ attemptId: { $in: attemptIds } })
          .sort({ generatedAt: -1 })
          .lean()
      : null;

  const lines: string[] = ['STUDENT ASSESSMENT CONTEXT (Authoritative MongoDB Records):'];
  const summaryParts: string[] = [];

  if (latestAssessment) {
    const dims = Array.isArray(latestAssessment.dimensionBreakdown)
      ? latestAssessment.dimensionBreakdown
          .map((d) => `${d.dimension}: ${d.percentage}% (${d.proficiencyTier})`)
          .join(', ')
      : '';
    const strengths = latestAssessment.topStrengths?.length
      ? latestAssessment.topStrengths.join('; ')
      : 'None recorded';
    const growth = latestAssessment.growthAreas?.length
      ? latestAssessment.growthAreas.join('; ')
      : 'None recorded';

    lines.push(
      `- Genius Test (Latest): Overall ${latestAssessment.overallPercentage}% (${latestAssessment.overallTier})` +
        (dims ? ` | Dimensions: ${dims}` : '') +
        ` | Top Strengths: ${strengths} | Growth Areas: ${growth}`
    );
    summaryParts.push(
      `Your latest Genius Test score is ${latestAssessment.overallPercentage}% (${latestAssessment.overallTier})` +
        (latestAssessment.topStrengths?.length
          ? `, with strengths in ${latestAssessment.topStrengths.slice(0, 2).join(', ')}`
          : '') +
        (latestAssessment.growthAreas?.length
          ? ` and growth areas in ${latestAssessment.growthAreas.slice(0, 2).join(', ')}`
          : '') +
        '.'
    );
  } else {
    lines.push('- Genius Test: Not taken yet.');
  }

  if (latestQuiz) {
    const sortedTraits = [...(latestQuiz.traits || [])].sort((a, b) => b.score - a.score);
    const traitList = sortedTraits.map((t) => `${t.trait}: ${t.score}%`).join(', ');
    const top2 = sortedTraits.slice(0, 2).map((t) => `${t.trait} (${t.score}%)`).join(', ');
    const paths = (latestQuiz.topPaths || [])
      .slice(0, 3)
      .map((p) => `${p.title} (${p.fitScore}% Fit, Skill Gap ${p.skillGapScore}%)`)
      .join('; ');

    lines.push(
      `- 6-Trait Career Quiz (Latest): Top 2 Traits: ${top2 || 'N/A'} | All Traits: ${traitList || 'N/A'}` +
        (paths ? ` | Top Matched Paths: ${paths}` : '') +
        (latestQuiz.uniformProfileNote ? ` | Note: ${latestQuiz.uniformProfileNote}` : '')
    );
    if (sortedTraits.length > 0 && latestQuiz.topPaths?.length) {
      summaryParts.push(
        `In your 6-Trait Career Quiz, your top traits are ${top2}, matching best with ${latestQuiz.topPaths[0]!.title} (${latestQuiz.topPaths[0]!.fitScore}% fit).`
      );
    }
  } else {
    lines.push('- 6-Trait Career Quiz: Not taken yet.');
  }

  return {
    hasAssessment: Boolean(latestAssessment),
    hasCareerQuiz: Boolean(latestQuiz),
    contextBlock: lines.join('\n'),
    fallbackSummary: summaryParts.join(' ')
  };
}

function buildFallbackCounselorReply(
  message: string,
  focusArea: AiCounsellingFocusArea,
  isFirstTurn: boolean,
  assessmentCtx: StudentAssessmentContext
): Required<ParsedAiCounselorPayload> {
  const isHighStakes = HIGH_STAKES_REGEX.test(message);
  const scoreNote = assessmentCtx.fallbackSummary
    ? ` Based on your saved profile: ${assessmentCtx.fallbackSummary}`
    : '';

  if (isHighStakes) {
    return {
      reply:
        `I hear how important this decision is, and I'd love to help you unpack the options step by step.${scoreNote} Because topics like visa refusals, final university shortlists, financial planning, or personal stress carry real stakes, AI guidance is best used for exploration rather than final decisions—I'd recommend pairing our chat with a 1-on-1 human specialist below. To help me tailor things in the meantime: what is your target intake/timeline, and which specific constraint is weighing on you most?`,
      shouldHandoffToExpert: true,
      handoffReason:
        'High-stakes guidance (visa, final shortlist, financial planning, or stress) benefits from a qualified human counselor.',
      summaryForBooking: `${focusArea} inquiry: ${message.slice(0, 220)}`
    };
  }

  const focusPrompt =
    focusArea === 'CAREER'
      ? 'what skills or roles excite you most right now, and are you aiming for a job switch or a degree?'
      : focusArea === 'SCHOLARSHIPS'
        ? 'which country or degree level are you targeting, and do you have a specific budget or funding goal in mind?'
        : 'which countries or degree programs are you considering, and what is your target intake timeline?';

  const firstTurnNote = isFirstTurn
    ? ' (Note: AI guidance helps explore options, while a human counselor is best for final decisions.)'
    : '';

  return {
    reply: `Thanks for sharing that!${firstTurnNote}${scoreNote} To narrow this down together: ${focusPrompt}`,
    shouldHandoffToExpert: false,
    handoffReason: '',
    summaryForBooking: `${focusArea} exploration: ${message.slice(0, 220)}`
  };
}

export async function listAiCounsellingSessions(
  userId: string
): Promise<AiCounsellingSessionSummaryDTO[]> {
  const docs = await AiCounsellingSessionModel.find({ userId })
    .sort({ updatedAt: -1 })
    .limit(30);
  return docs.map(toSessionSummaryDTO);
}

export async function getAiCounsellingSessionById(
  userId: string,
  sessionId: string
): Promise<AiCounsellingSessionDetailDTO> {
  if (!Types.ObjectId.isValid(sessionId)) {
    throw new CounsellingServiceError(
      404,
      'SESSION_NOT_FOUND',
      `AI counselling session "${sessionId}" was not found.`
    );
  }
  const doc = await AiCounsellingSessionModel.findOne({ _id: sessionId, userId });
  if (!doc) {
    throw new CounsellingServiceError(
      404,
      'SESSION_NOT_FOUND',
      `AI counselling session "${sessionId}" was not found.`
    );
  }
  return toSessionDetailDTO(doc);
}

export async function sendAiCounsellingMessage(
  userId: string,
  input: AiCounsellingChatInput
): Promise<AiCounsellingResponseDTO> {
  let session: IAiCounsellingSessionDocument | null = null;

  if (input.sessionId) {
    if (!Types.ObjectId.isValid(input.sessionId)) {
      throw new CounsellingServiceError(
        404,
        'SESSION_NOT_FOUND',
        `AI counselling session "${input.sessionId}" was not found.`
      );
    }
    session = await AiCounsellingSessionModel.findOne({ _id: input.sessionId, userId });
    if (!session) {
      throw new CounsellingServiceError(
        404,
        'SESSION_NOT_FOUND',
        `AI counselling session "${input.sessionId}" was not found.`
      );
    }
    if (input.focusArea) {
      session.focusArea = input.focusArea;
    }
  } else {
    session = new AiCounsellingSessionModel({
      userId,
      focusArea: input.focusArea || 'GENERAL',
      messages: []
    });
  }

  const nowIso = new Date().toISOString();
  const focusArea = session.focusArea;
  const recentHistory = session.messages.slice(-8);
  const isFirstTurn = session.messages.length === 0;
  const assessmentCtx = await loadStudentAssessmentContext(userId);

  let parsedPayload: Required<ParsedAiCounselorPayload> = buildFallbackCounselorReply(
    input.message,
    focusArea,
    isFirstTurn,
    assessmentCtx
  );

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (apiKey && process.env.DISABLE_LIVE_GEMINI_WEB !== 'true') {
    const modelName = process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';
    const client = new LiveGeminiClient(apiKey, modelName);

    const sysInstruction = [
      'You are the GeniusPie AI Counselor—warm, practical, knowledgeable, and scannable.',
      assessmentCtx.contextBlock,
      'ASSESSMENT CONTEXT RULES:',
      '- When relevant to the student’s question (or when they ask about their test results, strengths, weaknesses, career paths, or what to study), directly reference and comment on their actual scores, tiers, strengths, growth areas, and Career Quiz matches with concrete next steps.',
      '- NEVER fabricate or guess test scores if a test is marked "Not taken yet"—instead, gently suggest taking the Genius Test or 6-Trait Career Quiz if it would help answer their question.',
      'DEPTH & EXAMPLES:',
      '- When the student asks for a comparison, breakdown, or options (e.g., Germany vs. UK, scholarships, or career paths), give a substantive, structured answer (3-5 short bullet points or sections) with realistic approximate ranges and concrete examples:',
      '  • Tuition & living costs with ballpark currency ranges (e.g., EUR, GBP, USD, INR).',
      '  • Program duration, language requirements, and key admission hurdles (e.g., APS certificate & blocked account for Germany; IELTS & 1-year pacing for UK).',
      '  • Post-study work (PSW) visa duration and job-market reality.',
      '  • Brief example universities or program types where helpful.',
      '- Aim for ~120-220 words on substantive questions, and 2-3 sentences on quick follow-ups.',
      'FOLLOW-UP QUESTIONS:',
      '- Always end with 1-2 specific, focused clarifying questions so the conversation moves forward naturally.',
      'DISCLAIMER RULE (IMPORTANT):',
      '- Do NOT repeat "AI does not replace a human counselor" in every reply.',
      isFirstTurn
        ? '- Since this is Turn 1 of a new session, you may include at most one brief, natural sentence noting AI helps explore options while final decisions benefit from a human counselor (or omit if handoff is already triggered).'
        : '- Since this is a follow-up turn, DO NOT include any AI disclaimer unless shouldHandoffToExpert is true.',
      'HANDOFF:',
      '- Set "shouldHandoffToExpert": true on high-stakes topics (visa rejections, complex scholarship eligibility, final university shortlists, financial planning/loans, or stress/burnout), or when the student asks to speak with an expert.',
      'Return ONLY valid JSON with no markdown fences matching:',
      '{ "reply": string, "shouldHandoffToExpert": boolean, "handoffReason": string, "summaryForBooking": string }'
    ].join('\n');

    const promptParts = [
      `Focus Area: ${focusArea}`,
      `Turn Number: ${isFirstTurn ? 'First turn of new session' : `Follow-up turn (${session.messages.length} prior messages)`}`,
      recentHistory.length > 0
        ? `Recent Conversation:\n${recentHistory
            .map((m) => `${m.role === 'user' ? 'Student' : 'Counselor'}: ${m.content}`)
            .join('\n')}`
        : 'Recent Conversation: (New session)',
      `Latest Student Message: ${input.message}`,
      'Respond in valid JSON only.'
    ];

    try {
      const raw = await client.generateBatch(promptParts.join('\n\n'), sysInstruction);
      const cleaned = raw
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/```\s*$/i, '')
        .trim();
      const parsed = JSON.parse(cleaned) as ParsedAiCounselorPayload;
      if (typeof parsed.reply === 'string' && parsed.reply.trim().length > 0) {
        parsedPayload = {
          reply: parsed.reply.trim(),
          shouldHandoffToExpert:
            Boolean(parsed.shouldHandoffToExpert) || HIGH_STAKES_REGEX.test(input.message),
          handoffReason:
            typeof parsed.handoffReason === 'string' ? parsed.handoffReason.trim() : '',
          summaryForBooking:
            typeof parsed.summaryForBooking === 'string' && parsed.summaryForBooking.trim()
              ? parsed.summaryForBooking.trim()
              : `${focusArea} inquiry: ${input.message.slice(0, 220)}`
        };
      }
    } catch {
      // Keep deterministic empathetic fallback if Gemini call/parse fails
    }
  }

  const suggestedExperts = parsedPayload.shouldHandoffToExpert
    ? await fetchSuggestedExperts(focusArea, input.message)
    : [];

  session.messages.push(
    { role: 'user', content: input.message, timestamp: nowIso },
    { role: 'assistant', content: parsedPayload.reply, timestamp: new Date().toISOString() }
  );
  if (parsedPayload.shouldHandoffToExpert) {
    session.lastHandoffSuggestedAt = new Date();
  }
  await session.save();

  return {
    sessionId: session._id.toString(),
    reply: parsedPayload.reply,
    shouldHandoffToExpert: parsedPayload.shouldHandoffToExpert,
    ...(parsedPayload.handoffReason ? { handoffReason: parsedPayload.handoffReason } : {}),
    suggestedExperts,
    ...(parsedPayload.summaryForBooking
      ? { summaryForBooking: parsedPayload.summaryForBooking }
      : {})
  };
}
