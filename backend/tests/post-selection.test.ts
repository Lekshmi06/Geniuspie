import dotenv from 'dotenv';
dotenv.config({ path: 'backend/.env' });
process.env.DISABLE_LIVE_GEMINI_WEB = 'true';

import assert from 'assert';
import type { Server } from 'http';
import type { AddressInfo } from 'net';
import { connectDatabase, disconnectDatabase } from '../src/config/database';
import { createApp } from '../src/app';
import { AuthAccount } from '../src/modules/auth';
import { StudentPostSelectionPlanModel } from '../src/modules/post-selection';

async function runPostSelectionTests(): Promise<void> {
  console.log('--- [GeniusPie Post-Selection Hub Integration Tests] ---\n');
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

  const ts = Date.now();
  const emailA = `post-sel-a-${ts}@geniuspie.test`;
  const emailB = `post-sel-b-${ts}@geniuspie.test`;
  const mobileA = `+9193${String(ts).slice(-8)}`;
  const mobileB = `+9194${String(ts).slice(-8)}`;
  const password = 'Password@2026!';
  let tokenA = '';
  let tokenB = '';
  let userIdA = '';
  let userIdB = '';
  let planIdA = '';

  try {
    for (const [label, email, mobile] of [
      ['A', emailA, mobileA],
      ['B', emailB, mobileB]
    ] as const) {
      const regRes = await fetch(`${baseUrl}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: `PostSelection User ${label}`,
          email,
          mobileNumber: mobile,
          password,
          acceptedTerms: true
        })
      });
      assert.strictEqual(regRes.status, 201);
      const regBody = (await regRes.json()) as {
        data: { token: string; user: { id: string } };
      };
      if (label === 'A') {
        tokenA = regBody.data.token;
        userIdA = regBody.data.user.id;
      } else {
        tokenB = regBody.data.token;
        userIdB = regBody.data.user.id;
      }
    }

    await test('1. GET /post-selection/countries & /templates/:country return 4 seeded countries', async () => {
      const cRes = await fetch(`${baseUrl}/post-selection/countries`);
      assert.strictEqual(cRes.status, 200);
      const cBody = (await cRes.json()) as {
        data: { countries: Array<{ country: string }> };
      };
      const keys = new Set(cBody.data.countries.map((c) => c.country));
      for (const expected of ['germany', 'uk', 'usa', 'canada']) {
        assert.ok(keys.has(expected), `Missing seeded country "${expected}"`);
      }

      const tplRes = await fetch(`${baseUrl}/post-selection/templates/germany`);
      assert.strictEqual(tplRes.status, 200);
      const tplBody = (await tplRes.json()) as {
        data: { template: { stages: unknown[] } };
      };
      assert.strictEqual(tplBody.data.template.stages.length, 4);

      const missingRes = await fetch(`${baseUrl}/post-selection/templates/mars`);
      assert.strictEqual(missingRes.status, 404);
      const missingBody = (await missingRes.json()) as { error: { code: string } };
      assert.strictEqual(missingBody.error.code, 'TEMPLATE_NOT_FOUND');
    });

    await test('2. Unauthenticated access to /post-selection/plans returns 401', async () => {
      const res = await fetch(`${baseUrl}/post-selection/plans`);
      assert.strictEqual(res.status, 401);
    });

    await test('3. .strict() rejects unknown fields on POST /plans with 400 VALIDATION_ERROR details', async () => {
      const res = await fetch(`${baseUrl}/post-selection/plans`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenA}`
        },
        body: JSON.stringify({
          country: 'germany',
          intake: 'Winter (Oct)',
          unexpectedField: 'bad'
        })
      });
      assert.strictEqual(res.status, 400);
      const body = (await res.json()) as {
        error: { code: string; details?: Array<{ field: string }> };
      };
      assert.strictEqual(body.error.code, 'VALIDATION_ERROR');
      assert.ok(Array.isArray(body.error.details) && body.error.details.length > 0);
    });

    await test('4. POST /plans creates (201) and reuses existing plan (200) for same user/country/intake', async () => {
      const res1 = await fetch(`${baseUrl}/post-selection/plans`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenA}`
        },
        body: JSON.stringify({
          country: 'germany',
          intake: 'Winter (Oct)',
          universityName: 'TU Munich'
        })
      });
      assert.strictEqual(res1.status, 201);
      const body1 = (await res1.json()) as {
        data: { plan: { planId: string; progress: { totalCount: number } }; created: boolean };
      };
      assert.strictEqual(body1.data.created, true);
      assert.ok(body1.data.plan.progress.totalCount > 0);
      planIdA = body1.data.plan.planId;

      const res2 = await fetch(`${baseUrl}/post-selection/plans`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenA}`
        },
        body: JSON.stringify({
          country: 'germany',
          intake: 'Winter (Oct)'
        })
      });
      assert.strictEqual(res2.status, 200);
      const body2 = (await res2.json()) as { data: { created: boolean } };
      assert.strictEqual(body2.data.created, false);
    });

    await test('5. Milestone & document updates recalculate progress and return 404 for invalid IDs', async () => {
      const msRes = await fetch(
        `${baseUrl}/post-selection/plans/${planIdA}/milestones/de-offer-accept`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${tokenA}`
          },
          body: JSON.stringify({
            status: 'COMPLETED',
            targetDate: '2027-06-15',
            notes: 'Accepted on TUMonline'
          })
        }
      );
      assert.strictEqual(msRes.status, 200);
      const msBody = (await msRes.json()) as {
        data: { plan: { progress: { completedCount: number } } };
      };
      assert.strictEqual(msBody.data.plan.progress.completedCount, 1);

      const docRes = await fetch(
        `${baseUrl}/post-selection/plans/${planIdA}/documents/de-doc-offer`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${tokenA}`
          },
          body: JSON.stringify({ status: 'VERIFIED' })
        }
      );
      assert.strictEqual(docRes.status, 200);

      const badMs = await fetch(
        `${baseUrl}/post-selection/plans/${planIdA}/milestones/fake-milestone`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${tokenA}`
          },
          body: JSON.stringify({ status: 'COMPLETED' })
        }
      );
      assert.strictEqual(badMs.status, 404);
      const badMsBody = (await badMs.json()) as { error: { code: string } };
      assert.strictEqual(badMsBody.error.code, 'MILESTONE_NOT_FOUND');

      const badDoc = await fetch(
        `${baseUrl}/post-selection/plans/${planIdA}/documents/fake-doc`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${tokenA}`
          },
          body: JSON.stringify({ status: 'UPLOADED' })
        }
      );
      assert.strictEqual(badDoc.status, 404);
      const badDocBody = (await badDoc.json()) as { error: { code: string } };
      assert.strictEqual(badDocBody.error.code, 'DOCUMENT_NOT_FOUND');
    });

    await test('6. IDOR protection: User B cannot read or update User A plan (404 PLAN_NOT_FOUND)', async () => {
      const idorGet = await fetch(`${baseUrl}/post-selection/plans/${planIdA}`, {
        headers: { Authorization: `Bearer ${tokenB}` }
      });
      assert.strictEqual(idorGet.status, 404);

      const idorPatch = await fetch(
        `${baseUrl}/post-selection/plans/${planIdA}/milestones/de-offer-accept`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${tokenB}`
          },
          body: JSON.stringify({ status: 'PENDING' })
        }
      );
      assert.strictEqual(idorPatch.status, 404);
    });
  } finally {
    await StudentPostSelectionPlanModel.deleteMany({
      userId: { $in: [userIdA, userIdB] }
    }).catch(() => {});
    await AuthAccount.deleteMany({ email: { $in: [emailA, emailB] } }).catch(() => {});
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await disconnectDatabase();
  }

  console.log(`\nSummary: ${passedCount} passed, ${failedCount} failed.`);
  if (failedCount > 0) {
    process.exit(1);
  }
}

runPostSelectionTests().catch((err) => {
  console.error('[FATAL] Post-Selection integration tests failed:', err);
  process.exit(1);
});
