import dotenv from 'dotenv';
dotenv.config({ path: 'backend/.env' });
process.env.NODE_ENV = 'test';
process.env.DISABLE_LIVE_GEMINI_WEB = 'true';

import assert from 'assert';
import type { Server } from 'http';
import type { AddressInfo } from 'net';
import { connectDatabase, disconnectDatabase } from '../src/config/database';
import { createApp } from '../src/app';
import { signJwt } from '../src/modules/auth';
import { ConciergeCase } from '../src/modules/concierge';

async function runConciergeTests(): Promise<void> {
  console.log('--- [GeniusPie Post-Selection Concierge Integration Tests] ---\n');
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

  await connectDatabase();
  const app = createApp();
  const server: Server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });

  const addr = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${addr.port}/api/v1`;

  const testUserId = `concierge-test-user-${Date.now()}`;
  const token = signJwt({
    sub: testUserId,
    email: `${testUserId}@geniuspie.test`,
    role: 'USER'
  });

  let germanyCaseId = '';
  const sharedTrackerId = `tracker-${Date.now()}`;

  try {
    await test('1. GET /api/v1/concierge/cases rejects unauthenticated requests with 401', async () => {
      const res = await fetch(`${baseUrl}/concierge/cases`);
      assert.strictEqual(res.status, 401);
    });

    await test('2. Creates country-specific checklists for Germany, UK, Japan, and Canada', async () => {
      const countries = [
        { country: 'Germany', expectedKeyword: 'Blocked Account', trackerItemId: sharedTrackerId },
        { country: 'UK', expectedKeyword: 'CAS' },
        { country: 'Japan', expectedKeyword: 'Certificate of Eligibility' },
        { country: 'Canada', expectedKeyword: 'Provincial Attestation Letter' }
      ];

      for (const cfg of countries) {
        const res = await fetch(`${baseUrl}/concierge/cases`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            trackerItemId: cfg.trackerItemId,
            institutionName: `University in ${cfg.country}`,
            programTitle: `M.Sc. Engineering (${cfg.country})`,
            country: cfg.country,
            intake: 'Fall 2026'
          })
        });
        assert.strictEqual(res.status, 201);
        const body = await res.json();
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.case.currentStage, 'OFFER_ACCEPTED');
        const hasExpected = body.data.case.checklist.some((item: { title: string }) =>
          item.title.includes(cfg.expectedKeyword)
        );
        assert.ok(hasExpected, `${cfg.country} checklist should include "${cfg.expectedKeyword}"`);

        if (cfg.country === 'Germany') {
          germanyCaseId = body.data.case.caseId;
        }
      }
    });

    await test('3. Prevents duplicate concierge cases for the same trackerItemId (409)', async () => {
      const res = await fetch(`${baseUrl}/concierge/cases`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          trackerItemId: sharedTrackerId,
          institutionName: 'Duplicate University',
          programTitle: 'Duplicate Program',
          country: 'Germany'
        })
      });
      assert.strictEqual(res.status, 409);
      const body = await res.json();
      assert.strictEqual(body.error.code, 'DUPLICATE_TRACKER_CASE');
    });

    await test('4. Toggles checklist item completion and persists in MongoDB', async () => {
      const res = await fetch(
        `${baseUrl}/concierge/cases/${germanyCaseId}/checklist/de-blocked-account/toggle`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      assert.strictEqual(res.status, 200);
      const body = await res.json();
      const item = body.data.case.checklist.find(
        (i: { itemId: string }) => i.itemId === 'de-blocked-account'
      );
      assert.strictEqual(item.completed, true);
    });

    await test('5. Updates currentStage cleanly along the post-selection workflow', async () => {
      const res = await fetch(`${baseUrl}/concierge/cases/${germanyCaseId}/stage`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ stage: 'VISA_APPLICATION' })
      });
      assert.strictEqual(res.status, 200);
      const body = await res.json();
      assert.strictEqual(body.data.case.currentStage, 'VISA_APPLICATION');
    });

    await test('6. Lists all 4 created concierge cases for the authenticated user', async () => {
      const res = await fetch(`${baseUrl}/concierge/cases`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      assert.strictEqual(res.status, 200);
      const body = await res.json();
      assert.strictEqual(body.data.count, 4);
    });
  } finally {
    await ConciergeCase.deleteMany({ userId: testUserId }).catch(() => {});
    server.close();
    await disconnectDatabase();
  }

  console.log(`\nSummary: ${passedCount} passed, ${failedCount} failed.`);
  if (failedCount > 0) {
    process.exit(1);
  }
}

runConciergeTests().catch((err) => {
  console.error('Concierge test runner failed:', err);
  process.exit(1);
});
