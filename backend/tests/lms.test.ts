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
import { ApplicationTracker, StudentProfile } from '../src/modules/knowledge-graph';
import { UserCourseProgress } from '../src/modules/lms';
import { seedLmsCourses } from '../src/scripts/seed-lms';

async function runLmsTests(): Promise<void> {
  console.log('--- [GeniusPie Scholarship LMS & Coaching Integration Tests] ---\n');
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
  await seedLmsCourses();

  const app = createApp();
  const server: Server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });

  const addr = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${addr.port}/api/v1`;

  const testUserId = `lms-test-user-${Date.now()}`;
  const token = signJwt({
    sub: testUserId,
    email: `${testUserId}@geniuspie.test`,
    role: 'USER'
  });

  try {
    await StudentProfile.create({
      userId: testUserId,
      educationLevel: 'SCHOOL',
      targetLevel: 'UG',
      nationality: 'India',
      targetCountries: ['Japan'],
      uploadedDocuments: [],
      parentalConsentVerified: false
    });

    await ApplicationTracker.create({
      userId: testUserId,
      itemType: 'SCHOLARSHIP',
      opportunityId: 'JP-MEXT-UG',
      status: 'SAVED',
      history: [{ status: 'SAVED', changedAt: new Date() }]
    });

    await test('1. GET /api/v1/lms/courses rejects unauthenticated requests with 401', async () => {
      const res = await fetch(`${baseUrl}/lms/courses`);
      assert.strictEqual(res.status, 401);
      const body = await res.json();
      assert.strictEqual(body.success, false);
    });

    await test('2. GET /api/v1/lms/courses returns scholarship courses without exposing answer keys', async () => {
      const res = await fetch(`${baseUrl}/lms/courses`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      assert.strictEqual(res.status, 200);
      const body = await res.json();
      assert.strictEqual(body.success, true);
      assert.ok(body.data.courses.length >= 6, 'Expected at least 6 seeded LMS courses');

      for (const c of body.data.courses) {
        const titleLower = c.title.toLowerCase();
        assert.ok(!titleLower.includes('jee') && !titleLower.includes('neet'), 'No JEE/NEET prep');
        for (const q of c.mockQuestions) {
          assert.strictEqual(q.correctIndex, undefined, 'correctIndex must not be exposed');
          assert.strictEqual(q.explanation, undefined, 'explanation must not be exposed before submit');
        }
      }
    });

    await test('3. GET /api/v1/lms/courses?recommended=true prioritizes saved scholarship MEXT course', async () => {
      const res = await fetch(`${baseUrl}/lms/courses?recommended=true`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      assert.strictEqual(res.status, 200);
      const body = await res.json();
      assert.strictEqual(body.success, true);
      assert.ok(body.data.courses.length > 0);
      assert.strictEqual(body.data.courses[0].courseId, 'LMS-MEXT-EXAM');
      assert.strictEqual(body.data.courses[0].isRecommended, true);
    });

    await test('4. GET /api/v1/lms/courses/:courseId returns full syllabus and sanitized questions', async () => {
      const res = await fetch(`${baseUrl}/lms/courses/LMS-MEXT-EXAM`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      assert.strictEqual(res.status, 200);
      const body = await res.json();
      assert.strictEqual(body.success, true);
      assert.strictEqual(body.data.course.courseId, 'LMS-MEXT-EXAM');
      assert.ok(body.data.course.modules.length >= 3);
      assert.ok(body.data.course.mockQuestions.length >= 3);
    });

    await test('5. POST /api/v1/lms/courses/:courseId/modules/:moduleId/toggle persists completion', async () => {
      const toggleOn = await fetch(
        `${baseUrl}/lms/courses/LMS-MEXT-EXAM/modules/mext-mod-1/toggle`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      assert.strictEqual(toggleOn.status, 200);
      const bodyOn = await toggleOn.json();
      assert.strictEqual(bodyOn.data.completed, true);
      assert.ok(bodyOn.data.completedModuleIds.includes('mext-mod-1'));

      const toggleOff = await fetch(
        `${baseUrl}/lms/courses/LMS-MEXT-EXAM/modules/mext-mod-1/toggle`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      assert.strictEqual(toggleOff.status, 200);
      const bodyOff = await toggleOff.json();
      assert.strictEqual(bodyOff.data.completed, false);
      assert.ok(!bodyOff.data.completedModuleIds.includes('mext-mod-1'));
    });

    await test('6. POST /api/v1/lms/courses/:courseId/mock-submit scores server-side and saves bestMockScore', async () => {
      const res = await fetch(`${baseUrl}/lms/courses/LMS-MEXT-EXAM/mock-submit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          answers: [
            { questionId: 'mext-q1', selectedIndex: 1 },
            { questionId: 'mext-q2', selectedIndex: 1 },
            { questionId: 'mext-q3', selectedIndex: 1 },
            { questionId: 'mext-q4', selectedIndex: 2 }
          ]
        })
      });

      assert.strictEqual(res.status, 200);
      const body = await res.json();
      assert.strictEqual(body.success, true);
      assert.strictEqual(body.data.score, 4);
      assert.strictEqual(body.data.total, 4);
      assert.strictEqual(body.data.percentage, 100);
      assert.strictEqual(body.data.bestMockScore, 100);
      assert.strictEqual(body.data.results.length, 4);
      assert.ok(body.data.results[0].explanation);
    });
  } finally {
    await UserCourseProgress.deleteMany({ userId: testUserId }).catch(() => {});
    await ApplicationTracker.deleteMany({ userId: testUserId }).catch(() => {});
    await StudentProfile.deleteMany({ userId: testUserId }).catch(() => {});
    server.close();
    await disconnectDatabase();
  }

  console.log(`\nSummary: ${passedCount} passed, ${failedCount} failed.`);
  if (failedCount > 0) {
    process.exit(1);
  }
}

runLmsTests().catch((err) => {
  console.error('LMS test runner failed:', err);
  process.exit(1);
});
