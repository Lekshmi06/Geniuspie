import type {
  MobileApiEnvelope,
  StudentProfileDTO,
  UpsertStudentProfileInput,
  OpportunityMatchResult,
  UniversityProgramDTO,
  ScholarshipChatInput,
  ScholarshipChatResponse,
  ApplicationTrackerDTO,
  TrackerItemType,
  TrackerStatus,
  RawOpportunityStagingDTO,
  StagingReviewStatus,
  OpportunityDTO,
  AssessmentResultDTO,
  SourceRegistryDTO,
  IngestionRunSummaryDTO
} from '@geniuspie/shared';

export class ApiClientError extends Error {
  public readonly code: string;
  public readonly status: number;
  public readonly details?: unknown;

  constructor(code: string, message: string, status: number, details?: unknown) {
    super(message);
    this.name = 'ApiClientError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export function getApiBaseUrl(): string {
  try {
    const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    if (env && env.VITE_API_URL) {
      return env.VITE_API_URL;
    }
  } catch {
    // Fallback for non-Vite test environments
  }
  return 'http://localhost:5000/api/v1';
}

export function parseApiEnvelope<T>(
  payload: MobileApiEnvelope<T>,
  status: number
): T {
  if (!payload.success || payload.error) {
    throw new ApiClientError(
      payload.error?.code || 'API_ERROR',
      payload.error?.message || `Request failed with status ${status}`,
      status,
      payload.data
    );
  }
  if (payload.data === null || payload.data === undefined) {
    throw new ApiClientError('EMPTY_RESPONSE', 'API returned empty data.', status);
  }
  return payload.data;
}

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  extraHeaders: Record<string, string> = {}
): Promise<T> {
  const url = `${getApiBaseUrl()}${path}`;
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'x-user-id': 'demo-student',
      ...extraHeaders,
      ...(options.headers as Record<string, string> | undefined)
    }
  });

  const json = (await response.json()) as MobileApiEnvelope<T>;
  return parseApiEnvelope(json, response.status);
}

export interface ProfileBundleResponse {
  profile: StudentProfileDTO;
  assessmentResult: AssessmentResultDTO | null;
  requiresParentalConsent: boolean;
}

export async function getMyProfile(attemptId?: string): Promise<ProfileBundleResponse> {
  const qs = attemptId ? `?attemptId=${encodeURIComponent(attemptId)}` : '';
  return apiRequest<ProfileBundleResponse>(`/profiles/me${qs}`);
}

export async function updateMyProfile(
  payload: Partial<UpsertStudentProfileInput>
): Promise<ProfileBundleResponse> {
  return apiRequest<ProfileBundleResponse>('/profiles/me', {
    method: 'PUT',
    body: JSON.stringify(payload)
  });
}

export interface MatchedOpportunitiesResponse {
  userId: string;
  requiresParentalConsent: boolean;
  totalEvaluated: number;
  eligibleCount: number;
  matches: OpportunityMatchResult[];
  aiMode?: 'gemini' | 'rule-fallback';
  aiFallbackReason?: string | null;
}

export async function getMatchedOpportunities(params?: {
  q?: string;
  country?: string;
  level?: string;
  live?: boolean;
  attemptId?: string;
} | string): Promise<MatchedOpportunitiesResponse> {
  const qsParams = new URLSearchParams();
  if (typeof params === 'string') {
    qsParams.set('attemptId', params);
  } else if (params) {
    if (params.q) qsParams.set('q', params.q);
    if (params.country) qsParams.set('country', params.country);
    if (params.level) qsParams.set('level', params.level);
    if (params.live) qsParams.set('live', 'true');
    if (params.attemptId) qsParams.set('attemptId', params.attemptId);
  }
  const qs = qsParams.toString() ? `?${qsParams.toString()}` : '';
  return apiRequest<MatchedOpportunitiesResponse>(`/opportunities/match${qs}`);
}

export const fetchMatchedOpportunities = getMatchedOpportunities;

export interface UniversityProgramsResponse {
  count: number;
  programs: UniversityProgramDTO[];
  aiMode?: 'gemini' | 'rule-fallback';
  aiFallbackReason?: string | null;
}

export async function getUniversityPrograms(filters?: {
  q?: string;
  country?: string;
  degreeLevel?: string;
  nriOnly?: boolean;
  nriQuotaAvailable?: boolean;
  live?: boolean;
}): Promise<UniversityProgramsResponse> {
  const params = new URLSearchParams();
  if (filters?.q) params.set('q', filters.q);
  if (filters?.country) params.set('country', filters.country);
  if (filters?.degreeLevel) params.set('degreeLevel', filters.degreeLevel);
  const nriFlag = filters?.nriOnly ?? filters?.nriQuotaAvailable;
  if (nriFlag !== undefined) {
    params.set('nriQuotaAvailable', String(nriFlag));
  }
  if (filters?.live) params.set('live', 'true');
  const qs = params.toString() ? `?${params.toString()}` : '';
  return apiRequest<UniversityProgramsResponse>(`/admissions/programs${qs}`);
}

export const fetchAdmissionsPrograms = getUniversityPrograms;

export async function sendScholarshipChat(
  payload: ScholarshipChatInput
): Promise<ScholarshipChatResponse> {
  return apiRequest<ScholarshipChatResponse>('/ai/scholarship-chat', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function getTrackerItems(): Promise<{
  count: number;
  items: ApplicationTrackerDTO[];
}> {
  return apiRequest<{ count: number; items: ApplicationTrackerDTO[] }>('/tracker');
}

export async function addTrackerItem(
  opportunityIdOrPayload:
    | string
    | {
        itemType: TrackerItemType;
        opportunityId?: string;
        programId?: string;
        status?: TrackerStatus;
        notes?: string;
        opportunityData?: OpportunityDTO;
        programData?: UniversityProgramDTO;
      },
  status: TrackerStatus = 'SAVED',
  notes?: string,
  opportunityData?: OpportunityDTO
): Promise<{ item: ApplicationTrackerDTO }> {
  const bodyPayload =
    typeof opportunityIdOrPayload === 'string'
      ? {
          itemType: 'SCHOLARSHIP' as TrackerItemType,
          opportunityId: opportunityIdOrPayload,
          status,
          notes,
          opportunityData
        }
      : {
          status: 'SAVED' as TrackerStatus,
          ...opportunityIdOrPayload
        };

  return apiRequest<{ item: ApplicationTrackerDTO }>('/tracker', {
    method: 'POST',
    body: JSON.stringify(bodyPayload)
  });
}

export const addToTracker = addTrackerItem;

export async function updateTrackerStatus(
  trackerId: string,
  status: TrackerStatus,
  note?: string
): Promise<{ item: ApplicationTrackerDTO }> {
  return apiRequest<{ item: ApplicationTrackerDTO }>(
    `/tracker/${encodeURIComponent(trackerId)}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify({ status, note })
    }
  );
}

export async function getStagingQueue(filters?: {
  reviewStatus?: StagingReviewStatus;
  lowConfidence?: boolean;
}): Promise<{ count: number; items: RawOpportunityStagingDTO[] }> {
  const params = new URLSearchParams();
  if (filters?.reviewStatus) params.set('reviewStatus', filters.reviewStatus);
  if (filters?.lowConfidence) params.set('lowConfidence', 'true');
  const qs = params.toString() ? `?${params.toString()}` : '';
  return apiRequest<{ count: number; items: RawOpportunityStagingDTO[] }>(
    `/admin/staging${qs}`,
    {},
    { 'x-user-role': 'admin', 'x-user-id': 'admin-console' }
  );
}

export async function promoteStagingItem(
  id: string,
  overrides: Record<string, unknown> = {}
): Promise<{ staging: RawOpportunityStagingDTO; opportunity: OpportunityDTO }> {
  return apiRequest<{ staging: RawOpportunityStagingDTO; opportunity: OpportunityDTO }>(
    `/admin/promote/${encodeURIComponent(id)}`,
    {
      method: 'POST',
      body: JSON.stringify(overrides)
    },
    { 'x-user-role': 'admin', 'x-user-id': 'admin-console' }
  );
}

export async function rejectStagingItem(
  id: string,
  rejectionReason: string
): Promise<{ staging: RawOpportunityStagingDTO }> {
  return apiRequest<{ staging: RawOpportunityStagingDTO }>(
    `/admin/reject/${encodeURIComponent(id)}`,
    {
      method: 'POST',
      body: JSON.stringify({ rejectionReason })
    },
    { 'x-user-role': 'admin', 'x-user-id': 'admin-console' }
  );
}

export async function getAdminSources(): Promise<{
  sources: SourceRegistryDTO[];
  recentJobs: IngestionRunSummaryDTO[];
}> {
  return apiRequest<{
    sources: SourceRegistryDTO[];
    recentJobs: IngestionRunSummaryDTO[];
  }>('/admin/sources', {}, { 'x-user-role': 'admin', 'x-user-id': 'admin-console' });
}

export async function runAdminIngestion(): Promise<{
  summary: IngestionRunSummaryDTO;
}> {
  return apiRequest<{ summary: IngestionRunSummaryDTO }>(
    '/admin/ingestion/run',
    { method: 'POST', body: JSON.stringify({}) },
    { 'x-user-role': 'admin', 'x-user-id': 'admin-console' }
  );
}
