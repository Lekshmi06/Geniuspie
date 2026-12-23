import type { ConnectorRunStat } from '@geniuspie/shared';
import {
  createEmptyStat,
  NormalizedStagedCandidate,
  stageCandidateIfUnique,
  StagedPersistenceAdapter
} from './connector.types';

export interface ScholarshipApiRecord {
  id?: string | number;
  title?: string;
  provider?: string;
  country?: string;
  degree_level?: string;
  amount?: string;
  deadline?: string;
  url?: string;
  official_url?: string;
  description?: string;
  vacancies?: string | number;
  exam_required?: boolean;
  exam_name?: string;
  required_documents?: string[];
}

export type FetchLike = (
  input: string,
  init?: RequestInit
) => Promise<{ ok: boolean; status: number; json(): Promise<unknown>; text(): Promise<string> }>;

export async function runScholarshipApiConnector(
  jobId: string,
  opts?: {
    apiKey?: string;
    fetchFn?: FetchLike;
    persistence?: StagedPersistenceAdapter;
  }
): Promise<ConnectorRunStat> {
  const stat = createEmptyStat('ScholarshipAPI.com');
  const apiKey = (opts?.apiKey ?? process.env.SCHOLARSHIP_API_KEY)?.trim();

  if (!apiKey) {
    return stat; // Skip gracefully when SCHOLARSHIP_API_KEY is not configured
  }

  const fetchFn = opts?.fetchFn ?? (fetch as unknown as FetchLike);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetchFn('https://scholarshipapi.com/api/v1/scholarships?limit=20', {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: 'application/json'
      },
      signal: controller.signal
    });

    if (!res.ok) {
      stat.errors.push(`ScholarshipAPI returned HTTP ${res.status}`);
      return stat;
    }

    const payload = (await res.json()) as {
      data?: ScholarshipApiRecord[];
      scholarships?: ScholarshipApiRecord[];
    };
    const rows = Array.isArray(payload.data)
      ? payload.data
      : Array.isArray(payload.scholarships)
        ? payload.scholarships
        : [];

    stat.fetchedCount = rows.length;

    for (const row of rows) {
      if (!row.title) continue;
      const officialUrl = row.official_url || row.url || '';
      const code = `SCHAPI-${String(row.id || row.title.replace(/[^a-zA-Z0-9]+/g, '-').slice(0, 20))}`.toUpperCase();
      const level =
        row.degree_level === 'PG' || row.degree_level === 'PHD' || row.degree_level === 'SCHOOL'
          ? row.degree_level
          : 'UG';

      const candidate: NormalizedStagedCandidate = {
        kind: 'SCHOLARSHIP',
        code,
        title: row.title,
        provider: row.provider || 'ScholarshipAPI Verified Provider',
        providerDetails: {
          name: row.provider || 'ScholarshipAPI Verified Provider',
          type: 'OTHER',
          website: officialUrl
        },
        country: row.country || 'Global',
        level,
        officialUrl,
        sourcePortalName: 'ScholarshipAPI.com',
        deadline: row.deadline || undefined,
        vacancies: row.vacancies ?? null,
        examRequired: row.exam_required,
        examDetails: row.exam_name ? { examName: row.exam_name } : undefined,
        requiredDocuments: row.required_documents,
        timeline: row.deadline ? { deadline: row.deadline } : undefined,
        benefits: {
          summary: row.description || `${row.title} scholarship opportunity`,
          amountText: row.amount || undefined
        },
        rawPayload: { row }
      };

      const outcome = await stageCandidateIfUnique(candidate, jobId, opts?.persistence);
      if (outcome === 'STAGED') stat.stagedCount += 1;
      if (outcome === 'DUPLICATE') stat.duplicatesSkipped += 1;
    }
  } catch (err) {
    stat.errors.push(
      `ScholarshipAPI connector error: ${err instanceof Error ? err.message : String(err)}`
    );
  } finally {
    clearTimeout(timeout);
    stat.lastRunAt = new Date().toISOString();
  }

  return stat;
}
