import { Response } from 'express';
import { sendApiResponse } from '../questions/response.helper';
import { RequestWithActor } from '../admin/admin.middleware';
import { SourceRegistry } from './source-registry.model';
import { RawScrapeJob } from './raw-scrape-job.model';
import { runPortalIngestionJob } from './ingestion-worker.service';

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

export async function runIngestionHandler(_req: RequestWithActor, res: Response): Promise<void> {
  try {
    const summary = await runPortalIngestionJob('MANUAL_ADMIN');
    sendApiResponse(res, 200, { summary });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to run portal ingestion job.';
    sendApiResponse(res, 500, null, { code: 'INTERNAL_ERROR', message: msg });
  }
}
