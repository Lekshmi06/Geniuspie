import dotenv from 'dotenv';
dotenv.config({ path: 'backend/.env' });
process.env.NODE_ENV = 'test';
process.env.DISABLE_LIVE_GEMINI_WEB = 'true';

import assert from 'assert';
import type { Server } from 'http';
import type { AddressInfo } from 'net';
import { candidateQuestionSchema } from '@geniuspie/shared';
import { connectDatabase, disconnectDatabase } from '../src/config/database';
import { createApp } from '../src/app';
import { signJwt } from '../src/modules/auth';
import {
  getCandidateSessionQuestions,
  toCandidateQuestionDTO,
  DraftAccessForbiddenError
} from '../src/modules/questions/question.service';
import { Question } from '../src/modules/questions/question.model';
import { TestAttempt } from '../src/modules/results/attempt.model';
import { AssessmentResult } from '../src/modules/results/result.model';
import { StudentProfile } from '../src/modules/knowledge-graph/student-profile.model';

async function runCandidateSessionTests(): Promise<void> {
  console.log('--- [GeniusPie Candidate Session & DTO Sanitization Integration Tests] ---\n');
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

  const ts = Date.now();
  const userIdA = `cand-test-a-${ts}`;
  const tokenA = signJwt({ sub: userIdA, email: `${userIdA}@geniuspie.test`, role: 'USER' });

  const app = createApp();
  const server: Server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  try {
    console.log('Group 1: Candidate DTO Sanitization & Answer Key Protection:');

    await test('toCandidateQuestionDTO strips expectedResponse, scoringReference, reviewNotes, and explanations', async () => {
      const sample = await Question.findOne({
        status: 'approved',
        assessmentType: 'genius_test_v1'
      }).exec();
      assert.ok(sample, 'Expected at least one approved genius_test_v1 question in database.');

      const candidateDto = toCandidateQuestionDTO(sample);
      const parseResult = candidateQuestionSchema.safeParse(candidateDto);
      assert.strictEqual(
        parseResult.success,
        true,
        `Candidate DTO schema validation failed: ${
          !parseResult.success ? JSON.stringify(parseResult.error.issues) : ''
        }`
      );

      const rawDto = candidateDto as unknown as Record<string, unknown>;
      assert.strictEqual('expectedResponse' in rawDto, false);
      assert.strictEqual('scoringReference' in rawDto, false);
      assert.strictEqual('reviewNotes' in rawDto, false);
      assert.strictEqual('status' in rawDto, false);
      assert.strictEqual('explanation' in candidateDto.questionContent, false);
      assert.ok(candidateDto.questionContent.options.length >= 2);
    });

    console.log('\nGroup 2: Blueprint Session Assembly & Production Draft Guard:');

    await test('Service retrieves 30 approved questions for 13-plus and 7-12 with no duplicates', async () => {
      const [std, jnr] = await Promise.all([
        getCandidateSessionQuestions({ ageGroup: '13-plus', limit: 30 }, userIdA),
        getCandidateSessionQuestions({ ageGroup: '7-12', limit: 30 }, userIdA)
      ]);

      assert.strictEqual(std.total, 30);
      assert.strictEqual(std.themeVariant, 'standard');
      assert.strictEqual(std.isPreviewMode, false);
      assert.strictEqual(new Set(std.questions.map((q) => q.id)).size, 30);

      assert.strictEqual(jnr.total, 30);
      assert.strictEqual(jnr.themeVariant, 'junior');
      assert.strictEqual(jnr.isPreviewMode, false);
      assert.strictEqual(new Set(jnr.questions.map((q) => q.id)).size, 30);
    });

    await test('Blocks draft question retrieval when NODE_ENV is production', async () => {
      const originalNodeEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';
      try {
        let threwForbidden = false;
        try {
          await getCandidateSessionQuestions({ previewDrafts: true }, userIdA);
        } catch (err) {
          if (err instanceof DraftAccessForbiddenError) threwForbidden = true;
        }
        assert.strictEqual(threwForbidden, true, 'Expected DraftAccessForbiddenError in production');
      } finally {
        process.env.NODE_ENV = originalNodeEnv;
      }
    });

    console.log('\nGroup 3: Authenticated HTTP Candidate Session & Envelope:');

    await test('GET /api/v1/questions/candidate-session rejects unauthenticated requests (401)', async () => {
      const res = await fetch(`${baseUrl}/questions/candidate-session?ageGroup=13-plus&limit=30`);
      assert.strictEqual(res.status, 401);
      const body = await res.json();
      assert.strictEqual(body.success, false);
      assert.strictEqual(body.error.code, 'UNAUTHORIZED');
    });

    await test('GET /api/v1/questions/candidate-session returns 200, sanitized DTOs, and persists TestAttempt with JWT', async () => {
      const res = await fetch(`${baseUrl}/questions/candidate-session?ageGroup=13-plus&limit=30`, {
        headers: { Authorization: `Bearer ${tokenA}` }
      });
      assert.strictEqual(res.status, 200);
      const body = await res.json();
      assert.strictEqual(body.success, true);
      assert.ok(body.data.attemptId);
      assert.strictEqual(body.data.questions.length, 30);

      for (const q of body.data.questions as Array<Record<string, unknown>>) {
        assert.strictEqual('expectedResponse' in q, false);
        assert.strictEqual('scoringReference' in q, false);
        assert.strictEqual('reviewNotes' in q, false);
      }

      const attemptDoc = await TestAttempt.findOne({ attemptId: body.data.attemptId }).exec();
      assert.ok(attemptDoc);
      assert.strictEqual(attemptDoc.candidateId, userIdA);
      assert.strictEqual(attemptDoc.status, 'in_progress');
      assert.strictEqual(attemptDoc.questionIds.length, 30);
    });

    await test('GET /api/v1/questions/candidate-session?ageGroup=7-12 returns themeVariant junior', async () => {
      const res = await fetch(`${baseUrl}/questions/candidate-session?ageGroup=7-12&limit=30`, {
        headers: { Authorization: `Bearer ${tokenA}` }
      });
      assert.strictEqual(res.status, 200);
      const body = await res.json();
      assert.strictEqual(body.data.ageGroup, '7-12');
      assert.strictEqual(body.data.themeVariant, 'junior');
      assert.strictEqual(body.data.questions.length, 30);
    });

    await test('Capability negotiation: v2 exposes allowlisted candidateContent without answer keys, v1 skips interactive items', async () => {
      const interactiveDoc = await Question.create({
        questionCode: `TEST-INTERACTIVE-DND-${ts}`,
        title: 'Interactive Drag Order Fixture',
        instructions: 'Order the steps.',
        assessmentType: 'genius_test_v1',
        category: 'logical_deduction',
        dimension: 'logical_deduction',
        difficulty: 'easy',
        interactionType: 'drag_drop_order',
        questionType: 'drag_drop_order',
        supportedAgeGroups: [{ minAge: 13, maxAge: 99, label: 'Standard' }],
        status: 'approved',
        questionContent: {
          promptText: 'Arrange Design, Code, Test',
          items: [
            { id: 'i1', text: 'Design' },
            { id: 'i2', text: 'Code' },
            { id: 'i3', text: 'Test' }
          ],
          orientation: 'vertical'
        },
        expectedResponse: {
          expectedOrder: ['i1', 'i2', 'i3'],
          explanation: 'Design comes first.'
        }
      });

      try {
        const v2Dto = toCandidateQuestionDTO(interactiveDoc, { contractVersion: 'v2' });
        assert.strictEqual(v2Dto.contractVersion, 'v2');
        assert.strictEqual(v2Dto.interactionMode, 'interactive');
        assert.strictEqual(v2Dto.candidateContent?.type, 'drag_drop_order');
        assert.strictEqual('expectedResponse' in (v2Dto as unknown as Record<string, unknown>), false);
        assert.strictEqual(
          'expectedOrder' in ((v2Dto.candidateContent || {}) as Record<string, unknown>),
          false
        );

        const v1Session = await fetch(
          `${baseUrl}/questions/candidate-session?ageGroup=13-plus&limit=100`,
          { headers: { Authorization: `Bearer ${tokenA}` } }
        );
        const v1Body = await v1Session.json();
        const v1Ids = new Set((v1Body.data.questions as Array<{ id: string }>).map((q) => q.id));
        assert.strictEqual(
          v1Ids.has(interactiveDoc._id.toString()),
          false,
          'Legacy v1 client must not receive interactive drag_drop_order items'
        );
      } finally {
        await Question.deleteOne({ _id: interactiveDoc._id }).catch(() => {});
      }
    });
  } finally {
    await TestAttempt.deleteMany({ candidateId: userIdA }).catch(() => {});
    await AssessmentResult.deleteMany({ attemptId: { $regex: /^att_/ } }).where('candidateId').equals(userIdA).catch(() => {});
    await StudentProfile.deleteMany({ userId: userIdA }).catch(() => {});
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await disconnectDatabase();
  }

  console.log(`\n----------------------------------------------`);
  console.log(`Results: ${passedCount} passed, ${failedCount} failed`);
  if (failedCount > 0) {
    process.exit(1);
  }
}

runCandidateSessionTests().catch((err) => {
  console.error('Candidate session test runner failed:', err);
  process.exit(1);
});
