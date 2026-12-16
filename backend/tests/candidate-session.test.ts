import dotenv from 'dotenv';
dotenv.config({ path: 'backend/.env' });

import { connectDatabase, disconnectDatabase } from '../src/config/database';
import {
  getCandidateSessionQuestions,
  evaluateTestSubmission,
  toCandidateQuestionDTO,
  DraftAccessForbiddenError
} from '../src/modules/questions/question.service';
import { Question } from '../src/models/question.model';
import { candidateQuestionSchema } from '@geniuspie/shared';
import { createApp } from '../src/app';
import type { Server } from 'http';
import type { AddressInfo } from 'net';

async function runCandidateSessionTests(): Promise<void> {
  console.log('--- [GeniusPie Candidate Session & QA Review Integration Tests] ---\n');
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

  try {
    console.log('Group 1: Candidate DTO Sanitization & Answer Key Protection:');

    await test('toCandidateQuestionDTO strips expectedResponse, scoringReference, reviewNotes, and explanations', async () => {
      const sample = await Question.findOne({ questionCode: /^AI-GEN-20261104-/i }).exec();
      if (!sample) {
        throw new Error('No AI-GEN-20261104- questions found in database.');
      }

      const candidateDto = toCandidateQuestionDTO(sample);

      // Verify validation against candidateQuestionSchema
      const parseResult = candidateQuestionSchema.safeParse(candidateDto);
      if (!parseResult.success) {
        throw new Error(`Candidate DTO schema validation failed: ${JSON.stringify(parseResult.error.issues)}`);
      }

      // Assert complete absence of answer keys and internal fields
      const rawDto = candidateDto as unknown as Record<string, unknown>;
      if ('expectedResponse' in rawDto) {
        throw new Error('expectedResponse must not be present in candidate DTO!');
      }
      if ('scoringReference' in rawDto) {
        throw new Error('scoringReference must not be present in candidate DTO!');
      }
      if ('reviewNotes' in rawDto) {
        throw new Error('reviewNotes must not be present in candidate DTO!');
      }
      if ('status' in rawDto) {
        throw new Error('status must not be present in candidate DTO!');
      }
      if ('explanation' in candidateDto.questionContent) {
        throw new Error('explanation must not be present in candidate questionContent!');
      }
      if (candidateDto.questionContent.options.length < 2) {
        throw new Error('Candidate options must have at least 2 options.');
      }
    });

    console.log('\nGroup 2: Draft Question Retrieval, Age-Group Blueprints & Fallback:');

    await test('Retrieves all 30 generated draft questions with codePrefix AI-GEN-20261104-', async () => {
      const result = await getCandidateSessionQuestions({
        previewDrafts: true,
        codePrefix: 'AI-GEN-20261104-',
        limit: 30
      });

      if (result.total !== 30) {
        throw new Error(`Expected exactly 30 questions, but received ${result.total}`);
      }
      if (result.questions.length !== 30) {
        throw new Error(`Expected questions array length 30, received ${result.questions.length}`);
      }
      if (!result.isPreviewMode) {
        throw new Error('Expected isPreviewMode to be true.');
      }

      // Verify every single question has stripped answers
      for (const q of result.questions) {
        if (!q.questionCode.startsWith('AI-GEN-20261104-')) {
          throw new Error(`Unexpected question code: ${q.questionCode}`);
        }
        const raw = q as unknown as Record<string, unknown>;
        if (raw['expectedResponse'] || raw['scoringReference'] || raw['reviewNotes']) {
          throw new Error(`Answer key or audit field leaked in question ${q.questionCode}!`);
        }
      }
    });

    await test('In standard mode (previewDrafts=false), draft questions are NOT returned', async () => {
      const result = await getCandidateSessionQuestions({
        previewDrafts: false,
        limit: 30
      });

      // Standard mode only returns approved questions
      for (const q of result.questions) {
        if (q.questionCode.startsWith('AI-GEN-20261104-')) {
          throw new Error(`Draft question ${q.questionCode} must NOT be returned in standard mode!`);
        }
      }
    });

    await test('Blocks draft question retrieval when NODE_ENV is production', async () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';
      try {
        let threw = false;
        try {
          await getCandidateSessionQuestions({ previewDrafts: true });
        } catch (err) {
          if (err instanceof DraftAccessForbiddenError) {
            threw = true;
          }
        }
        if (!threw) {
          throw new Error('Expected DraftAccessForbiddenError when previewing drafts in production.');
        }
      } finally {
        process.env.NODE_ENV = originalEnv;
      }
    });

    await test('Age-group blueprint mapping: ageGroup "7-12" returns themeVariant "junior" and target count 40', async () => {
      const result = await getCandidateSessionQuestions({
        ageGroup: '7-12',
        previewDrafts: true,
        codePrefix: 'AI-GEN-20261104-'
      });

      if (result.ageGroup !== '7-12') {
        throw new Error(`Expected ageGroup "7-12", got ${result.ageGroup}`);
      }
      if (result.themeVariant !== 'junior') {
        throw new Error(`Expected themeVariant "junior", got ${result.themeVariant}`);
      }
      // With 30 available items in DB matching bracket, graceful fallback returns all 30
      if (result.questions.length !== 30) {
        throw new Error(`Expected 30 questions, got ${result.questions.length}`);
      }
    });

    await test('Age-group blueprint mapping: ageGroup "13-plus" returns themeVariant "standard" and target count 100', async () => {
      const result = await getCandidateSessionQuestions({
        ageGroup: '13-plus',
        previewDrafts: true,
        codePrefix: 'AI-GEN-20261104-'
      });

      if (result.ageGroup !== '13-plus') {
        throw new Error(`Expected ageGroup "13-plus", got ${result.ageGroup}`);
      }
      if (result.themeVariant !== 'standard') {
        throw new Error(`Expected themeVariant "standard", got ${result.themeVariant}`);
      }
      if (result.questions.length !== 30) {
        throw new Error(`Expected 30 questions, got ${result.questions.length}`);
      }
    });

    console.log('\nGroup 2b: Slot-Based Blueprint Assembly & Graceful Backfill:');

    await test('Multi-type slot assembly returns exact quotas when sufficient multiple_choice, drag_drop_order, and memory_sequence items exist in MongoDB', async () => {
      const testItems = [
        {
          questionCode: 'TEST-AI-SLOT-MC-1',
          title: 'Logical Deduction MC 1',
          instructions: 'Choose correct deduction',
          assessmentType: 'genius_test_v1',
          category: 'logical_deduction',
          dimension: 'logical_deduction',
          difficulty: 'medium',
          interactionType: 'multiple_choice',
          questionType: 'multiple_choice',
          supportedAgeGroups: [{ minAge: 13, maxAge: 18 }],
          status: 'draft',
          questionContent: { promptText: 'Prompt 1', options: [{ id: 'opt_1', text: 'A' }, { id: 'opt_2', text: 'B' }] }
        },
        {
          questionCode: 'TEST-AI-SLOT-MC-2',
          title: 'Logical Deduction MC 2',
          instructions: 'Choose correct deduction',
          assessmentType: 'genius_test_v1',
          category: 'logical_deduction',
          dimension: 'logical_deduction',
          difficulty: 'medium',
          interactionType: 'multiple_choice',
          questionType: 'multiple_choice',
          supportedAgeGroups: [{ minAge: 13, maxAge: 18 }],
          status: 'draft',
          questionContent: { promptText: 'Prompt 2', options: [{ id: 'opt_1', text: 'A' }, { id: 'opt_2', text: 'B' }] }
        },
        {
          questionCode: 'TEST-AI-SLOT-DDO-1',
          title: 'Drag Drop Order 1',
          instructions: 'Arrange in logical sequence',
          assessmentType: 'genius_test_v1',
          category: 'logical_deduction',
          dimension: 'logical_deduction',
          difficulty: 'medium',
          interactionType: 'drag_drop_order',
          questionType: 'drag_drop_order',
          supportedAgeGroups: [{ minAge: 13, maxAge: 18 }],
          status: 'draft',
          questionContent: { promptText: 'Prompt 3', options: [{ id: 'opt_1', text: 'A' }, { id: 'opt_2', text: 'B' }] }
        },
        {
          questionCode: 'TEST-AI-SLOT-DDO-2',
          title: 'Drag Drop Order 2',
          instructions: 'Arrange in visual spatial sequence',
          assessmentType: 'genius_test_v1',
          category: 'visual_spatial',
          dimension: 'visual_spatial',
          difficulty: 'medium',
          interactionType: 'drag_drop_order',
          questionType: 'drag_drop_order',
          supportedAgeGroups: [{ minAge: 13, maxAge: 18 }],
          status: 'draft',
          questionContent: { promptText: 'Prompt 4', options: [{ id: 'opt_1', text: 'A' }, { id: 'opt_2', text: 'B' }] }
        },
        {
          questionCode: 'TEST-AI-SLOT-MEM-1',
          title: 'Memory Sequence 1',
          instructions: 'Recall sequence',
          assessmentType: 'genius_test_v1',
          category: 'working_memory',
          dimension: 'working_memory',
          difficulty: 'medium',
          interactionType: 'memory_sequence',
          questionType: 'memory_sequence',
          supportedAgeGroups: [{ minAge: 13, maxAge: 18 }],
          status: 'draft',
          questionContent: { promptText: 'Prompt 5', options: [{ id: 'opt_1', text: 'A' }, { id: 'opt_2', text: 'B' }] }
        },
        {
          questionCode: 'TEST-AI-SLOT-MEM-2',
          title: 'Memory Sequence 2',
          instructions: 'Recall sequence',
          assessmentType: 'genius_test_v1',
          category: 'working_memory',
          dimension: 'working_memory',
          difficulty: 'medium',
          interactionType: 'memory_sequence',
          questionType: 'memory_sequence',
          supportedAgeGroups: [{ minAge: 13, maxAge: 18 }],
          status: 'draft',
          questionContent: { promptText: 'Prompt 6', options: [{ id: 'opt_1', text: 'A' }, { id: 'opt_2', text: 'B' }] }
        }
      ];

      try {
        await Question.insertMany(testItems);

        const result = await getCandidateSessionQuestions({
          ageGroup: '13-plus',
          previewDrafts: true,
          codePrefix: 'TEST-AI-SLOT-',
          limit: 6
        });

        if (result.questions.length !== 6) {
          throw new Error(`Expected 6 questions assembled, got ${result.questions.length}`);
        }

        const types = result.questions.map((q) => q.questionType || q.interactionType);
        const mcCount = types.filter((t) => t === 'multiple_choice').length;
        const ddoCount = types.filter((t) => t === 'drag_drop_order').length;
        const memCount = types.filter((t) => t === 'memory_sequence').length;

        if (mcCount !== 2) throw new Error(`Expected 2 multiple_choice items, got ${mcCount}`);
        if (ddoCount !== 2) throw new Error(`Expected 2 drag_drop_order items, got ${ddoCount}`);
        if (memCount !== 2) throw new Error(`Expected 2 memory_sequence items, got ${memCount}`);

        if (!result.blueprintBreakdown || result.blueprintBreakdown.length === 0) {
          throw new Error('Expected blueprintBreakdown in candidate session result');
        }
      } finally {
        await Question.deleteMany({ questionCode: /^TEST-AI-SLOT-/ });
      }
    });

    await test('Graceful backfill works without duplicate question IDs when a slot is under-populated', async () => {
      const testItems = [
        {
          questionCode: 'TEST-AI-SLOT-BACKFILL-DDO-1',
          title: 'Slot Matched 1',
          instructions: 'Instructions',
          assessmentType: 'genius_test_v1',
          category: 'logical_deduction',
          dimension: 'logical_deduction',
          difficulty: 'medium',
          interactionType: 'drag_drop_order',
          questionType: 'drag_drop_order',
          supportedAgeGroups: [{ minAge: 7, maxAge: 12 }],
          status: 'draft',
          questionContent: { promptText: 'Prompt 1', options: [{ id: 'opt_1', text: 'A' }, { id: 'opt_2', text: 'B' }] }
        },
        {
          questionCode: 'TEST-AI-SLOT-BACKFILL-DDO-2',
          title: 'Slot Matched 2',
          instructions: 'Instructions',
          assessmentType: 'genius_test_v1',
          category: 'logical_deduction',
          dimension: 'logical_deduction',
          difficulty: 'medium',
          interactionType: 'drag_drop_order',
          questionType: 'drag_drop_order',
          supportedAgeGroups: [{ minAge: 7, maxAge: 12 }],
          status: 'draft',
          questionContent: { promptText: 'Prompt 2', options: [{ id: 'opt_1', text: 'A' }, { id: 'opt_2', text: 'B' }] }
        },
        {
          questionCode: 'TEST-AI-SLOT-BACKFILL-GEN-1',
          title: 'Generic Pool 1',
          instructions: 'Instructions',
          assessmentType: 'genius_test_v1',
          category: 'general_pool',
          dimension: 'general_reasoning',
          difficulty: 'easy',
          interactionType: 'multiple_choice',
          questionType: 'multiple_choice',
          supportedAgeGroups: [{ minAge: 7, maxAge: 12 }],
          status: 'draft',
          questionContent: { promptText: 'Prompt 3', options: [{ id: 'opt_1', text: 'A' }, { id: 'opt_2', text: 'B' }] }
        },
        {
          questionCode: 'TEST-AI-SLOT-BACKFILL-GEN-2',
          title: 'Generic Pool 2',
          instructions: 'Instructions',
          assessmentType: 'genius_test_v1',
          category: 'general_pool',
          dimension: 'general_reasoning',
          difficulty: 'easy',
          interactionType: 'multiple_choice',
          questionType: 'multiple_choice',
          supportedAgeGroups: [{ minAge: 7, maxAge: 12 }],
          status: 'draft',
          questionContent: { promptText: 'Prompt 4', options: [{ id: 'opt_1', text: 'A' }, { id: 'opt_2', text: 'B' }] }
        },
        {
          questionCode: 'TEST-AI-SLOT-BACKFILL-GEN-3',
          title: 'Generic Pool 3',
          instructions: 'Instructions',
          assessmentType: 'genius_test_v1',
          category: 'general_pool',
          dimension: 'general_reasoning',
          difficulty: 'easy',
          interactionType: 'multiple_choice',
          questionType: 'multiple_choice',
          supportedAgeGroups: [{ minAge: 7, maxAge: 12 }],
          status: 'draft',
          questionContent: { promptText: 'Prompt 5', options: [{ id: 'opt_1', text: 'A' }, { id: 'opt_2', text: 'B' }] }
        },
        {
          questionCode: 'TEST-AI-SLOT-BACKFILL-GEN-4',
          title: 'Generic Pool 4',
          instructions: 'Instructions',
          assessmentType: 'genius_test_v1',
          category: 'general_pool',
          dimension: 'general_reasoning',
          difficulty: 'easy',
          interactionType: 'multiple_choice',
          questionType: 'multiple_choice',
          supportedAgeGroups: [{ minAge: 7, maxAge: 12 }],
          status: 'draft',
          questionContent: { promptText: 'Prompt 6', options: [{ id: 'opt_1', text: 'A' }, { id: 'opt_2', text: 'B' }] }
        }
      ];

      try {
        await Question.insertMany(testItems);

        const result = await getCandidateSessionQuestions({
          ageGroup: '7-12',
          previewDrafts: true,
          codePrefix: 'TEST-AI-SLOT-BACKFILL-',
          limit: 6
        });

        if (result.questions.length !== 6) {
          throw new Error(`Expected exactly 6 questions returned, got ${result.questions.length}`);
        }

        // Verify NO duplicate IDs
        const ids = result.questions.map((q) => q.id);
        const uniqueIds = new Set(ids);
        if (uniqueIds.size !== 6) {
          throw new Error(`Duplicate question IDs detected in backfill: ${uniqueIds.size} unique out of 6`);
        }

        // Verify that the 2 DDO slot questions were included
        const ddoQuestions = result.questions.filter((q) => q.questionCode.includes('-DDO-'));
        if (ddoQuestions.length !== 2) {
          throw new Error(`Expected 2 slot-matched DDO questions, got ${ddoQuestions.length}`);
        }

        // Verify that the 4 generic questions backfilled the shortfall
        const genQuestions = result.questions.filter((q) => q.questionCode.includes('-GEN-'));
        if (genQuestions.length !== 4) {
          throw new Error(`Expected 4 backfilled questions, got ${genQuestions.length}`);
        }
      } finally {
        await Question.deleteMany({ questionCode: /^TEST-AI-SLOT-BACKFILL-/ });
      }
    });

    console.log('\nGroup 3: Submission & Deterministic Dimension Scoring:');

    await test('Evaluates candidate responses accurately in QA review mode', async () => {
      const session = await getCandidateSessionQuestions({
        previewDrafts: true,
        codePrefix: 'AI-GEN-20261104-',
        limit: 5
      });

      const q1 = session.questions[0]!;
      const q2 = session.questions[1]!;

      // Retrieve actual expected response for q1 from DB to submit correct answer
      const doc1 = await Question.findById(q1.id).lean();
      const correctId1 = (doc1?.expectedResponse as Record<string, string>)?.correctOptionId;

      const answers: Record<string, string> = {
        [q1.id]: correctId1, // Correct answer
        [q2.id]: 'WRONG_CHOICE' // Incorrect answer
        // Remaining 3 questions unanswered
      };

      const review = await evaluateTestSubmission({
        questionIds: session.questions.map((q) => q.id),
        answers,
        isQaReviewMode: true
      });

      if (review.totalQuestions !== 5) {
        throw new Error(`Expected 5 total questions, got ${review.totalQuestions}`);
      }
      if (review.attemptedCount !== 2) {
        throw new Error(`Expected 2 attempted questions, got ${review.attemptedCount}`);
      }
      if (review.unansweredCount !== 3) {
        throw new Error(`Expected 3 unanswered questions, got ${review.unansweredCount}`);
      }
      if (review.correctCount !== 1) {
        throw new Error(`Expected 1 correct question, got ${review.correctCount}`);
      }
      if (review.incorrectCount !== 1) {
        throw new Error(`Expected 1 incorrect question, got ${review.incorrectCount}`);
      }
      if (review.overallPercentage !== 20) {
        throw new Error(`Expected overallPercentage 20 (1/5), got ${review.overallPercentage}`);
      }
      if (review.isIllustrative !== false) {
        throw new Error('Expected isIllustrative === false for real deterministic scoring.');
      }
      if (!review.items || review.items.length !== 5) {
        throw new Error(`Expected 5 review items in QA review mode, got ${review.items?.length}`);
      }

      // Check item 1 (correct)
      const item1 = review.items[0]!;
      if (!item1.isCorrect) throw new Error('Expected item1 to be correct.');
      if (item1.selectedOptionId !== correctId1) throw new Error('Selected option mismatch.');
      if (!item1.explanation || item1.explanation.length === 0) throw new Error('Explanation missing.');

      // Check item 2 (incorrect)
      const item2 = review.items[1]!;
      if (item2.isCorrect) throw new Error('Expected item2 to be incorrect.');

      // Check item 3 (unanswered)
      const item3 = review.items[2]!;
      if (item3.selectedOptionId !== null) throw new Error('Expected item3 selectedOptionId to be null.');
    });

    await test('In standard mode (isQaReviewMode=false), correct answers are not returned in submission result', async () => {
      const session = await getCandidateSessionQuestions({
        previewDrafts: true,
        codePrefix: 'AI-GEN-20261104-',
        limit: 3
      });

      const review = await evaluateTestSubmission({
        questionIds: session.questions.map((q) => q.id),
        answers: { [session.questions[0]!.id]: 'opt_a' },
        isQaReviewMode: false
      });

      if (review.items !== undefined) {
        throw new Error('Standard submission must NOT return items with answer keys!');
      }
      if (review.attemptedCount !== 1) {
        throw new Error(`Expected 1 attempted, got ${review.attemptedCount}`);
      }
      if (review.unansweredCount !== 2) {
        throw new Error(`Expected 2 unanswered, got ${review.unansweredCount}`);
      }
      if (review.isIllustrative !== false) {
        throw new Error('Expected isIllustrative === false');
      }
    });

    await test('Evaluates structured array answers with deterministic multi-dimension breakdown and real percentage', async () => {
      const session = await getCandidateSessionQuestions({
        previewDrafts: true,
        codePrefix: 'AI-GEN-20261104-',
        limit: 4
      });

      const q1 = session.questions[0]!;
      const q2 = session.questions[1]!;
      const doc1 = await Question.findById(q1.id).lean();
      const correctId1 = (doc1?.expectedResponse as Record<string, string>)?.correctOptionId;

      const review = await evaluateTestSubmission({
        sessionId: 'sess_test_99',
        ageGroup: '7-12',
        answers: [
          { questionId: q1.id, selectedOptionId: correctId1, timeSpentMs: 12000 },
          { questionId: q2.id, selectedOptionId: 'WRONG_CHOICE', timeSpentMs: 8000 }
        ],
        questionIds: session.questions.map((q) => q.id),
        isQaReviewMode: false
      });

      if (review.sessionId !== 'sess_test_99') throw new Error('sessionId mismatch');
      if (review.ageGroup !== '7-12') throw new Error('ageGroup mismatch');
      if (review.totalQuestions !== 4) throw new Error(`Expected 4 total, got ${review.totalQuestions}`);
      if (review.attemptedCount !== 2) throw new Error(`Expected 2 attempted, got ${review.attemptedCount}`);
      if (review.correctCount !== 1) throw new Error(`Expected 1 correct, got ${review.correctCount}`);
      if (review.incorrectCount !== 1) throw new Error(`Expected 1 incorrect, got ${review.incorrectCount}`);
      if (review.unansweredCount !== 2) throw new Error(`Expected 2 unanswered, got ${review.unansweredCount}`);
      if (review.overallPercentage !== 25) throw new Error(`Expected 25%, got ${review.overallPercentage}`);
      if (review.isIllustrative !== false) throw new Error('Expected isIllustrative === false');
      if (!Array.isArray(review.dimensionBreakdown) || review.dimensionBreakdown.length === 0) {
        throw new Error('Expected non-empty dimensionBreakdown');
      }

      const dim = review.dimensionBreakdown[0]!;
      if (!dim.dimension) throw new Error('Expected dimension name in breakdown');
      if (typeof dim.total !== 'number' || typeof dim.percentage !== 'number') {
        throw new Error('Expected valid total and percentage in dimension breakdown');
      }
    });

    console.log('\nGroup 4: Express HTTP Endpoint Integration & Mobile Envelope:');

    await test('GET /api/v1/questions/candidate-session returns consistent envelope { success, data, error } via HTTP', async () => {
      const app = createApp();
      const server: Server = await new Promise((resolve) => {
        const s = app.listen(0, '127.0.0.1', () => resolve(s));
      });
      const port = (server.address() as AddressInfo).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/questions/candidate-session?previewDrafts=true&codePrefix=AI-GEN-20261104-&limit=30`);
        if (res.status !== 200) {
          throw new Error(`Expected HTTP 200, got ${res.status}`);
        }
        const body = await res.json();
        if (body.success !== true) throw new Error('Expected success: true');
        if (body.error !== null) throw new Error('Expected error: null');
        if (!body.data || typeof body.data !== 'object') throw new Error('Expected data object in response');
        if (!Array.isArray(body.data.questions) || body.data.questions.length !== 30) {
          throw new Error(`Expected 30 questions in data.questions, got ${body.data?.questions?.length}`);
        }
        if (body.data.totalQuestions !== 30) {
          throw new Error(`Expected data.totalQuestions === 30, got ${body.data?.totalQuestions}`);
        }
        if (body.data.themeVariant !== 'standard') {
          throw new Error(`Expected default themeVariant "standard", got ${body.data?.themeVariant}`);
        }
        if (!Array.isArray(body.data.blueprintBreakdown)) {
          throw new Error('Expected blueprintBreakdown array in HTTP response');
        }

        // Verify absence of answer keys
        const first = body.data.questions[0];
        if (first.expectedResponse || first.scoringReference || first.questionContent?.explanation) {
          throw new Error('Candidate endpoint leaked answer key or explanation in HTTP response!');
        }
      } finally {
        await new Promise((resolve) => server.close(resolve));
      }
    });

    await test('GET /api/v1/questions/candidate-session?ageGroup=7-12 returns themeVariant "junior" via HTTP', async () => {
      const app = createApp();
      const server: Server = await new Promise((resolve) => {
        const s = app.listen(0, '127.0.0.1', () => resolve(s));
      });
      const port = (server.address() as AddressInfo).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/questions/candidate-session?previewDrafts=true&codePrefix=AI-GEN-20261104-&ageGroup=7-12`);
        if (res.status !== 200) {
          throw new Error(`Expected HTTP 200, got ${res.status}`);
        }
        const body = await res.json();
        if (body.success !== true) throw new Error('Expected success: true');
        if (body.error !== null) throw new Error('Expected error: null');
        if (body.data.ageGroup !== '7-12') throw new Error(`Expected ageGroup 7-12, got ${body.data?.ageGroup}`);
        if (body.data.themeVariant !== 'junior') throw new Error(`Expected themeVariant junior, got ${body.data?.themeVariant}`);
      } finally {
        await new Promise((resolve) => server.close(resolve));
      }
    });

    await test('POST /api/v1/questions/submit-session returns consistent envelope and deterministic scores via HTTP', async () => {
      const app = createApp();
      const server: Server = await new Promise((resolve) => {
        const s = app.listen(0, '127.0.0.1', () => resolve(s));
      });
      const port = (server.address() as AddressInfo).port;

      try {
        // Fetch 2 questions
        const sampleDocs = await Question.find({ questionCode: /^AI-GEN-20261104-/ }).limit(2).lean();
        const ids = sampleDocs.map((d) => d._id.toString());
        const correctOpt = (sampleDocs[0]!.expectedResponse as Record<string, string>)?.correctOptionId;

        const res = await fetch(`http://127.0.0.1:${port}/api/v1/questions/submit-session`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            questionIds: ids,
            answers: { [ids[0]!]: correctOpt },
            isQaReviewMode: true
          })
        });

        if (res.status !== 200) {
          throw new Error(`Expected HTTP 200, got ${res.status}`);
        }
        const body = await res.json();
        if (body.success !== true) throw new Error('Expected success: true');
        if (body.error !== null) throw new Error('Expected error: null');
        if (!body.data) throw new Error('Expected data payload');
        if (body.data.totalQuestions !== 2) throw new Error('Expected 2 total');
        if (body.data.attemptedCount !== 1) throw new Error('Expected 1 attempted');
        if (body.data.unansweredCount !== 1) throw new Error('Expected 1 unanswered');
        if (body.data.correctCount !== 1) throw new Error('Expected 1 correct');
        if (body.data.overallPercentage !== 50) throw new Error('Expected 50% overall');
        if (body.data.isIllustrative !== false) throw new Error('Expected isIllustrative: false');
        if (!body.data.items || body.data.items.length !== 2) throw new Error('Expected 2 items in QA review');
      } finally {
        await new Promise((resolve) => server.close(resolve));
      }
    });

    await test('POST /api/v1/questions/submit-session accepts structured array payload via HTTP', async () => {
      const app = createApp();
      const server: Server = await new Promise((resolve) => {
        const s = app.listen(0, '127.0.0.1', () => resolve(s));
      });
      const port = (server.address() as AddressInfo).port;

      try {
        const sampleDocs = await Question.find({ questionCode: /^AI-GEN-20261104-/ }).limit(2).lean();
        const ids = sampleDocs.map((d) => d._id.toString());
        const correctOpt = (sampleDocs[0]!.expectedResponse as Record<string, string>)?.correctOptionId;

        const res = await fetch(`http://127.0.0.1:${port}/api/v1/questions/submit-session`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sessionId: 'sess_http_001',
            ageGroup: '7-12',
            answers: [
              { questionId: ids[0]!, selectedOptionId: correctOpt, timeSpentMs: 5000 }
            ],
            questionIds: ids,
            isQaReviewMode: false
          })
        });

        if (res.status !== 200) {
          throw new Error(`Expected HTTP 200, got ${res.status}`);
        }
        const body = await res.json();
        if (body.success !== true) throw new Error('Expected success: true');
        if (body.error !== null) throw new Error('Expected error: null');
        if (body.data.sessionId !== 'sess_http_001') throw new Error('sessionId mismatch');
        if (body.data.ageGroup !== '7-12') throw new Error('ageGroup mismatch');
        if (body.data.totalQuestions !== 2) throw new Error('Expected 2 total');
        if (body.data.attemptedCount !== 1) throw new Error('Expected 1 attempted');
        if (body.data.correctCount !== 1) throw new Error('Expected 1 correct');
        if (body.data.overallPercentage !== 50) throw new Error('Expected 50%');
        if (body.data.isIllustrative !== false) throw new Error('Expected isIllustrative: false');
        if (body.data.items !== undefined) throw new Error('Standard candidate mode must omit items');
      } finally {
        await new Promise((resolve) => server.close(resolve));
      }
    });

    await test('Error responses return consistent envelope { success: false, data: null, error: { code, message } }', async () => {
      const app = createApp();
      const server: Server = await new Promise((resolve) => {
        const s = app.listen(0, '127.0.0.1', () => resolve(s));
      });
      const port = (server.address() as AddressInfo).port;

      try {
        const res = await fetch(`http://127.0.0.1:${port}/api/v1/questions/invalid-id-that-does-not-exist`);
        if (res.status !== 404) {
          throw new Error(`Expected HTTP 404, got ${res.status}`);
        }
        const body = await res.json();
        if (body.success !== false) throw new Error('Expected success: false');
        if (body.data !== null) throw new Error('Expected data: null');
        if (!body.error || body.error.code !== 'NOT_FOUND') {
          throw new Error(`Expected error.code "NOT_FOUND", got ${body.error?.code}`);
        }
      } finally {
        await new Promise((resolve) => server.close(resolve));
      }
    });

  } finally {
    await disconnectDatabase();
  }

  console.log('----------------------------------------------');
  console.log(`Results: ${passedCount} passed, ${failedCount} failed\n`);

  if (failedCount > 0) {
    process.exit(1);
  }
}

runCandidateSessionTests().catch((err) => {
  console.error('[FATAL ERROR]:', err);
  process.exit(1);
});
