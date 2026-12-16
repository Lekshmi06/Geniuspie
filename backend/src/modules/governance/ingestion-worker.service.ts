import type { IngestionRunSummaryDTO, IngestionTrigger } from '@geniuspie/shared';
import { Opportunity, RawOpportunityStaging } from '../knowledge-graph';
import { SourceRegistry } from './source-registry.model';
import { RawScrapeJob } from './raw-scrape-job.model';
import { LiveGeminiClient, sanitizeApiErrorMessage } from '../ai-generation/gemini.client';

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

interface DiscoveredPortalItem {
  code?: string;
  title?: string;
  provider?: string;
  country?: string;
  level?: string;
  type?: string;
  deadline?: string;
  portalUrl?: string;
  benefitsSummary?: string;
  amountText?: string;
}

function computeConfidenceScore(item: DiscoveredPortalItem): {
  score: number;
  missingFields: string[];
} {
  const missingFields: string[] = [];
  if (!item.title) missingFields.push('title');
  if (!item.portalUrl) missingFields.push('applicationUrl');
  if (!item.deadline) missingFields.push('deadline');
  if (!item.benefitsSummary) missingFields.push('benefits');

  const score = Math.max(0.4, Number((1 - missingFields.length * 0.14).toFixed(2)));
  return { score, missingFields };
}

export async function runPortalIngestionJob(
  triggeredBy: IngestionTrigger
): Promise<IngestionRunSummaryDTO> {
  const startedAt = new Date();
  const jobId = `job_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;

  const sources = await SourceRegistry.find({ enabled: true });
  let sourcesScanned = 0;
  let newStagingItems = 0;
  let brokenLinksFlagged = 0;
  const errors: string[] = [];

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const useLiveGemini =
    Boolean(apiKey) && process.env.DISABLE_LIVE_GEMINI_WEB !== 'true';
  const geminiClient = useLiveGemini
    ? new LiveGeminiClient(apiKey!, process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite')
    : null;

  for (const src of sources) {
    sourcesScanned += 1;
    let sourceDiscovered = 0;
    let sourceFailed = false;

    const baseReachable = await checkUrlReachable(src.baseUrl);
    if (!baseReachable) {
      brokenLinksFlagged += 1;
      errors.push(`Source baseUrl unreachable (${src.sourceId}): ${src.baseUrl}`);
    }

    if (geminiClient) {
      try {
        const prompt = `List up to 2 currently active scholarships or programs from official portal "${src.name}" (${src.baseUrl}) in ${src.country}. Return ONLY valid JSON: {"items":[{"code":"SHORT-CODE","title":"...","provider":"${src.name}","country":"${src.country}","level":"UG","type":"SCHOLARSHIP","deadline":"YYYY-MM-DD or null","portalUrl":"${src.baseUrl}","benefitsSummary":"...","amountText":"..."}]}`;
        const raw = await geminiClient.generateBatch(
          prompt,
          'Return strictly valid JSON {"items": [...]} for real opportunities from the specified official portal.'
        );
        const parsed = JSON.parse(raw) as { items?: DiscoveredPortalItem[] };

        for (const item of parsed.items ?? []) {
          if (!item.title) continue;
          const code = (
            item.code ||
            `ING-${src.sourceId}-${item.title.replace(/[^a-zA-Z0-9]+/g, '-').slice(0, 18)}`
          )
            .toUpperCase()
            .slice(0, 60);

          const existsInProd = await Opportunity.findOne({ code });
          const existsInStaging = await RawOpportunityStaging.findOne({
            'extractedOpportunity.code': code
          });

          if (!existsInProd && !existsInStaging) {
            const { score, missingFields } = computeConfidenceScore(item);
            await RawOpportunityStaging.create({
              sourceName: src.name,
              sourceUrl: item.portalUrl || src.baseUrl,
              rawPayload: { jobId, sourceId: src.sourceId, item },
              extractedOpportunity: {
                code,
                source: src.name,
                status: score < 0.85 || !item.deadline ? 'VERIFICATION_REQUIRED' : 'ACTIVE',
                level: item.level || 'UG',
                type: item.type || 'SCHOLARSHIP',
                title: item.title,
                provider: item.provider || src.name,
                country: item.country || src.country,
                deadline: item.deadline || undefined,
                applicationUrl: item.portalUrl || src.baseUrl,
                benefits: {
                  summary: item.benefitsSummary || `Program from ${src.name}`,
                  amountText: item.amountText
                }
              },
              confidenceScore: score,
              missingFields,
              reviewStatus: 'PENDING'
            });
            newStagingItems += 1;
            sourceDiscovered += 1;
          }
        }
      } catch (err) {
        sourceFailed = true;
        const safe = sanitizeApiErrorMessage(
          err instanceof Error ? err.message : String(err),
          apiKey
        );
        errors.push(`Source ${src.sourceId} ingestion error: ${safe.slice(0, 120)}`);
      }
    }

    src.lastRunAt = new Date();
    src.lastStatus = sourceFailed ? 'PARTIAL' : baseReachable ? 'SUCCESS' : 'PARTIAL';
    src.itemsDiscoveredCount = (src.itemsDiscoveredCount || 0) + sourceDiscovered;
    await src.save();
  }

  const audit = await runDeadlineAndLinkHealthAudit();
  brokenLinksFlagged += audit.brokenLinksFlagged;
  errors.push(...audit.errors);

  const finishedAt = new Date();

  await RawScrapeJob.create({
    jobId,
    triggeredBy,
    startedAt,
    finishedAt,
    sourcesScanned,
    newStagingItems,
    expiredOpportunitiesClosed: audit.expiredOpportunitiesClosed,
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
    expiredOpportunitiesClosed: audit.expiredOpportunitiesClosed,
    brokenLinksFlagged,
    errors
  };
}
