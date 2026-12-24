import { Response } from 'express';
import type { ZodError } from 'zod';
import type {
  MobileApiEnvelope,
  ApiErrorPayload,
  ValidationErrorDetail
} from '@geniuspie/shared';

export interface FormattedZodError {
  message: string;
  details: ValidationErrorDetail[];
}

/**
 * Formats a ZodError into a readable combined message prefixed with exact field paths
 * plus structured `{ field, message }[]` details.
 */
export function formatZodError(error: ZodError): FormattedZodError {
  const details: ValidationErrorDetail[] = error.issues.map((issue) => {
    const field = issue.path.length > 0 ? issue.path.join('.') : 'input';
    return {
      field,
      message: issue.message
    };
  });

  if (details.length === 0) {
    return {
      message: 'Validation failed.',
      details: []
    };
  }

  const formattedParts = details.map((d) =>
    d.message.toLowerCase().startsWith(d.field.toLowerCase())
      ? d.message
      : `${d.field}: ${d.message}`
  );

  return {
    message: formattedParts.join('; '),
    details
  };
}

/**
 * Standardizes API responses across /api/v1/* to follow the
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
