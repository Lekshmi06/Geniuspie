import { Types } from 'mongoose';
import { Request, Response } from 'express';
import { z } from 'zod';
import type { OpportunityLevel, OpportunityMatchResult, UniversityProgramDTO } from '@geniuspie/shared';
import { formatZodError, sendApiResponse } from '../questions/response.helper';
import {
  Opportunity,
  UniversityProgram,
  RawOpportunityStaging,
  getStudentProfileWithResult,
  resolveCandidateUserId,
  updateTrackerOpportunitySnapshot
} from '../knowledge-graph';
import { LiveGeminiClient } from '../ai-generation/gemini.client';
import { MatchingService } from './matching.service';
import {
  extractQueryTopicTokens,
  scoreOpportunityRelevance,
  scoreProgramRelevance
} from './relevance.helper';
import {
  discoverLiveWebResults,
  extractProfileFromMessage
} from '../ai-counselor';

function normalizeTitleKey(raw: string): string {
  return raw
    .replace(/\([^)]*\)/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export async function matchOpportunitiesHandler(req: Request, res: Response): Promise<void> {
  try {
    const userId = resolveCandidateUserId(req);
    const attemptId =
      typeof req.query.attemptId === 'string' ? req.query.attemptId : undefined;
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const country = typeof req.query.country === 'string' ? req.query.country.trim() : '';
    const level = typeof req.query.level === 'string' ? req.query.level.trim().toUpperCase() : '';
    const liveRequested = req.query.live === 'true' || Boolean(q) || Boolean(country);

    const extractedFromQ = q ? extractProfileFromMessage(q) : {};
    const effectiveCountries = country
      ? [country]
      : extractedFromQ.targetCountries ?? [];
    const effectiveLevel = level || extractedFromQ.targetLevel || '';

    const { profile, assessmentResult, requiresParentalConsent } =
      await getStudentProfileWithResult(userId, attemptId);
    const profileJson = profile.toJSON() as Record<string, unknown>;

    const dbMatches = await MatchingService.evaluateOpportunities(
      profileJson,
      assessmentResult,
      { includeNonExpired: true }
    );

    const topicTokens = q ? extractQueryTopicTokens(q, effectiveCountries) : [];
    const statusFilter =
      typeof req.query.status === 'string' ? req.query.status.trim().toUpperCase() : '';
    const fundingTypeFilter =
      typeof req.query.fundingType === 'string'
        ? req.query.fundingType.trim().toLowerCase()
        : '';
    const nationalityFilter =
      typeof req.query.nationality === 'string'
        ? req.query.nationality.trim().toLowerCase()
        : '';
    const sortBy =
      typeof req.query.sortBy === 'string'
        ? req.query.sortBy.trim().toLowerCase()
        : 'relevance';
    const examRequiredParam =
      typeof req.query.examRequired === 'string' ? req.query.examRequired.trim().toLowerCase() : '';
    const pageNum = Math.max(1, Number(req.query.page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(req.query.limit) || 50));

    let allCandidates: OpportunityMatchResult[] = [...dbMatches];
    let aiMode: 'gemini' | 'rule-fallback' = 'rule-fallback';
    let aiFallbackReason: string | null = null;

    if (liveRequested) {
      const searchProfile = {
        ...profileJson,
        ...(effectiveCountries.length > 0 ? { targetCountries: effectiveCountries } : {}),
        ...(effectiveLevel ? { targetLevel: effectiveLevel } : {})
      };
      const searchPrompt =
        q ||
        `Find currently active ${effectiveLevel || ''} scholarships${
          effectiveCountries.length > 0 ? ` in ${effectiveCountries.join(', ')}` : ''
        }`.trim();

      const { result: liveResult, fallbackReason } = await discoverLiveWebResults(
        searchPrompt,
        'SCHOLARSHIPS',
        searchProfile,
        assessmentResult,
        null
      );

      if (liveResult) {
        aiMode = 'gemini';
        const liveItems = [...liveResult.matches, ...liveResult.closeMatches];
        const seenCodes = new Set<string>();
        const seenTitles = new Set<string>();
        const deduped: OpportunityMatchResult[] = [];

        for (const item of [...liveItems, ...dbMatches]) {
          const codeKey = item.opportunity.code.toUpperCase();
          const titleKey = normalizeTitleKey(item.opportunity.title);
          if (seenCodes.has(codeKey) || (titleKey && seenTitles.has(titleKey))) {
            continue;
          }
          seenCodes.add(codeKey);
          if (titleKey) seenTitles.add(titleKey);
          deduped.push(item);
        }

        allCandidates = deduped;
      } else {
        aiFallbackReason = fallbackReason;
      }
    }

    const statusFiltered = allCandidates.filter((m) => {
      const oppStatus = (m.opportunity.status || 'ACTIVE').toUpperCase();
      if (statusFilter === 'EXPIRED') return oppStatus === 'EXPIRED';
      if (oppStatus === 'EXPIRED') return false;
      if (statusFilter === 'CLOSING_SOON') {
        if (oppStatus !== 'ACTIVE') return false;
        const dl = m.opportunity.timeline?.deadline || m.opportunity.deadline;
        if (!dl) return false;
        const parsed = new Date(dl);
        if (Number.isNaN(parsed.getTime())) return false;
        const diffDays = Math.ceil((parsed.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
        if (diffDays < 0 || diffDays > 21) return false;
      } else if (statusFilter && statusFilter !== 'ALL' && oppStatus !== statusFilter) {
        return false;
      }
      if (examRequiredParam === 'true') {
        const hasExam =
          m.opportunity.examRequired === true ||
          (m.opportunity.examRequirements?.length ?? 0) > 0;
        if (!hasExam) return false;
      } else if (examRequiredParam === 'false') {
        const hasExam =
          m.opportunity.examRequired === true ||
          (m.opportunity.examRequirements?.length ?? 0) > 0;
        if (hasExam) return false;
      }

      if (fundingTypeFilter && fundingTypeFilter !== 'all') {
        const b = m.opportunity.benefits;
        const text = `${b?.summary ?? ''} ${b?.amountText ?? ''} ${b?.tuitionCovered ?? ''} ${b?.stipend ?? ''}`.toLowerCase();
        const isFull =
          (Boolean(b?.coversTuition) && (b?.stipendMonthly ?? 0) > 0) ||
          text.includes('full') ||
          text.includes('100%');
        const isTuition =
          Boolean(b?.coversTuition) ||
          Boolean(b?.tuitionCovered) ||
          text.includes('tuition');

        if (fundingTypeFilter === 'full' && !isFull) return false;
        if (fundingTypeFilter === 'tuition' && !isTuition) return false;
        if (fundingTypeFilter === 'partial' && isFull) return false;
      }

      if (
        nationalityFilter &&
        nationalityFilter !== 'all' &&
        nationalityFilter !== 'global'
      ) {
        const natText = (m.opportunity.eligibility?.nationality ?? '').toLowerCase();
        if (
          natText &&
          !natText.includes('all') &&
          !natText.includes('global') &&
          !natText.includes('international') &&
          !natText.includes(nationalityFilter)
        ) {
          return false;
        }
      }

      return true;
    });

    const scoredPrimary: OpportunityMatchResult[] = [];
    const scoredClose: OpportunityMatchResult[] = [];

    for (const item of statusFiltered) {
      const rel = scoreOpportunityRelevance(item, {
        countries: effectiveCountries,
        degreeLevel: effectiveLevel,
        topicTokens
      });
      const enriched: OpportunityMatchResult = {
        ...item,
        relevanceScore: rel.score,
        matchReason: rel.matchReason
      };
      if (rel.tier === 'primary') {
        scoredPrimary.push(enriched);
      } else {
        scoredClose.push(enriched);
      }
    }

    const sortMatches = (arr: OpportunityMatchResult[]) => {
      if (sortBy === 'deadline') {
        arr.sort((a, b) => {
          const da = new Date(a.opportunity.timeline?.deadline || a.opportunity.deadline || '').getTime();
          const db = new Date(b.opportunity.timeline?.deadline || b.opportunity.deadline || '').getTime();
          const ta = Number.isNaN(da) ? Number.MAX_SAFE_INTEGER : da;
          const tb = Number.isNaN(db) ? Number.MAX_SAFE_INTEGER : db;
          if (ta !== tb) return ta - tb;
          return (b.relevanceScore ?? 0) - (a.relevanceScore ?? 0);
        });
        return;
      }
      if (sortBy === 'verified') {
        arr.sort((a, b) => {
          const va = new Date(a.opportunity.lastVerifiedAt || 0).getTime();
          const vb = new Date(b.opportunity.lastVerifiedAt || 0).getTime();
          if (vb !== va) return vb - va;
          return (b.relevanceScore ?? 0) - (a.relevanceScore ?? 0);
        });
        return;
      }
      arr.sort((a, b) => {
        if ((b.relevanceScore ?? 0) !== (a.relevanceScore ?? 0)) {
          return (b.relevanceScore ?? 0) - (a.relevanceScore ?? 0);
        }
        if (a.isFullyEligible !== b.isFullyEligible) {
          return a.isFullyEligible ? -1 : 1;
        }
        return b.matchPercentage - a.matchPercentage;
      });
    };

    sortMatches(scoredPrimary);
    scoredClose.sort((a, b) => (b.relevanceScore ?? 0) - (a.relevanceScore ?? 0));

    // If primary is empty but close matches exist, surface top close matches in primary list as well so users aren't left with an empty screen
    const primaryOrFallback =
      scoredPrimary.length > 0 ? scoredPrimary : scoredClose.slice(0, 10);
    const closeMatches = scoredPrimary.length > 0 ? scoredClose.slice(0, 10) : [];

    const totalCount = primaryOrFallback.length;
    const startIdx = (pageNum - 1) * limitNum;
    const pagedMatches = primaryOrFallback.slice(startIdx, startIdx + limitNum);
    const hasMore = startIdx + pagedMatches.length < totalCount;

    sendApiResponse(res, 200, {
      userId,
      requiresParentalConsent,
      totalEvaluated: totalCount,
      totalCount,
      page: pageNum,
      hasMore,
      eligibleCount: primaryOrFallback.filter((m) => m.isFullyEligible).length,
      matches: pagedMatches,
      closeMatches,
      aiMode,
      aiFallbackReason
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to evaluate opportunity matches.';
    sendApiResponse(res, 500, null, { code: 'INTERNAL_ERROR', message: msg });
  }
}

export async function listAdmissionsProgramsHandler(req: Request, res: Response): Promise<void> {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const country = typeof req.query.country === 'string' ? req.query.country.trim() : undefined;
    const degreeLevel =
      typeof req.query.degreeLevel === 'string' ? req.query.degreeLevel.trim() : undefined;
    const rawNri = req.query.nriOnly ?? req.query.nriQuotaAvailable;
    const nriQuotaAvailable =
      rawNri === 'true' ? true : rawNri === 'false' ? false : undefined;
    const liveRequested = req.query.live === 'true' || Boolean(q) || Boolean(country);

    const extractedFromQ = q ? extractProfileFromMessage(q) : {};
    const effectiveCountries = country
      ? [country]
      : extractedFromQ.targetCountries ?? [];
    const effectiveDegreeLevel = degreeLevel || extractedFromQ.targetLevel;

    const dbPrograms = await MatchingService.queryUniversityPrograms({
      includeNonExpired: true
    });

    const dbDtos = dbPrograms.map((p) => p.toJSON() as unknown as UniversityProgramDTO);
    const topicTokens = q ? extractQueryTopicTokens(q, effectiveCountries) : [];
    const statusFilter =
      typeof req.query.status === 'string' ? req.query.status.trim().toUpperCase() : '';
    const intakeFilter =
      typeof req.query.intake === 'string' ? req.query.intake.trim().toLowerCase() : '';
    const studyModeFilter =
      typeof req.query.studyMode === 'string' ? req.query.studyMode.trim().toUpperCase() : '';
    const sortMode =
      typeof req.query.sort === 'string' ? req.query.sort.trim().toLowerCase() : 'relevance';

    let allCandidates: UniversityProgramDTO[] = [...dbDtos];
    let aiMode: 'gemini' | 'rule-fallback' = 'rule-fallback';
    let aiFallbackReason: string | null = null;

    if (liveRequested) {
      const searchPrompt =
        q ||
        `Find top ${effectiveDegreeLevel || ''} university programs${
          effectiveCountries.length > 0 ? ` in ${effectiveCountries.join(', ')}` : ''
        }${nriQuotaAvailable ? ' with NRI quota' : ''}`.trim();

      const { result: liveResult, fallbackReason } = await discoverLiveWebResults(
        searchPrompt,
        'ADMISSIONS',
        {
          ...(effectiveCountries.length > 0 ? { targetCountries: effectiveCountries } : {}),
          ...(effectiveDegreeLevel ? { targetLevel: effectiveDegreeLevel } : {})
        },
        null,
        null
      );

      if (liveResult && liveResult.matchedPrograms.length > 0) {
        aiMode = 'gemini';
        const seenCodes = new Set<string>();
        const seenProgKeys = new Set<string>();
        const deduped: UniversityProgramDTO[] = [];

        for (const prog of [...liveResult.matchedPrograms, ...dbDtos]) {
          const codeKey = prog.programCode.toUpperCase();
          const progKey = `${normalizeTitleKey(prog.universityName)}::${normalizeTitleKey(prog.programName)}`;
          if (seenCodes.has(codeKey) || seenProgKeys.has(progKey)) {
            continue;
          }
          seenCodes.add(codeKey);
          seenProgKeys.add(progKey);
          deduped.push(prog);
        }

        allCandidates = deduped;
      } else {
        aiFallbackReason = fallbackReason;
      }
    }

    const statusFiltered = allCandidates.filter((p) => {
      const progStatus = (p.status || 'ACTIVE').toUpperCase();
      if (statusFilter === 'EXPIRED') return progStatus === 'EXPIRED';
      if (progStatus === 'EXPIRED') return false;
      if (statusFilter && statusFilter !== 'ALL' && progStatus !== statusFilter) return false;
      if (nriQuotaAvailable !== undefined && p.nriQuotaAvailable !== nriQuotaAvailable) {
        return false;
      }
      if (
        intakeFilter &&
        !(p.intakeMonths || []).some((m) => m.toLowerCase().includes(intakeFilter))
      ) {
        return false;
      }
      if (studyModeFilter && studyModeFilter !== 'ALL') {
        const mode = (p.studyMode || 'ON_CAMPUS').toUpperCase();
        if (mode !== studyModeFilter) return false;
      }
      return true;
    });

    const scoredPrimary: UniversityProgramDTO[] = [];
    const scoredClose: UniversityProgramDTO[] = [];

    for (const prog of statusFiltered) {
      const rel = scoreProgramRelevance(prog, {
        countries: effectiveCountries,
        degreeLevel: effectiveDegreeLevel,
        state: extractedFromQ.state,
        nriOnly: nriQuotaAvailable === true,
        topicTokens
      });
      const enriched: UniversityProgramDTO = {
        ...prog,
        relevanceScore: rel.score,
        matchReason: rel.matchReason
      };
      if (rel.tier === 'primary') {
        scoredPrimary.push(enriched);
      } else {
        scoredClose.push(enriched);
      }
    }

    const sortPrograms = (arr: UniversityProgramDTO[]) => {
      if (sortMode === 'tuition_asc') {
        arr.sort((a, b) => (a.tuitionFee?.amount ?? 0) - (b.tuitionFee?.amount ?? 0));
        return;
      }
      if (sortMode === 'tuition_desc') {
        arr.sort((a, b) => (b.tuitionFee?.amount ?? 0) - (a.tuitionFee?.amount ?? 0));
        return;
      }
      if (sortMode === 'deadline_asc') {
        arr.sort((a, b) => {
          const da = new Date(a.deadline || '').getTime();
          const db = new Date(b.deadline || '').getTime();
          const ta = Number.isNaN(da) ? Number.MAX_SAFE_INTEGER : da;
          const tb = Number.isNaN(db) ? Number.MAX_SAFE_INTEGER : db;
          if (ta !== tb) return ta - tb;
          return (b.relevanceScore ?? 0) - (a.relevanceScore ?? 0);
        });
        return;
      }
      arr.sort((a, b) => (b.relevanceScore ?? 0) - (a.relevanceScore ?? 0));
    };

    sortPrograms(scoredPrimary);
    scoredClose.sort((a, b) => (b.relevanceScore ?? 0) - (a.relevanceScore ?? 0));

    const primaryOrFallback =
      scoredPrimary.length > 0 ? scoredPrimary : scoredClose.slice(0, 10);
    const closeMatches = scoredPrimary.length > 0 ? scoredClose.slice(0, 10) : [];

    const pageNum = Math.max(1, Number(req.query.page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(req.query.limit) || 50));
    const totalCount = primaryOrFallback.length;
    const startIdx = (pageNum - 1) * limitNum;
    const pagedPrograms = primaryOrFallback.slice(startIdx, startIdx + limitNum);
    const hasMore = startIdx + pagedPrograms.length < totalCount;

    sendApiResponse(res, 200, {
      count: pagedPrograms.length,
      totalCount,
      page: pageNum,
      hasMore,
      programs: pagedPrograms,
      closeMatches,
      aiMode,
      aiFallbackReason
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to query university programs.';
    sendApiResponse(res, 500, null, { code: 'INTERNAL_ERROR', message: msg });
  }
}

/**
 * GET /api/v1/opportunities/:id
 * Returns the full Opportunity document by MongoDB ObjectId or opportunity code.
 */
export async function getOpportunityByIdHandler(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const idOrCode = String(req.params.id || '').trim();
    if (!idOrCode) {
      sendApiResponse(res, 400, null, {
        code: 'BAD_REQUEST',
        message: 'Opportunity ID or code is required.'
      });
      return;
    }

    const query = Types.ObjectId.isValid(idOrCode)
      ? { $or: [{ _id: idOrCode }, { code: idOrCode.toUpperCase() }] }
      : { code: idOrCode.toUpperCase() };

    const doc = await Opportunity.findOne(query);
    if (!doc) {
      sendApiResponse(res, 404, null, {
        code: 'OPPORTUNITY_NOT_FOUND',
        message: `Opportunity "${idOrCode}" was not found.`
      });
      return;
    }

    sendApiResponse(res, 200, { opportunity: doc.toJSON() });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to load opportunity details.';
    sendApiResponse(res, 500, null, { code: 'INTERNAL_ERROR', message: msg });
  }
}

const refreshLiveOpportunityInputSchema = z
  .object({
    code: z.string().trim().optional().default(''),
    title: z.string().trim().optional().default(''),
    provider: z.string().trim().optional().default(''),
    officialUrl: z.string().trim().optional().default('')
  })
  .refine((val) => Boolean(val.title || val.code), {
    message: 'Scholarship code or title is required to refresh details.',
    path: ['title']
  });

export async function refreshLiveOpportunityHandler(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const parsedInput = refreshLiveOpportunityInputSchema.safeParse(req.body ?? {});
    if (!parsedInput.success) {
      const formatted = formatZodError(parsedInput.error);
      sendApiResponse(res, 400, null, {
        code: 'VALIDATION_ERROR',
        message: formatted.message,
        details: formatted.details
      });
      return;
    }

    const userId = resolveCandidateUserId(req);
    const { code, title, provider, officialUrl } = parsedInput.data;

    const lastCheckedAt = new Date().toISOString();
    const todayIso = lastCheckedAt.slice(0, 10);
    const apiKey = process.env.GEMINI_API_KEY?.trim();

    let deadline: string | null = null;
    let amount: string | null = null;
    let status: 'ACTIVE' | 'CLOSED' | 'UPCOMING' | null = null;
    let verifiedSourceUrl: string | null =
      officialUrl && officialUrl.startsWith('http') ? officialUrl : null;

    if (apiKey && process.env.DISABLE_LIVE_GEMINI_WEB !== 'true') {
      const modelName = process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';
      const client = new LiveGeminiClient(apiKey, modelName);
      const prompt = [
        `Current Date: ${todayIso}`,
        `Verify the latest official details for scholarship: "${title || code}"${
          provider ? ` by "${provider}"` : ''
        }${officialUrl ? ` (Official URL: ${officialUrl})` : ''}.`,
        `CRITICAL: Never guess or fabricate deadlines or amounts. If you cannot verify a field from the official source, set it to null. Any deadline before ${todayIso} must be returned as null unless the scholarship is CLOSED.`,
        `Return ONLY valid JSON (no markdown fences):`,
        `{ "deadline": "YYYY-MM-DD or null", "amount": "verified award/stipend string or null", "status": "ACTIVE|CLOSED|UPCOMING|null", "verifiedSourceUrl": "https://... or null" }`
      ].join('\n');

      const sysInstruction =
        'Verify official scholarship status, deadline, and award amount. Return strictly valid JSON with null for any unverified field.';

      let parsed: {
        deadline?: string | null;
        amount?: string | null;
        status?: string | null;
        verifiedSourceUrl?: string | null;
      } = {};

      try {
        const grounded = await client.generateGroundedWebJson<typeof parsed>(
          prompt,
          sysInstruction
        );
        parsed = grounded.data ?? {};
        if (!parsed.verifiedSourceUrl && grounded.groundingUrls?.[0]) {
          verifiedSourceUrl = grounded.groundingUrls[0];
        }
      } catch {
        try {
          const raw = await client.generateBatch(prompt, sysInstruction);
          const cleaned = raw
            .replace(/^```json\s*/i, '')
            .replace(/^```\s*/i, '')
            .replace(/```\s*$/i, '')
            .trim();
          parsed = JSON.parse(cleaned) as typeof parsed;
        } catch {
          parsed = {};
        }
      }

      if (typeof parsed.deadline === 'string' && parsed.deadline.trim()) {
        const dl = parsed.deadline.trim();
        if (/^\d{4}-\d{2}-\d{2}/.test(dl)) {
          const dt = new Date(dl);
          const todayStart = new Date();
          todayStart.setUTCHours(0, 0, 0, 0);
          deadline = !Number.isNaN(dt.getTime()) && dt.getTime() >= todayStart.getTime() ? dl : null;
        } else {
          deadline = dl;
        }
      }

      if (typeof parsed.amount === 'string' && parsed.amount.trim()) {
        amount = parsed.amount.trim();
      }

      if (parsed.status && ['ACTIVE', 'CLOSED', 'UPCOMING'].includes(parsed.status.toUpperCase())) {
        status = parsed.status.toUpperCase() as 'ACTIVE' | 'CLOSED' | 'UPCOMING';
      }

      if (
        typeof parsed.verifiedSourceUrl === 'string' &&
        parsed.verifiedSourceUrl.startsWith('http')
      ) {
        verifiedSourceUrl = parsed.verifiedSourceUrl.trim();
      }
    }

    if (code) {
      await updateTrackerOpportunitySnapshot(userId, code, {
        deadline,
        amount,
        status,
        lastCheckedAt,
        verifiedSourceUrl
      }).catch(() => {});

      await Opportunity.findOneAndUpdate(
        { code: code.toUpperCase() },
        {
          $set: {
            lastVerifiedAt: new Date(lastCheckedAt),
            ...(deadline ? { deadline } : {}),
            ...(status ? { status } : {}),
            ...(verifiedSourceUrl ? { applicationUrl: verifiedSourceUrl, officialUrl: verifiedSourceUrl } : {})
          }
        }
      ).catch(() => {});
    }

    sendApiResponse(res, 200, {
      deadline,
      amount,
      status,
      lastCheckedAt,
      verifiedSourceUrl
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to refresh live opportunity.';
    sendApiResponse(res, 500, null, { code: 'INTERNAL_ERROR', message: msg });
  }
}

export async function getAdmissionProgramByIdHandler(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const idOrCode = String(req.params.id || '').trim();
    if (!idOrCode) {
      sendApiResponse(res, 400, null, {
        code: 'BAD_REQUEST',
        message: 'Program ID or code is required.'
      });
      return;
    }

    const query = Types.ObjectId.isValid(idOrCode)
      ? { $or: [{ _id: idOrCode }, { programCode: idOrCode.toUpperCase() }] }
      : { programCode: idOrCode.toUpperCase() };

    const doc = await UniversityProgram.findOne(query);
    if (!doc) {
      sendApiResponse(res, 404, null, {
        code: 'PROGRAM_NOT_FOUND',
        message: `University program "${idOrCode}" was not found.`
      });
      return;
    }

    sendApiResponse(res, 200, { program: doc.toJSON() });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to load university program details.';
    sendApiResponse(res, 500, null, { code: 'INTERNAL_ERROR', message: msg });
  }
}

const refreshLiveProgramInputSchema = z.object({
  programCode: z.string().trim().optional(),
  universityName: z.string().trim().min(1, 'universityName is required'),
  programName: z.string().trim().min(1, 'programName is required'),
  country: z.string().trim().min(1, 'country is required'),
  degreeLevel: z.string().trim().optional(),
  officialUrl: z.string().trim().optional()
});

function normalizeRefreshDegreeLevel(raw?: string): OpportunityLevel {
  const upper = (raw || 'UG').toUpperCase();
  if (['SCHOOL', 'UG', 'PG', 'PHD', 'FELLOWSHIP'].includes(upper)) {
    return upper as OpportunityLevel;
  }
  return 'UG';
}

export async function refreshLiveProgramHandler(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const parsedInput = refreshLiveProgramInputSchema.safeParse(req.body ?? {});
    if (!parsedInput.success) {
      const formatted = formatZodError(parsedInput.error);
      sendApiResponse(res, 400, null, {
        code: 'VALIDATION_ERROR',
        message: formatted.message,
        details: formatted.details
      });
      return;
    }

    const { programCode, universityName, programName, country, degreeLevel, officialUrl } =
      parsedInput.data;

    const lastCheckedAt = new Date().toISOString();
    const todayIso = lastCheckedAt.slice(0, 10);
    const resolvedCode = (
      programCode ||
      `LIVE-UNI-${country.slice(0, 2)}-${universityName
        .replace(/[^a-zA-Z0-9]+/g, '-')
        .slice(0, 24)}`
    )
      .toUpperCase()
      .replace(/[^A-Z0-9-]+/g, '-');

    let verifiedSourceUrl: string | null =
      officialUrl && officialUrl.startsWith('http') ? officialUrl : null;

    let refreshedFields: {
      tuitionFee?: { amount?: number; currency?: string; period?: 'per_year' | 'per_semester' | 'total' };
      deadline?: string | null;
      qsRanking?: number | string | null;
      nirfRank?: number | null;
      overallRank?: string | number | null;
      courseRank?: string | null;
      estimatedLivingCost?: { amount?: number; currency?: string; period?: string } | null;
      postStudyWorkVisa?: string | null;
      duration?: string | null;
      studyMode?: 'ON_CAMPUS' | 'HYBRID' | 'ONLINE' | null;
      acceptanceRate?: string | null;
      examRequirements?: Array<{ examName?: string; minScore?: string; isMandatory?: boolean }>;
      verifiedSourceUrl?: string | null;
    } = {};

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (apiKey && process.env.DISABLE_LIVE_GEMINI_WEB !== 'true') {
      const modelName = process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';
      const client = new LiveGeminiClient(apiKey, modelName);
      const prompt = [
        `Current Date: ${todayIso}`,
        `Verify the latest official admissions details for university program: "${programName}" at "${universityName}" in "${country}"${
          degreeLevel ? ` (${degreeLevel})` : ''
        }${officialUrl ? ` (Official URL: ${officialUrl})` : ''}.`,
        `CRITICAL: Never guess or fabricate tuition fees, deadlines, rankings, or visa durations. Set any unverified field to null.`,
        `Return ONLY valid JSON (no markdown fences):`,
        `{ "tuitionFee": { "amount": 0, "currency": "USD/EUR/INR", "period": "per_year" }, "deadline": "YYYY-MM-DD or null", "qsRanking": null, "nirfRank": null, "overallRank": null, "courseRank": null, "estimatedLivingCost": { "amount": 0, "currency": "USD/EUR/INR", "period": "per_year" }, "postStudyWorkVisa": "string or null", "duration": "string or null", "studyMode": "ON_CAMPUS|HYBRID|ONLINE|null", "acceptanceRate": "string or null", "examRequirements": [{ "examName": "IELTS", "minScore": "6.5", "isMandatory": true }], "verifiedSourceUrl": "https://... or null" }`
      ].join('\n');

      const sysInstruction =
        'Verify official university program tuition, deadline, rankings, living cost, PSW visa, and exam requirements. Return strictly valid JSON with null for any unverified field.';

      try {
        const grounded = await client.generateGroundedWebJson<typeof refreshedFields>(
          prompt,
          sysInstruction
        );
        refreshedFields = grounded.data ?? {};
        if (!refreshedFields.verifiedSourceUrl && grounded.groundingUrls?.[0]) {
          verifiedSourceUrl = grounded.groundingUrls[0];
        }
      } catch {
        try {
          const raw = await client.generateBatch(prompt, sysInstruction);
          const cleaned = raw
            .replace(/^```json\s*/i, '')
            .replace(/^```\s*/i, '')
            .replace(/```\s*$/i, '')
            .trim();
          refreshedFields = JSON.parse(cleaned) as typeof refreshedFields;
        } catch {
          refreshedFields = {};
        }
      }

      if (
        typeof refreshedFields.verifiedSourceUrl === 'string' &&
        refreshedFields.verifiedSourceUrl.startsWith('http')
      ) {
        verifiedSourceUrl = refreshedFields.verifiedSourceUrl.trim();
      }
    }

    const existingDoc = await UniversityProgram.findOne({ programCode: resolvedCode });
    const existingJson = existingDoc
      ? (existingDoc.toJSON() as unknown as UniversityProgramDTO)
      : null;

    const normalizedExams = Array.isArray(refreshedFields.examRequirements)
      ? refreshedFields.examRequirements
          .filter((e) => e && typeof e.examName === 'string' && e.examName.trim().length > 0)
          .map((e) => ({
            examName: String(e.examName).trim(),
            minScore: e.minScore ? String(e.minScore).trim() : undefined,
            isMandatory: e.isMandatory ?? true
          }))
      : existingJson?.examRequirements ?? [];

    const refreshedTuition =
      refreshedFields.tuitionFee && typeof refreshedFields.tuitionFee.amount === 'number'
        ? {
            amount: refreshedFields.tuitionFee.amount,
            currency: refreshedFields.tuitionFee.currency || existingJson?.tuitionFee.currency || 'USD',
            period: refreshedFields.tuitionFee.period || existingJson?.tuitionFee.period || 'per_year'
          }
        : existingJson?.tuitionFee ?? { amount: 0, currency: 'USD', period: 'per_year' as const };

    const refreshedLiving =
      refreshedFields.estimatedLivingCost &&
      typeof refreshedFields.estimatedLivingCost.amount === 'number'
        ? {
            amount: refreshedFields.estimatedLivingCost.amount,
            currency: refreshedFields.estimatedLivingCost.currency || refreshedTuition.currency,
            period: refreshedFields.estimatedLivingCost.period || 'per_year'
          }
        : existingJson?.estimatedLivingCost ?? null;

    const validStudyMode =
      refreshedFields.studyMode &&
      ['ON_CAMPUS', 'HYBRID', 'ONLINE'].includes(refreshedFields.studyMode)
        ? refreshedFields.studyMode
        : existingJson?.studyMode ?? null;

    const programDto: UniversityProgramDTO = {
      ...(existingJson ?? {}),
      id: existingJson?.id || resolvedCode,
      schemaVersion: 1,
      programCode: resolvedCode,
      source: existingJson?.source || 'LIVE_WEB_GROUNDED',
      lastVerifiedAt: lastCheckedAt,
      status: existingJson?.status || 'ACTIVE',
      universityName,
      programName,
      country,
      state: existingJson?.state,
      degreeLevel: normalizeRefreshDegreeLevel(degreeLevel || existingJson?.degreeLevel),
      nriQuotaAvailable: existingJson?.nriQuotaAvailable ?? false,
      intakeMonths: existingJson?.intakeMonths ?? ['September'],
      tuitionFee: refreshedTuition,
      duration: refreshedFields.duration ?? existingJson?.duration ?? null,
      studyMode: validStudyMode,
      qsRanking: refreshedFields.qsRanking ?? existingJson?.qsRanking ?? null,
      nirfRank:
        typeof refreshedFields.nirfRank === 'number'
          ? refreshedFields.nirfRank
          : existingJson?.nirfRank ?? null,
      overallRank: refreshedFields.overallRank ?? existingJson?.overallRank ?? null,
      courseRank: refreshedFields.courseRank ?? existingJson?.courseRank ?? null,
      estimatedLivingCost: refreshedLiving,
      postStudyWorkVisa:
        refreshedFields.postStudyWorkVisa ?? existingJson?.postStudyWorkVisa ?? null,
      acceptanceRate: refreshedFields.acceptanceRate ?? existingJson?.acceptanceRate ?? null,
      deadline:
        (typeof refreshedFields.deadline === 'string' && refreshedFields.deadline.trim()) ||
        existingJson?.deadline,
      officialUrl: verifiedSourceUrl || existingJson?.officialUrl,
      applicationUrl: verifiedSourceUrl || existingJson?.applicationUrl,
      eligibilityCriteria: existingJson?.eligibilityCriteria ?? [],
      examRequirements: normalizedExams,
      documentRequirements: existingJson?.documentRequirements ?? [],
      createdAt: existingJson?.createdAt || lastCheckedAt,
      updatedAt: lastCheckedAt
    };

    if (existingDoc) {
      await UniversityProgram.findOneAndUpdate(
        { programCode: resolvedCode },
        {
          $set: {
            lastVerifiedAt: new Date(lastCheckedAt),
            tuitionFee: programDto.tuitionFee,
            duration: programDto.duration,
            studyMode: programDto.studyMode,
            qsRanking: programDto.qsRanking,
            nirfRank: programDto.nirfRank,
            overallRank: programDto.overallRank,
            courseRank: programDto.courseRank,
            estimatedLivingCost: programDto.estimatedLivingCost,
            postStudyWorkVisa: programDto.postStudyWorkVisa,
            acceptanceRate: programDto.acceptanceRate,
            examRequirements: programDto.examRequirements,
            ...(programDto.deadline ? { deadline: programDto.deadline } : {}),
            ...(verifiedSourceUrl
              ? { officialUrl: verifiedSourceUrl, applicationUrl: verifiedSourceUrl }
              : {})
          }
        }
      ).catch(() => {});
    }

    await RawOpportunityStaging.findOneAndUpdate(
      { 'extractedOpportunity.code': resolvedCode },
      {
        $set: {
          'extractedOpportunity.deadline': programDto.deadline,
          'extractedOpportunity.universityProgramMeta': programDto,
          ...(verifiedSourceUrl ? { sourceUrl: verifiedSourceUrl } : {})
        }
      }
    ).catch(() => {});

    sendApiResponse(res, 200, {
      program: programDto,
      lastCheckedAt,
      verifiedSourceUrl
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to refresh live university program.';
    sendApiResponse(res, 500, null, { code: 'INTERNAL_ERROR', message: msg });
  }
}
