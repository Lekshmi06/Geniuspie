import { Request, Response } from 'express';
import { scholarshipChatInputSchema } from '@geniuspie/shared';
import { sendApiResponse, formatZodError } from '../questions/response.helper';
import { resolveCandidateUserId } from '../knowledge-graph';
import { runScholarshipChat } from './scholarship-chat.service';

export async function scholarshipChatHandler(req: Request, res: Response): Promise<void> {
  try {
    const parsed = scholarshipChatInputSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      const formatted = formatZodError(parsed.error);
      sendApiResponse(res, 400, null, {
        code: 'VALIDATION_ERROR',
        message: formatted.message,
        details: formatted.details
      });
      return;
    }

    const userId = resolveCandidateUserId(req);
    const result = await runScholarshipChat(userId, parsed.data);
    sendApiResponse(res, 200, result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to process scholarship chat.';
    sendApiResponse(res, 500, null, { code: 'INTERNAL_ERROR', message: msg });
  }
}
