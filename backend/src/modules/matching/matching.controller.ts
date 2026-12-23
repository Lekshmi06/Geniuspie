import { Types } from 'mongoose';
import { Request, Response } from 'express';
import type { OpportunityMatchResult, UniversityProgramDTO } from '@geniuspie/shared';
import { sendApiResponse } from '../questions/response.helper';
import {
  Opportunity,
  getStudentProfileWithResult,
  resolveCandidateUserId
} from '../knowledge-graph';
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

    scoredPrimary.sort((a, b) => (b.relevanceScore ?? 0) - (a.relevanceScore ?? 0));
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
