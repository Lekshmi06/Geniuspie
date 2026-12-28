import { Types } from 'mongoose';
import {
  submitStagingOpportunitySchema,
  createOpportunitySchema,
  createUniversityProgramSchema,
  SubmitStagingOpportunityInput,
  StagingReviewStatus
} from '@geniuspie/shared';
import {
  RawOpportunityStaging,
  IRawOpportunityStagingDocument,
  Opportunity,
  IOpportunityDocument,
  UniversityProgram,
  IUniversityProgramDocument
} from '../knowledge-graph';

export class StagingNotFoundError extends Error {
  public readonly code = 'STAGING_NOT_FOUND';
  constructor(id: string) {
    super(`Staging record "${id}" not found.`);
    this.name = 'StagingNotFoundError';
  }
}

export class StagingValidationError extends Error {
  public readonly code = 'VALIDATION_ERROR';
  public readonly issues: unknown[];
  constructor(message: string, issues: unknown[] = []) {
    super(message);
    this.name = 'StagingValidationError';
    this.issues = issues;
  }
}

export class StagingConflictError extends Error {
  public readonly code = 'STAGING_CONFLICT';
  constructor(message: string) {
    super(message);
    this.name = 'StagingConflictError';
  }
}

const CONFIDENCE_THRESHOLD = 0.85;

function detectMissingFields(extracted: Record<string, unknown>): string[] {
  const requiredForComplete = ['title', 'provider', 'country', 'level', 'type', 'deadline', 'benefits'];
  const missing: string[] = [];
  for (const key of requiredForComplete) {
    const val = extracted[key];
    if (val === undefined || val === null || val === '') {
      missing.push(key);
    }
  }
  return missing;
}

export async function listStagingOpportunities(filters: {
  reviewStatus?: StagingReviewStatus;
  lowConfidence?: boolean;
}): Promise<IRawOpportunityStagingDocument[]> {
  const query: Record<string, unknown> = {};
  if (filters.reviewStatus) {
    query.reviewStatus = filters.reviewStatus;
  }
  if (filters.lowConfidence) {
    query.confidenceScore = { $lt: CONFIDENCE_THRESHOLD };
  }

  return RawOpportunityStaging.find(query).sort({ createdAt: -1 });
}

export async function submitStagingOpportunity(
  input: SubmitStagingOpportunityInput
): Promise<IRawOpportunityStagingDocument> {
  const parsed = submitStagingOpportunitySchema.safeParse(input);
  if (!parsed.success) {
    throw new StagingValidationError(
      'Invalid staging opportunity payload.',
      parsed.error.issues
    );
  }

  const data = parsed.data;
  const extracted: Record<string, unknown> = { ...data.extractedOpportunity };
  const autoMissing = detectMissingFields(extracted);
  const missingFields = Array.from(new Set([...(data.missingFields ?? []), ...autoMissing]));

  const needsVerification =
    data.confidenceScore < CONFIDENCE_THRESHOLD || !extracted.deadline;

  if (needsVerification) {
    extracted.status = 'VERIFICATION_REQUIRED';
  } else if (!extracted.status) {
    extracted.status = 'ACTIVE';
  }

  return RawOpportunityStaging.create({
    sourceName: data.sourceName,
    sourceUrl: data.sourceUrl,
    rawPayload: data.rawPayload,
    extractedOpportunity: extracted,
    confidenceScore: data.confidenceScore,
    missingFields,
    reviewStatus: 'PENDING'
  });
}

export async function promoteStagingOpportunity(
  stagingId: string,
  verifiedBy: string,
  overrides: Record<string, unknown> = {}
): Promise<{
  staging: IRawOpportunityStagingDocument;
  opportunity?: IOpportunityDocument;
  universityProgram?: IUniversityProgramDocument;
}> {
  if (!Types.ObjectId.isValid(stagingId)) {
    throw new StagingNotFoundError(stagingId);
  }

  const staging = await RawOpportunityStaging.findById(stagingId);
  if (!staging) {
    throw new StagingNotFoundError(stagingId);
  }

  if (staging.reviewStatus === 'APPROVED' && staging.promotedOpportunityId) {
    throw new StagingConflictError(
      `Staging record "${stagingId}" has already been promoted.`
    );
  }

  const nowIso = new Date().toISOString();
  const ext = (staging.extractedOpportunity || {}) as Record<string, unknown>;
  const rawPayload = (staging.rawPayload || {}) as Record<string, unknown>;
  const isAdmission =
    rawPayload.kind === 'ADMISSION' ||
    String(ext.type || '').toUpperCase() === 'ADMISSION' ||
    Boolean(ext.universityProgramMeta);

  if (isAdmission) {
    const meta = ((ext.universityProgramMeta as Record<string, unknown> | undefined) ?? {});
    const rawCode = String(
      overrides.programCode ||
        meta.programCode ||
        ext.code ||
        `STG-ADM-${staging._id.toString().slice(-6).toUpperCase()}`
    )
      .trim()
      .toUpperCase();

    const progCandidate: Record<string, unknown> = {
      ...meta,
      ...overrides,
      schemaVersion: 1,
      programCode: rawCode,
      source:
        (overrides.source as string | undefined) ||
        (meta.source as string | undefined) ||
        (ext.source as string | undefined) ||
        staging.sourceName,
      lastVerifiedAt: nowIso,
      verifiedBy,
      status: (overrides.status as string | undefined) || 'ACTIVE',
      universityName:
        overrides.universityName || meta.universityName || ext.provider || 'University',
      programName:
        overrides.programName ||
        meta.programName ||
        ext.title ||
        'Undergraduate & Postgraduate Degree Programs',
      country: overrides.country || meta.country || ext.country || 'Global',
      state: overrides.state ?? meta.state ?? ext.state,
      degreeLevel: overrides.degreeLevel || meta.degreeLevel || ext.level || 'UG',
      nriQuotaAvailable:
        overrides.nriQuotaAvailable ?? meta.nriQuotaAvailable ?? false,
      intakeMonths: Array.isArray(overrides.intakeMonths)
        ? overrides.intakeMonths
        : Array.isArray(meta.intakeMonths)
          ? meta.intakeMonths
          : ['September'],
      tuitionFee: overrides.tuitionFee || meta.tuitionFee || {
        amount: 0,
        currency: 'USD',
        period: 'per_year'
      },
      officialUrl:
        (overrides.officialUrl as string | undefined) ||
        (meta.officialUrl as string | undefined) ||
        (ext.officialUrl as string | undefined) ||
        staging.sourceUrl,
      applicationUrl:
        (overrides.applicationUrl as string | undefined) ||
        (meta.applicationUrl as string | undefined) ||
        (ext.applicationUrl as string | undefined) ||
        staging.sourceUrl,
      deadline: overrides.deadline ?? meta.deadline ?? ext.deadline,
      eligibilityCriteria: Array.isArray(meta.eligibilityCriteria)
        ? meta.eligibilityCriteria
        : [],
      examRequirements: Array.isArray(meta.examRequirements) ? meta.examRequirements : [],
      documentRequirements: Array.isArray(meta.documentRequirements)
        ? meta.documentRequirements
        : []
    };

    const parsedProg = createUniversityProgramSchema.safeParse(progCandidate);
    if (!parsedProg.success) {
      throw new StagingValidationError(
        'Staging record cannot be promoted until required UniversityProgram fields are valid.',
        parsedProg.error.issues
      );
    }

    const progData = parsedProg.data;
    const universityProgram = await UniversityProgram.findOneAndUpdate(
      { programCode: progData.programCode.toUpperCase() },
      {
        $set: {
          ...progData,
          programCode: progData.programCode.toUpperCase(),
          lastVerifiedAt: new Date(nowIso),
          verifiedBy
        }
      },
      { upsert: true, returnDocument: 'after', runValidators: true }
    );

    if (!universityProgram) {
      throw new Error('Failed to persist promoted UniversityProgram.');
    }

    staging.reviewStatus = 'APPROVED';
    staging.reviewedBy = verifiedBy;
    staging.reviewedAt = new Date(nowIso);
    staging.promotedOpportunityId = universityProgram._id.toString();
    await staging.save();

    return { staging, universityProgram };
  }

  const mergedCandidate: Record<string, unknown> = {
    ...staging.extractedOpportunity,
    ...overrides,
    source:
      (overrides.source as string | undefined) ||
      (staging.extractedOpportunity.source as string | undefined) ||
      staging.sourceName,
    lastVerifiedAt: nowIso,
    verifiedBy,
    status: (overrides.status as string | undefined) || 'ACTIVE'
  };

  if (!mergedCandidate.code) {
    const slugBase = String(mergedCandidate.title || 'OPP')
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .toUpperCase()
      .slice(0, 24);
    mergedCandidate.code = `STG-${slugBase}-${staging._id.toString().slice(-6).toUpperCase()}`;
  }

  const parsedOpp = createOpportunitySchema.safeParse(mergedCandidate);
  if (!parsedOpp.success) {
    throw new StagingValidationError(
      'Staging record cannot be promoted until required Opportunity fields are valid.',
      parsedOpp.error.issues
    );
  }

  const oppData = parsedOpp.data;
  const opportunity = await Opportunity.findOneAndUpdate(
    { code: oppData.code.toUpperCase() },
    {
      $set: {
        ...oppData,
        code: oppData.code.toUpperCase(),
        lastVerifiedAt: new Date(nowIso),
        verifiedBy
      }
    },
    { upsert: true, returnDocument: 'after', runValidators: true }
  );

  if (!opportunity) {
    throw new Error('Failed to persist promoted Opportunity.');
  }

  staging.reviewStatus = 'APPROVED';
  staging.reviewedBy = verifiedBy;
  staging.reviewedAt = new Date(nowIso);
  staging.promotedOpportunityId = opportunity._id.toString();
  await staging.save();

  return { staging, opportunity };
}

export async function rejectStagingOpportunity(
  stagingId: string,
  reviewedBy: string,
  rejectionReason: string
): Promise<IRawOpportunityStagingDocument> {
  if (!Types.ObjectId.isValid(stagingId)) {
    throw new StagingNotFoundError(stagingId);
  }

  if (!rejectionReason || !rejectionReason.trim()) {
    throw new StagingValidationError('rejectionReason is required when rejecting a staging item.');
  }

  const staging = await RawOpportunityStaging.findById(stagingId);
  if (!staging) {
    throw new StagingNotFoundError(stagingId);
  }

  if (staging.reviewStatus === 'APPROVED') {
    throw new StagingConflictError('Cannot reject a staging record that has already been promoted.');
  }

  staging.reviewStatus = 'REJECTED';
  staging.rejectionReason = rejectionReason.trim();
  staging.reviewedBy = reviewedBy;
  staging.reviewedAt = new Date();
  await staging.save();

  return staging;
}
