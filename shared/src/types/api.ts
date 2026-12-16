export interface HealthCheckResponse {
  status: 'ok' | 'error';
  uptime: number;
  timestamp: string;
  environment: string;
  service: string;
  version: string;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  timestamp: string;
}

export interface ApiErrorPayload {
  code: string;
  message: string;
  issues?: unknown[];
}

export interface MobileApiEnvelope<T = unknown> {
  success: boolean;
  data: T | null;
  error: ApiErrorPayload | null;
}
