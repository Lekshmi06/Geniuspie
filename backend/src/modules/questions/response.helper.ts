import { Response } from 'express';
import type { MobileApiEnvelope, ApiErrorPayload } from '@geniuspie/shared';

/**
 * Standardizes API responses across /api/v1/questions/* to follow the
 * consistent mobile-friendly JSON envelope:
 * { "success": boolean, "data": T | null, "error": { "code": string, "message": string } | null }
 */
export function sendApiResponse<T>(
  res: Response,
  statusCode: number,
  data: T | null,
  error: ApiErrorPayload | null = null
): void {
  const envelope: MobileApiEnvelope<T> = {
    success: statusCode >= 200 && statusCode < 300,
    data,
    error
  };
  res.status(statusCode).json(envelope);
}
