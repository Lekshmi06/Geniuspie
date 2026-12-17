import dotenv from 'dotenv';
dotenv.config({ path: 'backend/.env' });
process.env.NODE_ENV = 'test';

import assert from 'assert';
import type { Server } from 'http';
import type { AddressInfo } from 'net';
import { connectDatabase, disconnectDatabase } from '../src/config/database';
import { createApp } from '../src/app';
import {
  Opportunity,
  UniversityProgram,
  StudentProfile,
  RawOpportunityStaging,
  ApplicationTracker
} from '../src/modules/knowledge-graph';

async function runKnowledgeGraphAdminTests(): Promise<void> {
  console.log('--- [GeniusPie Knowledge Graph & Admin Data Ops Integration Tests] ---\n');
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
  const baseUrl = `http://127.0.0.1:${port}/api/v1/admin`;

  const createdStagingIds: string[] = [];
  const createdOppCodes: string[] = [];
  const testUserId = 'test-kg-student-001';

  try {
    console.log('Group 1: Seeded Knowledge Graph Records Verification:');

    await test('Seeded Kerala & International Opportunities exist with lineage and criteria', async () => {
      const nsp = await Opportunity.findOne({ code: 'IN-NSP-CENTRAL-SECTOR' });
      assert(nsp, 'NSP Central Sector Scheme should exist in Opportunity collection');
      assert.strictEqual(nsp.schemaVersion, 1);
      assert(nsp.lastVerifiedAt instanceof Date);
      const incomeRule = nsp.eligibilityCriteria.find((c) => c.field === 'familyIncome');
      assert(incomeRule, 'NSP should have familyIncome criterion');
      assert.strictEqual(incomeRule.operator, 'lt');
      assert.strictEqual(incomeRule.value, 450000);
      assert(
        nsp.documentRequirements.some((d) => d.documentName === 'Income Certificate'),
        'NSP should require Income Certificate'
      );

      const mext = await Opportunity.findOne({ code: 'JP-MEXT-UG-2027' });
      assert(mext, 'MEXT Undergraduate Scholarship should exist');
    });

    await test('Seeded UniversityPrograms include CUSAT & KAU with nriQuotaAvailable: true', async () => {
      const cusat = await UniversityProgram.findOne({ programCode: 'IN-KL-CUSAT-BTECH-CSE' });
      const kau = await UniversityProgram.findOne({ programCode: 'IN-KL-KAU-BSC-AGRI' });
      assert(cusat && cusat.nriQuotaAvailable === true, 'CUSAT should have nriQuotaAvailable=true');
      assert(kau && kau.nriQuotaAvailable === true, 'KAU should have nriQuotaAvailable=true');
    });

    await test('StudentProfile & ApplicationTracker Mongoose persistence works cleanly', async () => {
      const profile = await StudentProfile.findOneAndUpdate(
        { userId: testUserId },
        {
          $set: {
            userId: testUserId,
            educationLevel: 'SCHOOL',
            academicPercentage: 88,
            familyIncome: 300000,
            nationality: 'India',
            state: 'Kerala',
            targetCountries: ['India', 'Japan'],
            uploadedDocuments: ['Income Certificate'],
            parentalConsentVerified: true
          }
        },
        { upsert: true, returnDocument: 'after', runValidators: true }
      );
      assert(profile && profile.parentalConsentVerified === true);

      const tracker = await ApplicationTracker.findOneAndUpdate(
        { userId: testUserId, opportunityId: 'IN-NSP-CENTRAL-SECTOR' },
        {
          $set: {
            userId: testUserId,
            opportunityId: 'IN-NSP-CENTRAL-SECTOR',
            status: 'SAVED',
            history: [{ status: 'SAVED', changedAt: new Date().toISOString() }]
          }
        },
        { upsert: true, returnDocument: 'after', runValidators: true }
      );
      assert(tracker && tracker.status === 'SAVED');
    });

    console.log('\nGroup 2: Admin RBAC Guard & Staging Ingestion:');

    await test('Rejects non-admin role (x-user-role: student) with 403 FORBIDDEN', async () => {
      const res = await fetch(`${baseUrl}/staging`, {
        headers: { 'x-user-role': 'student', 'x-user-id': 'stu-1' }
      });
      assert.strictEqual(res.status, 403);
      const body = (await res.json()) as { success: boolean; error: { code: string } };
      assert.strictEqual(body.success, false);
      assert.strictEqual(body.error.code, 'FORBIDDEN');
    });

    await test('POST /api/v1/admin/staging auto-flags VERIFICATION_REQUIRED when confidenceScore < 0.85 or deadline missing', async () => {
      const res = await fetch(`${baseUrl}/staging`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-role': 'admin',
          'x-user-id': 'admin-qa-1'
        },
        body: JSON.stringify({
          sourceName: 'Test Scraper',
          rawPayload: { title: 'Test Low Confidence Grant' },
          extractedOpportunity: {
            code: 'TEST-KG-LOW-CONF-01',
            title: 'Test Low Confidence Grant',
            provider: 'Test Foundation',
            country: 'India',
            level: 'UG',
            type: 'GRANT',
            benefits: { summary: 'INR 10,000 grant' }
          },
          confidenceScore: 0.71
        })
      });
      assert.strictEqual(res.status, 201);
      const body = (await res.json()) as {
        success: boolean;
        data: { item: { id: string; missingFields: string[]; extractedOpportunity: { status: string } } };
      };
      assert.strictEqual(body.success, true);
      createdStagingIds.push(body.data.item.id);
      assert.strictEqual(body.data.item.extractedOpportunity.status, 'VERIFICATION_REQUIRED');
      assert(body.data.item.missingFields.includes('deadline'));
    });

    await test('GET /api/v1/admin/staging filters by reviewStatus and lowConfidence=true', async () => {
      const res = await fetch(`${baseUrl}/staging?reviewStatus=PENDING&lowConfidence=true`, {
        headers: { 'x-user-role': 'admin', 'x-user-id': 'admin-qa-1' }
      });
      assert.strictEqual(res.status, 200);
      const body = (await res.json()) as {
        success: boolean;
        data: { count: number; items: Array<{ confidenceScore: number; reviewStatus: string }> };
      };
      assert.strictEqual(body.success, true);
      assert(body.data.count >= 1);
      for (const item of body.data.items) {
        assert.strictEqual(item.reviewStatus, 'PENDING');
        assert(item.confidenceScore < 0.85);
      }
    });

    console.log('\nGroup 3: Admin Promotion & Rejection Workflow:');

    await test('POST /api/v1/admin/promote/:stagingId promotes staging item to Opportunity with verifiedBy & lastVerifiedAt', async () => {
      const createRes = await fetch(`${baseUrl}/staging`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceName: 'Test Verified Scraper',
          extractedOpportunity: {
            code: 'TEST-KG-PROMOTE-01',
            title: 'Test Promotable Scholarship',
            provider: 'Kerala Science Board',
            country: 'India',
            state: 'Kerala',
            level: 'UG',
            type: 'SCHOLARSHIP',
            deadline: '2027-01-31',
            benefits: { summary: 'INR 25,000 / year' }
          },
          confidenceScore: 0.94
        })
      });
      const created = (await createRes.json()) as { data: { item: { id: string } } };
      const stagingId = created.data.item.id;
      createdStagingIds.push(stagingId);
      createdOppCodes.push('TEST-KG-PROMOTE-01');

      const promoteRes = await fetch(`${baseUrl}/promote/${stagingId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-role': 'admin',
          'x-user-id': 'admin-reviewer-42'
        },
        body: JSON.stringify({})
      });
      assert.strictEqual(promoteRes.status, 200);
      const promoted = (await promoteRes.json()) as {
        success: boolean;
        data: {
          staging: { reviewStatus: string; reviewedBy: string; promotedOpportunityId: string };
          opportunity: { code: string; verifiedBy: string; status: string };
        };
      };
      assert.strictEqual(promoted.success, true);
      assert.strictEqual(promoted.data.staging.reviewStatus, 'APPROVED');
      assert.strictEqual(promoted.data.staging.reviewedBy, 'admin-reviewer-42');
      assert.strictEqual(promoted.data.opportunity.code, 'TEST-KG-PROMOTE-01');
      assert.strictEqual(promoted.data.opportunity.verifiedBy, 'admin-reviewer-42');
      assert.strictEqual(promoted.data.opportunity.status, 'ACTIVE');

      // Duplicate promotion must fail with 409
      const dupRes = await fetch(`${baseUrl}/promote/${stagingId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });
      assert.strictEqual(dupRes.status, 409);
    });

    await test('POST /api/v1/admin/reject/:stagingId logs rejectionReason and sets REJECTED', async () => {
      const stagingId = createdStagingIds[0];
      const rejRes = await fetch(`${baseUrl}/reject/${stagingId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-role': 'admin',
          'x-user-id': 'admin-reviewer-42'
        },
        body: JSON.stringify({ rejectionReason: 'Duplicate or expired deadline' })
      });
      assert.strictEqual(rejRes.status, 200);
      const body = (await rejRes.json()) as {
        success: boolean;
        data: { staging: { reviewStatus: string; rejectionReason: string } };
      };
      assert.strictEqual(body.success, true);
      assert.strictEqual(body.data.staging.reviewStatus, 'REJECTED');
      assert.strictEqual(body.data.staging.rejectionReason, 'Duplicate or expired deadline');
    });
  } finally {
    // Clean up test records only
    if (createdStagingIds.length > 0) {
      await RawOpportunityStaging.deleteMany({ _id: { $in: createdStagingIds } });
    }
    if (createdOppCodes.length > 0) {
      await Opportunity.deleteMany({ code: { $in: createdOppCodes } });
    }
    await StudentProfile.deleteMany({ userId: testUserId });
    await ApplicationTracker.deleteMany({ userId: testUserId });

    await new Promise<void>((resolve) => server.close(() => resolve()));
    await disconnectDatabase();
  }

  console.log('\n----------------------------------------------');
  console.log(`Results: ${passedCount} passed, ${failedCount} failed`);
  if (failedCount > 0) {
    process.exit(1);
  }
}

runKnowledgeGraphAdminTests().catch((err) => {
  console.error('Unhandled test error:', err);
  process.exit(1);
});
