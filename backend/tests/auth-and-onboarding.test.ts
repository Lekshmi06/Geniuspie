import dotenv from 'dotenv';
dotenv.config({ path: 'backend/.env' });
process.env.DISABLE_LIVE_GEMINI_WEB = 'true';

import assert from 'assert';
import type { Server } from 'http';
import type { AddressInfo } from 'net';
import { connectDatabase, disconnectDatabase } from '../src/config/database';
import { createApp } from '../src/app';
import { AuthAccount } from '../src/modules/auth';
import { StudentProfile } from '../src/modules/knowledge-graph';

async function runAuthAndOnboardingTests(): Promise<void> {
  console.log('--- [GeniusPie Auth, OTP & Onboarding Integration Tests] ---\n');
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

  const uniqueSuffix = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const testEmail = `auth-test-${uniqueSuffix}@geniuspie.test`;
  const testMobile = `+9198${String(Date.now()).slice(-8)}`;
  const testPassword = 'Password@2026!';
  let createdUserId = '';
  let authToken = '';
  let devOtp = '';

  try {
    await test('1. Register creates USER account, StudentProfile, and returns devOtpPreview', async () => {
      const res = await fetch(`${baseUrl}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: 'Aarav Menon',
          email: testEmail,
          mobileNumber: testMobile,
          password: testPassword,
          acceptedTerms: true
        })
      });

      assert.strictEqual(res.status, 201);
      const body = await res.json();
      assert.strictEqual(body.success, true);
      assert.ok(body.data.token, 'JWT token should be returned');
      assert.strictEqual(body.data.user.role, 'USER');
      assert.strictEqual(body.data.user.isVerified, false);
      assert.strictEqual(body.data.user.onboardingCompleted, false);
      assert.ok(/^\d{6}$/.test(body.data.devOtpPreview), 'devOtpPreview should be 6 digits in non-prod');

      createdUserId = body.data.user.id;
      authToken = body.data.token;
      devOtp = body.data.devOtpPreview;
    });

    await test('2. Verify OTP marks account verified and records minor parental consent', async () => {
      const res = await fetch(`${baseUrl}/auth/otp/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: testEmail,
          otp: devOtp,
          parentalConsentConfirmed: true
        })
      });

      assert.strictEqual(res.status, 200);
      const body = await res.json();
      assert.strictEqual(body.success, true);
      assert.strictEqual(body.data.user.isVerified, true);
      assert.strictEqual(body.data.requiresOtpVerification, false);
      authToken = body.data.token;

      const profile = await StudentProfile.findOne({ userId: createdUserId });
      assert.ok(profile, 'StudentProfile should exist');
      assert.strictEqual(profile.parentalConsentVerified, true);
    });

    await test('3. Save onboarding persona updates StudentProfile and marks onboardingCompleted', async () => {
      const res = await fetch(`${baseUrl}/auth/onboarding`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`
        },
        body: JSON.stringify({
          persona: 'college_student',
          institutionName: 'Cochin University of Science and Technology',
          degreeOrFocus: 'B.Tech Computer Science',
          expectedYear: '2027 (Sophomore)',
          learningGoals: ['Aptitude Test Prep', 'Scholarships', 'Study Abroad'],
          preferredLanguage: 'English (US)',
          academicPercentage: 88
        })
      });

      assert.strictEqual(res.status, 200);
      const body = await res.json();
      assert.strictEqual(body.success, true);
      assert.strictEqual(body.data.user.onboardingCompleted, true);
      assert.strictEqual(body.data.user.persona, 'college_student');
      assert.strictEqual(body.data.profile.educationLevel, 'UG');
      assert.strictEqual(body.data.profile.targetLevel, 'PG');
      assert.strictEqual(body.data.profile.state, undefined);
      assert.strictEqual(body.data.profile.familyIncome, undefined);
      assert.strictEqual(body.data.profile.academicPercentage, 88);
      assert.deepStrictEqual(body.data.profile.targetCountries, []);
      assert.strictEqual(body.data.profile.stream, 'B.Tech Computer Science');
    });

    await test('4. Login with mobile number and password returns valid JWT', async () => {
      const res = await fetch(`${baseUrl}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: testMobile,
          password: testPassword,
          rememberMe: true
        })
      });

      assert.strictEqual(res.status, 200);
      const body = await res.json();
      assert.strictEqual(body.success, true);
      assert.ok(body.data.token);
      assert.strictEqual(body.data.user.email, testEmail);
      assert.strictEqual(body.data.requiresOtpVerification, false);
      authToken = body.data.token;
    });

    await test('5. GET /api/v1/auth/me returns authenticated user and StudentProfile', async () => {
      const res = await fetch(`${baseUrl}/auth/me`, {
        headers: { Authorization: `Bearer ${authToken}` }
      });

      assert.strictEqual(res.status, 200);
      const body = await res.json();
      assert.strictEqual(body.success, true);
      assert.strictEqual(body.data.user.id, createdUserId);
      assert.strictEqual(body.data.profile.userId, createdUserId);
      assert.strictEqual(body.data.profile.persona, 'college_student');
    });

    await test('6. Invalid Bearer token returns 401 INVALID_TOKEN', async () => {
      const res = await fetch(`${baseUrl}/auth/me`, {
        headers: { Authorization: 'Bearer invalid.jwt.token' }
      });

      assert.strictEqual(res.status, 401);
      const body = await res.json();
      assert.strictEqual(body.success, false);
      assert.strictEqual(body.error.code, 'INVALID_TOKEN');
    });

    await test('7. Missing auth returns 401 UNAUTHORIZED on /auth/me', async () => {
      const res = await fetch(`${baseUrl}/auth/me`);
      assert.strictEqual(res.status, 401);
      const body = await res.json();
      assert.strictEqual(body.success, false);
      assert.strictEqual(body.error.code, 'UNAUTHORIZED');
    });

    await test('8. Personalized /opportunities/match uses authenticated StudentProfile', async () => {
      const res = await fetch(`${baseUrl}/opportunities/match`, {
        headers: { Authorization: `Bearer ${authToken}` }
      });
      assert.strictEqual(res.status, 200);
      const body = await res.json();
      assert.strictEqual(body.success, true);
      assert.strictEqual(body.data.userId, createdUserId);
    });
  } finally {
    if (createdUserId) {
      await AuthAccount.deleteOne({ _id: createdUserId }).catch(() => {});
      await StudentProfile.deleteOne({ userId: createdUserId }).catch(() => {});
    }
    server.close();
    await disconnectDatabase();
  }

  console.log(`\nSummary: ${passedCount} passed, ${failedCount} failed.`);
  if (failedCount > 0) {
    process.exit(1);
  }
}

runAuthAndOnboardingTests().catch((err) => {
  console.error('Auth & onboarding test runner failed:', err);
  process.exit(1);
});
