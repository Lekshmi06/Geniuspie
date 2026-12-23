import {
  CriterionEvaluationResult,
  EligibilityCriterion,
  NextAction,
  OpportunityDTO,
  OpportunityMatchResult,
  UpsertStudentProfileInput
} from '@geniuspie/shared';
import {
  Opportunity,
  IOpportunityDocument,
  UniversityProgram,
  IUniversityProgramDocument
} from '../knowledge-graph';
import { IAssessmentResultDocument } from '../results/result.model';
import { normalizeCountry, normalizeDegreeLevel } from './relevance.helper';

export type ProfileLike = Partial<UpsertStudentProfileInput>;

function normalizeStr(val: unknown): string {
  return String(val ?? '').trim().toLowerCase();
}

function evaluateCriterion(
  criterion: EligibilityCriterion,
  profile: ProfileLike
): CriterionEvaluationResult {
  const actualValue = (profile as Record<string, unknown>)[criterion.field];
  const label = criterion.label || `${criterion.field} ${criterion.operator} ${String(criterion.value)}`;

  if (actualValue === undefined || actualValue === null || actualValue === '') {
    return {
      field: criterion.field,
      operator: criterion.operator,
      expectedValue: criterion.value,
      actualValue: null,
      isMandatory: criterion.isMandatory,
      isMet: false,
      label
    };
  }

  let isMet = false;
  const expected = criterion.value;

  switch (criterion.operator) {
    case 'lt':
      isMet = typeof actualValue === 'number' && typeof expected === 'number' && actualValue < expected;
      break;
    case 'lte':
      isMet = typeof actualValue === 'number' && typeof expected === 'number' && actualValue <= expected;
      break;
    case 'gt':
      isMet = typeof actualValue === 'number' && typeof expected === 'number' && actualValue > expected;
      break;
    case 'gte':
      isMet = typeof actualValue === 'number' && typeof expected === 'number' && actualValue >= expected;
      break;
    case 'eq':
      if (typeof actualValue === 'string' && typeof expected === 'string') {
        isMet = normalizeStr(actualValue) === normalizeStr(expected);
      } else {
        isMet = actualValue === expected;
      }
      break;
    case 'neq':
      if (typeof actualValue === 'string' && typeof expected === 'string') {
        isMet = normalizeStr(actualValue) !== normalizeStr(expected);
      } else {
        isMet = actualValue !== expected;
      }
      break;
    case 'in':
      if (Array.isArray(expected)) {
        const expectedSet = new Set(expected.map(normalizeStr));
        isMet = expectedSet.has(normalizeStr(actualValue));
      }
      break;
    case 'contains':
      if (Array.isArray(actualValue)) {
        const actualSet = new Set(actualValue.map(normalizeStr));
        isMet = actualSet.has(normalizeStr(expected));
      } else if (typeof actualValue === 'string') {
        isMet = normalizeStr(actualValue).includes(normalizeStr(expected));
      }
      break;
  }

  return {
    field: criterion.field,
    operator: criterion.operator,
    expectedValue: expected,
    actualValue,
    isMandatory: criterion.isMandatory,
    isMet,
    label
  };
}

function toOpportunityDTO(doc: IOpportunityDocument): OpportunityDTO {
  const json = doc.toJSON() as Record<string, unknown>;
  return {
    ...(json as unknown as OpportunityDTO),
    id: doc._id.toString(),
    lastVerifiedAt:
      doc.lastVerifiedAt instanceof Date
        ? doc.lastVerifiedAt.toISOString()
        : String(doc.lastVerifiedAt),
    createdAt:
      doc.createdAt instanceof Date ? doc.createdAt.toISOString() : String(doc.createdAt),
    updatedAt:
      doc.updatedAt instanceof Date ? doc.updatedAt.toISOString() : String(doc.updatedAt)
  };
}

function computeStrengthBoost(
  opportunity: IOpportunityDocument,
  assessmentResult?: IAssessmentResultDocument | null
): number {
  if (!assessmentResult || !assessmentResult.topStrengths?.length) {
    return 0;
  }
  const strengthsText = assessmentResult.topStrengths.join(' ').toLowerCase();
  const tags = (opportunity.tags ?? []).map((t) => t.toLowerCase());
  let boost = 0;
  if (tags.includes('merit') && assessmentResult.overallPercentage >= 75) {
    boost += 2;
  }
  if (
    (tags.includes('stem') || tags.includes('science') || tags.includes('ug')) &&
    (strengthsText.includes('logic') ||
      strengthsText.includes('quant') ||
      strengthsText.includes('pattern'))
  ) {
    boost += 1;
  }
  return boost;
}

function determineNextAction(
  opportunity: IOpportunityDocument,
  missingCriteria: CriterionEvaluationResult[],
  missingMandatoryDocuments: string[],
  isFullyEligible: boolean
): NextAction {
  const missingMandatoryField = missingCriteria.find(
    (c) => c.isMandatory && (c.actualValue === null || c.actualValue === undefined)
  );
  if (missingMandatoryField) {
    return {
      label: 'Complete Income / Academic Details',
      type: 'COMPLETE_PROFILE'
    };
  }

  if (missingMandatoryDocuments.length > 0) {
    return {
      label: `Upload ${missingMandatoryDocuments[0]}`,
      type: 'UPLOAD_DOCUMENT'
    };
  }

  if (isFullyEligible) {
    return {
      label: opportunity.applicationUrl ? 'Apply Now' : 'Register on Portal',
      type: 'APPLY_EXTERNAL',
      url: opportunity.applicationUrl
    };
  }

  return {
    label: 'Complete Income / Academic Details',
    type: 'COMPLETE_PROFILE'
  };
}

export class MatchingService {
  static async evaluateOpportunities(
    profile: ProfileLike,
    assessmentResult?: IAssessmentResultDocument | null,
    options?: { includeNonExpired?: boolean }
  ): Promise<OpportunityMatchResult[]> {
    const activeOpportunities = options?.includeNonExpired
      ? await Opportunity.find({ status: { $ne: 'EXPIRED' as const } })
      : await Opportunity.find({ status: 'ACTIVE' as const });
    const uploadedSet = new Set(
      (profile.uploadedDocuments ?? []).map((d) => d.trim().toLowerCase())
    );

    const evaluated = activeOpportunities.map((opp) => {
      const metCriteria: CriterionEvaluationResult[] = [];
      const missingCriteria: CriterionEvaluationResult[] = [];

      for (const criterion of opp.eligibilityCriteria ?? []) {
        const res = evaluateCriterion(criterion, profile);
        if (res.isMet) {
          metCriteria.push(res);
        } else {
          missingCriteria.push(res);
        }
      }

      const mandatoryDocs = (opp.documentRequirements ?? []).filter((d) => d.isMandatory);
      const allDocs = opp.documentRequirements ?? [];
      const missingDocuments = allDocs
        .map((d) => d.documentName)
        .filter((name) => !uploadedSet.has(name.trim().toLowerCase()));
      const missingMandatoryDocuments = mandatoryDocs
        .map((d) => d.documentName)
        .filter((name) => !uploadedSet.has(name.trim().toLowerCase()));

      const totalChecks =
        (opp.eligibilityCriteria?.length ?? 0) + mandatoryDocs.length;
      const metChecks =
        metCriteria.length + (mandatoryDocs.length - missingMandatoryDocuments.length);

      const matchPercentage =
        totalChecks === 0 ? 100 : Math.round((metChecks / totalChecks) * 100);

      const hasFailedMandatoryCriterion = missingCriteria.some((c) => c.isMandatory);
      const hasTargetLevel = Boolean(profile.targetLevel);
      const normTarget = normalizeDegreeLevel(profile.targetLevel);
      const normEdu = normalizeDegreeLevel(profile.educationLevel);
      const normOpp = normalizeDegreeLevel(opp.level);
      const matchesTargetLevel = hasTargetLevel
        ? opp.level === profile.targetLevel || (Boolean(normTarget) && normTarget === normOpp)
        : !profile.educationLevel ||
          opp.level === profile.educationLevel ||
          (Boolean(normEdu) && normEdu === normOpp);

      const isFullyEligible =
        !hasFailedMandatoryCriterion &&
        missingMandatoryDocuments.length === 0 &&
        matchesTargetLevel;

      const nextAction = determineNextAction(
        opp,
        missingCriteria,
        missingMandatoryDocuments,
        isFullyEligible
      );

      let boost = computeStrengthBoost(opp, assessmentResult);
      if (profile.targetLevel && opp.level === profile.targetLevel) {
        boost += 20;
      } else if (!profile.targetLevel && profile.educationLevel && opp.level === profile.educationLevel) {
        boost += 15;
      }
      if (
        Array.isArray(profile.targetCountries) &&
        profile.targetCountries.some((c) => {
          const nc = normalizeCountry(c);
          const no = normalizeCountry(opp.country);
          return nc === no || no === 'global';
        })
      ) {
        boost += 15;
      }

      return {
        result: {
          opportunity: toOpportunityDTO(opp),
          matchPercentage,
          isFullyEligible,
          metCriteria,
          missingCriteria,
          missingDocuments,
          nextAction
        } satisfies OpportunityMatchResult,
        boost,
        deadline: opp.deadline || '9999-12-31'
      };
    });

    evaluated.sort((a, b) => {
      if (a.result.isFullyEligible !== b.result.isFullyEligible) {
        return a.result.isFullyEligible ? -1 : 1;
      }
      if (b.boost !== a.boost) {
        return b.boost - a.boost;
      }
      if (b.result.matchPercentage !== a.result.matchPercentage) {
        return b.result.matchPercentage - a.result.matchPercentage;
      }
      return a.deadline.localeCompare(b.deadline);
    });

    return evaluated.map((e) => e.result);
  }

  static async queryUniversityPrograms(filters: {
    country?: string;
    degreeLevel?: string;
    nriQuotaAvailable?: boolean;
    includeNonExpired?: boolean;
  }): Promise<IUniversityProgramDocument[]> {
    const query: Record<string, unknown> = filters.includeNonExpired
      ? { status: { $ne: 'EXPIRED' } }
      : { status: 'ACTIVE' };
    if (filters.country && !filters.includeNonExpired) {
      query.country = new RegExp(`^${filters.country.trim()}$`, 'i');
    }
    if (filters.degreeLevel && !filters.includeNonExpired) {
      query.degreeLevel = filters.degreeLevel.trim().toUpperCase();
    }
    if (filters.nriQuotaAvailable !== undefined && !filters.includeNonExpired) {
      query.nriQuotaAvailable = filters.nriQuotaAvailable;
    }

    return UniversityProgram.find(query).sort({ universityName: 1 });
  }
}
