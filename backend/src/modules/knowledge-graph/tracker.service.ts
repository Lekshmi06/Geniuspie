import { Types } from 'mongoose';
import {
  createApplicationTrackerSchema,
  trackerStatusSchema,
  TrackerItemType,
  TrackerStatus,
  ValidationErrorDetail
} from '@geniuspie/shared';
import { formatZodError } from '../questions/response.helper';
import { ApplicationTracker, IApplicationTrackerDocument } from './application-tracker.model';
import { Opportunity } from './opportunity.model';
import { UniversityProgram } from './university-program.model';
import { StudentProfile } from './student-profile.model';

export class TrackerNotFoundError extends Error {
  public readonly code = 'TRACKER_NOT_FOUND';
  constructor(id: string) {
    super(`Tracker record "${id}" not found.`);
    this.name = 'TrackerNotFoundError';
  }
}

export class TrackerValidationError extends Error {
  public readonly code = 'VALIDATION_ERROR';
  public readonly details: ValidationErrorDetail[];
  constructor(message: string, details: ValidationErrorDetail[] = []) {
    super(message);
    this.name = 'TrackerValidationError';
    this.details = details;
  }
}

export class MissingMandatoryDocumentsError extends Error {
  public readonly code = 'MISSING_MANDATORY_DOCUMENTS';
  public readonly missingDocuments: string[];
  constructor(missingDocuments: string[]) {
    super(
      `Cannot move application to SUBMITTED. Missing mandatory documents: ${missingDocuments.join(', ')}`
    );
    this.name = 'MissingMandatoryDocumentsError';
    this.missingDocuments = missingDocuments;
  }
}

let legacyIndexChecked = false;
async function ensureLegacyUniqueIndexDropped(): Promise<void> {
  if (legacyIndexChecked) return;
  legacyIndexChecked = true;
  try {
    await ApplicationTracker.collection.dropIndex('userId_1_opportunityId_1');
  } catch {
    // Ignore if index does not exist
  }
}

export async function listTrackerItems(
  userId: string
): Promise<IApplicationTrackerDocument[]> {
  return ApplicationTracker.find({ userId }).sort({ updatedAt: -1 });
}

export async function createOrGetTrackerItem(
  userId: string,
  input: {
    itemType?: TrackerItemType;
    opportunityId?: string;
    programId?: string;
    status?: TrackerStatus;
    notes?: string;
    opportunityData?: Record<string, unknown>;
    programData?: Record<string, unknown>;
  }
): Promise<IApplicationTrackerDocument> {
  await ensureLegacyUniqueIndexDropped();

  const inferredType: TrackerItemType =
    input.itemType || (input.programId && !input.opportunityId ? 'ADMISSION' : 'SCHOLARSHIP');

  const parsed = createApplicationTrackerSchema.safeParse({
    ...input,
    itemType: inferredType,
    userId
  });
  if (!parsed.success) {
    const formatted = formatZodError(parsed.error);
    throw new TrackerValidationError(formatted.message, formatted.details);
  }

  const { itemType, opportunityId, programId, status, notes } = parsed.data;

  if (
    itemType === 'SCHOLARSHIP' &&
    opportunityId &&
    input.opportunityData &&
    typeof input.opportunityData.title === 'string'
  ) {
    const code = opportunityId.toUpperCase();
    await Opportunity.findOneAndUpdate(
      { code },
      {
        $setOnInsert: {
          schemaVersion: 1,
          code,
          source: String(input.opportunityData.source || 'LIVE_WEB_GROUNDED'),
          lastVerifiedAt: new Date(),
          status: 'ACTIVE',
          level: input.opportunityData.level || 'UG',
          type: input.opportunityData.type || 'SCHOLARSHIP',
          title: input.opportunityData.title,
          provider: String(input.opportunityData.provider || 'Official Provider'),
          country: String(input.opportunityData.country || 'Global'),
          state: input.opportunityData.state,
          deadline: input.opportunityData.deadline,
          applicationUrl: input.opportunityData.applicationUrl,
          benefits: input.opportunityData.benefits || {
            summary: 'Live discovered scholarship'
          },
          eligibilityCriteria: Array.isArray(input.opportunityData.eligibilityCriteria)
            ? input.opportunityData.eligibilityCriteria
            : [],
          examRequirements: [],
          documentRequirements: Array.isArray(input.opportunityData.documentRequirements)
            ? input.opportunityData.documentRequirements
            : [],
          applicationSteps: [],
          tags: Array.isArray(input.opportunityData.tags)
            ? input.opportunityData.tags
            : ['live-web-grounded']
        }
      },
      { upsert: true }
    );
  }

  if (
    itemType === 'ADMISSION' &&
    programId &&
    input.programData &&
    typeof input.programData.programName === 'string'
  ) {
    const pd = input.programData;
    const pCode = programId.toUpperCase();
    await UniversityProgram.findOneAndUpdate(
      { programCode: pCode },
      {
        $setOnInsert: {
          schemaVersion: 1,
          programCode: pCode,
          source: String(pd.source || 'LIVE_WEB_GROUNDED'),
          lastVerifiedAt: new Date(),
          status: 'ACTIVE',
          universityName: String(pd.universityName || 'University'),
          programName: pd.programName,
          country: String(pd.country || 'Global'),
          state: pd.state,
          degreeLevel: pd.degreeLevel || 'UG',
          nriQuotaAvailable: Boolean(pd.nriQuotaAvailable),
          intakeMonths: Array.isArray(pd.intakeMonths) ? pd.intakeMonths : ['September'],
          tuitionFee: pd.tuitionFee || {
            amount: 0,
            currency: 'USD',
            period: 'per_year'
          },
          ...(pd.duration !== undefined ? { duration: pd.duration } : {}),
          ...(pd.studyMode !== undefined ? { studyMode: pd.studyMode } : {}),
          ...(pd.languageOfInstruction !== undefined
            ? { languageOfInstruction: pd.languageOfInstruction }
            : {}),
          ...(pd.applicationFee !== undefined ? { applicationFee: pd.applicationFee } : {}),
          ...(pd.qsRanking !== undefined ? { qsRanking: pd.qsRanking } : {}),
          ...(pd.nirfRank !== undefined ? { nirfRank: pd.nirfRank } : {}),
          ...(pd.overallRank !== undefined ? { overallRank: pd.overallRank } : {}),
          ...(pd.courseRank !== undefined ? { courseRank: pd.courseRank } : {}),
          ...(pd.institutionType !== undefined ? { institutionType: pd.institutionType } : {}),
          ...(pd.accreditationLabel !== undefined
            ? { accreditationLabel: pd.accreditationLabel }
            : {}),
          ...(pd.naacGrade !== undefined ? { naacGrade: pd.naacGrade } : {}),
          ...(pd.hostelAvailable !== undefined ? { hostelAvailable: pd.hostelAvailable } : {}),
          ...(pd.stream !== undefined ? { stream: pd.stream } : {}),
          ...(pd.placementStats !== undefined ? { placementStats: pd.placementStats } : {}),
          ...(pd.meritVsManagement !== undefined
            ? { meritVsManagement: pd.meritVsManagement }
            : {}),
          ...(pd.scholarshipOdds !== undefined ? { scholarshipOdds: pd.scholarshipOdds } : {}),
          ...(pd.acceptanceRate !== undefined ? { acceptanceRate: pd.acceptanceRate } : {}),
          ...(pd.estimatedLivingCost !== undefined
            ? { estimatedLivingCost: pd.estimatedLivingCost }
            : {}),
          ...(pd.postStudyWorkVisa !== undefined
            ? { postStudyWorkVisa: pd.postStudyWorkVisa }
            : {}),
          ...(pd.scholarshipsAvailable !== undefined
            ? { scholarshipsAvailable: Boolean(pd.scholarshipsAvailable) }
            : {}),
          ...(pd.officialUrl !== undefined ? { officialUrl: pd.officialUrl } : {}),
          ...(pd.deadline !== undefined ? { deadline: pd.deadline } : {}),
          applicationUrl: pd.applicationUrl,
          eligibilityCriteria: Array.isArray(pd.eligibilityCriteria) ? pd.eligibilityCriteria : [],
          examRequirements: Array.isArray(pd.examRequirements) ? pd.examRequirements : [],
          documentRequirements: Array.isArray(pd.documentRequirements) ? pd.documentRequirements : []
        }
      },
      { upsert: true }
    );
  }

  const dedupQuery: Record<string, unknown> = { userId, itemType };
  if (opportunityId) dedupQuery.opportunityId = opportunityId;
  if (programId) dedupQuery.programId = programId;

  const nowIso = new Date().toISOString();
  let opportunitySnapshot: Record<string, unknown> | undefined;
  let programSnapshot: Record<string, unknown> | undefined;
  if (itemType === 'SCHOLARSHIP' && input.opportunityData) {
    const raw = input.opportunityData as Record<string, unknown>;
    const benefits = (raw.benefits as Record<string, unknown> | undefined) ?? {};
    opportunitySnapshot = {
      ...raw,
      code: raw.code || opportunityId,
      title: raw.title,
      provider: raw.provider,
      amount: benefits.stipend || benefits.amountText || benefits.summary,
      deadline: (raw.timeline as Record<string, unknown> | undefined)?.deadline || raw.deadline,
      officialUrl: raw.officialUrl || raw.applicationUrl,
      summary: benefits.summary,
      eligibility: raw.eligibility,
      country: raw.country,
      savedAt: nowIso,
      lastCheckedAt: nowIso
    };
  }
  if (itemType === 'ADMISSION' && input.programData) {
    const raw = input.programData as Record<string, unknown>;
    programSnapshot = {
      ...raw,
      programCode: raw.programCode || programId,
      savedAt: nowIso,
      lastCheckedAt: nowIso
    };
  }

  const existing = await ApplicationTracker.findOne(dedupQuery);
  if (existing) {
    let dirty = false;
    if (opportunitySnapshot && !existing.opportunitySnapshot) {
      existing.opportunitySnapshot = opportunitySnapshot;
      dirty = true;
    }
    if (programSnapshot && !existing.programSnapshot) {
      existing.programSnapshot = programSnapshot;
      dirty = true;
    }
    if (dirty) await existing.save();
    return existing;
  }

  return ApplicationTracker.create({
    userId,
    itemType,
    opportunityId,
    programId,
    status,
    notes,
    opportunitySnapshot,
    programSnapshot,
    history: [
      {
        status,
        changedAt: nowIso,
        note:
          itemType === 'ADMISSION'
            ? 'Added University Program to Application Tracker'
            : 'Added Scholarship to Application Tracker'
      }
    ]
  });
}

export async function updateTrackerOpportunitySnapshot(
  userId: string,
  opportunityCode: string,
  patch: {
    deadline?: string | null;
    amount?: string | null;
    status?: string | null;
    lastCheckedAt: string;
    verifiedSourceUrl?: string | null;
  }
): Promise<void> {
  const existing = await ApplicationTracker.findOne({
    userId,
    itemType: 'SCHOLARSHIP',
    opportunityId: { $in: [opportunityCode, opportunityCode.toUpperCase()] }
  });
  if (!existing) return;

  const currentSnap = (existing.opportunitySnapshot ?? {}) as Record<string, unknown>;
  const currentBenefits = (currentSnap.benefits as Record<string, unknown> | undefined) ?? {};
  const nextSnapshot: Record<string, unknown> = {
    ...currentSnap,
    lastCheckedAt: patch.lastCheckedAt,
    ...(patch.deadline !== undefined && patch.deadline !== null
      ? { deadline: patch.deadline }
      : {}),
    ...(patch.status !== undefined && patch.status !== null ? { status: patch.status } : {}),
    ...(patch.verifiedSourceUrl
      ? { officialUrl: patch.verifiedSourceUrl, applicationUrl: patch.verifiedSourceUrl }
      : {}),
    ...(patch.amount !== undefined && patch.amount !== null
      ? {
          amount: patch.amount,
          benefits: { ...currentBenefits, amountText: patch.amount }
        }
      : {})
  };
  existing.opportunitySnapshot = nextSnapshot;
  await existing.save();
}

async function findOpportunityByIdentifier(opportunityId: string) {
  if (Types.ObjectId.isValid(opportunityId)) {
    const byId = await Opportunity.findById(opportunityId);
    if (byId) return byId;
  }
  return Opportunity.findOne({ code: opportunityId.toUpperCase() });
}

export async function updateTrackerStatus(
  userId: string,
  trackerId: string,
  newStatus: string,
  note?: string
): Promise<IApplicationTrackerDocument> {
  if (!Types.ObjectId.isValid(trackerId)) {
    throw new TrackerNotFoundError(trackerId);
  }

  const parsedStatus = trackerStatusSchema.safeParse(newStatus);
  if (!parsedStatus.success) {
    const issueMsg = parsedStatus.error.issues[0]?.message || `Invalid tracker status: "${newStatus}"`;
    throw new TrackerValidationError(`status: ${issueMsg}`, [
      { field: 'status', message: issueMsg }
    ]);
  }

  const tracker = await ApplicationTracker.findOne({ _id: trackerId, userId });
  if (!tracker) {
    throw new TrackerNotFoundError(trackerId);
  }

  if (parsedStatus.data === 'SUBMITTED' && tracker.opportunityId) {
    const opportunity = await findOpportunityByIdentifier(tracker.opportunityId);
    if (opportunity) {
      const profile = await StudentProfile.findOne({ userId });
      const uploadedSet = new Set(
        (profile?.uploadedDocuments ?? []).map((d) => d.trim().toLowerCase())
      );

      const missingMandatoryDocs = (opportunity.documentRequirements ?? [])
        .filter((doc) => doc.isMandatory)
        .map((doc) => doc.documentName)
        .filter((docName) => !uploadedSet.has(docName.trim().toLowerCase()));

      if (missingMandatoryDocs.length > 0) {
        throw new MissingMandatoryDocumentsError(missingMandatoryDocs);
      }
    }
  }

  tracker.status = parsedStatus.data;
  tracker.history.push({
    status: parsedStatus.data,
    changedAt: new Date().toISOString(),
    note
  });
  await tracker.save();

  return tracker;
}
