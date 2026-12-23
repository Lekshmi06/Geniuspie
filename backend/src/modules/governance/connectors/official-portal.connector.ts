import type { ConnectorRunStat } from '@geniuspie/shared';
import { LiveGeminiClient, sanitizeApiErrorMessage } from '../../ai-generation/gemini.client';
import { SourceRegistry } from '../source-registry.model';
import {
  createEmptyStat,
  NormalizedStagedCandidate,
  stageCandidateIfUnique,
  StagedPersistenceAdapter
} from './connector.types';
import type { FetchLike } from './scholarship-api.connector';

export interface PortalExtractedItem {
  code?: string;
  title?: string;
  provider?: string;
  providerDetails?: {
    name: string;
    type?: 'GOVERNMENT' | 'UNIVERSITY' | 'FOUNDATION' | 'CORPORATE' | 'OTHER';
    description?: string;
    website?: string;
  };
  country?: string;
  level?: 'SCHOOL' | 'UG' | 'PG' | 'PHD' | 'FELLOWSHIP';
  type?: 'SCHOLARSHIP' | 'ADMISSION';
  vacancies?: string | number | null;
  examRequired?: boolean;
  examDetails?: {
    examName?: string;
    pattern?: string;
    syllabusSummary?: string;
    examDate?: string;
  };
  selectionProcess?: string[];
  eligibility?: {
    nationality?: string;
    ageLimit?: string;
    minAcademicScore?: string;
    incomeLimit?: string;
    degreeLevels?: string[];
    fieldsOfStudy?: string[];
    languageRequirements?: string;
  };
  requiredDocuments?: string[];
  timeline?: {
    openDate?: string;
    deadline?: string;
    examDate?: string;
    resultDate?: string;
  };
  deadline?: string | null;
  portalUrl?: string;
  benefitsSummary?: string;
  amountText?: string;
}

const PORTAL_LISTING_SUBPATHS: Record<string, string> = {
  'SRC-IN-NSP': 'https://scholarships.gov.in/All-Scholarships',
  'SRC-IN-KL-DCE': 'https://dcescholarship.kerala.gov.in/dce/he_ma/dce_main_index.php',
  'SRC-DE-DAAD':
    'https://www.daad.de/en/studying-in-germany/scholarships/daad-funding-programmes/'
};

function stripJsonFences(raw: string): string {
  return raw
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
}

export function stripHtmlToSnippet(html: string, maxLen = 4000): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

async function fetchWithRetry(
  url: string,
  fetchFn: FetchLike,
  retries = 2
): Promise<{ ok: boolean; status: number; htmlSnippet: string }> {
  let lastError: unknown;
  for (let attempt = 0; attempt < retries; attempt++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const res = await fetchFn(url, {
        method: 'GET',
        headers: { 'User-Agent': 'GeniusPie-Ingestion-Bot/1.0' },
        signal: controller.signal
      });
      const text = await res.text().catch(() => '');
      return {
        ok: res.ok,
        status: res.status,
        htmlSnippet: stripHtmlToSnippet(text)
      };
    } catch (err) {
      lastError = err;
      if (attempt < retries - 1) {
        await new Promise((r) => setTimeout(r, 250 * (attempt + 1)));
      }
    } finally {
      clearTimeout(timeout);
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Portal fetch failed');
}

export async function runOfficialPortalConnector(
  jobId: string,
  opts?: {
    sourceId?: string;
    fetchFn?: FetchLike;
    persistence?: StagedPersistenceAdapter;
    extractWithAi?: (prompt: string, systemPrompt: string) => Promise<string>;
  }
): Promise<{ stat: ConnectorRunStat; brokenLinksFlagged: number; sourcesScanned: number }> {
  const stat = createEmptyStat('Official SourceRegistry Portals');
  let brokenLinksFlagged = 0;
  let sourcesScanned = 0;

  const query = opts?.sourceId
    ? { sourceId: opts.sourceId, enabled: true }
    : { enabled: true };
  const sources = await SourceRegistry.find(query);
  const fetchFn = opts?.fetchFn ?? (fetch as unknown as FetchLike);

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const useLiveGemini =
    Boolean(opts?.extractWithAi) ||
    (Boolean(apiKey) && process.env.DISABLE_LIVE_GEMINI_WEB !== 'true');

  const geminiClient =
    !opts?.extractWithAi && useLiveGemini && apiKey
      ? new LiveGeminiClient(apiKey, process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite')
      : null;

  for (const src of sources) {
    sourcesScanned += 1;
    let sourceStaged = 0;
    let sourceFailed = false;
    let htmlSnippet = '';
    let needsSearchFallback = false;
    const targetUrl = PORTAL_LISTING_SUBPATHS[src.sourceId] || src.baseUrl;

    try {
      const fetched = await fetchWithRetry(targetUrl, fetchFn, 2);
      if (!fetched.ok) {
        brokenLinksFlagged += 1;
        needsSearchFallback = true;
        stat.errors.push(`Source ${src.sourceId} returned HTTP ${fetched.status}`);
      }
      htmlSnippet = fetched.htmlSnippet;
      if (htmlSnippet.length < 300) {
        needsSearchFallback = true;
      }
    } catch (err) {
      brokenLinksFlagged += 1;
      sourceFailed = true;
      needsSearchFallback = true;
      stat.errors.push(
        `Source ${src.sourceId} unreachable (${targetUrl}): ${err instanceof Error ? err.message : String(err)}`
      );
    }

    if (useLiveGemini && (opts?.extractWithAi || geminiClient)) {
      try {
        const prompt = `Extract up to 3 currently active scholarships or admissions programs from official portal "${src.name}" (${targetUrl}) in ${src.country}.
${
  !needsSearchFallback && htmlSnippet
    ? `Portal text snippet:\n${htmlSnippet.slice(0, 2000)}\n`
    : `Note: Direct HTML fetch returned minimal/JS-rendered content; use Google Search to inspect current listings on ${targetUrl} and ${src.baseUrl}.\n`
}
CRITICAL: Never fabricate deadlines, stipends, or vacancy counts; set them to null if not confirmed.
Return ONLY valid JSON: {"items":[{"code":"SHORT-CODE","title":"...","provider":"${src.name}","providerDetails":{"name":"${src.name}","type":"GOVERNMENT","description":"...","website":"${targetUrl}"},"country":"${src.country}","level":"UG","type":"SCHOLARSHIP","vacancies":null,"examRequired":false,"examDetails":{"examName":"...","pattern":"...","syllabusSummary":"...","examDate":"..."},"selectionProcess":["Online Application","Document Verification","Final Selection"],"eligibility":{"nationality":"...","minAcademicScore":"...","incomeLimit":"..."},"requiredDocuments":["Academic Transcripts"],"timeline":{"openDate":null,"deadline":null,"examDate":null,"resultDate":null},"deadline":null,"portalUrl":"${targetUrl}","benefitsSummary":"...","amountText":null}]}`;

        const systemInstruction =
          'Return strictly valid JSON {"items": [...]} without markdown or fabricated dates/amounts.';

        let parsed: { items?: PortalExtractedItem[] } = {};
        if (opts?.extractWithAi) {
          const raw = await opts.extractWithAi(prompt, systemInstruction);
          parsed = JSON.parse(stripJsonFences(raw)) as { items?: PortalExtractedItem[] };
        } else if (needsSearchFallback) {
          try {
            const grounded = await geminiClient!.generateGroundedWebJson<{
              items?: PortalExtractedItem[];
            }>(prompt, systemInstruction);
            parsed = grounded.data ?? {};
          } catch {
            const raw = await geminiClient!.generateBatch(prompt, systemInstruction);
            parsed = JSON.parse(stripJsonFences(raw)) as { items?: PortalExtractedItem[] };
          }
        } else {
          const raw = await geminiClient!.generateBatch(prompt, systemInstruction);
          parsed = JSON.parse(stripJsonFences(raw)) as { items?: PortalExtractedItem[] };
        }

        const items = parsed.items ?? [];
        stat.fetchedCount += items.length;

        for (const item of items) {
          if (!item.title) continue;
          const code = (
            item.code ||
            `ING-${src.sourceId}-${item.title.replace(/[^a-zA-Z0-9]+/g, '-').slice(0, 18)}`
          )
            .toUpperCase()
            .slice(0, 60);

          const candidate: NormalizedStagedCandidate = {
            kind: item.type === 'ADMISSION' ? 'ADMISSION' : 'SCHOLARSHIP',
            code,
            title: item.title,
            provider: item.provider || src.name,
            providerDetails: item.providerDetails || { name: item.provider || src.name },
            country: item.country || src.country,
            level: item.level || 'UG',
            officialUrl: item.portalUrl || src.baseUrl,
            sourcePortalName: src.name,
            deadline: item.deadline || item.timeline?.deadline || undefined,
            vacancies: item.vacancies ?? null,
            examRequired: item.examRequired,
            examDetails: item.examDetails,
            selectionProcess: item.selectionProcess,
            eligibility: item.eligibility,
            requiredDocuments: item.requiredDocuments,
            timeline: item.timeline,
            benefits: {
              summary: item.benefitsSummary || `Official opportunity from ${src.name}`,
              amountText: item.amountText || undefined
            },
            rawPayload: { sourceId: src.sourceId, item }
          };

          const outcome = await stageCandidateIfUnique(candidate, jobId, opts?.persistence);
          if (outcome === 'STAGED') {
            stat.stagedCount += 1;
            sourceStaged += 1;
          } else if (outcome === 'DUPLICATE') {
            stat.duplicatesSkipped += 1;
          }
        }
      } catch (err) {
        sourceFailed = true;
        const safe = sanitizeApiErrorMessage(
          err instanceof Error ? err.message : String(err),
          apiKey
        );
        stat.errors.push(`Source ${src.sourceId} extraction error: ${safe.slice(0, 140)}`);
      }
    }

    src.lastRunAt = new Date();
    src.lastStatus = sourceFailed ? 'PARTIAL' : 'SUCCESS';
    src.itemsDiscoveredCount = (src.itemsDiscoveredCount || 0) + sourceStaged;
    await src.save();
  }

  stat.lastRunAt = new Date().toISOString();
  return { stat, brokenLinksFlagged, sourcesScanned };
}
