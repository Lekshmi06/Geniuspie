import type { ConnectorRunStat } from '@geniuspie/shared';
import {
  createEmptyStat,
  NormalizedStagedCandidate,
  stageCandidateIfUnique,
  StagedPersistenceAdapter
} from './connector.types';
import type { FetchLike } from './scholarship-api.connector';

interface UniversityApiRecord {
  name?: string;
  country?: string;
  web_pages?: string[];
  domains?: string[];
  'state-province'?: string | null;
}

const TARGET_COUNTRIES = ['India', 'Germany', 'Japan', 'Canada', 'United Kingdom'];

export async function runUniversityApiConnector(
  jobId: string,
  opts?: {
    apiNinjasKey?: string;
    fetchFn?: FetchLike;
    persistence?: StagedPersistenceAdapter;
  }
): Promise<ConnectorRunStat> {
  const stat = createEmptyStat('University Admissions Connector');
  const apiNinjasKey = (opts?.apiNinjasKey ?? process.env.API_NINJAS_KEY)?.trim();
  const fetchFn = opts?.fetchFn ?? (fetch as unknown as FetchLike);

  for (const country of TARGET_COUNTRIES) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);

    try {
      let res: Awaited<ReturnType<FetchLike>>;
      if (apiNinjasKey) {
        const url = `https://api.api-ninjas.com/v1/university?country=${encodeURIComponent(country)}`;
        res = await fetchFn(url, {
          headers: { 'X-Api-Key': apiNinjasKey, Accept: 'application/json' },
          signal: controller.signal
        });
      } else {
        const httpsUrl = `https://universities.hipolabs.com/search?country=${encodeURIComponent(country)}`;
        try {
          res = await fetchFn(httpsUrl, {
            headers: { Accept: 'application/json' },
            signal: controller.signal
          });
        } catch {
          const httpFallback = `http://universities.hipolabs.com/search?country=${encodeURIComponent(country)}`;
          res = await fetchFn(httpFallback, {
            headers: { Accept: 'application/json' },
            signal: controller.signal
          });
        }
      }

      if (!res.ok) {
        stat.errors.push(`University feed (${country}) returned HTTP ${res.status}`);
        continue;
      }

      const rawList = (await res.json()) as UniversityApiRecord[];
      const sliced = Array.isArray(rawList) ? rawList.slice(0, 5) : [];
      stat.fetchedCount += sliced.length;

      for (const uni of sliced) {
        if (!uni.name) continue;
        const firstWeb = Array.isArray(uni.web_pages) ? uni.web_pages[0] : undefined;
        const domainFallback =
          Array.isArray(uni.domains) && uni.domains[0]
            ? `https://${uni.domains[0]}`
            : undefined;
        const officialUrl =
          firstWeb && firstWeb.startsWith('https://') ? firstWeb : domainFallback || '';

        const slug = uni.name.replace(/[^a-zA-Z0-9]+/g, '-').slice(0, 22).toUpperCase();
        const candidate: NormalizedStagedCandidate = {
          kind: 'ADMISSION',
          code: `ADM-${country.slice(0, 2).toUpperCase()}-${slug}`,
          title: `${uni.name} — Undergraduate & Postgraduate Admissions`,
          provider: uni.name,
          providerDetails: {
            name: uni.name,
            type: 'UNIVERSITY',
            website: officialUrl
          },
          country,
          state: uni['state-province'] || undefined,
          level: 'UG',
          officialUrl,
          sourcePortalName: apiNinjasKey ? 'API-Ninjas University Feed' : 'Open University Directory',
          benefits: {
            summary: `Official university admissions portal for ${uni.name} (${country}).`
          },
          universityProgramMeta: {
            universityName: uni.name,
            programName: 'Undergraduate & Postgraduate Degree Programs',
            degreeLevel: 'UG',
            nriQuotaAvailable: false,
            intakeMonths: ['September']
          },
          rawPayload: { uni }
        };

        const outcome = await stageCandidateIfUnique(candidate, jobId, opts?.persistence);
        if (outcome === 'STAGED') stat.stagedCount += 1;
        if (outcome === 'DUPLICATE') stat.duplicatesSkipped += 1;
      }
    } catch (err) {
      stat.errors.push(
        `University connector (${country}) error: ${err instanceof Error ? err.message : String(err)}`
      );
    } finally {
      clearTimeout(timeout);
    }
  }

  stat.lastRunAt = new Date().toISOString();
  return stat;
}
