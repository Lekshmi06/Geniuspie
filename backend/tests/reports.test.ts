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
import { AssessmentResult, TestAttempt } from '../src/modules/results';
import { StudentProfile } from '../src/modules/knowledge-graph';

async function runReportsTests(): Promise<void> {
  console.log('--- [GeniusPie 65-Page Diagnostic Report Integration Tests] ---\n');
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

  const testUserId = `report-user-${Date.now()}`;
  const attemptId = `att_rep_${Date.now()}`;
  const token = signJwt({
    sub: testUserId,
    email: `${testUserId}@geniuspie.test`,
    role: 'USER'
  });

  try {
    await PreTestIntake.create({
      intakeId: `PTI-${Date.now()}`,
      userId: testUserId,
      assessmentId: 'genius_test_v1',
      ageGroup: '13-plus',
      profile: {
        firstName: 'Meera',
        lastName: 'Nair',
        dateOfBirth: '1999-08-10',
        age: 27,
        gender: 'Female',
        email: `${testUserId}@geniuspie.test`
      },
      goals: ['Understand my strengths', 'Discover career interests'],
      situation: 'WORKING_PROFESSIONAL',
      situationDetails: {
        institutionOrOrg: 'TechNova Labs',
        programOrRole: 'Product Engineer'
      },
      preferences: {
        takenBefore: 'NO',
        preferredLanguage: 'English',
        comfortableTimed: 'YES',
        accessibilityNeeds: 'No assistance required'
      },
      consent: {
        processingConsent: true,
        mediaConsent: false,
        institutionalShareConsent: false,
        consentedAt: new Date().toISOString()
      }
    });

    await TestAttempt.create({
      attemptId,
      candidateId: testUserId,
      ageGroup: '13-plus',
      themeVariant: 'standard',
      status: 'submitted',
      questionIds: [],
      answers: [],
      startedAt: new Date(),
      submittedAt: new Date()
    });

    await AssessmentResult.create({
      resultId: `res_rep_${Date.now()}`,
      attemptId,
      ageGroup: '13-plus',
      overallPercentage: 78,
      overallTier: 'Advanced',
      totalQuestions: 20,
      attemptedCount: 19,
      correctCount: 15,
      incorrectCount: 4,
      unansweredCount: 1,
      dimensionBreakdown: [
        {
          dimension: 'logical_deduction',
          total: 5,
          attempted: 5,
          correct: 4,
          incorrect: 1,
          unanswered: 0,
          percentage: 80,
          proficiencyTier: 'Advanced',
          insightSummary: 'Strong performance in Logical Deduction (80%).'
        },
        {
          dimension: 'visual_spatial',
          total: 5,
          attempted: 5,
          correct: 4,
          incorrect: 1,
          unanswered: 0,
          percentage: 80,
          proficiencyTier: 'Advanced',
          insightSummary: 'Strong performance in Visual Spatial (80%).'
        }
      ],
      topStrengths: ['Logical Deduction (80%) - Advanced'],
      growthAreas: ['Working Memory (65%)'],
      recommendedFocus: ['Perform dual N-back and reverse sequence recall routines.'],
      isIllustrative: false,
      generatedAt: new Date()
    });

    await StudentProfile.create({
      userId: testUserId,
      attemptId,
      fullName: 'Meera Nair',
      age: 27,
      educationLevel: 'PG',
      nationality: 'India',
      targetCountries: [],
      uploadedDocuments: [],
      parentalConsentVerified: false
    });

    await test('1. GET /api/v1/reports/diagnostic rejects unauthenticated requests with 401', async () => {
      const res = await fetch(`${baseUrl}/reports/diagnostic`);
      assert.strictEqual(res.status, 401);
    });

    await test('2. GET /api/v1/reports/diagnostic/download rejects unauthenticated requests with 401', async () => {
      const res = await fetch(`${baseUrl}/reports/diagnostic/download`);
      assert.strictEqual(res.status, 401);
    });

    await test('3. GET /api/v1/reports/diagnostic returns universal 65-page DiagnosticReportDTO', async () => {
      const res = await fetch(`${baseUrl}/reports/diagnostic`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      assert.strictEqual(res.status, 200);
      const body = await res.json();
      assert.strictEqual(body.success, true);
      assert.strictEqual(body.data.pageCount, 65);
      assert.strictEqual(body.data.user.fullName, 'Meera Nair');
      assert.strictEqual(body.data.assessment.overallPercentage, 78);
      assert.ok(body.data.careerPathways.length >= 3);
      assert.ok(body.data.weeklyHabits.length >= 3);
      assert.strictEqual(body.data.tableOfContents.length, 7);
    });

    await test('4. GET /api/v1/reports/diagnostic/download renders 65 interactive .report-page HTML sections with SVG charts', async () => {
      const res = await fetch(`${baseUrl}/reports/diagnostic/download?preview=true`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      assert.strictEqual(res.status, 200);
      assert.ok(res.headers.get('content-type')?.includes('text/html'));
      const html = await res.text();
      const pageMatches = html.match(/class="report-page"/g) || [];
      assert.strictEqual(pageMatches.length, 65, `Expected 65 report pages, got ${pageMatches.length}`);
      assert.ok(html.includes('id="page-1"') && html.includes('id="page-65"'), 'Pages 1..65 IDs must exist');
      assert.ok(html.includes('href="#page-3"'), 'Master TOC anchor link must exist');
      assert.ok(html.includes('href="#page-4"'), 'Dashboard anchor link must exist');
      assert.ok(html.includes('href="#page-55"'), '90-Day Plan anchor link must exist');
      assert.ok(html.includes('Cognitive Profile Radar Chart'), 'Radar SVG chart must be rendered');
      assert.ok(html.includes('Response Distribution Donut'), 'Donut SVG chart must be rendered');
      assert.ok(html.includes('Dimension Comparison Bar Chart'), 'Bar SVG chart must be rendered');
      assert.ok(html.includes('Overall Accuracy Gauge'), 'Radial gauge SVG must be rendered');
      assert.ok(html.includes('Meera Nair'), 'HTML should include candidate name');
      assert.ok(html.includes('78%'), 'HTML should include real overall score');
      assert.ok(!html.includes('Alex Rivera'), 'Mock candidate name must never appear');
      assert.ok(!/scholarship|visa checklist/i.test(html), 'Universal report must not mention scholarships or visa checklists');
    });
  } finally {
    await PreTestIntake.deleteMany({ userId: testUserId }).catch(() => {});
    await AssessmentResult.deleteMany({ attemptId }).catch(() => {});
    await TestAttempt.deleteMany({ candidateId: testUserId }).catch(() => {});
    await StudentProfile.deleteMany({ userId: testUserId }).catch(() => {});
    server.close();
    await disconnectDatabase();
  }

  console.log(`\nSummary: ${passedCount} passed, ${failedCount} failed.`);
  if (failedCount > 0) {
    process.exit(1);
  }
}

runReportsTests().catch((err) => {
  console.error('Reports test runner failed:', err);
  process.exit(1);
});
