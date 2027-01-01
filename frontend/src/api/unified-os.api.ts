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
  IngestionRunSummaryDTO,
  AuthSessionPayload,
  AuthUserDTO,
  RegisterInput,
  LoginInput,
  OtpRequestInput,
  OtpVerifyInput,
  OnboardingProfileInput,
  ScholarshipCourseCategory,
  ScholarshipCourseSummaryDTO,
  MockSubmitResponseDTO,
  ConciergeCaseDTO,
  ConciergeStage,
  CreateConciergeCaseRequest,
  CandidateQuestionDTO,
  TestReviewSummary,
  CreatePreTestIntakeInput,
  PreTestIntakeDTO,
  DiagnosticReportDTO,
  AttemptAnswerItem,
  AttemptTimingState,
  ResumeAttemptDTO,
  SaveAttemptAnswersResponseDTO
} from '@geniuspie/shared';

const AUTH_TOKEN_STORAGE_KEY = 'geniuspie_auth_token';
let unauthorizedCallback: (() => void) | null = null;

export function getStoredAuthToken(): string | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage access errors in SSR/test
  }
  return null;
}

export function setStoredAuthToken(token: string | null): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      if (token) {
        window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
      } else {
        window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
      }
    }
  } catch {
    // Ignore storage access errors
  }
}

export function setUnauthorizedHandler(cb: (() => void) | null): void {
  unauthorizedCallback = cb;
}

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

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  extraHeaders: Record<string, string> = {}
): Promise<T> {
  const url = `${getApiBaseUrl()}${path}`;
  const token = getStoredAuthToken();
  const authHeaders: Record<string, string> = token
    ? { Authorization: `Bearer ${token}` }
    : { 'x-user-id': 'demo-student' };

  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
      ...extraHeaders,
      ...(options.headers as Record<string, string> | undefined)
    }
  });

  if (
    response.status === 401 &&
    !path.startsWith('/auth/login') &&
    !path.startsWith('/auth/register') &&
    !path.startsWith('/auth/otp')
  ) {
    setStoredAuthToken(null);
    if (unauthorizedCallback) {
      unauthorizedCallback();
    }
  }

  const json = (await response.json()) as MobileApiEnvelope<T>;
  return parseApiEnvelope(json, response.status);
}

// ============================================================
// Auth & Onboarding APIs
// ============================================================

export async function registerUser(payload: RegisterInput): Promise<AuthSessionPayload> {
  return apiRequest<AuthSessionPayload>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function loginUser(payload: LoginInput): Promise<AuthSessionPayload> {
  return apiRequest<AuthSessionPayload>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function requestOtpCode(payload: OtpRequestInput): Promise<{
  sent: boolean;
  expiresInMinutes: number;
  channel: string;
  devOtpPreview?: string;
}> {
  return apiRequest('/auth/otp/request', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function verifyOtpCode(payload: OtpVerifyInput): Promise<AuthSessionPayload> {
  return apiRequest<AuthSessionPayload>('/auth/otp/verify', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export interface AuthMeResponse {
  user: AuthUserDTO;
  profile: StudentProfileDTO;
  assessmentResult: AssessmentResultDTO | null;
  requiresParentalConsent: boolean;
}

export async function fetchAuthMe(): Promise<AuthMeResponse> {
  return apiRequest<AuthMeResponse>('/auth/me');
}

export async function saveOnboarding(payload: OnboardingProfileInput): Promise<{
  user: AuthUserDTO;
  profile: StudentProfileDTO;
  requiresParentalConsent: boolean;
}> {
  return apiRequest('/auth/onboarding', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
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
  totalCount?: number;
  page?: number;
  hasMore?: boolean;
  eligibleCount: number;
  matches: OpportunityMatchResult[];
  closeMatches?: OpportunityMatchResult[];
  aiMode?: 'gemini' | 'rule-fallback';
  aiFallbackReason?: string | null;
}

export async function getMatchedOpportunities(params?: {
  q?: string;
  country?: string;
  level?: string;
  examRequired?: string;
  status?: string;
  fundingType?: string;
  nationality?: string;
  sortBy?: 'relevance' | 'deadline' | 'verified';
  page?: number;
  limit?: number;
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
    if (params.examRequired) qsParams.set('examRequired', params.examRequired);
    if (params.status) qsParams.set('status', params.status);
    if (params.fundingType) qsParams.set('fundingType', params.fundingType);
    if (params.nationality) qsParams.set('nationality', params.nationality);
    if (params.sortBy) qsParams.set('sortBy', params.sortBy);
    if (params.page) qsParams.set('page', String(params.page));
    if (params.limit) qsParams.set('limit', String(params.limit));
    if (params.live) qsParams.set('live', 'true');
    if (params.attemptId) qsParams.set('attemptId', params.attemptId);
  }
  const qs = qsParams.toString() ? `?${qsParams.toString()}` : '';
  return apiRequest<MatchedOpportunitiesResponse>(`/opportunities/match${qs}`);
}

export const fetchMatchedOpportunities = getMatchedOpportunities;

export async function getOpportunityById(
  idOrCode: string
): Promise<{ opportunity: OpportunityDTO }> {
  return apiRequest<{ opportunity: OpportunityDTO }>(
    `/opportunities/${encodeURIComponent(idOrCode)}`
  );
}

export interface RefreshLiveOpportunityResponse {
  deadline: string | null;
  amount: string | null;
  status: 'ACTIVE' | 'CLOSED' | 'UPCOMING' | null;
  lastCheckedAt: string;
  verifiedSourceUrl: string | null;
}

export async function refreshLiveOpportunity(payload: {
  code: string;
  title: string;
  provider?: string;
  officialUrl?: string;
}): Promise<RefreshLiveOpportunityResponse> {
  return apiRequest<RefreshLiveOpportunityResponse>('/opportunities/live/refresh', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export interface UniversityProgramsResponse {
  count: number;
  totalCount?: number;
  page?: number;
  hasMore?: boolean;
  programs: UniversityProgramDTO[];
  closeMatches?: UniversityProgramDTO[];
  aiMode?: 'gemini' | 'rule-fallback';
  aiFallbackReason?: string | null;
}

export async function getUniversityPrograms(filters?: {
  q?: string;
  country?: string;
  degreeLevel?: string;
  nriOnly?: boolean;
  nriQuotaAvailable?: boolean;
  intake?: string;
  studyMode?: string;
  sort?: 'relevance' | 'tuition_asc' | 'tuition_desc' | 'deadline_asc';
  page?: number;
  limit?: number;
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
  if (filters?.intake) params.set('intake', filters.intake);
  if (filters?.studyMode) params.set('studyMode', filters.studyMode);
  if (filters?.sort) params.set('sort', filters.sort);
  if (filters?.page) params.set('page', String(filters.page));
  if (filters?.limit) params.set('limit', String(filters.limit));
  if (filters?.live) params.set('live', 'true');
  const qs = params.toString() ? `?${params.toString()}` : '';
  return apiRequest<UniversityProgramsResponse>(`/admissions/programs${qs}`);
}

export const fetchAdmissionsPrograms = getUniversityPrograms;

export async function getAdmissionProgramById(
  idOrCode: string
): Promise<{ program: UniversityProgramDTO }> {
  return apiRequest<{ program: UniversityProgramDTO }>(
    `/admissions/programs/${encodeURIComponent(idOrCode)}`
  );
}

export interface RefreshLiveProgramResponse {
  program: UniversityProgramDTO;
  lastCheckedAt: string;
  verifiedSourceUrl: string | null;
}

export async function refreshLiveProgram(payload: {
  programCode?: string;
  universityName: string;
  programName: string;
  country: string;
  degreeLevel?: string;
  officialUrl?: string;
}): Promise<RefreshLiveProgramResponse> {
  return apiRequest<RefreshLiveProgramResponse>('/admissions/programs/live/refresh', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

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

export async function sweepExpiredAdmin(): Promise<{
  opportunitiesExpired: number;
  programsExpired: number;
}> {
  return apiRequest<{
    opportunitiesExpired: number;
    programsExpired: number;
  }>(
    '/admin/ingestion/sweep-expired',
    { method: 'POST', body: JSON.stringify({}) },
    { 'x-user-role': 'admin', 'x-user-id': 'admin-console' }
  );
}

export async function verifyActiveLinksAdmin(): Promise<{
  checkedCount: number;
  brokenCount: number;
  brokenItems: Array<{ code: string; title: string; url: string; reason: string }>;
}> {
  return apiRequest<{
    checkedCount: number;
    brokenCount: number;
    brokenItems: Array<{ code: string; title: string; url: string; reason: string }>;
  }>(
    '/admin/ingestion/verify-links',
    { method: 'POST', body: JSON.stringify({}) },
    { 'x-user-role': 'admin', 'x-user-id': 'admin-console' }
  );
}

export async function bulkApproveStagingItems(
  stagingIds: string[],
  overrides?: Record<string, unknown>
): Promise<{
  approvedCount: number;
  failedCount: number;
  approvedIds: string[];
  errors: Array<{ stagingId: string; code?: string; message: string }>;
}> {
  return apiRequest<{
    approvedCount: number;
    failedCount: number;
    approvedIds: string[];
    errors: Array<{ stagingId: string; code?: string; message: string }>;
  }>(
    '/admin/staging/bulk-approve',
    {
      method: 'POST',
      body: JSON.stringify({ stagingIds, overrides })
    },
    { 'x-user-role': 'admin', 'x-user-id': 'admin-console' }
  );
}

// ============================================================
// Scholarship LMS & Coaching APIs
// ============================================================

export async function fetchLmsCourses(params?: {
  category?: ScholarshipCourseCategory;
  examTag?: string;
  recommended?: boolean;
}): Promise<{ count: number; courses: ScholarshipCourseSummaryDTO[] }> {
  const qs = new URLSearchParams();
  if (params?.category) qs.set('category', params.category);
  if (params?.examTag) qs.set('examTag', params.examTag);
  if (params?.recommended) qs.set('recommended', 'true');
  const query = qs.toString();
  return apiRequest<{ count: number; courses: ScholarshipCourseSummaryDTO[] }>(
    `/lms/courses${query ? `?${query}` : ''}`
  );
}

export async function fetchLmsCourseDetail(courseId: string): Promise<{
  course: ScholarshipCourseSummaryDTO;
}> {
  return apiRequest<{ course: ScholarshipCourseSummaryDTO }>(
    `/lms/courses/${encodeURIComponent(courseId)}`
  );
}

export async function toggleLmsModule(
  courseId: string,
  moduleId: string
): Promise<{
  courseId: string;
  moduleId: string;
  completed: boolean;
  completedModuleIds: string[];
}> {
  return apiRequest(`/lms/courses/${encodeURIComponent(courseId)}/modules/${encodeURIComponent(moduleId)}/toggle`, {
    method: 'POST',
    body: JSON.stringify({})
  });
}

export async function submitLmsMockTest(
  courseId: string,
  answers: Array<{ questionId: string; selectedIndex: number }>
): Promise<MockSubmitResponseDTO> {
  return apiRequest<MockSubmitResponseDTO>(
    `/lms/courses/${encodeURIComponent(courseId)}/mock-submit`,
    {
      method: 'POST',
      body: JSON.stringify({ answers })
    }
  );
}

// ============================================================
// Post-Selection Concierge APIs
// ============================================================

export async function fetchConciergeCases(): Promise<{
  count: number;
  cases: ConciergeCaseDTO[];
}> {
  return apiRequest<{ count: number; cases: ConciergeCaseDTO[] }>('/concierge/cases');
}

export async function createConciergeCase(
  payload: CreateConciergeCaseRequest
): Promise<{ case: ConciergeCaseDTO }> {
  return apiRequest<{ case: ConciergeCaseDTO }>('/concierge/cases', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function toggleConciergeChecklist(
  caseId: string,
  itemId: string
): Promise<{ case: ConciergeCaseDTO }> {
  return apiRequest<{ case: ConciergeCaseDTO }>(
    `/concierge/cases/${encodeURIComponent(caseId)}/checklist/${encodeURIComponent(itemId)}/toggle`,
    { method: 'POST', body: JSON.stringify({}) }
  );
}

export async function updateConciergeStage(
  caseId: string,
  stage: ConciergeStage
): Promise<{ case: ConciergeCaseDTO }> {
  return apiRequest<{ case: ConciergeCaseDTO }>(
    `/concierge/cases/${encodeURIComponent(caseId)}/stage`,
    {
      method: 'PATCH',
      body: JSON.stringify({ stage })
    }
  );
}

// ============================================================
// Assessment Session & Persisted Results APIs
// ============================================================

export interface CandidateSessionResponse {
  attemptId: string;
  ageGroup: '7-12' | '13-plus';
  themeVariant: 'junior' | 'standard';
  totalQuestions: number;
  questions: CandidateQuestionDTO[];
  isPreviewMode?: boolean;
  resumed?: boolean;
  questionContractVersion?: 'v1' | 'v2';
  answers?: AttemptAnswerItem[];
  lastVisitedQuestionId?: string;
  lastVisitedQuestionIndex?: number;
  saveRevision?: number;
  timing?: AttemptTimingState;
}

export async function startCandidateSession(params: {
  ageGroup?: '7-12' | '13-plus';
  previewDrafts?: boolean;
  codePrefix?: string;
  limit?: number;
  startNew?: boolean;
  clientRequestId?: string;
  timeLimitMs?: number;
}): Promise<CandidateSessionResponse> {
  const qs = new URLSearchParams();
  if (params.ageGroup) qs.set('ageGroup', params.ageGroup);
  if (params.previewDrafts) qs.set('previewDrafts', 'true');
  if (params.codePrefix) qs.set('codePrefix', params.codePrefix);
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.startNew) qs.set('startNew', 'true');
  if (params.clientRequestId) qs.set('clientRequestId', params.clientRequestId);
  if (params.timeLimitMs) qs.set('timeLimitMs', String(params.timeLimitMs));
  return apiRequest<CandidateSessionResponse>(`/questions/candidate-session?${qs.toString()}`);
}

export async function fetchActiveAttempt(params?: {
  assessmentType?: string;
  ageGroup?: '7-12' | '13-plus';
}): Promise<{ activeAttempt: ResumeAttemptDTO | null }> {
  const qs = new URLSearchParams();
  if (params?.assessmentType) qs.set('assessmentType', params.assessmentType);
  if (params?.ageGroup) qs.set('ageGroup', params.ageGroup);
  const query = qs.toString();
  return apiRequest<{ activeAttempt: ResumeAttemptDTO | null }>(
    `/attempts/active${query ? `?${query}` : ''}`
  );
}

export async function fetchAttemptById(attemptId: string): Promise<ResumeAttemptDTO> {
  return apiRequest<ResumeAttemptDTO>(`/attempts/${encodeURIComponent(attemptId)}`);
}

export async function saveAttemptAnswersApi(
  attemptId: string,
  payload: {
    answers?: AttemptAnswerItem | AttemptAnswerItem[];
    lastVisitedQuestionId?: string;
    lastVisitedQuestionIndex?: number;
    expectedRevision?: number;
    clientSequence?: number;
  }
): Promise<SaveAttemptAnswersResponseDTO> {
  return apiRequest<SaveAttemptAnswersResponseDTO>(
    `/attempts/${encodeURIComponent(attemptId)}/answers`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload)
    }
  );
}

export async function submitAttemptApi(
  attemptId: string,
  payload: {
    answers: AttemptAnswerItem[] | Record<string, string>;
    questionIds: string[];
  }
): Promise<AssessmentResultDTO & { items?: TestReviewSummary['items'] }> {
  return apiRequest(`/attempts/${encodeURIComponent(attemptId)}/submit`, {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function fetchLatestAssessmentResult(): Promise<AssessmentResultDTO> {
  return apiRequest<AssessmentResultDTO>('/results/latest');
}

// ============================================================
// Pre-Test Intake APIs
// ============================================================

export interface PreTestIntakeBundleResponse {
  intake: PreTestIntakeDTO | null;
  prefill: {
    firstName: string;
    lastName: string;
    dateOfBirth: string;
    age?: number;
    email: string;
    phone: string;
    institutionOrOrg: string;
    programOrRole: string;
    preferredLanguage: string;
  };
}

export async function fetchPreTestIntake(): Promise<PreTestIntakeBundleResponse> {
  return apiRequest<PreTestIntakeBundleResponse>('/pretest/intake');
}

export async function savePreTestIntakeApi(
  payload: CreatePreTestIntakeInput
): Promise<{ intake: PreTestIntakeDTO }> {
  return apiRequest<{ intake: PreTestIntakeDTO }>('/pretest/intake', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

// ============================================================
// 65-Page Universal Diagnostic Report APIs
// ============================================================

export async function fetchDiagnosticReport(): Promise<DiagnosticReportDTO> {
  return apiRequest<DiagnosticReportDTO>('/reports/diagnostic');
}

export interface AssessmentHistoryItemDTO {
  attemptId: string;
  overallPercentage: number;
  tier: string;
  topStrengths: string[];
  createdAt: string;
}

export async function fetchAssessmentHistory(): Promise<{
  count: number;
  history: AssessmentHistoryItemDTO[];
}> {
  return apiRequest('/results/history');
}

export async function fetchAssessmentResultByAttemptId(
  attemptId: string
): Promise<AssessmentResultDTO> {
  return apiRequest<AssessmentResultDTO>(`/results/${encodeURIComponent(attemptId)}`);
}

async function fetchReportHtmlBlob(preview: boolean): Promise<Blob> {
  const token = getStoredAuthToken();
  const qs = preview ? '?preview=true&autoprint=true' : '';
  const res = await fetch(`${getApiBaseUrl()}/reports/diagnostic/download${qs}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined
  });
  if (!res.ok) {
    throw new ApiClientError('REPORT_DOWNLOAD_FAILED', `Failed to load report (HTTP ${res.status})`, res.status);
  }
  const html = await res.text();
  return new Blob([html], { type: 'text/html;charset=utf-8' });
}

export async function openDiagnosticReportHtml(): Promise<void> {
  const blob = await fetchReportHtmlBlob(true);
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank', 'noopener,noreferrer');
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export async function downloadDiagnosticReport(): Promise<void> {
  const blob = await fetchReportHtmlBlob(false);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'GeniusPie-12-Page-Report.html';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
