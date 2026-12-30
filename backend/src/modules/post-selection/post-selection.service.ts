import { Types } from 'mongoose';
import type {
  InitPostSelectionPlanInput,
  MergedPostSelectionDocumentDTO,
  MergedPostSelectionMilestoneDTO,
  MergedPostSelectionStageDTO,
  PostSelectionCountrySummaryDTO,
  PostSelectionNextUrgentMilestoneDTO,
  PostSelectionPlanDetailDTO,
  PostSelectionPlanSummaryDTO,
  PostSelectionProgressSummaryDTO,
  UpdateDocumentStatusInput,
  UpdateMilestoneInput
} from '@geniuspie/shared';
import {
  IPostSelectionTemplateDocument,
  IStudentPostSelectionPlanDocument,
  PostSelectionTemplateModel,
  StudentPostSelectionPlanModel
} from './post-selection.model';
import { ensurePostSelectionTemplatesSeeded } from './post-selection.seed';

export class PostSelectionServiceError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.name = 'PostSelectionServiceError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

function normalizeCountryKey(raw: string): string {
  const lower = raw.trim().toLowerCase();
  if (lower === 'united kingdom' || lower === 'great britain') return 'uk';
  if (lower === 'united states' || lower === 'united states of america' || lower === 'us') {
    return 'usa';
  }
  return lower;
}

function buildMergedPlan(
  plan: IStudentPostSelectionPlanDocument,
  template: IPostSelectionTemplateDocument
): PostSelectionPlanDetailDTO {
  const milestoneMap = new Map(plan.milestones.map((m) => [m.milestoneId, m]));
  const docMap = new Map(plan.documents.map((d) => [d.docId, d]));

  const milestoneTitleMap = new Map<string, string>();
  for (const stage of template.stages) {
    for (const ms of stage.milestones) {
      milestoneTitleMap.set(ms.milestoneId, ms.title);
    }
  }

  let completedCount = 0;
  let inProgressCount = 0;
  let totalCount = 0;
  let nextUrgentMilestone: PostSelectionNextUrgentMilestoneDTO | null = null;

  const sortedStages = [...template.stages].sort((a, b) => a.order - b.order);
  const mergedStages: MergedPostSelectionStageDTO[] = sortedStages.map((stage) => {
    let stageCompleted = 0;
    const mergedMilestones: MergedPostSelectionMilestoneDTO[] = stage.milestones.map((ms) => {
      totalCount += 1;
      const userMs = milestoneMap.get(ms.milestoneId);
      const status = userMs?.status ?? 'PENDING';
      if (status === 'COMPLETED') {
        completedCount += 1;
        stageCompleted += 1;
      } else if (status === 'IN_PROGRESS') {
        inProgressCount += 1;
      }

      const blockedByIds = (ms.dependsOnMilestoneIds || []).filter((depId) => {
        const depState = milestoneMap.get(depId);
        return depState?.status !== 'COMPLETED';
      });
      const isBlocked = status !== 'COMPLETED' && blockedByIds.length > 0;
      const blockedByTitles = blockedByIds.map((id) => milestoneTitleMap.get(id) || id);

      if (status !== 'COMPLETED') {
        if (
          !nextUrgentMilestone ||
          (userMs?.targetDate &&
            (!nextUrgentMilestone.targetDate ||
              userMs.targetDate < nextUrgentMilestone.targetDate)) ||
          (!isBlocked &&
            nextUrgentMilestone.status === 'PENDING' &&
            status === 'IN_PROGRESS')
        ) {
          nextUrgentMilestone = {
            milestoneId: ms.milestoneId,
            stageKey: stage.stageKey,
            title: ms.title,
            targetDate: userMs?.targetDate ?? null,
            status
          };
        }
      }

      const mergedDocs: MergedPostSelectionDocumentDTO[] = (ms.documents || []).map((doc) => {
        const userDoc = docMap.get(doc.docId);
        return {
          docId: doc.docId,
          label: doc.label,
          formattingTip: doc.formattingTip,
          ...(doc.templateUrl ? { templateUrl: doc.templateUrl } : {}),
          status: userDoc?.status ?? 'PENDING',
          updatedAt: userDoc?.updatedAt ?? null
        };
      });

      return {
        milestoneId: ms.milestoneId,
        title: ms.title,
        description: ms.description,
        estimatedCostLabel: ms.estimatedCostLabel,
        processingTimeLabel: ms.processingTimeLabel,
        dependsOnMilestoneIds: ms.dependsOnMilestoneIds || [],
        officialLinks: ms.officialLinks || [],
        status,
        targetDate: userMs?.targetDate ?? null,
        notes: userMs?.notes ?? null,
        updatedAt: userMs?.updatedAt ?? null,
        isBlocked,
        blockedByTitles,
        documents: mergedDocs
      };
    });

    return {
      stageKey: stage.stageKey,
      title: stage.title,
      timelineWindow: stage.timelineWindow,
      order: stage.order,
      completedCount: stageCompleted,
      totalCount: mergedMilestones.length,
      milestones: mergedMilestones
    };
  });

  const completionPercent =
    totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const progress: PostSelectionProgressSummaryDTO = {
    completedCount,
    inProgressCount,
    totalCount,
    completionPercent,
    nextUrgentMilestone
  };

  return {
    id: plan._id.toString(),
    planId: plan._id.toString(),
    userId: plan.userId,
    country: template.country,
    displayName: template.displayName,
    intake: plan.intake,
    universityName: plan.universityName ?? null,
    currency: template.currency,
    progress,
    stages: mergedStages,
    createdAt: plan.createdAt.toISOString(),
    updatedAt: plan.updatedAt.toISOString()
  };
}

export async function listPostSelectionCountries(): Promise<PostSelectionCountrySummaryDTO[]> {
  await ensurePostSelectionTemplatesSeeded();
  const docs = await PostSelectionTemplateModel.find({}).sort({ displayName: 1 });
  return docs.map((d) => ({
    country: d.country,
    displayName: d.displayName,
    currency: d.currency,
    defaultIntakes: d.defaultIntakes
  }));
}

export async function getPostSelectionTemplate(
  rawCountry: string
): Promise<IPostSelectionTemplateDocument> {
  await ensurePostSelectionTemplatesSeeded();
  const key = normalizeCountryKey(rawCountry);
  const doc = await PostSelectionTemplateModel.findOne({ country: key });
  if (!doc) {
    throw new PostSelectionServiceError(
      404,
      'TEMPLATE_NOT_FOUND',
      `Post-selection template for "${rawCountry}" was not found.`
    );
  }
  return doc;
}

export async function listUserPostSelectionPlans(
  userId: string
): Promise<PostSelectionPlanSummaryDTO[]> {
  await ensurePostSelectionTemplatesSeeded();
  const [plans, templates] = await Promise.all([
    StudentPostSelectionPlanModel.find({ userId }).sort({ updatedAt: -1 }),
    PostSelectionTemplateModel.find({})
  ]);

  const templateMap = new Map(templates.map((t) => [t.country, t]));
  const summaries: PostSelectionPlanSummaryDTO[] = [];

  for (const plan of plans) {
    const tpl = templateMap.get(plan.country);
    if (!tpl) continue;
    const detail = buildMergedPlan(plan, tpl);
    summaries.push({
      id: detail.id,
      planId: detail.planId,
      userId: detail.userId,
      country: detail.country,
      displayName: detail.displayName,
      intake: detail.intake,
      universityName: detail.universityName,
      progress: detail.progress,
      createdAt: detail.createdAt,
      updatedAt: detail.updatedAt
    });
  }

  return summaries;
}

export async function initOrGetUserPostSelectionPlan(
  userId: string,
  input: InitPostSelectionPlanInput
): Promise<{ plan: PostSelectionPlanDetailDTO; created: boolean }> {
  const template = await getPostSelectionTemplate(input.country);
  const intakeTrimmed = input.intake.trim();

  const existing = await StudentPostSelectionPlanModel.findOne({
    userId,
    country: template.country,
    intake: intakeTrimmed
  });

  if (existing) {
    if (input.universityName !== undefined && input.universityName !== existing.universityName) {
      existing.universityName = input.universityName || null;
      await existing.save();
    }
    return { plan: buildMergedPlan(existing, template), created: false };
  }

  try {
    const createdDoc = await StudentPostSelectionPlanModel.create({
      userId,
      country: template.country,
      intake: intakeTrimmed,
      universityName: input.universityName || null,
      milestones: [],
      documents: []
    });
    return { plan: buildMergedPlan(createdDoc, template), created: true };
  } catch (err) {
    const mongoErr = err as { code?: number };
    if (mongoErr?.code === 11000) {
      const raced = await StudentPostSelectionPlanModel.findOne({
        userId,
        country: template.country,
        intake: intakeTrimmed
      });
      if (raced) {
        return { plan: buildMergedPlan(raced, template), created: false };
      }
    }
    throw err;
  }
}

async function findOwnedPlanAndTemplate(
  userId: string,
  planId: string
): Promise<{
  plan: IStudentPostSelectionPlanDocument;
  template: IPostSelectionTemplateDocument;
}> {
  if (!Types.ObjectId.isValid(planId)) {
    throw new PostSelectionServiceError(
      404,
      'PLAN_NOT_FOUND',
      `Post-selection plan "${planId}" was not found.`
    );
  }

  const plan = await StudentPostSelectionPlanModel.findOne({ _id: planId, userId });
  if (!plan) {
    throw new PostSelectionServiceError(
      404,
      'PLAN_NOT_FOUND',
      `Post-selection plan "${planId}" was not found.`
    );
  }

  const template = await getPostSelectionTemplate(plan.country);
  return { plan, template };
}

export async function getUserPostSelectionPlanById(
  userId: string,
  planId: string
): Promise<PostSelectionPlanDetailDTO> {
  const { plan, template } = await findOwnedPlanAndTemplate(userId, planId);
  return buildMergedPlan(plan, template);
}

export async function updatePlanMilestone(
  userId: string,
  planId: string,
  milestoneId: string,
  input: UpdateMilestoneInput
): Promise<PostSelectionPlanDetailDTO> {
  const { plan, template } = await findOwnedPlanAndTemplate(userId, planId);

  const validMilestone = template.stages.some((s) =>
    s.milestones.some((m) => m.milestoneId === milestoneId)
  );
  if (!validMilestone) {
    throw new PostSelectionServiceError(
      404,
      'MILESTONE_NOT_FOUND',
      `Milestone "${milestoneId}" does not exist in template "${template.country}".`
    );
  }

  const nowIso = new Date().toISOString();
  const idx = plan.milestones.findIndex((m) => m.milestoneId === milestoneId);
  if (idx >= 0) {
    const current = plan.milestones[idx]!;
    current.status = input.status;
    if (input.targetDate !== undefined) current.targetDate = input.targetDate;
    if (input.notes !== undefined) current.notes = input.notes;
    current.updatedAt = nowIso;
  } else {
    plan.milestones.push({
      milestoneId,
      status: input.status,
      targetDate: input.targetDate ?? null,
      notes: input.notes ?? null,
      updatedAt: nowIso
    });
  }

  await plan.save();
  return buildMergedPlan(plan, template);
}

export async function updatePlanDocumentStatus(
  userId: string,
  planId: string,
  docId: string,
  input: UpdateDocumentStatusInput
): Promise<PostSelectionPlanDetailDTO> {
  const { plan, template } = await findOwnedPlanAndTemplate(userId, planId);

  const validDoc = template.stages.some((s) =>
    s.milestones.some((m) => (m.documents || []).some((d) => d.docId === docId))
  );
  if (!validDoc) {
    throw new PostSelectionServiceError(
      404,
      'DOCUMENT_NOT_FOUND',
      `Document "${docId}" does not exist in template "${template.country}".`
    );
  }

  const nowIso = new Date().toISOString();
  const idx = plan.documents.findIndex((d) => d.docId === docId);
  if (idx >= 0) {
    plan.documents[idx]!.status = input.status;
    plan.documents[idx]!.updatedAt = nowIso;
  } else {
    plan.documents.push({
      docId,
      status: input.status,
      updatedAt: nowIso
    });
  }

  await plan.save();
  return buildMergedPlan(plan, template);
}
