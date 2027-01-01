import assert from 'assert';
import { NAVIGATION_ITEMS } from '../config/navigation';
import { parseApiEnvelope, ApiClientError, getApiBaseUrl } from '../api/unified-os.api';

async function runUnifiedOsTests(): Promise<void> {
  console.log('--- [GeniusPie Unified Education OS Frontend Tests] ---\n');
  let passedCount = 0;
  let failedCount = 0;

  function test(name: string, fn: () => void) {
    try {
      fn();
      console.log(`  [PASS] ${name}`);
      passedCount++;
    } catch (err) {
      console.error(`  [FAIL] ${name}`);
      console.error(`         ${err instanceof Error ? err.message : err}`);
      failedCount++;
    }
  }

  console.log('Group 1: Unified Education OS 16-Item Navigation Hierarchy:');

  test('NAVIGATION_ITEMS defines all 17 routes across 6 categories', () => {
    assert.strictEqual(NAVIGATION_ITEMS.length, 17);
    const ids = NAVIGATION_ITEMS.map((i) => i.id);
    const expectedIds = [
      'dashboard',
      'genius-test',
      'my-reports',
      'career-scholarships',
      'tracker',
      'ai-counselor',
      'learn-practice',
      'admissions',
      'admissions-tracker',
      'admissions-ai-counselor',
      'concierge',
      'counselling-ai',
      'counselling-expert',
      'counselling-career',
      'profile',
      'help-support',
      'admin-data-ops'
    ];
    for (const id of expectedIds) {
      assert(ids.includes(id as typeof ids[number]), `Missing nav route: ${id}`);
    }
    const aiNav = NAVIGATION_ITEMS.find((i) => i.id === 'ai-counselor');
    const admAiNav = NAVIGATION_ITEMS.find((i) => i.id === 'admissions-ai-counselor');
    assert.strictEqual(aiNav?.hasLiveIndicator, true);
    assert.strictEqual(admAiNav?.hasLiveIndicator, true);
  });

  console.log('\nGroup 2: Typed API Envelope Parsing:');

  test('parseApiEnvelope unwraps valid success response', () => {
    const data = parseApiEnvelope<{ eligibleCount: number }>(
      { success: true, data: { eligibleCount: 3 }, error: null },
      200
    );
    assert.strictEqual(data.eligibleCount, 3);
  });

  test('parseApiEnvelope throws ApiClientError with MISSING_MANDATORY_DOCUMENTS code on failure', () => {
    assert.throws(
      () =>
        parseApiEnvelope(
          {
            success: false,
            data: { missingDocuments: ['Income Certificate'] },
            error: {
              code: 'MISSING_MANDATORY_DOCUMENTS',
              message: 'Missing Income Certificate'
            }
          },
          400
        ),
      (err: unknown) =>
        err instanceof ApiClientError &&
        err.code === 'MISSING_MANDATORY_DOCUMENTS' &&
        err.status === 400
    );
  });

  test('getApiBaseUrl resolves to valid /api/v1 base URL', () => {
    const url = getApiBaseUrl();
    assert(url.endsWith('/api/v1'), `Expected /api/v1 suffix, got ${url}`);
  });

  console.log('\n----------------------------------------------');
  console.log(`Results: ${passedCount} passed, ${failedCount} failed`);
  if (failedCount > 0) {
    process.exit(1);
  }
}

runUnifiedOsTests().catch((err) => {
  console.error('Unhandled test error:', err);
  process.exit(1);
});
