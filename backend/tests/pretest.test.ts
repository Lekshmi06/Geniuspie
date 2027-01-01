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
import { PreTestIntake } from '../src/modules/pretest';
import { StudentProfile } from '../src/modules/knowledge-graph';
import { TestAttempt } from '../src/modules/results';

async function runPreTestTests(): Promise<void> {
  console.log('--- [GeniusPie Pre-Test Intake Integration Tests] ---\n');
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

  const testUserId = `pretest-user-${Date.now()}`;
  const token = signJwt({
    sub: testUserId,
    email: `${testUserId}@geniuspie.test`,
    role: 'USER'
  });

  try {
    await test('1. GET /api/v1/pretest/intake rejects unauthenticated requests with 401', async () => {
      const res = await fetch(`${baseUrl}/pretest/intake`);
      assert.strictEqual(res.status, 401);
    });

    await test('2. POST /api/v1/pretest/intake rejects unauthenticated requests with 401', async () => {
      const res = await fetch(`${baseUrl}/pretest/intake`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });
      assert.strictEqual(res.status, 401);
    });

    await test('3. POST /api/v1/pretest/intake rejects processingConsent: false with 400', async () => {
      const res = await fetch(`${baseUrl}/pretest/intake`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          assessmentId: 'genius_test_v1',
          ageGroup: '13-plus',
          profile: {
            firstName: 'Sarah',
            lastName: 'Jenkins',
            dateOfBirth: '2002-04-18',
            age: 24,
            gender: 'Female',
            email: `${testUserId}@geniuspie.test`
          },
          goals: ['Understand my strengths'],
          situation: 'WORKING_PROFESSIONAL',
          preferences: {
            takenBefore: 'NO',
            preferredLanguage: 'English',
            comfortableTimed: 'YES',
            accessibilityNeeds: 'No assistance required'
          },
          consent: {
            processingConsent: false,
            mediaConsent: false,
            institutionalShareConsent: false,
            consentedAt: new Date().toISOString()
          }
        })
      });
      assert.strictEqual(res.status, 400);
      const body = await res.json();
      assert.strictEqual(body.success, false);
      assert.strictEqual(body.error.code, 'VALIDATION_ERROR');
    });

    await test('4. POST /api/v1/pretest/intake persists intake and syncs StudentProfile', async () => {
      const res = await fetch(`${baseUrl}/pretest/intake`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          assessmentId: 'genius_test_v1',
          ageGroup: '13-plus',
          profile: {
            firstName: 'Sarah',
            lastName: 'Jenkins',
            dateOfBirth: '2002-04-18',
            age: 24,
            gender: 'Female',
            bloodGroup: 'O+',
            email: `${testUserId}@geniuspie.test`,
            phone: '+91 9876543210'
          },
          goals: ['Understand my strengths', 'Explore my abilities'],
          situation: 'COLLEGE_STUDENT',
          situationDetails: {
            institutionOrOrg: 'CUSAT',
            programOrRole: 'B.Tech Computer Science',
            yearOrExperience: 'Year 3',
            specialization: 'AI & ML'
          },
          preferences: {
            takenBefore: 'YES',
            lastTaken: '6–12 months ago',
            preferredLanguage: 'English',
            comfortableTimed: 'YES',
            accessibilityNeeds: 'No assistance required'
          },
          consent: {
            processingConsent: true,
            mediaConsent: false,
            institutionalShareConsent: true,
            consentedAt: new Date().toISOString()
          }
        })
      });

      assert.strictEqual(res.status, 201);
      const body = await res.json();
      assert.strictEqual(body.success, true);
      assert.strictEqual(body.data.intake.userId, testUserId);
      assert.strictEqual(body.data.intake.situation, 'COLLEGE_STUDENT');

      const profile = await StudentProfile.findOne({ userId: testUserId });
      assert.ok(profile);
      assert.strictEqual(profile.fullName, 'Sarah Jenkins');
      assert.strictEqual(profile.institutionName, 'CUSAT');
    });

    await test('5. GET /api/v1/pretest/intake returns saved intake for authenticated user', async () => {
      const res = await fetch(`${baseUrl}/pretest/intake`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      assert.strictEqual(res.status, 200);
      const body = await res.json();
      assert.strictEqual(body.success, true);
      assert.ok(body.data.intake);
      assert.strictEqual(body.data.intake.profile.firstName, 'Sarah');
      assert.strictEqual(body.data.intake.consent.processingConsent, true);
    });

    await test('6. GET /api/v1/questions/candidate-session returns 30 questions for 13-plus and 7-12 with JWT', async () => {
      const [stdRes, jnrRes] = await Promise.all([
        fetch(`${baseUrl}/questions/candidate-session?ageGroup=13-plus&limit=30`, {
          headers: { Authorization: `Bearer ${token}` }
        }),
        fetch(`${baseUrl}/questions/candidate-session?ageGroup=7-12&limit=30`, {
          headers: { Authorization: `Bearer ${token}` }
        })
      ]);
      assert.strictEqual(stdRes.status, 200);
      assert.strictEqual(jnrRes.status, 200);

      const stdBody = (await stdRes.json()) as { data: { questions: unknown[] } };
      const jnrBody = (await jnrRes.json()) as { data: { questions: unknown[] } };
      assert.strictEqual(stdBody.data.questions.length, 30);
      assert.strictEqual(jnrBody.data.questions.length, 30);
    });
  } finally {
    await TestAttempt.deleteMany({ candidateId: testUserId }).catch(() => {});
    await PreTestIntake.deleteMany({ userId: testUserId }).catch(() => {});
    await StudentProfile.deleteMany({ userId: testUserId }).catch(() => {});
    server.close();
    await disconnectDatabase();
  }

  console.log(`\nSummary: ${passedCount} passed, ${failedCount} failed.`);
  if (failedCount > 0) {
    process.exit(1);
  }
}

runPreTestTests().catch((err) => {
  console.error('Pre-test runner failed:', err);
  process.exit(1);
});
