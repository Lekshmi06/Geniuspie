import dotenv from 'dotenv';
dotenv.config({ path: 'backend/.env' });
process.env.NODE_ENV = 'test';
process.env.DISABLE_LIVE_GEMINI_WEB = 'true';

import assert from 'assert';
import type { Server } from 'http';
import type { AddressInfo } from 'net';
import { getProficiencyTier } from '@geniuspie/shared';
import { connectDatabase, disconnectDatabase } from '../src/config/database';
import { createApp } from '../src/app';
import { signJwt } from '../src/modules/auth';
import { TestAttempt } from '../src/modules/results/attempt.model';
import { AssessmentResult } from '../src/modules/results/result.model';
import { Question } from '../src/modules/questions/question.model';
import { StudentProfile } from '../src/modules/knowledge-graph/student-profile.model';

async function runResultPipelineTests(): Promise<void> {
  console.log('--- [GeniusPie Result Pipeline & Attempt Integrity Tests] ---\n');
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
  const userIdA = `res-test-a-${ts}`;
  const userIdB = `res-test-b-${ts}`;
  const tokenA = signJwt({ sub: userIdA, email: `${userIdA}@geniuspie.test`, role: 'USER' });
  const tokenB = signJwt({ sub: userIdB, email: `${userIdB}@geniuspie.test`, role: 'USER' });

  const app = createApp();
  const server: Server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  const createdAttemptIds: string[] = [];
  const createdFixtureCodes: string[] = [];

  try {
    // Start a real 10-question session for User A FIRST
    const startRes = await fetch(`${baseUrl}/questions/candidate-session?ageGroup=13-plus&limit=10`, {
      headers: { Authorization: `Bearer ${tokenA}` }
    });
    assert.strictEqual(startRes.status, 200);
    const startBody = await startRes.json();
    const attemptIdA: string = startBody.data.attemptId;
    createdAttemptIds.push(attemptIdA);
    const assignedQuestions: Array<{
      id: string;
      questionContent: { options: Array<{ id: string; text: string }> };
    }> = startBody.data.questions;
    assert.strictEqual(assignedQuestions.length, 10);

    // Create an isolated deterministic unassigned question fixture AFTER session creation
    const unassignedDoc = await Question.create({
      questionCode: `TEST-UNASSIGNED-${ts}`,
      title: 'Isolated Unassigned Fixture',
      instructions: 'Select A.',
      assessmentType: 'genius_test_v1',
      category: 'logical_deduction',
      dimension: 'logical_deduction',
      difficulty: 'easy',
      interactionType: 'multiple_choice',
      questionType: 'multiple_choice',
      supportedAgeGroups: [{ minAge: 13, maxAge: 99, label: 'Standard' }],
      status: 'approved',
      questionContent: {
        promptText: 'Isolated test prompt?',
        options: [
          { id: 'opt_a', text: 'Yes' },
          { id: 'opt_b', text: 'No' }
        ]
      },
      expectedResponse: { correctOptionId: 'opt_a', explanation: 'A is correct.' }
    });
    createdFixtureCodes.push(unassignedDoc.questionCode);
    const unassignedQId = unassignedDoc._id.toString();

    const q0 = assignedQuestions[0]!;
    const q1 = assignedQuestions[1]!;
    const q0ValidOpt = q0.questionContent.options[0]!.id;
    const q0AltOpt = q0.questionContent.options[1]!.id;
    const q1ValidOpt = q1.questionContent.options[0]!.id;

    // 1. Valid answer saving & valid update during active attempt
    await test('1. Valid answer saving and updating during active attempt succeeds (200)', async () => {
      const save1 = await fetch(`${baseUrl}/attempts/${attemptIdA}/answers`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
        body: JSON.stringify({
          answers: [{ questionId: q0.id, selectedOptionId: q0ValidOpt, timeSpentMs: 1200 }]
        })
      });
      assert.strictEqual(save1.status, 200);
      const b1 = await save1.json();
      assert.strictEqual(b1.data.answersSaved, 1);

      const save2 = await fetch(`${baseUrl}/attempts/${attemptIdA}/answers`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
        body: JSON.stringify({
          answers: [{ questionId: q0.id, selectedOptionId: q0AltOpt, timeSpentMs: 1800 }]
        })
      });
      assert.strictEqual(save2.status, 200);
      const b2 = await save2.json();
      assert.strictEqual(b2.data.answersSaved, 1);
      assert.strictEqual(b2.data.answers[0].selectedOptionId, q0AltOpt);
    });

    // 2. Unauthorized question injection during answer saving (no partial DB mutation)
    await test('2. Unauthorized question injection during PATCH /answers returns 400 without mutating DB', async () => {
      const res = await fetch(`${baseUrl}/attempts/${attemptIdA}/answers`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
        body: JSON.stringify({
          answers: [
            { questionId: q1.id, selectedOptionId: q1ValidOpt },
            { questionId: unassignedQId, selectedOptionId: 'opt_a' }
          ]
        })
      });
      assert.strictEqual(res.status, 400);
      const body = await res.json();
      assert.strictEqual(body.error.code, 'VALIDATION_ERROR');

      const attemptDoc = await TestAttempt.findOne({ attemptId: attemptIdA }).exec();
      assert.strictEqual(attemptDoc?.answers.length, 1, 'Rejected batch must not partially save q1');
    });

    // 3. Invalid selectedOptionId on PATCH /answers
    await test('3. Invalid selectedOptionId on PATCH /answers returns 400 VALIDATION_ERROR without leaking keys', async () => {
      const res = await fetch(`${baseUrl}/attempts/${attemptIdA}/answers`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
        body: JSON.stringify({
          answers: [{ questionId: q1.id, selectedOptionId: 'fabricated_option_xyz' }]
        })
      });
      assert.strictEqual(res.status, 400);
      const body = await res.json();
      assert.strictEqual(body.error.code, 'VALIDATION_ERROR');
      assert.ok(!JSON.stringify(body).includes('expectedResponse'));
    });

    // 4. Duplicate / conflicting answers in single PATCH /answers batch
    await test('4. Duplicate questionId in single PATCH /answers batch returns 400 VALIDATION_ERROR', async () => {
      const res = await fetch(`${baseUrl}/attempts/${attemptIdA}/answers`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
        body: JSON.stringify({
          answers: [
            { questionId: q1.id, selectedOptionId: q1ValidOpt },
            { questionId: q1.id, selectedOptionId: q1.questionContent.options[1]!.id }
          ]
        })
      });
      assert.strictEqual(res.status, 400);
      const body = await res.json();
      assert.strictEqual(body.error.code, 'VALIDATION_ERROR');
    });

    // 5. Cross-user attempt access (IDOR)
    await test('5. Cross-user PATCH /answers and POST /submit return 404 ATTEMPT_NOT_FOUND', async () => {
      const idorSave = await fetch(`${baseUrl}/attempts/${attemptIdA}/answers`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenB}` },
        body: JSON.stringify({
          answers: [{ questionId: q1.id, selectedOptionId: q1ValidOpt }]
        })
      });
      assert.strictEqual(idorSave.status, 404);

      const idorSubmit = await fetch(`${baseUrl}/attempts/${attemptIdA}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenB}` },
        body: JSON.stringify({})
      });
      assert.strictEqual(idorSubmit.status, 404);
    });

    // 6. Unauthorized question injection & expanding questionIds on POST /submit (no partial mutation)
    await test('6. Client attempts to inject/expand questionIds on POST /submit return 400 without mutating status', async () => {
      const injQIds = await fetch(`${baseUrl}/attempts/${attemptIdA}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
        body: JSON.stringify({
          answers: { [q0.id]: q0ValidOpt },
          questionIds: [...assignedQuestions.map((q) => q.id), unassignedQId]
        })
      });
      assert.strictEqual(injQIds.status, 400);

      const injAns = await fetch(`${baseUrl}/attempts/${attemptIdA}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
        body: JSON.stringify({
          answers: { [unassignedQId]: 'opt_a' }
        })
      });
      assert.strictEqual(injAns.status, 400);

      const invalidOptSubmit = await fetch(`${baseUrl}/attempts/${attemptIdA}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
        body: JSON.stringify({
          answers: { [q0.id]: 'fake_opt_999' }
        })
      });
      assert.strictEqual(invalidOptSubmit.status, 400);

      const attemptDoc = await TestAttempt.findOne({ attemptId: attemptIdA }).exec();
      assert.strictEqual(attemptDoc?.status, 'in_progress', 'Rejected submit must not mark attempt submitted');
    });

    // 7. Legitimate partial submission & deterministic scoring on original assigned question set
    let firstResultId = '';
    await test('7. Valid partial submission scores all 10 assigned questions accurately', async () => {
      const dbQs = await Question.find({ _id: { $in: assignedQuestions.map((q) => q.id) } }).exec();
      const dbMap = new Map(dbQs.map((d) => [d._id.toString(), d]));
      const expected0 = String((dbMap.get(q0.id)?.expectedResponse as { correctOptionId?: string })?.correctOptionId || '');
      const expected1 = String((dbMap.get(q1.id)?.expectedResponse as { correctOptionId?: string })?.correctOptionId || '');

      const submitRes = await fetch(`${baseUrl}/attempts/${attemptIdA}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
        body: JSON.stringify({
          answers: {
            [q0.id]: expected0,
            [q1.id]: expected1
          },
          questionIds: assignedQuestions.map((q) => q.id)
        })
      });
      assert.strictEqual(submitRes.status, 200);
      const body = await submitRes.json();
      assert.strictEqual(body.success, true);
      firstResultId = body.data.resultId;
      assert.strictEqual(body.data.totalQuestions, 10);
      assert.strictEqual(body.data.attemptedCount, 2);
      assert.strictEqual(body.data.correctCount, 2);
      assert.strictEqual(body.data.unansweredCount, 8);
      assert.strictEqual(body.data.overallPercentage, 20);
      assert.strictEqual(body.data.overallTier, getProficiencyTier(20));
    });

    // 8. Modification of completed attempt rejected (409) & repeated submission is idempotent
    await test('8. Completed attempt rejects PATCH /answers (409) and repeated POST /submit is idempotent', async () => {
      const saveAfter = await fetch(`${baseUrl}/attempts/${attemptIdA}/answers`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
        body: JSON.stringify({
          answers: [{ questionId: q0.id, selectedOptionId: q0ValidOpt }]
        })
      });
      assert.strictEqual(saveAfter.status, 409);
      const saveErr = await saveAfter.json();
      assert.strictEqual(saveErr.error.code, 'ATTEMPT_ALREADY_SUBMITTED');

      const resubmit = await fetch(`${baseUrl}/attempts/${attemptIdA}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
        body: JSON.stringify({})
      });
      assert.strictEqual(resubmit.status, 200);
      const resubmitBody = await resubmit.json();
      assert.strictEqual(resubmitBody.data.resultId, firstResultId);

      const count = await AssessmentResult.countDocuments({ attemptId: attemptIdA });
      assert.strictEqual(count, 1);
    });

    // 9. Concurrent submissions produce single result without conflicting writes
    await test('9. Concurrent POST /submit requests produce a single consistent AssessmentResult', async () => {
      const s2 = await fetch(`${baseUrl}/questions/candidate-session?ageGroup=13-plus&limit=5`, {
        headers: { Authorization: `Bearer ${tokenA}` }
      });
      const s2Body = await s2.json();
      const attId2: string = s2Body.data.attemptId;
      createdAttemptIds.push(attId2);
      const firstQ = s2Body.data.questions[0];

      const [r1, r2] = await Promise.all([
        fetch(`${baseUrl}/attempts/${attId2}/submit`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
          body: JSON.stringify({
            answers: { [firstQ.id]: firstQ.questionContent.options[0].id }
          })
        }),
        fetch(`${baseUrl}/attempts/${attId2}/submit`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
          body: JSON.stringify({
            answers: { [firstQ.id]: firstQ.questionContent.options[0].id }
          })
        })
      ]);

      assert.strictEqual(r1.status, 200);
      assert.strictEqual(r2.status, 200);
      const b1 = await r1.json();
      const b2 = await r2.json();
      assert.strictEqual(b1.data.resultId, b2.data.resultId);
      const count = await AssessmentResult.countDocuments({ attemptId: attId2 });
      assert.strictEqual(count, 1);
    });

    // 10. Typed answerPayload normalization & mismatch rejection
    await test('10. Typed single_choice answerPayload saves cleanly while mismatched ordered_sequence is rejected (400)', async () => {
      const s3 = await fetch(`${baseUrl}/questions/candidate-session?ageGroup=13-plus&limit=5`, {
        headers: { Authorization: `Bearer ${tokenA}` }
      });
      const s3Body = await s3.json();
      const attId3: string = s3Body.data.attemptId;
      createdAttemptIds.push(attId3);
      const qSample = s3Body.data.questions[0];
      const optId = qSample.questionContent.options[0].id;

      const typedOk = await fetch(`${baseUrl}/attempts/${attId3}/answers`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
        body: JSON.stringify({
          answers: [
            {
              questionId: qSample.id,
              answerPayload: { responseType: 'single_choice', selectedOptionId: optId }
            }
          ]
        })
      });
      assert.strictEqual(typedOk.status, 200);
      const typedOkBody = await typedOk.json();
      assert.strictEqual(typedOkBody.data.answers[0].selectedOptionId, optId);

      const mismatchRes = await fetch(`${baseUrl}/attempts/${attId3}/answers`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
        body: JSON.stringify({
          answers: [
            {
              questionId: qSample.id,
              answerPayload: { responseType: 'ordered_sequence', orderedItemIds: ['i1', 'i2'] }
            }
          ]
        })
      });
      assert.strictEqual(mismatchRes.status, 400);
    });
  } finally {
    await AssessmentResult.deleteMany({ attemptId: { $in: createdAttemptIds } }).catch(() => {});
    await TestAttempt.deleteMany({ candidateId: { $in: [userIdA, userIdB] } }).catch(() => {});
    await StudentProfile.deleteMany({ userId: { $in: [userIdA, userIdB] } }).catch(() => {});
    await Question.deleteMany({ questionCode: { $in: createdFixtureCodes } }).catch(() => {});
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await disconnectDatabase();
  }

  console.log(`\n----------------------------------------------`);
  console.log(`Results: ${passedCount} passed, ${failedCount} failed`);
  if (failedCount > 0) {
    process.exit(1);
  }
}

runResultPipelineTests().catch((err) => {
  console.error('Result pipeline test runner failed:', err);
  process.exit(1);
});
