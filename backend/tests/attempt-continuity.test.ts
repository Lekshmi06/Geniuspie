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
import { TestAttempt } from '../src/modules/results/attempt.model';
import { AssessmentResult } from '../src/modules/results/result.model';
import { Question } from '../src/modules/questions/question.model';
import { StudentProfile } from '../src/modules/knowledge-graph/student-profile.model';
import { updateQuestion, updateQuestionStatus } from '../src/modules/questions/question.service';

async function runAttemptContinuityTests(): Promise<void> {
  console.log('--- [GeniusPie Step 4: Auto-Save, Resume, Concurrency & Timing Tests] ---\n');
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
  const userIdA = `cont-a-${ts}`;
  const userIdB = `cont-b-${ts}`;
  const tokenA = signJwt({ sub: userIdA, email: `${userIdA}@geniuspie.test`, role: 'USER' });
  const tokenB = signJwt({ sub: userIdB, email: `${userIdB}@geniuspie.test`, role: 'USER' });

  const app = createApp();
  const server: Server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  const createdAttemptIds: string[] = [];
  const createdQuestionCodes: string[] = [];

  try {
    // 1. Start session with duplicate prevention & clientRequestId idempotency
    let attemptIdA = '';
    let questionsA: Array<{ id: string; questionContent: { options: Array<{ id: string }> } }> = [];

    await test('1 & 9. Start session prevents accidental duplicate attempts & honors clientRequestId', async () => {
      const reqId = `req-${ts}`;
      const res1 = await fetch(
        `${baseUrl}/questions/candidate-session?ageGroup=13-plus&limit=6&clientRequestId=${reqId}`,
        { headers: { Authorization: `Bearer ${tokenA}` } }
      );
      assert.strictEqual(res1.status, 200);
      const b1 = await res1.json();
      attemptIdA = b1.data.attemptId;
      createdAttemptIds.push(attemptIdA);
      questionsA = b1.data.questions;
      assert.strictEqual(questionsA.length, 6);
      assert.strictEqual(b1.data.resumed, false);
      assert.strictEqual(b1.data.timing.mode, 'untimed');

      // Repeated start without startNew=true resumes same attempt
      const res2 = await fetch(
        `${baseUrl}/questions/candidate-session?ageGroup=13-plus&limit=6`,
        { headers: { Authorization: `Bearer ${tokenA}` } }
      );
      assert.strictEqual(res2.status, 200);
      const b2 = await res2.json();
      assert.strictEqual(b2.data.attemptId, attemptIdA);
      assert.strictEqual(b2.data.resumed, true);
    });

    await test('1, 3, 13 & 19. Active attempt discovery & resume preserve order, untimed config, and strip answer keys', async () => {
      const res = await fetch(`${baseUrl}/attempts/active`, {
        headers: { Authorization: `Bearer ${tokenA}` }
      });
      assert.strictEqual(res.status, 200);
      const body = await res.json();
      const active = body.data.activeAttempt;
      assert.ok(active);
      assert.strictEqual(active.attemptId, attemptIdA);
      assert.deepStrictEqual(
        active.questions.map((q: { id: string }) => q.id),
        questionsA.map((q) => q.id)
      );
      assert.strictEqual(active.timing.mode, 'untimed');
      assert.strictEqual(active.timing.expiresAt, null);
      assert.strictEqual(active.timing.remainingMs, null);

      for (const q of active.questions) {
        assert.strictEqual('expectedResponse' in q, false);
        assert.strictEqual('scoringReference' in q, false);
        assert.strictEqual('reviewNotes' in q, false);
        assert.strictEqual('explanation' in q.questionContent, false);
      }
    });

    await test('2. Attempt ownership prevents User B from reading User A attempt', async () => {
      const res = await fetch(`${baseUrl}/attempts/${attemptIdA}`, {
        headers: { Authorization: `Bearer ${tokenB}` }
      });
      assert.strictEqual(res.status, 404);
    });

    const q0 = questionsA[0]!;
    const q1 = questionsA[1]!;
    const q2 = questionsA[2]!;
    const q0OptA = q0.questionContent.options[0]!.id;
    const q0OptB = q0.questionContent.options[1]!.id;
    const q1OptA = q1.questionContent.options[0]!.id;
    const q2OptA = q2.questionContent.options[0]!.id;

    await test('5 & 6. Concurrent incremental saves for different questions do not lose updates', async () => {
      const [r1, r2] = await Promise.all([
        fetch(`${baseUrl}/attempts/${attemptIdA}/answers`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
          body: JSON.stringify({
            answers: { questionId: q0.id, selectedOptionId: q0OptA, timeSpentMs: 1200 },
            lastVisitedQuestionIndex: 1
          })
        }),
        fetch(`${baseUrl}/attempts/${attemptIdA}/answers`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
          body: JSON.stringify({
            answers: { questionId: q1.id, selectedOptionId: q1OptA, timeSpentMs: 2400 },
            lastVisitedQuestionIndex: 2
          })
        })
      ]);
      assert.strictEqual(r1.status, 200);
      assert.strictEqual(r2.status, 200);

      const resumeRes = await fetch(`${baseUrl}/attempts/${attemptIdA}`, {
        headers: { Authorization: `Bearer ${tokenA}` }
      });
      assert.strictEqual(resumeRes.status, 200);
      const resumeBody = await resumeRes.json();
      const savedIds = new Set(resumeBody.data.answers.map((a: { questionId: string }) => a.questionId));
      assert.strictEqual(savedIds.has(q0.id), true);
      assert.strictEqual(savedIds.has(q1.id), true);
    });

    await test('7, 8 & 12. Stale clientSequence is ignored, duplicate saves avoid DB write, and typed answerPayload works', async () => {
      // Save newer sequence 10 with typed answerPayload
      const newerRes = await fetch(`${baseUrl}/attempts/${attemptIdA}/answers`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
        body: JSON.stringify({
          answers: {
            questionId: q0.id,
            answerPayload: { responseType: 'single_choice', selectedOptionId: q0OptB },
            timeSpentMs: 3000,
            clientSequence: 10
          }
        })
      });
      assert.strictEqual(newerRes.status, 200);
      const newerBody = await newerRes.json();
      const revAfterNewer = newerBody.data.saveRevision;

      // Duplicate identical save should not increment saveRevision
      const dupRes = await fetch(`${baseUrl}/attempts/${attemptIdA}/answers`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
        body: JSON.stringify({
          answers: {
            questionId: q0.id,
            answerPayload: { responseType: 'single_choice', selectedOptionId: q0OptB },
            timeSpentMs: 3000,
            clientSequence: 10
          }
        })
      });
      assert.strictEqual(dupRes.status, 200);
      const dupBody = await dupRes.json();
      assert.strictEqual(dupBody.data.saveRevision, revAfterNewer);
      assert.strictEqual(dupBody.data.answersChanged, 0);

      // Stale sequence 5 trying to revert q0 to q0OptA must be ignored
      const staleRes = await fetch(`${baseUrl}/attempts/${attemptIdA}/answers`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
        body: JSON.stringify({
          answers: {
            questionId: q0.id,
            selectedOptionId: q0OptA,
            clientSequence: 5
          }
        })
      });
      assert.strictEqual(staleRes.status, 200);

      const checkRes = await fetch(`${baseUrl}/attempts/${attemptIdA}`, {
        headers: { Authorization: `Bearer ${tokenA}` }
      });
      const checkBody = await checkRes.json();
      const q0Saved = checkBody.data.answers.find((a: { questionId: string }) => a.questionId === q0.id);
      assert.strictEqual(q0Saved.selectedOptionId, q0OptB);
      assert.strictEqual(q0Saved.timeSpentMs, 3000);
    });

    await test('4 & 10. Resume after refresh restores saved answers and lastVisitedQuestionIndex', async () => {
      const res = await fetch(`${baseUrl}/attempts/${attemptIdA}`, {
        headers: { Authorization: `Bearer ${tokenA}` }
      });
      assert.strictEqual(res.status, 200);
      const body = await res.json();
      assert.strictEqual(body.data.progress.answeredCount, 2);
      assert.ok(body.data.lastVisitedQuestionIndex !== undefined);
    });

    await test('11, 16, 17 & 18. Submit with pending answers, block post-submit PATCH, and recover idempotently from committed answers', async () => {
      const submitRes = await fetch(`${baseUrl}/attempts/${attemptIdA}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
        body: JSON.stringify({
          answers: [{ questionId: q2.id, selectedOptionId: q2OptA, timeSpentMs: 1500 }],
          questionIds: questionsA.map((q) => q.id)
        })
      });
      assert.strictEqual(submitRes.status, 200);
      const submitBody = await submitRes.json();
      assert.strictEqual(submitBody.data.attemptedCount, 3);

      // Post-submit PATCH rejected with 409
      const postPatch = await fetch(`${baseUrl}/attempts/${attemptIdA}/answers`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
        body: JSON.stringify({
          answers: { questionId: q2.id, selectedOptionId: q2OptA }
        })
      });
      assert.strictEqual(postPatch.status, 409);

      // Simulate mid-flight failure: delete AssessmentResult while TestAttempt stays 'submitted'
      await AssessmentResult.deleteOne({ attemptId: attemptIdA }).exec();

      // Retry submit with tampered different answers — recovery must ignore them and score committed answers (3 attempted)
      const q3 = questionsA[3]!;
      const q3Opt = q3.questionContent.options[0]!.id;
      const recoverRes = await fetch(`${baseUrl}/attempts/${attemptIdA}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
        body: JSON.stringify({
          answers: [{ questionId: q3.id, selectedOptionId: q3Opt }],
          questionIds: questionsA.map((q) => q.id)
        })
      });
      assert.strictEqual(recoverRes.status, 200);
      const recoverBody = await recoverRes.json();
      assert.strictEqual(recoverBody.data.attemptedCount, 3);
    });

    await test('14 & 15. Timed assessment persists expiresAt across resume and rejects expired saves/submits with 409', async () => {
      const timedStart = await fetch(
        `${baseUrl}/questions/candidate-session?ageGroup=13-plus&limit=4&startNew=true&timeLimitMs=60000`,
        { headers: { Authorization: `Bearer ${tokenA}` } }
      );
      assert.strictEqual(timedStart.status, 200);
      const timedBody = await timedStart.json();
      const timedAttemptId = timedBody.data.attemptId as string;
      createdAttemptIds.push(timedAttemptId);
      assert.strictEqual(timedBody.data.timing.mode, 'assessment_timed');
      assert.ok(timedBody.data.timing.expiresAt);
      assert.ok(timedBody.data.timing.remainingMs > 0 && timedBody.data.timing.remainingMs <= 60000);

      // Resume preserves exact expiresAt
      const resumeTimed = await fetch(`${baseUrl}/attempts/${timedAttemptId}`, {
        headers: { Authorization: `Bearer ${tokenA}` }
      });
      const resumeTimedBody = await resumeTimed.json();
      assert.strictEqual(resumeTimedBody.data.timing.expiresAt, timedBody.data.timing.expiresAt);

      // Force expiresAt into the past (beyond grace window)
      await TestAttempt.updateOne(
        { attemptId: timedAttemptId },
        { $set: { expiresAt: new Date(Date.now() - 30_000) } }
      ).exec();

      const expiredPatch = await fetch(`${baseUrl}/attempts/${timedAttemptId}/answers`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
        body: JSON.stringify({
          answers: {
            questionId: timedBody.data.questions[0].id,
            selectedOptionId: timedBody.data.questions[0].questionContent.options[0].id
          }
        })
      });
      assert.strictEqual(expiredPatch.status, 409);
      const expiredPatchBody = await expiredPatch.json();
      assert.strictEqual(expiredPatchBody.error.code, 'ATTEMPT_EXPIRED');

      // Active attempt discovery should not return expired attempt
      const activeAfterExpire = await fetch(`${baseUrl}/attempts/active`, {
        headers: { Authorization: `Bearer ${tokenA}` }
      });
      const activeAfterBody = await activeAfterExpire.json();
      assert.strictEqual(activeAfterBody.data.activeAttempt, null);
    });

    await test('Task 1 regressions: updateQuestion/approval validates typed payload & Attempt rejects malformed Mixed answerPayload', async () => {
      const fixture = await Question.create({
        questionCode: `STEP4-FIXTURE-${ts}`,
        title: 'Step 4 Validation Fixture',
        instructions: 'Pick A.',
        assessmentType: 'genius_test_v1',
        category: 'logical_deduction',
        dimension: 'logical_deduction',
        difficulty: 'easy',
        interactionType: 'multiple_choice',
        questionType: 'multiple_choice',
        supportedAgeGroups: [{ minAge: 13, maxAge: 99, label: 'Standard' }],
        status: 'draft',
        questionContent: {
          promptText: 'Test?',
          options: [
            { id: 'opt_a', text: 'A' },
            { id: 'opt_b', text: 'B' }
          ]
        },
        expectedResponse: { correctOptionId: 'opt_a' }
      });
      createdQuestionCodes.push(fixture.questionCode);

      // Update with mismatched correctOptionId must fail
      await assert.rejects(
        () =>
          updateQuestion(fixture._id.toString(), {
            expectedResponse: { correctOptionId: 'opt_nonexistent' }
          }),
        /validation/i
      );

      // Corrupt expectedResponse directly in DB and confirm approval rejects it
      await Question.updateOne(
        { _id: fixture._id },
        { $set: { expectedResponse: { correctOptionId: 'opt_missing' } } }
      ).exec();
      await assert.rejects(
        () => updateQuestionStatus(fixture._id.toString(), { status: 'approved' }),
        /validation/i
      );

      // Malformed answerPayload in TestAttempt Mongoose model must fail validation
      const badAttempt = new TestAttempt({
        attemptId: `bad_att_${ts}`,
        candidateId: userIdA,
        ageGroup: '13-plus',
        themeVariant: 'standard',
        status: 'in_progress',
        questionIds: [fixture._id.toString()],
        answers: [
          {
            questionId: fixture._id.toString(),
            answerPayload: { responseType: 'unknown_hack', bogus: 123 } as never
          }
        ]
      });
      await assert.rejects(() => badAttempt.validate());
    });
  } finally {
    if (createdAttemptIds.length > 0) {
      await TestAttempt.deleteMany({ attemptId: { $in: createdAttemptIds } }).exec();
      await AssessmentResult.deleteMany({ attemptId: { $in: createdAttemptIds } }).exec();
    }
    if (createdQuestionCodes.length > 0) {
      await Question.deleteMany({ questionCode: { $in: createdQuestionCodes } }).exec();
    }
    await StudentProfile.deleteMany({ userId: { $in: [userIdA, userIdB] } }).exec();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await disconnectDatabase();
  }

  console.log(`\nAttempt Continuity Summary: ${passedCount} passed, ${failedCount} failed.`);
  if (failedCount > 0) {
    process.exit(1);
  }
}

runAttemptContinuityTests().catch((err) => {
  console.error('Test runner crashed:', err);
  process.exit(1);
});
