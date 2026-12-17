import crypto from 'crypto';
import {
  ConciergeCaseDTO,
  createConciergeCaseSchema,
  updateConciergeStageSchema
} from '@geniuspie/shared';
import { ConciergeCase, IConciergeCaseDocument } from './concierge-case.model';
import { buildCountryChecklist } from './concierge-templates';

export class ConciergeServiceError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.name = 'ConciergeServiceError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

function toConciergeCaseDTO(doc: IConciergeCaseDocument): ConciergeCaseDTO {
  return {
    caseId: doc.caseId,
    userId: doc.userId,
    trackerItemId: doc.trackerItemId,
    institutionName: doc.institutionName,
    programTitle: doc.programTitle,
    country: doc.country,
    intake: doc.intake,
    currentStage: doc.currentStage,
    checklist: doc.checklist,
    updatedAt: doc.updatedAt.toISOString()
  };
}

export async function listConciergeCases(userId: string): Promise<ConciergeCaseDTO[]> {
  const docs = await ConciergeCase.find({ userId }).sort({ updatedAt: -1 });
  return docs.map(toConciergeCaseDTO);
}

export async function createConciergeCase(
  userId: string,
  rawBody: unknown
): Promise<ConciergeCaseDTO> {
  const parsed = createConciergeCaseSchema.safeParse(rawBody);
  if (!parsed.success) {
    throw new ConciergeServiceError(
      400,
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message || 'Invalid concierge case payload.'
    );
  }

  const input = parsed.data;
  if (input.trackerItemId) {
    const existing = await ConciergeCase.findOne({
      userId,
      trackerItemId: input.trackerItemId
    });
    if (existing) {
      throw new ConciergeServiceError(
        409,
        'DUPLICATE_TRACKER_CASE',
        'A Post-Selection Concierge case already exists for this tracker item.'
      );
    }
  }

  const caseId = `CNC-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const checklist = buildCountryChecklist(input.country);

  const created = await ConciergeCase.create({
    caseId,
    userId,
    trackerItemId: input.trackerItemId || undefined,
    institutionName: input.institutionName,
    programTitle: input.programTitle,
    country: input.country,
    intake: input.intake,
    currentStage: 'OFFER_ACCEPTED',
    checklist
  });

  return toConciergeCaseDTO(created);
}

export async function toggleConciergeChecklistItem(
  userId: string,
  caseId: string,
  itemId: string
): Promise<ConciergeCaseDTO> {
  const doc = await ConciergeCase.findOne({ caseId, userId });
  if (!doc) {
    throw new ConciergeServiceError(404, 'CASE_NOT_FOUND', `Concierge case "${caseId}" not found.`);
  }

  const target = doc.checklist.find((item) => item.itemId === itemId);
  if (!target) {
    throw new ConciergeServiceError(
      404,
      'CHECKLIST_ITEM_NOT_FOUND',
      `Checklist item "${itemId}" not found in case "${caseId}".`
    );
  }

  target.completed = !target.completed;
  doc.markModified('checklist');
  await doc.save();

  return toConciergeCaseDTO(doc);
}

export async function updateConciergeCaseStage(
  userId: string,
  caseId: string,
  rawBody: unknown
): Promise<ConciergeCaseDTO> {
  const parsed = updateConciergeStageSchema.safeParse(rawBody);
  if (!parsed.success) {
    throw new ConciergeServiceError(
      400,
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message || 'Invalid concierge stage.'
    );
  }

  const doc = await ConciergeCase.findOne({ caseId, userId });
  if (!doc) {
    throw new ConciergeServiceError(404, 'CASE_NOT_FOUND', `Concierge case "${caseId}" not found.`);
  }

  doc.currentStage = parsed.data.stage;
  await doc.save();

  return toConciergeCaseDTO(doc);
}
