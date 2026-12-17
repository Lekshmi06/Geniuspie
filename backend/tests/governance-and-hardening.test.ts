import dotenv from 'dotenv';
dotenv.config({ path: 'backend/.env' });
process.env.NODE_ENV = 'test';
process.env.DISABLE_LIVE_GEMINI_WEB = 'true';

import assert from 'assert';
import type { Server } from 'http';
import type { AddressInfo } from 'net';
import { connectDatabase, disconnectDatabase } from '../src/config/database';
import { createApp } from '../src/app';
import { Opportunity } from '../src/modules/knowledge-graph';
import { SourceRegistry, RawScrapeJob } from '../src/modules/governance';

async function runGovernanceAndHardeningTests(): Promise<void> {
  console.log('--- [GeniusPie Governance, Ingestion & Hardening Integration Tests] ---\n');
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
  const port = (server.address() as AddressInfo).port;
  const apiBase = `http://127.0.0.1:${port}/api/v1`;

  const expiredOppCode = 'TEST-EXPIRED-OPP-2020';
  let createdJobId: string | null = null;

  try {
    console.log('Group 1: SourceRegistry & Admin Governance Endpoints:');

    await test('GET /api/v1/admin/sources returns the 6 seeded official portals', async () => {
      const count = await SourceRegistry.countDocuments({});
      assert(count >= 6, `Expected at least 6 SourceRegistry portals, got ${count}`);

      const res = await fetch(`${apiBase}/admin/sources`, {
        headers: { 'x-user-role': 'admin', 'x-user-id': 'admin-qa' }
      });
      assert.strictEqual(res.status, 200);
      const body = (await res.json()) as {
        success: boolean;
        data: { sources: Array<{ sourceId: string; trustLevel: string }> };
      };
      assert.strictEqual(body.success, true);
      assert(body.data.sources.length >= 6);
    });

    await test('POST /api/v1/admin/ingestion/run auto-closes expired opportunities and persists RawScrapeJob', async () => {
      await Opportunity.findOneAndUpdate(
        { code: expiredOppCode },
        {
          $set: {
            schemaVersion: 1,
            code: expiredOppCode,
            source: 'QA Test',
            lastVerifiedAt: new Date(),
            status: 'ACTIVE',
            level: 'UG',
            type: 'SCHOLARSHIP',
            title: 'Expired QA Scholarship 2020',
            provider: 'QA Foundation',
            country: 'India',
            deadline: '2020-01-15',
            benefits: { summary: 'Test expired' }
          }
        },
        { upsert: true }
      );

      const res = await fetch(`${apiBase}/admin/ingestion/run`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-role': 'admin',
          'x-user-id': 'admin-qa'
        },
        body: JSON.stringify({})
      });
      assert.strictEqual(res.status, 200);
      const body = (await res.json()) as {
        success: boolean;
        data: {
          summary: {
            jobId: string;
            triggeredBy: string;
            sourcesScanned: number;
            expiredOpportunitiesClosed: number;
          };
        };
      };
      assert.strictEqual(body.success, true);
      createdJobId = body.data.summary.jobId;
      assert.strictEqual(body.data.summary.triggeredBy, 'MANUAL_ADMIN');
      assert(body.data.summary.sourcesScanned >= 6);
      assert(body.data.summary.expiredOpportunitiesClosed >= 1);

      const closedOpp = await Opportunity.findOne({ code: expiredOppCode });
      assert(closedOpp, 'Expired opportunity should still exist');
      assert.strictEqual(closedOpp.status, 'CLOSED');

      const jobDoc = await RawScrapeJob.findOne({ jobId: createdJobId });
      assert(jobDoc, 'RawScrapeJob audit record should be persisted');
    });

    console.log('\nGroup 2: Production Hardening & Health Endpoint:');

    await test('GET /api/v1/health returns dbState, aiConfigured, uptimeSeconds, and helmet security headers', async () => {
      const res = await fetch(`${apiBase}/health`);
      assert.strictEqual(res.status, 200);
      assert(
        res.headers.get('x-content-type-options') === 'nosniff',
        'Helmet x-content-type-options header should be present'
      );
      const body = (await res.json()) as {
        status: string;
        dbState: string;
        aiConfigured: boolean;
        uptimeSeconds: number;
      };
      assert.strictEqual(body.status, 'ok');
      assert.strictEqual(body.dbState, 'connected');
      assert.strictEqual(typeof body.aiConfigured, 'boolean');
      assert.strictEqual(typeof body.uptimeSeconds, 'number');
    });
  } finally {
    await Opportunity.deleteMany({ code: expiredOppCode });
    if (createdJobId) {
      await RawScrapeJob.deleteMany({ jobId: createdJobId });
    }
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await disconnectDatabase();
  }

  console.log('\n----------------------------------------------');
  console.log(`Results: ${passedCount} passed, ${failedCount} failed`);
  if (failedCount > 0) {
    process.exit(1);
  }
}

runGovernanceAndHardeningTests().catch((err) => {
  console.error('Unhandled test error:', err);
  process.exit(1);
});
