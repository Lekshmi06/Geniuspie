import type {
  AiCounsellingChatInput,
  AiCounsellingResponseDTO,
  AiCounsellingSessionDetailDTO,
  AiCounsellingSessionSummaryDTO,
  CareerQuizQuestionDTO,
  CareerQuizReportDTO,
  CounsellingBookingDTO,
  CreateBookingInput,
  ExpertCounselorDTO,
  PromoValidationDTO,
  RescheduleBookingInput,
  SavedExpertDTO,
  SubmitCareerQuizInput,
  ValidatePromoInput
} from '@geniuspie/shared';
import {
  ApiClientError,
  apiRequest,
  getApiBaseUrl,
  getStoredAuthToken
} from './unified-os.api';

export async function fetchCounsellingExperts(filters?: {
  category?: 'admissions' | 'career';
  specialization?: string;
  search?: string;
  page?: number;
  limit?: number;
}): Promise<{
  count: number;
  totalCount: number;
  page: number;
  hasMore: boolean;
  experts: ExpertCounselorDTO[];
}> {
  const params = new URLSearchParams();
  if (filters?.category) params.set('category', filters.category);
  if (filters?.specialization) params.set('specialization', filters.specialization);
  if (filters?.search) params.set('search', filters.search);
  if (filters?.page) params.set('page', String(filters.page));
  if (filters?.limit) params.set('limit', String(filters.limit));
  const qs = params.toString();
  return apiRequest(`/counselling/experts${qs ? `?${qs}` : ''}`);
}

export async function fetchCounsellingExpertById(
  expertId: string
): Promise<{ expert: ExpertCounselorDTO }> {
  return apiRequest(`/counselling/experts/${encodeURIComponent(expertId)}`);
}

export async function validateCounsellingPromo(
  payload: ValidatePromoInput
): Promise<PromoValidationDTO> {
  return apiRequest('/counselling/promos/validate', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function fetchMyCounsellingBookings(): Promise<{
  count: number;
  bookings: CounsellingBookingDTO[];
}> {
  return apiRequest('/counselling/bookings');
}

export async function createCounsellingBooking(
  payload: CreateBookingInput
): Promise<{ booking: CounsellingBookingDTO }> {
  return apiRequest('/counselling/bookings', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function rescheduleCounsellingBooking(
  bookingId: string,
  payload: RescheduleBookingInput
): Promise<{ booking: CounsellingBookingDTO }> {
  return apiRequest(`/counselling/bookings/${encodeURIComponent(bookingId)}/reschedule`, {
    method: 'PATCH',
    body: JSON.stringify(payload)
  });
}

export async function cancelCounsellingBooking(
  bookingId: string
): Promise<{ booking: CounsellingBookingDTO }> {
  return apiRequest(`/counselling/bookings/${encodeURIComponent(bookingId)}/cancel`, {
    method: 'PATCH'
  });
}

export async function fetchSavedExperts(): Promise<{
  count: number;
  savedExperts: SavedExpertDTO[];
  experts: ExpertCounselorDTO[];
}> {
  return apiRequest('/counselling/saved-experts');
}

export async function saveCounsellingExpert(
  expertId: string
): Promise<{ savedExpert: SavedExpertDTO }> {
  return apiRequest('/counselling/saved-experts', {
    method: 'POST',
    body: JSON.stringify({ expertId })
  });
}

export async function removeSavedCounsellingExpert(
  expertId: string
): Promise<{ removed: boolean; expertId: string }> {
  return apiRequest(`/counselling/saved-experts/${encodeURIComponent(expertId)}`, {
    method: 'DELETE'
  });
}

export async function sendAiCounsellingMessage(
  payload: AiCounsellingChatInput
): Promise<AiCounsellingResponseDTO> {
  return apiRequest('/counselling/ai/chat', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function getAiCounsellingSessions(): Promise<{
  count: number;
  sessions: AiCounsellingSessionSummaryDTO[];
}> {
  return apiRequest('/counselling/ai/sessions');
}

export async function getAiCounsellingSession(
  sessionId: string
): Promise<{ session: AiCounsellingSessionDetailDTO }> {
  return apiRequest(`/counselling/ai/sessions/${encodeURIComponent(sessionId)}`);
}

export async function fetchCareerQuizQuestions(): Promise<{
  count: number;
  questions: CareerQuizQuestionDTO[];
}> {
  return apiRequest('/counselling/career-quiz/questions');
}

export async function submitCareerQuiz(
  payload: SubmitCareerQuizInput
): Promise<{ report: CareerQuizReportDTO }> {
  return apiRequest('/counselling/career-quiz/submit', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function fetchLatestCareerQuiz(): Promise<{
  report: CareerQuizReportDTO | null;
}> {
  return apiRequest('/counselling/career-quiz/latest');
}

export interface CareerQuizHistoryItemDTO {
  id: string;
  topTrait: string;
  secondTrait: string;
  fitScore: number;
  skillGapScore: number;
  uniformProfileNote: string | null;
  createdAt: string;
}

export async function fetchCareerQuizHistory(): Promise<{
  count: number;
  history: CareerQuizHistoryItemDTO[];
}> {
  return apiRequest('/counselling/career-quiz/history');
}

export async function openCareerQuizReportHtml(): Promise<void> {
  const token = getStoredAuthToken();
  const res = await fetch(
    `${getApiBaseUrl()}/counselling/career-quiz/report/download?preview=true&autoprint=true`,
    {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined
    }
  );
  if (!res.ok) {
    throw new ApiClientError(
      'REPORT_DOWNLOAD_FAILED',
      `Failed to load career quiz report (HTTP ${res.status})`,
      res.status
    );
  }
  const html = await res.text();
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank', 'noopener,noreferrer');
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
