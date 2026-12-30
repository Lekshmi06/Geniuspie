import type {
  InitPostSelectionPlanInput,
  PostSelectionCountrySummaryDTO,
  PostSelectionPlanDetailDTO,
  PostSelectionPlanSummaryDTO,
  PostSelectionTemplateDTO,
  UpdateDocumentStatusInput,
  UpdateMilestoneInput
} from '@geniuspie/shared';
import { apiRequest } from './unified-os.api';

export async function fetchPostSelectionCountries(): Promise<{
  count: number;
  countries: PostSelectionCountrySummaryDTO[];
}> {
  return apiRequest('/post-selection/countries');
}

export async function fetchPostSelectionTemplate(
  country: string
): Promise<{ template: PostSelectionTemplateDTO }> {
  return apiRequest(`/post-selection/templates/${encodeURIComponent(country)}`);
}

export async function fetchPostSelectionPlans(): Promise<{
  count: number;
  plans: PostSelectionPlanSummaryDTO[];
}> {
  return apiRequest('/post-selection/plans');
}

export async function initPostSelectionPlan(
  payload: InitPostSelectionPlanInput
): Promise<{ plan: PostSelectionPlanDetailDTO; created: boolean }> {
  return apiRequest('/post-selection/plans', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function fetchPostSelectionPlanById(
  planId: string
): Promise<{ plan: PostSelectionPlanDetailDTO }> {
  return apiRequest(`/post-selection/plans/${encodeURIComponent(planId)}`);
}

export async function updatePostSelectionMilestone(
  planId: string,
  milestoneId: string,
  payload: UpdateMilestoneInput
): Promise<{ plan: PostSelectionPlanDetailDTO }> {
  return apiRequest(
    `/post-selection/plans/${encodeURIComponent(planId)}/milestones/${encodeURIComponent(
      milestoneId
    )}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload)
    }
  );
}

export async function updatePostSelectionDocumentStatus(
  planId: string,
  docId: string,
  payload: UpdateDocumentStatusInput
): Promise<{ plan: PostSelectionPlanDetailDTO }> {
  return apiRequest(
    `/post-selection/plans/${encodeURIComponent(planId)}/documents/${encodeURIComponent(docId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload)
    }
  );
}
