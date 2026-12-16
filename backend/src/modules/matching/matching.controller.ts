import { Request, Response } from 'express';
import type { OpportunityMatchResult, UniversityProgramDTO } from '@geniuspie/shared';
import { sendApiResponse } from '../questions/response.helper';
import {
  getStudentProfileWithResult,
  resolveCandidateUserId
} from '../knowledge-graph';
import { MatchingService } from './matching.service';
import {
  discoverLiveWebResults,
  extractProfileFromMessage
} from '../ai-counselor';

const GENERIC_QUERY_STOPWORDS = new Set([
  'in',
  'for',
  'the',
  'and',
  'with',
  'to',
  'of',
  'at',
  'on',
  'scholarship',
  'scholarships',
  'program',
  'programs',
  'undergraduate',
  'postgraduate',
  'graduate',
  'fully',
  'funded',
  'university',
  'universities',
  'college',
  'colleges',
  'public',
  'private',
  'top',
  'best',
  'study',
  'do',
  'looking'
]);

function normalizeTitleKey(raw: string): string {
  return raw
    .replace(/\([^)]*\)/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function extractTopicTokens(q: string, countries: string[]): string[] {
  const countryTokens = new Set(
    countries.flatMap((c) => c.toLowerCase().split(/\s+/))
  );
  return q
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(
      (t) =>
        t.length >= 2 &&
        !GENERIC_QUERY_STOPWORDS.has(t) &&
        !countryTokens.has(t)
    );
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
      assessmentResult
    );

    const topicTokens = q ? extractTopicTokens(q, effectiveCountries) : [];
    const effectiveCountriesSet = new Set(effectiveCountries.map((c) => c.toLowerCase()));

    const filteredDbMatches = dbMatches.filter((m) => {
      if (
        effectiveCountriesSet.size > 0 &&
        !effectiveCountriesSet.has(m.opportunity.country.toLowerCase())
      ) {
        return false;
      }
      if (effectiveLevel && m.opportunity.level.toUpperCase() !== effectiveLevel) {
        return false;
      }
      if (topicTokens.length > 0) {
        const hay = `${m.opportunity.title} ${m.opportunity.provider} ${m.opportunity.country} ${m.opportunity.level} ${m.opportunity.benefits.summary} ${m.opportunity.tags.join(' ')}`.toLowerCase();
        if (!topicTokens.some((t) => hay.includes(t))) {
          return false;
        }
      }
      return true;
    });

    let mergedMatches: OpportunityMatchResult[] = [...filteredDbMatches];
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
        const liveItems = [...liveResult.matches, ...liveResult.closeMatches].filter((m) => {
          if (
            effectiveCountriesSet.size > 0 &&
            !effectiveCountriesSet.has(m.opportunity.country.toLowerCase())
          ) {
            return false;
          }
          return true;
        });

        const seenCodes = new Set<string>();
        const seenTitles = new Set<string>();
        const deduped: OpportunityMatchResult[] = [];

        for (const item of [...liveItems, ...filteredDbMatches]) {
          const codeKey = item.opportunity.code.toUpperCase();
          const titleKey = normalizeTitleKey(item.opportunity.title);
          if (seenCodes.has(codeKey) || (titleKey && seenTitles.has(titleKey))) {
            continue;
          }
          seenCodes.add(codeKey);
          if (titleKey) seenTitles.add(titleKey);
          deduped.push(item);
        }

        mergedMatches = deduped;
      } else {
        aiFallbackReason = fallbackReason;
      }
    }

    sendApiResponse(res, 200, {
      userId,
      requiresParentalConsent,
      totalEvaluated: mergedMatches.length,
      eligibleCount: mergedMatches.filter((m) => m.isFullyEligible).length,
      matches: mergedMatches,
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
      country: effectiveCountries.length === 1 ? effectiveCountries[0] : country,
      degreeLevel: effectiveDegreeLevel,
      nriQuotaAvailable
    });

    const dbDtos = dbPrograms.map((p) => p.toJSON() as unknown as UniversityProgramDTO);
    const effectiveCountriesSet = new Set(effectiveCountries.map((c) => c.toLowerCase()));
    const topicTokens = q ? extractTopicTokens(q, effectiveCountries) : [];

    const filteredDbDtos = dbDtos.filter((p) => {
      if (
        effectiveCountriesSet.size > 0 &&
        !effectiveCountriesSet.has(p.country.toLowerCase())
      ) {
        return false;
      }
      if (topicTokens.length > 0) {
        const hay = `${p.universityName} ${p.programName} ${p.country} ${p.state || ''} ${p.degreeLevel}`.toLowerCase();
        if (!topicTokens.some((t) => hay.includes(t))) {
          return false;
        }
      }
      return true;
    });

    let mergedPrograms: UniversityProgramDTO[] = [...filteredDbDtos];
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
        const liveProgs = liveResult.matchedPrograms.filter((p) => {
          if (nriQuotaAvailable && !p.nriQuotaAvailable) return false;
          if (
            effectiveCountriesSet.size > 0 &&
            !effectiveCountriesSet.has(p.country.toLowerCase())
          ) {
            return false;
          }
          return true;
        });

        const seenCodes = new Set<string>();
        const seenProgKeys = new Set<string>();
        const deduped: UniversityProgramDTO[] = [];

        for (const prog of [...liveProgs, ...filteredDbDtos]) {
          const codeKey = prog.programCode.toUpperCase();
          const progKey = `${normalizeTitleKey(prog.universityName)}::${normalizeTitleKey(prog.programName)}`;
          if (seenCodes.has(codeKey) || seenProgKeys.has(progKey)) {
            continue;
          }
          seenCodes.add(codeKey);
          seenProgKeys.add(progKey);
          deduped.push(prog);
        }

        mergedPrograms = deduped;
      } else {
        aiFallbackReason = fallbackReason;
      }
    }

    sendApiResponse(res, 200, {
      count: mergedPrograms.length,
      programs: mergedPrograms,
      aiMode,
      aiFallbackReason
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to query university programs.';
    sendApiResponse(res, 500, null, { code: 'INTERNAL_ERROR', message: msg });
  }
}
