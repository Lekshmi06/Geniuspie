import { Response } from 'express';
import { sendApiResponse } from '../questions/response.helper';
import { RequestWithActor } from '../admin/admin.middleware';
import {
  promoteStagingOpportunity,
  StagingConflictError,
  StagingNotFoundError,
  StagingValidationError
} from '../admin/admin-staging.service';
import { SourceRegistry } from './source-registry.model';
import { RawScrapeJob } from './raw-scrape-job.model';
import { runPortalIngestionJob } from './ingestion-worker.service';
import { sweepExpiredListings, verifyActiveLinks } from './freshness.service';

export async function getSourcesHandler(_req: RequestWithActor, res: Response): Promise<void> {
  try {
    const [sources, recentJobs] = await Promise.all([
      SourceRegistry.find({}).sort({ country: 1, name: 1 }),
      RawScrapeJob.find({}).sort({ createdAt: -1 }).limit(10)
    ]);

    sendApiResponse(res, 200, {
      sources: sources.map((s) => s.toJSON()),
      recentJobs: recentJobs.map((j) => j.toJSON())
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to load source registry.';
    sendApiResponse(res, 500, null, { code: 'INTERNAL_ERROR', message: msg });
  }
}

export async function runIngestionHandler(req: RequestWithActor, res: Response): Promise<void> {
  try {
    const sourceId =
      typeof req.body?.sourceId === 'string' && req.body.sourceId.trim()
        ? req.body.sourceId.trim()
        : undefined;
    const summary = await runPortalIngestionJob('MANUAL_ADMIN', { sourceId });
    sendApiResponse(res, 200, { summary });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to run portal ingestion job.';
    sendApiResponse(res, 500, null, { code: 'INTERNAL_ERROR', message: msg });
  }
}

export async function sweepExpiredHandler(_req: RequestWithActor, res: Response): Promise<void> {
  try {
    const result = await sweepExpiredListings();
    sendApiResponse(res, 200, result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to sweep expired listings.';
    sendApiResponse(res, 500, null, { code: 'INTERNAL_ERROR', message: msg });
  }
}

export async function verifyLinksHandler(_req: RequestWithActor, res: Response): Promise<void> {
  try {
    const result = await verifyActiveLinks();
    sendApiResponse(res, 200, result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to verify active links.';
    sendApiResponse(res, 500, null, { code: 'INTERNAL_ERROR', message: msg });
  }
}

export async function bulkApproveStagingHandler(
  req: RequestWithActor,
  res: Response
): Promise<void> {
  try {
    const rawIds = req.body?.stagingIds;
    if (!Array.isArray(rawIds) || rawIds.length === 0) {
      sendApiResponse(res, 400, null, {
        code: 'BAD_REQUEST',
        message: 'stagingIds must be a non-empty array of staging record IDs.'
      });
      return;
    }

    const verifiedBy = req.actor?.userId || 'dev-admin';
    const overrides = (
      req.body?.overrides && typeof req.body.overrides === 'object'
        ? req.body.overrides
        : {}
    ) as Record<string, unknown>;

    const approvedIds: string[] = [];
    const errors: Array<{ stagingId: string; code?: string; message: string }> = [];

    for (const rawId of rawIds) {
      const stagingId = String(rawId || '').trim();
      if (!stagingId) continue;
      try {
        await promoteStagingOpportunity(stagingId, verifiedBy, overrides);
        approvedIds.push(stagingId);
      } catch (err) {
        if (
          err instanceof StagingNotFoundError ||
          err instanceof StagingConflictError ||
          err instanceof StagingValidationError
        ) {
          errors.push({ stagingId, code: err.code, message: err.message });
        } else {
          errors.push({
            stagingId,
            code: 'INTERNAL_ERROR',
            message: err instanceof Error ? err.message : 'Failed to approve staging item.'
          });
        }
      }
    }

    sendApiResponse(res, 200, {
      approvedCount: approvedIds.length,
      failedCount: errors.length,
      approvedIds,
      errors
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to run bulk approval.';
    sendApiResponse(res, 500, null, { code: 'INTERNAL_ERROR', message: msg });
  }
}
