import assert from 'assert';
import {
  isValidHttpsUrl,
  normalizeOfficialUrl,
  normalizeTitleProviderKey,
  stageCandidateIfUnique,
  StagedPersistenceAdapter
} from '../src/modules/governance/connectors/connector.types';
import { runScholarshipApiConnector } from '../src/modules/governance/connectors/scholarship-api.connector';
import { runUniversityApiConnector } from '../src/modules/governance/connectors/university-api.connector';
import { stripHtmlToSnippet } from '../src/modules/governance/connectors/official-portal.connector';
import { isIsoDateInPast } from '../src/modules/governance/freshness.service';

function createInMemoryPersistence(): {
  adapter: StagedPersistenceAdapter;
  records: Array<Record<string, unknown>>;
} {
  const records: Array<Record<string, unknown>> = [];
  const urls = new Set<string>();
  const titleProviders = new Set<string>();
  const codes = new Set<string>();

  return {
    records,
    adapter: {
      async existsByUrlOrTitleProvider(normalizedUrl, normalizedTitleProvider, code) {
        return (
          urls.has(normalizedUrl) ||
          titleProviders.has(normalizedTitleProvider) ||
          codes.has(code)
        );
      },
      async createStagingRecord(doc) {
        records.push(doc);
        const ext = (doc.extractedOpportunity || {}) as Record<string, unknown>;
        if (typeof ext.officialUrl === 'string') urls.add(ext.officialUrl);
        if (typeof ext.code === 'string') codes.add(ext.code);
        if (typeof ext.title === 'string' && typeof ext.provider === 'string') {
          titleProviders.add(normalizeTitleProviderKey(ext.title, ext.provider));
        }
      }
    }
  };
}

async function runLiveIngestionUnitTests(): Promise<void> {
  console.log('--- [GeniusPie Multi-Source Live Ingestion Unit Tests (Zero DB Writes)] ---\n');
  let passedCount = 0;
  let failedCount = 0;

  async function test(name: string, fn: () => void | Promise<void>) {
    try {
      await fn();
      console.log(`  [PASS] ${name}`);
      passedCount++;
    } catch (err) {
      console.error(`  [FAIL] ${name}`);
      console.error(`         ${err instanceof Error ? err.message : err}`);
      failedCount++;
    }
  }

  await test('1. Rejects missing or non-HTTPS officialUrl values', async () => {
    const mem = createInMemoryPersistence();
    assert.strictEqual(isValidHttpsUrl('http://insecure.example.com'), false);
    assert.strictEqual(isValidHttpsUrl('not-a-url'), false);
    assert.strictEqual(isValidHttpsUrl('https://scholarships.gov.in/portal/'), true);

    const outcome = await stageCandidateIfUnique(
      {
        kind: 'SCHOLARSHIP',
        code: 'INSECURE-1',
        title: 'Insecure Scholarship',
        provider: 'Test Org',
        country: 'India',
        level: 'UG',
        officialUrl: 'http://insecure.example.com/apply',
        sourcePortalName: 'Test',
        rawPayload: {}
      },
      'job-test-1',
      mem.adapter
    );
    assert.strictEqual(outcome, 'INVALID_URL');
    assert.strictEqual(mem.records.length, 0);
  });

  await test('2. Deduplicates strictly by normalized officialUrl and (title + provider)', async () => {
    const mem = createInMemoryPersistence();
    const baseCandidate = {
      kind: 'SCHOLARSHIP' as const,
      code: 'DAAD-1',
      title: 'DAAD Research Grant',
      provider: 'DAAD Germany',
      country: 'Germany',
      level: 'PG' as const,
      officialUrl: 'https://www.daad.de/en/study-and-research/',
      sourcePortalName: 'DAAD Portal',
      rawPayload: {}
    };

    const first = await stageCandidateIfUnique(baseCandidate, 'job-1', mem.adapter);
    assert.strictEqual(first, 'STAGED');

    // Same URL without trailing slash + different code -> DUPLICATE
    const dupByUrl = await stageCandidateIfUnique(
      {
        ...baseCandidate,
        code: 'DAAD-2',
        title: 'DAAD Grant Renamed',
        officialUrl: 'https://www.daad.de/en/study-and-research'
      },
      'job-1',
      mem.adapter
    );
    assert.strictEqual(dupByUrl, 'DUPLICATE');

    // Same title+provider with different URL -> DUPLICATE
    const dupByTitle = await stageCandidateIfUnique(
      {
        ...baseCandidate,
        code: 'DAAD-3',
        officialUrl: 'https://www.daad.de/en/other-path'
      },
      'job-1',
      mem.adapter
    );
    assert.strictEqual(dupByTitle, 'DUPLICATE');
    assert.strictEqual(mem.records.length, 1);

    // Never fabricates deadline when omitted
    const stagedExt = mem.records[0]!.extractedOpportunity as Record<string, unknown>;
    assert.strictEqual(stagedExt.deadline, undefined);
    assert.strictEqual(stagedExt.status, 'VERIFICATION_REQUIRED');
  });

  await test('3. ScholarshipAPI connector skips gracefully without key & stages mocked records with key', async () => {
    const mem = createInMemoryPersistence();
    const skipped = await runScholarshipApiConnector('job-2', {
      apiKey: '',
      persistence: mem.adapter
    });
    assert.strictEqual(skipped.fetchedCount, 0);
    assert.strictEqual(skipped.errors.length, 0);

    const mockFetch = async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        data: [
          {
            id: 42,
            title: 'Global STEM Merit Fellowship',
            provider: 'STEM Foundation',
            country: 'Germany',
            degree_level: 'PG',
            amount: 'EUR 1,200/month',
            deadline: '2027-03-15',
            official_url: 'https://stemfoundation.example.org/fellowship',
            exam_required: true,
            exam_name: 'GRE'
          }
        ]
      }),
      text: async () => ''
    });

    const stat = await runScholarshipApiConnector('job-2', {
      apiKey: 'mock-key',
      fetchFn: mockFetch,
      persistence: mem.adapter
    });
    assert.strictEqual(stat.fetchedCount, 1);
    assert.strictEqual(stat.stagedCount, 1);
    assert.strictEqual(mem.records.length, 1);
  });

  await test('4. UniversityAPI connector stages mocked HTTPS institutions and skips duplicates', async () => {
    const mem = createInMemoryPersistence();
    const mockFetch = async () => ({
      ok: true,
      status: 200,
      json: async () => [
        {
          name: 'Technical University of Munich',
          country: 'Germany',
          web_pages: ['https://www.tum.de/en/'],
          domains: ['tum.de']
        }
      ],
      text: async () => ''
    });

    const stat = await runUniversityApiConnector('job-3', {
      apiNinjasKey: 'mock-ninjas-key',
      fetchFn: mockFetch,
      persistence: mem.adapter
    });
    assert.ok(stat.fetchedCount >= 1);
    assert.strictEqual(stat.stagedCount, 1);
    assert.ok(stat.duplicatesSkipped >= 1);
  });

  await test('5. HTML snippet extractor & expiry date checker work accurately', async () => {
    const snippet = stripHtmlToSnippet(
      '<html><head><script>bad()</script><style>body{}</style></head><body><h1>MEXT 2027</h1><p>Apply online.</p></body></html>'
    );
    assert.strictEqual(snippet, 'MEXT 2027 Apply online.');

    const refDate = new Date('2026-12-21T00:00:00Z');
    assert.strictEqual(isIsoDateInPast('2026-12-20', refDate), true);
    assert.strictEqual(isIsoDateInPast('2027-01-15', refDate), false);
    assert.strictEqual(isIsoDateInPast(undefined, refDate), false);
    assert.strictEqual(
      normalizeOfficialUrl('HTTPS://Example.ORG/path/'),
      'https://example.org/path'
    );
  });

  console.log(`\nSummary: ${passedCount} passed, ${failedCount} failed.`);
  if (failedCount > 0) {
    process.exit(1);
  }
}

runLiveIngestionUnitTests().catch((err) => {
  console.error('Unit test runner failed:', err);
  process.exit(1);
});
