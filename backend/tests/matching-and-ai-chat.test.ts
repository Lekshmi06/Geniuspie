import dotenv from 'dotenv';
dotenv.config({ path: 'backend/.env' });
process.env.NODE_ENV = 'test';
process.env.DISABLE_LIVE_GEMINI_WEB = 'true';

import assert from 'assert';
import type { Server } from 'http';
import type { AddressInfo } from 'net';
import { connectDatabase, disconnectDatabase } from '../src/config/database';
import { createApp } from '../src/app';
import {
  Opportunity,
  StudentProfile,
  ApplicationTracker
} from '../src/modules/knowledge-graph';

async function runMatchingAndAiChatTests(): Promise<void> {
  console.log('--- [GeniusPie Matching Engine, Tracker & AI Chat Integration Tests] ---\n');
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

  const studentA = 'test-match-student-a';
  const studentB = 'test-match-student-b';

  try {
    console.log('Group 1: Profile & Minor Protection:');

    await test('Under-18 profile without parentalConsentVerified flags requiresParentalConsent: true', async () => {
      const putRes = await fetch(`${apiBase}/profiles/me`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'x-user-id': studentA },
        body: JSON.stringify({
          age: 16,
          educationLevel: 'SCHOOL',
          targetLevel: 'UG',
          academicPercentage: 88,
          familyIncome: 350000,
          nationality: 'India',
          state: 'Kerala',
          uploadedDocuments: ['Class 12 Marksheet', 'Aadhaar Card'],
          parentalConsentVerified: false
        })
      });
      assert.strictEqual(putRes.status, 200);
      const body = (await putRes.json()) as {
        success: boolean;
        data: { requiresParentalConsent: boolean; profile: { familyIncome: number } };
      };
      assert.strictEqual(body.success, true);
      assert.strictEqual(body.data.requiresParentalConsent, true);
      assert.strictEqual(body.data.profile.familyIncome, 350000);
    });

    console.log('\nGroup 2: Deterministic Eligibility Matching & Admissions:');

    await test('GET /api/v1/opportunities/match flags UPLOAD_DOCUMENT when Income Certificate is missing for NSP', async () => {
      const res = await fetch(`${apiBase}/opportunities/match`, {
        headers: { 'x-user-id': studentA }
      });
      assert.strictEqual(res.status, 200);
      const body = (await res.json()) as {
        success: boolean;
        data: {
          requiresParentalConsent: boolean;
          matches: Array<{
            opportunity: { code: string };
            isFullyEligible: boolean;
            missingDocuments: string[];
            nextAction: { type: string; label: string };
          }>;
        };
      };
      assert.strictEqual(body.success, true);
      assert.strictEqual(body.data.requiresParentalConsent, true);

      const nsp = body.data.matches.find((m) => m.opportunity.code === 'IN-NSP-CENTRAL-SECTOR');
      assert(nsp, 'NSP Central Sector Scheme should appear in evaluated matches');
      assert.strictEqual(nsp.isFullyEligible, false);
      assert(nsp.missingDocuments.includes('Income Certificate'));
      assert.strictEqual(nsp.nextAction.type, 'UPLOAD_DOCUMENT');
      assert.strictEqual(nsp.nextAction.label, 'Upload Income Certificate');
    });

    await test('Uploading Income Certificate unlocks NSP Central Sector Scheme (100% eligible, APPLY_EXTERNAL)', async () => {
      await fetch(`${apiBase}/profiles/me`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'x-user-id': studentA },
        body: JSON.stringify({
          uploadedDocuments: ['Class 12 Marksheet', 'Aadhaar Card', 'Income Certificate'],
          parentalConsentVerified: true
        })
      });

      const res = await fetch(`${apiBase}/opportunities/match`, {
        headers: { 'x-user-id': studentA }
      });
      const body = (await res.json()) as {
        data: {
          requiresParentalConsent: boolean;
          matches: Array<{
            opportunity: { code: string };
            matchPercentage: number;
            isFullyEligible: boolean;
            nextAction: { type: string };
          }>;
        };
      };
      assert.strictEqual(body.data.requiresParentalConsent, false);
      const nsp = body.data.matches.find((m) => m.opportunity.code === 'IN-NSP-CENTRAL-SECTOR');
      assert(nsp);
      assert.strictEqual(nsp.isFullyEligible, true);
      assert.strictEqual(nsp.matchPercentage, 100);
      assert.strictEqual(nsp.nextAction.type, 'APPLY_EXTERNAL');
    });

    await test('GET /api/v1/admissions/programs filters by country and nriQuotaAvailable=true', async () => {
      const res = await fetch(
        `${apiBase}/admissions/programs?country=India&nriQuotaAvailable=true`
      );
      assert.strictEqual(res.status, 200);
      const body = (await res.json()) as {
        success: boolean;
        data: { count: number; programs: Array<{ programCode: string; nriQuotaAvailable: boolean }> };
      };
      assert.strictEqual(body.success, true);
      assert(body.data.count >= 2);
      for (const prog of body.data.programs) {
        assert.strictEqual(prog.nriQuotaAvailable, true);
      }
    });

    console.log('\nGroup 3: Kanban Application Tracker Document Integrity:');

    await test('Blocks moving tracker card to SUBMITTED when mandatory documents are missing, then succeeds once uploaded', async () => {
      await fetch(`${apiBase}/profiles/me`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'x-user-id': studentB },
        body: JSON.stringify({
          educationLevel: 'UG',
          academicPercentage: 85,
          familyIncome: 250000,
          uploadedDocuments: ['Aadhaar Card']
        })
      });

      const createRes = await fetch(`${apiBase}/tracker`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-id': studentB },
        body: JSON.stringify({ opportunityId: 'IN-NSP-CENTRAL-SECTOR', status: 'SAVED' })
      });
      assert.strictEqual(createRes.status, 201);
      const created = (await createRes.json()) as { data: { item: { id: string } } };
      const trackerId = created.data.item.id;

      // Attempt SUBMITTED while missing Income Certificate & Class 12 Marksheet
      const failRes = await fetch(`${apiBase}/tracker/${trackerId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-user-id': studentB },
        body: JSON.stringify({ status: 'SUBMITTED' })
      });
      assert.strictEqual(failRes.status, 400);
      const failBody = (await failRes.json()) as {
        success: boolean;
        error: { code: string };
      };
      assert.strictEqual(failBody.success, false);
      assert.strictEqual(failBody.error.code, 'MISSING_MANDATORY_DOCUMENTS');

      // Upload all mandatory docs
      await fetch(`${apiBase}/profiles/me`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'x-user-id': studentB },
        body: JSON.stringify({
          uploadedDocuments: ['Aadhaar Card', 'Income Certificate', 'Class 12 Marksheet']
        })
      });

      const passRes = await fetch(`${apiBase}/tracker/${trackerId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'x-user-id': studentB },
        body: JSON.stringify({ status: 'SUBMITTED', note: 'All docs uploaded' })
      });
      assert.strictEqual(passRes.status, 200);
      const passBody = (await passRes.json()) as {
        success: boolean;
        data: { item: { status: string } };
      };
      assert.strictEqual(passBody.success, true);
      assert.strictEqual(passBody.data.item.status, 'SUBMITTED');
    });

    await test('POST /api/v1/tracker persists ADMISSION UniversityProgram card and retrieves via GET /api/v1/tracker', async () => {
      const admRes = await fetch(`${apiBase}/tracker`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-id': studentB },
        body: JSON.stringify({
          itemType: 'ADMISSION',
          programId: 'IN-KL-CUSAT-BTECH-CSE',
          status: 'SAVED'
        })
      });
      assert.strictEqual(admRes.status, 201);
      const admBody = (await admRes.json()) as {
        success: boolean;
        data: { item: { itemType: string; programId: string } };
      };
      assert.strictEqual(admBody.success, true);
      assert.strictEqual(admBody.data.item.itemType, 'ADMISSION');
      assert.strictEqual(admBody.data.item.programId, 'IN-KL-CUSAT-BTECH-CSE');

      const listRes = await fetch(`${apiBase}/tracker`, {
        headers: { 'x-user-id': studentB }
      });
      const listBody = (await listRes.json()) as {
        data: { items: Array<{ itemType: string; programId?: string }> };
      };
      assert(
        listBody.data.items.some(
          (i) => i.itemType === 'ADMISSION' && i.programId === 'IN-KL-CUSAT-BTECH-CSE'
        ),
        'GET /api/v1/tracker should include the saved ADMISSION program card'
      );
    });

    await test('GET /api/v1/opportunities/match?q=... strictly filters by extracted country (poland returns 0 Japan/India)', async () => {
      const res = await fetch(
        `${apiBase}/opportunities/match?q=${encodeURIComponent(
          'undergraduate scholarship program in poland'
        )}`
      );
      assert.strictEqual(res.status, 200);
      const body = (await res.json()) as {
        success: boolean;
        data: { matches: Array<{ opportunity: { country: string } }> };
      };
      assert.strictEqual(body.success, true);
      for (const m of body.data.matches) {
        assert.strictEqual(m.opportunity.country.toLowerCase(), 'poland');
      }
    });

    await test('GET /api/v1/admissions/programs?q=... strictly filters by extracted country (german returns only Germany, 0 India/Canada)', async () => {
      const res = await fetch(
        `${apiBase}/admissions/programs?q=${encodeURIComponent(
          'german public universities for computer science'
        )}`
      );
      assert.strictEqual(res.status, 200);
      const body = (await res.json()) as {
        success: boolean;
        data: { programs: Array<{ country: string }> };
      };
      assert.strictEqual(body.success, true);
      for (const p of body.data.programs) {
        assert.strictEqual(p.country.toLowerCase(), 'germany');
      }
    });

    console.log('\nGroup 4: Conversational AI Scholarship Matcher:');

    await test('POST /api/v1/ai/scholarship-chat extracts profile, updates DB, and returns strictly verified MongoDB opportunities', async () => {
      const chatUser = 'test-ai-chat-user';
      try {
        const res = await fetch(`${apiBase}/ai/scholarship-chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-user-id': chatUser },
          body: JSON.stringify({
            message: 'I am from Kerala with 88% in Class 12 and my family income is 3 lakh.'
          })
        });
        assert.strictEqual(res.status, 200);
        const body = (await res.json()) as {
          success: boolean;
          data: {
            assistantMessage: string;
            extractedProfile: {
              state?: string;
              academicPercentage?: number;
              familyIncome?: number;
            };
            matches: Array<{ opportunity: { code: string } }>;
            closeMatches: Array<{ opportunity: { code: string } }>;
            followUpQuestion: string | null;
          };
        };
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.extractedProfile.state, 'Kerala');
        assert.strictEqual(body.data.extractedProfile.academicPercentage, 88);
        assert.strictEqual(body.data.extractedProfile.familyIncome, 300000);
        assert.strictEqual((body.data.extractedProfile as { targetLevel?: string }).targetLevel, 'UG');

        const activeDbCodes = new Set(
          (await Opportunity.find({ status: 'ACTIVE' }).select('code')).map((o) => o.code)
        );
        const returnedCodes = [
          ...body.data.matches.map((m) => m.opportunity.code),
          ...body.data.closeMatches.map((m) => m.opportunity.code)
        ];
        assert(returnedCodes.length > 0, 'Should return verified opportunities from MongoDB');
        assert(
          !returnedCodes.includes('IN-KL-CM-KIDS-LSS-USS'),
          'Class 12 student targeting UG should NOT receive Class 4/7 CM Kids LSS/USS'
        );
        assert(
          returnedCodes.includes('IN-NSP-CENTRAL-SECTOR') ||
            returnedCodes.includes('IN-KL-VIDYASAMUNNATHI-MERIT'),
          'Class 12 student in Kerala with 88% and 3L income should receive UG Kerala/India scholarships'
        );
        for (const code of returnedCodes) {
          assert(activeDbCodes.has(code), `Returned code ${code} must exist in MongoDB ACTIVE opportunities`);
        }

        // Verify followUpQuestion triggers when key fields are missing on a fresh user
        const freshUser = 'test-ai-chat-fresh';
        const freshRes = await fetch(`${apiBase}/ai/scholarship-chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-user-id': freshUser },
          body: JSON.stringify({ message: 'Hi, I am looking for scholarships.' })
        });
        const freshBody = (await freshRes.json()) as {
          data: { followUpQuestion: string | null };
        };
        assert(
          typeof freshBody.data.followUpQuestion === 'string' &&
            freshBody.data.followUpQuestion.length > 10,
          'Should ask a targeted followUpQuestion when profile fields are missing'
        );
        await StudentProfile.deleteMany({ userId: freshUser });
      } finally {
        await StudentProfile.deleteMany({ userId: chatUser });
      }
    });

    await test('Searching "scholarship program in Japan" returns ONLY Japan scholarships (0 India/Germany/Canada)', async () => {
      const japanUser = 'test-ai-chat-japan-strict';
      try {
        // Seed stale targetCountries first to verify overwrite
        await fetch(`${apiBase}/profiles/me`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', 'x-user-id': japanUser },
          body: JSON.stringify({ targetCountries: ['India', 'Germany'] })
        });

        const res = await fetch(`${apiBase}/ai/scholarship-chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-user-id': japanUser },
          body: JSON.stringify({ message: 'scholarship program in Japan' })
        });
        assert.strictEqual(res.status, 200);
        const body = (await res.json()) as {
          success: boolean;
          data: {
            intent: string;
            matches: Array<{ opportunity: { country: string; code: string } }>;
            closeMatches: Array<{ opportunity: { country: string; code: string } }>;
          };
        };
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.intent, 'SCHOLARSHIPS');
        const allReturned = [...body.data.matches, ...body.data.closeMatches];
        assert(allReturned.length >= 2, 'Should return multiple verified Japan scholarships');
        for (const item of allReturned) {
          assert.strictEqual(
            item.opportunity.country,
            'Japan',
            `Expected only Japan scholarships, got ${item.opportunity.country} (${item.opportunity.code})`
          );
        }
      } finally {
        await StudentProfile.deleteMany({ userId: japanUser });
      }
    });

    await test('Asking "Show me engineering colleges in Kerala with NRI quota" returns CUSAT and KAU UniversityProgram cards instead of scholarships', async () => {
      const collegeUser = 'test-ai-chat-colleges';
      try {
        const res = await fetch(`${apiBase}/ai/scholarship-chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-user-id': collegeUser },
          body: JSON.stringify({
            message: 'Show me engineering colleges in Kerala with NRI quota'
          })
        });
        assert.strictEqual(res.status, 200);
        const body = (await res.json()) as {
          success: boolean;
          data: {
            intent: string;
            matches: unknown[];
            closeMatches: unknown[];
            matchedPrograms: Array<{ programCode: string; nriQuotaAvailable: boolean }>;
          };
        };
        assert.strictEqual(body.success, true);
        assert.strictEqual(body.data.intent, 'ADMISSIONS');
        assert.strictEqual(body.data.matches.length, 0);
        assert.strictEqual(body.data.closeMatches.length, 0);
        const codes = body.data.matchedPrograms.map((p) => p.programCode);
        assert(codes.includes('IN-KL-CUSAT-BTECH-CSE'), 'Should include CUSAT');
        assert(codes.includes('IN-KL-KAU-BSC-AGRI'), 'Should include KAU');
      } finally {
        await StudentProfile.deleteMany({ userId: collegeUser });
      }
    });

    await test('Searching "looking for fully funded scholarship to do undergraduate in poland" overwrites stale Japan and returns 0 Japan results', async () => {
      const polandUser = 'test-ai-chat-poland-zero-bleed';
      try {
        await fetch(`${apiBase}/profiles/me`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', 'x-user-id': polandUser },
          body: JSON.stringify({ targetCountries: ['Japan'] })
        });

        const res = await fetch(`${apiBase}/ai/scholarship-chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-user-id': polandUser },
          body: JSON.stringify({
            message: 'looking for fully funded scholarship to do undergraduate in poland'
          })
        });
        assert.strictEqual(res.status, 200);
        const body = (await res.json()) as {
          success: boolean;
          data: {
            extractedProfile: { targetCountries?: string[] };
            matches: unknown[];
            closeMatches: unknown[];
            aiMode: string;
            aiFallbackReason: string | null;
            assistantMessage: string;
          };
        };
        assert.strictEqual(body.success, true);
        assert.deepStrictEqual(body.data.extractedProfile.targetCountries, ['Poland']);
        assert.strictEqual(body.data.matches.length, 0);
        assert.strictEqual(body.data.closeMatches.length, 0);
        assert.strictEqual(body.data.aiMode, 'rule-fallback');
        assert(typeof body.data.aiFallbackReason === 'string' && body.data.aiFallbackReason.length > 0);
        assert(body.data.assistantMessage.includes('Poland'));
      } finally {
        await StudentProfile.deleteMany({ userId: polandUser });
      }
    });

    await test('GET /api/v1/opportunities/:id returns full Opportunity by code/id and 404 when missing', async () => {
      const byCodeRes = await fetch(`${apiBase}/opportunities/IN-NSP-CENTRAL-SECTOR`);
      assert.strictEqual(byCodeRes.status, 200);
      const byCodeBody = await byCodeRes.json();
      assert.strictEqual(byCodeBody.success, true);
      assert.strictEqual(byCodeBody.data.opportunity.code, 'IN-NSP-CENTRAL-SECTOR');

      const byIdRes = await fetch(`${apiBase}/opportunities/${byCodeBody.data.opportunity.id}`);
      assert.strictEqual(byIdRes.status, 200);
      const byIdBody = await byIdRes.json();
      assert.strictEqual(byIdBody.data.opportunity.code, 'IN-NSP-CENTRAL-SECTOR');

      const missingRes = await fetch(`${apiBase}/opportunities/NON-EXISTENT-OPP-999`);
      assert.strictEqual(missingRes.status, 404);
      const missingBody = await missingRes.json();
      assert.strictEqual(missingBody.success, false);
      assert.strictEqual(missingBody.error.code, 'OPPORTUNITY_NOT_FOUND');
    });
  } finally {
    await StudentProfile.deleteMany({ userId: { $in: [studentA, studentB] } });
    await ApplicationTracker.deleteMany({ userId: { $in: [studentA, studentB] } });
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await disconnectDatabase();
  }

  console.log('\n----------------------------------------------');
  console.log(`Results: ${passedCount} passed, ${failedCount} failed`);
  if (failedCount > 0) {
    process.exit(1);
  }
}

runMatchingAndAiChatTests().catch((err) => {
  console.error('Unhandled test error:', err);
  process.exit(1);
});
