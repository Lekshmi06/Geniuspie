import type {
  ConnectorRunStat,
  IngestionRunSummaryDTO,
  IngestionTrigger
} from '@geniuspie/shared';
import { Opportunity } from '../knowledge-graph';
import { RawScrapeJob } from './raw-scrape-job.model';
import { sweepExpiredListings, verifyActiveLinks } from './freshness.service';
import { runScholarshipApiConnector } from './connectors/scholarship-api.connector';
import { runUniversityApiConnector } from './connectors/university-api.connector';
import { runOfficialPortalConnector } from './connectors/official-portal.connector';

async function checkUrlReachable(url: string): Promise<boolean> {
  if (process.env.NODE_ENV === 'test') {
    return true;
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const headRes = await fetch(url, { method: 'HEAD', signal: controller.signal });
    if (headRes.ok || (headRes.status >= 200 && headRes.status < 400)) {
      return true;
    }
    if (headRes.status === 405 || headRes.status === 403) {
      const getRes = await fetch(url, { method: 'GET', signal: controller.signal });
      return getRes.ok || (getRes.status >= 200 && getRes.status < 400);
    }
    return false;
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}

function isPastIsoDate(dateStr?: string): boolean {
  if (!dateStr) return false;
  const trimmed = dateStr.trim();
  if (!/^\d{4}-\d{2}-\d{2}/.test(trimmed)) return false;
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return false;
  const todayStart = new Date();
  todayStart.setUTCHours(0, 0, 0, 0);
  return parsed.getTime() < todayStart.getTime();
}

export async function runDeadlineAndLinkHealthAudit(): Promise<{
  expiredOpportunitiesClosed: number;
  brokenLinksFlagged: number;
  errors: string[];
}> {
  const activeOpps = await Opportunity.find({ status: 'ACTIVE' });
  let expiredOpportunitiesClosed = 0;
  let brokenLinksFlagged = 0;
  const errors: string[] = [];

  for (const opp of activeOpps) {
    if (isPastIsoDate(opp.deadline)) {
      opp.status = 'CLOSED';
      await opp.save();
      expiredOpportunitiesClosed += 1;
      continue;
    }

    if (opp.applicationUrl && opp.applicationUrl.startsWith('http')) {
      const ok = await checkUrlReachable(opp.applicationUrl);
      if (!ok) {
        brokenLinksFlagged += 1;
        errors.push(`Unreachable URL for ${opp.code}: ${opp.applicationUrl}`);
      }
    }
  }

  return { expiredOpportunitiesClosed, brokenLinksFlagged, errors };
}

export async function runPortalIngestionJob(
  triggeredBy: IngestionTrigger,
  opts?: { sourceId?: string }
): Promise<IngestionRunSummaryDTO> {
  const startedAt = new Date();
  const jobId = `job_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;

  const connectorStats: ConnectorRunStat[] = [];
  const errors: string[] = [];
  let newStagingItems = 0;
  let brokenLinksFlagged = 0;
  let sourcesScanned = 0;

  // 1. Official SourceRegistry Portals (Gemini + HTML extraction)
  const portalRes = await runOfficialPortalConnector(jobId, { sourceId: opts?.sourceId });
  connectorStats.push(portalRes.stat);
  newStagingItems += portalRes.stat.stagedCount;
  brokenLinksFlagged += portalRes.brokenLinksFlagged;
  sourcesScanned += portalRes.sourcesScanned;
  errors.push(...portalRes.stat.errors);

  // 2. ScholarshipAPI.com & University Admissions Connectors (unless scoped to one sourceId)
  if (!opts?.sourceId && process.env.NODE_ENV !== 'test') {
    const schStat = await runScholarshipApiConnector(jobId);
    connectorStats.push(schStat);
    newStagingItems += schStat.stagedCount;
    errors.push(...schStat.errors);

    const uniStat = await runUniversityApiConnector(jobId);
    connectorStats.push(uniStat);
    newStagingItems += uniStat.stagedCount;
    errors.push(...uniStat.errors);
  }

  // 3. Automated Expiry Sweeper & Link Verification
  const sweep = await sweepExpiredListings();
  const linkAudit = await verifyActiveLinks();
  brokenLinksFlagged += linkAudit.brokenLinksFlagged;

  const totalExpired = sweep.expiredOpportunitiesClosed + sweep.expiredProgramsClosed;
  const finishedAt = new Date();

  await RawScrapeJob.create({
    jobId,
    triggeredBy,
    startedAt,
    finishedAt,
    sourcesScanned,
    newStagingItems,
    expiredOpportunitiesClosed: totalExpired,
    brokenLinksFlagged,
    jobErrors: errors
  });

  return {
    jobId,
    triggeredBy,
    startedAt: startedAt.toISOString(),
    finishedAt: finishedAt.toISOString(),
    sourcesScanned,
    newStagingItems,
    expiredOpportunitiesClosed: totalExpired,
    brokenLinksFlagged,
    errors,
    connectorStats
  };
}
