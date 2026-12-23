import type {
  ConnectorRunStat,
  ExamDetails,
  OpportunityLevel,
  OpportunityTimeline,
  ProviderDetails,
  StructuredEligibility
} from '@geniuspie/shared';
import {
  Opportunity,
  RawOpportunityStaging,
  UniversityProgram
} from '../../knowledge-graph';

export interface NormalizedStagedCandidate {
  kind: 'SCHOLARSHIP' | 'ADMISSION';
  code: string;
  title: string;
  provider: string;
  providerDetails?: ProviderDetails;
  country: string;
  state?: string;
  level: OpportunityLevel;
  officialUrl: string;
  sourcePortalName: string;
  deadline?: string;
  vacancies?: string | number | null;
  examRequired?: boolean;
  examDetails?: ExamDetails;
  selectionProcess?: string[];
  eligibility?: StructuredEligibility;
  requiredDocuments?: string[];
  timeline?: OpportunityTimeline;
  benefits?: {
    summary: string;
    amountText?: string;
    tuitionCovered?: string;
    stipend?: string;
    travelAllowance?: string;
    otherBenefits?: string[];
  };
  universityProgramMeta?: {
    universityName: string;
    programName: string;
    degreeLevel: OpportunityLevel;
    nriQuotaAvailable?: boolean;
    intakeMonths?: string[];
    tuitionFee?: {
      amount: number;
      currency: string;
      period: 'per_year' | 'per_semester' | 'total';
    };
  };
  rawPayload: Record<string, unknown>;
}

export interface StagedPersistenceAdapter {
  existsByUrlOrTitleProvider(
    normalizedUrl: string,
    normalizedTitleProvider: string,
    code: string
  ): Promise<boolean>;
  createStagingRecord(doc: Record<string, unknown>): Promise<void>;
}

export function isValidHttpsUrl(raw?: string | null): boolean {
  if (!raw || typeof raw !== 'string') return false;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' && parsed.hostname.includes('.');
  } catch {
    return false;
  }
}

export function normalizeOfficialUrl(raw: string): string {
  const parsed = new URL(raw.trim());
  const cleanPath = parsed.pathname.replace(/\/+$/, '');
  return `${parsed.protocol}//${parsed.hostname.toLowerCase()}${cleanPath}${parsed.search}`;
}

export function normalizeTitleProviderKey(title: string, provider: string): string {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  return `${norm(title)}::${norm(provider)}`;
}

export function computeStagedConfidence(c: NormalizedStagedCandidate): {
  score: number;
  missingFields: string[];
} {
  const missingFields: string[] = [];
  if (!c.title) missingFields.push('title');
  if (!c.officialUrl) missingFields.push('officialUrl');
  if (!c.deadline && !c.timeline?.deadline) missingFields.push('deadline');
  if (!c.benefits?.summary && c.kind === 'SCHOLARSHIP') missingFields.push('benefits');

  const score = Math.max(0.45, Number((1 - missingFields.length * 0.14).toFixed(2)));
  return { score, missingFields };
}

const defaultPersistence: StagedPersistenceAdapter = {
  async existsByUrlOrTitleProvider(normalizedUrl, normalizedTitleProvider, code) {
    const [oppByCodeOrUrl, progByCodeOrUrl, stagingByCodeOrUrl] = await Promise.all([
      Opportunity.findOne({
        $or: [{ code }, { officialUrl: normalizedUrl }, { applicationUrl: normalizedUrl }]
      }).lean(),
      UniversityProgram.findOne({
        $or: [
          { programCode: code },
          { officialUrl: normalizedUrl },
          { applicationUrl: normalizedUrl }
        ]
      }).lean(),
      RawOpportunityStaging.findOne({
        $or: [
          { 'extractedOpportunity.code': code },
          { 'extractedOpportunity.officialUrl': normalizedUrl },
          { sourceUrl: normalizedUrl }
        ]
      }).lean()
    ]);

    if (oppByCodeOrUrl || progByCodeOrUrl || stagingByCodeOrUrl) {
      return true;
    }

    const recentStaging = await RawOpportunityStaging.find(
      {},
      'extractedOpportunity.title extractedOpportunity.provider'
    )
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();

    for (const s of recentStaging) {
      const ext = (s.extractedOpportunity || {}) as Record<string, unknown>;
      const t = String(ext.title || '');
      const p = String(ext.provider || '');
      if (t && p && normalizeTitleProviderKey(t, p) === normalizedTitleProvider) {
        return true;
      }
    }

    return false;
  },

  async createStagingRecord(doc) {
    await RawOpportunityStaging.create(doc);
  }
};

export async function stageCandidateIfUnique(
  candidate: NormalizedStagedCandidate,
  jobId: string,
  adapter: StagedPersistenceAdapter = defaultPersistence
): Promise<'STAGED' | 'DUPLICATE' | 'INVALID_URL'> {
  if (!isValidHttpsUrl(candidate.officialUrl)) {
    return 'INVALID_URL';
  }

  const normalizedUrl = normalizeOfficialUrl(candidate.officialUrl);
  const titleProviderKey = normalizeTitleProviderKey(candidate.title, candidate.provider);
  const cleanCode = candidate.code.toUpperCase().replace(/[^A-Z0-9_-]/g, '-').slice(0, 64);

  const exists = await adapter.existsByUrlOrTitleProvider(
    normalizedUrl,
    titleProviderKey,
    cleanCode
  );
  if (exists) {
    return 'DUPLICATE';
  }

  const { score, missingFields } = computeStagedConfidence(candidate);
  const effectiveDeadline = candidate.timeline?.deadline || candidate.deadline;

  await adapter.createStagingRecord({
    sourceName: candidate.sourcePortalName,
    sourceUrl: normalizedUrl,
    rawPayload: {
      jobId,
      kind: candidate.kind,
      ...candidate.rawPayload
    },
    extractedOpportunity: {
      code: cleanCode,
      source: candidate.sourcePortalName,
      sourcePortalName: candidate.sourcePortalName,
      status: score < 0.85 || !effectiveDeadline ? 'VERIFICATION_REQUIRED' : 'ACTIVE',
      level: candidate.level,
      type: candidate.kind === 'ADMISSION' ? 'ADMISSION' : 'SCHOLARSHIP',
      title: candidate.title,
      provider: candidate.provider,
      providerDetails: candidate.providerDetails,
      country: candidate.country,
      state: candidate.state,
      deadline: effectiveDeadline || undefined,
      applicationUrl: normalizedUrl,
      officialUrl: normalizedUrl,
      vacancies: candidate.vacancies ?? null,
      examRequired: candidate.examRequired,
      examDetails: candidate.examDetails,
      selectionProcess: candidate.selectionProcess,
      eligibility: candidate.eligibility,
      requiredDocuments: candidate.requiredDocuments,
      timeline: candidate.timeline,
      benefits: candidate.benefits || {
        summary: `${candidate.title} (${candidate.sourcePortalName})`
      },
      ...(candidate.universityProgramMeta
        ? { universityProgramMeta: candidate.universityProgramMeta }
        : {})
    },
    confidenceScore: score,
    missingFields,
    reviewStatus: 'PENDING'
  });

  return 'STAGED';
}

export function createEmptyStat(source: string): ConnectorRunStat {
  return {
    source,
    fetchedCount: 0,
    stagedCount: 0,
    duplicatesSkipped: 0,
    errors: [],
    lastRunAt: new Date().toISOString()
  };
}
