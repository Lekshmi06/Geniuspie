import dotenv from 'dotenv';
dotenv.config({ path: 'backend/.env' });

import { connectDatabase, disconnectDatabase } from '../src/config/database';
import { createApp } from '../src/app';
import { TestAttempt } from '../src/modules/results/attempt.model';
import { AssessmentResult } from '../src/modules/results/result.model';
import { Question } from '../src/models/question.model';
import { getProficiencyTier } from '@geniuspie/shared';
import type { Server } from 'http';
import type { AddressInfo } from 'net';

async function runResultPipelineTests(): Promise<void> {
  console.log('--- [GeniusPie Result Generation Pipeline Integration Tests] ---\n');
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
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;

  const createdAttemptIds: string[] = [];

  try {
    console.log('Group 1: Session Initiation & TestAttempt Creation:');

    let sessionAttemptId = '';
    let questionList: Array<{ id: string; questionCode: string; questionType?: string }> = [];

    await test('GET /api/v1/questions/candidate-session creates an in_progress TestAttempt and returns attemptId', async () => {
      const res = await fetch(`${baseUrl}/questions/candidate-session?ageGroup=7-12&previewDrafts=true`);
      if (res.status !== 200) {
        throw new Error(`Expected HTTP 200, got ${res.status}`);
      }
      const body = await res.json();
      if (!body.success) throw new Error('Expected success: true');
      if (!body.data.attemptId || typeof body.data.attemptId !== 'string') {
        throw new Error('Expected non-empty attemptId in session response data');
      }
      sessionAttemptId = body.data.attemptId;
      createdAttemptIds.push(sessionAttemptId);
      questionList = body.data.questions;

      if (!Array.isArray(questionList) || questionList.length === 0) {
        throw new Error('Expected questions array to be populated');
      }

      // Verify TestAttempt record in MongoDB
      const attemptDoc = await TestAttempt.findOne({ attemptId: sessionAttemptId }).exec();
      if (!attemptDoc) {
        throw new Error(`TestAttempt document "${sessionAttemptId}" not found in MongoDB`);
      }
      if (attemptDoc.status !== 'in_progress') {
        throw new Error(`Expected status in_progress, got ${attemptDoc.status}`);
      }
      if (attemptDoc.ageGroup !== '7-12') {
        throw new Error(`Expected ageGroup 7-12, got ${attemptDoc.ageGroup}`);
      }
      if (attemptDoc.themeVariant !== 'junior') {
        throw new Error(`Expected themeVariant junior, got ${attemptDoc.themeVariant}`);
      }
      if (attemptDoc.questionIds.length !== questionList.length) {
        throw new Error(`Expected ${questionList.length} questionIds stored, got ${attemptDoc.questionIds.length}`);
      }
      if (attemptDoc.answers.length !== 0) {
        throw new Error('Expected answers array to be empty on session initiation');
      }

      // Assert candidate DTO sanitization
      for (const q of questionList as any[]) {
        if (q.expectedResponse || q.scoringReference || q.reviewNotes || q.questionContent?.explanation) {
          throw new Error(`Candidate DTO leaked sensitive answer keys in question ${q.questionCode}`);
        }
      }
    });

    console.log('\nGroup 2: Incremental Answer Auto-Saving:');

    await test('PATCH /api/v1/attempts/:attemptId/answers saves answers idempotently without duplicates', async () => {
      if (!sessionAttemptId || questionList.length < 2) {
        throw new Error('Precondition failed: sessionAttemptId or questions unavailable');
      }

      const q1 = questionList[0]!;
      const q2 = questionList[1]!;

      // Step 1: Save first answer
      const res1 = await fetch(`${baseUrl}/attempts/${sessionAttemptId}/answers`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          answers: [
            { questionId: q1.id, selectedOptionId: 'opt_initial', timeSpentMs: 3000 }
          ]
        })
      });

      if (res1.status !== 200) throw new Error(`Expected HTTP 200 on initial save, got ${res1.status}`);
      const body1 = await res1.json();
      if (body1.data.answersSaved !== 1) {
        throw new Error(`Expected answersSaved === 1, got ${body1.data.answersSaved}`);
      }

      // Step 2: Update q1 answer and add q2 answer in batch
      const res2 = await fetch(`${baseUrl}/attempts/${sessionAttemptId}/answers`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          answers: [
            { questionId: q1.id, selectedOptionId: 'opt_updated', timeSpentMs: 5500 },
            { questionId: q2.id, selectedOptionId: 'opt_q2_val', timeSpentMs: 4000 }
          ]
        })
      });

      if (res2.status !== 200) throw new Error(`Expected HTTP 200 on batch save, got ${res2.status}`);
      const body2 = await res2.json();
      if (body2.data.answersSaved !== 2) {
        throw new Error(`Expected answersSaved === 2, got ${body2.data.answersSaved}`);
      }

      // Verify in MongoDB that q1 was updated, not duplicated
      const doc = await TestAttempt.findOne({ attemptId: sessionAttemptId }).exec();
      if (!doc || doc.answers.length !== 2) {
        throw new Error(`Expected exactly 2 answers in MongoDB, found ${doc?.answers.length}`);
      }
      const q1Saved = doc.answers.find((a) => a.questionId === q1.id);
      if (!q1Saved || q1Saved.selectedOptionId !== 'opt_updated') {
        throw new Error(`Expected q1 selectedOptionId to be opt_updated, got ${q1Saved?.selectedOptionId}`);
      }
    });

    await test('PATCH /api/v1/attempts/:attemptId/answers returns 404 for non-existent attempt', async () => {
      const res = await fetch(`${baseUrl}/attempts/non_existent_att_999/answers`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          answers: [{ questionId: '507f1f77bcf86cd799439011', selectedOptionId: 'opt_a' }]
        })
      });

      if (res.status !== 404) throw new Error(`Expected HTTP 404, got ${res.status}`);
      const body = await res.json();
      if (body.error?.code !== 'ATTEMPT_NOT_FOUND') {
        throw new Error(`Expected error code ATTEMPT_NOT_FOUND, got ${body.error?.code}`);
      }
    });

    console.log('\nGroup 3: Result Generation & Submission:');

    let generatedResultId = '';

    await test('POST /api/v1/attempts/:attemptId/submit deterministically generates & persists AssessmentResult', async () => {
      if (!sessionAttemptId || questionList.length < 2) {
        throw new Error('Precondition failed: sessionAttemptId unavailable');
      }

      // Fetch actual correct answer for q1 from database to test correct scoring
      const q1 = questionList[0]!;
      const qDoc = await Question.findById(q1.id).lean();
      const correctOpt = (qDoc?.expectedResponse as Record<string, string>)?.correctOptionId || 'opt_1';

      // Submit attempt with final answer for q1 being correct
      const res = await fetch(`${baseUrl}/attempts/${sessionAttemptId}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          answers: [
            { questionId: q1.id, selectedOptionId: correctOpt, timeSpentMs: 4000 }
          ]
        })
      });

      if (res.status !== 200) {
        throw new Error(`Expected HTTP 200, got ${res.status}`);
      }
      const body = await res.json();
      if (!body.success) throw new Error('Expected success: true');
      const data = body.data;

      if (!data.resultId || !data.attemptId) {
        throw new Error('Expected resultId and attemptId in result response');
      }
      generatedResultId = data.resultId;

      // Verify deterministic proficiency tiers
      const validTiers = ['Developing', 'Proficient', 'Advanced', 'Exceptional'];
      if (!validTiers.includes(data.overallTier)) {
        throw new Error(`Invalid overallTier: ${data.overallTier}`);
      }
      const expectedOverallTier = getProficiencyTier(data.overallPercentage);
      if (data.overallTier !== expectedOverallTier) {
        throw new Error(`overallTier mismatch: expected ${expectedOverallTier}, got ${data.overallTier}`);
      }

      // Verify dimension breakdown details
      if (!Array.isArray(data.dimensionBreakdown) || data.dimensionBreakdown.length === 0) {
        throw new Error('Expected dimensionBreakdown to be non-empty');
      }
      for (const dim of data.dimensionBreakdown) {
        if (!validTiers.includes(dim.proficiencyTier)) {
          throw new Error(`Invalid dimension tier: ${dim.proficiencyTier}`);
        }
        if (!dim.insightSummary || dim.insightSummary.length === 0) {
          throw new Error(`Missing insightSummary for dimension ${dim.dimension}`);
        }
      }

      // Verify qualitative insights
      if (!Array.isArray(data.topStrengths) || data.topStrengths.length === 0) {
        throw new Error('Expected topStrengths to be non-empty');
      }
      if (!Array.isArray(data.growthAreas)) {
        throw new Error('Expected growthAreas array');
      }
      if (!Array.isArray(data.recommendedFocus) || data.recommendedFocus.length === 0) {
        throw new Error('Expected recommendedFocus to be non-empty');
      }
      if (data.isIllustrative !== false) {
        throw new Error('Expected isIllustrative === false for real deterministic scoring');
      }

      // Verify in MongoDB that attempt is locked (submitted)
      const attemptDoc = await TestAttempt.findOne({ attemptId: sessionAttemptId }).exec();
      if (!attemptDoc || attemptDoc.status !== 'submitted') {
        throw new Error(`Expected attempt status === 'submitted', got ${attemptDoc?.status}`);
      }
      if (!attemptDoc.submittedAt) {
        throw new Error('Expected attempt submittedAt timestamp to be set');
      }

      // Verify AssessmentResult is persisted in MongoDB
      const resultDoc = await AssessmentResult.findOne({ resultId: generatedResultId }).exec();
      if (!resultDoc) {
        throw new Error(`AssessmentResult "${generatedResultId}" was not persisted in MongoDB`);
      }
      if (resultDoc.attemptId !== sessionAttemptId) {
        throw new Error('Stored attemptId mismatch on AssessmentResult document');
      }
    });

    console.log('\nGroup 4: Attempt Locking & Result Retrieval:');

    await test('Submitted attempt locks against further answer modifications (409 Conflict)', async () => {
      const res = await fetch(`${baseUrl}/attempts/${sessionAttemptId}/answers`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          answers: [{ questionId: questionList[0]!.id, selectedOptionId: 'tamper_attempt' }]
        })
      });

      if (res.status !== 409) {
        throw new Error(`Expected HTTP 409 Conflict for submitted attempt, got ${res.status}`);
      }
      const body = await res.json();
      if (body.error?.code !== 'ATTEMPT_ALREADY_SUBMITTED') {
        throw new Error(`Expected ATTEMPT_ALREADY_SUBMITTED, got ${body.error?.code}`);
      }
    });

    await test('GET /api/v1/results/:attemptId retrieves the exact persisted AssessmentResult', async () => {
      const res = await fetch(`${baseUrl}/results/${sessionAttemptId}`);
      if (res.status !== 200) {
        throw new Error(`Expected HTTP 200, got ${res.status}`);
      }
      const body = await res.json();
      if (!body.success) throw new Error('Expected success: true');
      const data = body.data;

      if (data.resultId !== generatedResultId) {
        throw new Error(`resultId mismatch: expected ${generatedResultId}, got ${data.resultId}`);
      }
      if (data.attemptId !== sessionAttemptId) {
        throw new Error(`attemptId mismatch: expected ${sessionAttemptId}, got ${data.attemptId}`);
      }
      if (data.isIllustrative !== false) {
        throw new Error('Expected isIllustrative === false');
      }
      if (!data.topStrengths || data.topStrengths.length === 0) {
        throw new Error('Expected topStrengths in retrieved result');
      }
      if (!data.recommendedFocus || data.recommendedFocus.length === 0) {
        throw new Error('Expected recommendedFocus in retrieved result');
      }
    });

    await test('GET /api/v1/results/:attemptId returns 404 for unknown attemptId', async () => {
      const res = await fetch(`${baseUrl}/results/non_existent_att_777`);
      if (res.status !== 404) {
        throw new Error(`Expected HTTP 404, got ${res.status}`);
      }
      const body = await res.json();
      if (body.error?.code !== 'RESULT_NOT_FOUND') {
        throw new Error(`Expected RESULT_NOT_FOUND, got ${body.error?.code}`);
      }
    });

  } finally {
    // Clean up created test attempts and assessment results
    if (createdAttemptIds.length > 0) {
      await TestAttempt.deleteMany({ attemptId: { $in: createdAttemptIds } });
      await AssessmentResult.deleteMany({ attemptId: { $in: createdAttemptIds } });
    }
    await new Promise((resolve) => server.close(resolve));
    await disconnectDatabase();
  }

  console.log('----------------------------------------------');
  console.log(`Results: ${passedCount} passed, ${failedCount} failed\n`);

  if (failedCount > 0) {
    process.exit(1);
  }
}

runResultPipelineTests().catch((err) => {
  console.error('[FATAL ERROR]:', err);
  process.exit(1);
});
