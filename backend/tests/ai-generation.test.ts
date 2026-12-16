import assert from 'assert';
import { connectDatabase, disconnectDatabase } from '../src/config/database';
import { Question } from '../src/models/question.model';
import {
  generateQuestionsPOC,
  QualityChecker,
  IGeminiClient,
  SimulatedGeminiClient,
  LiveGeminiClient,
  getGeminiClient,
  cleanJsonFences,
  sanitizeApiErrorMessage
} from '../src/modules/ai-generation';

const TEST_AI_PREFIX = 'TEST-AI-';

async function runAIGenerationTests(): Promise<void> {
  console.log('--- [GeniusPie AI Question Generation POC Integration Tests] ---\n');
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

  // Connect to local database for integration tests
  await connectDatabase();

  // Clean up any stale AI test questions strictly matching the test-only prefix
  await Question.deleteMany({ questionCode: new RegExp(`^${TEST_AI_PREFIX}`, 'i') });

  try {
    // -----------------------------------------------------------------
    // Group 1: 30-Question Generation across 5 Dimensions
    // -----------------------------------------------------------------
    console.log('Group 1: 30-Question Generation across 5 Dimensions:');

    let initialSummary: unknown;

    await test('Generates exactly 30 questions across 5 dimensions in 5 batches', async () => {
      const summary = await generateQuestionsPOC({
        assessmentType: 'genius_test_v1',
        totalQuestionCount: 30,
        mockMode: true,
        saveToDb: true,
        codePrefix: TEST_AI_PREFIX
      });

      initialSummary = summary;

      assert.strictEqual(summary.requestedQuestionCount, 30);
      assert.strictEqual(summary.generatedQuestionCount, 30);
      assert.strictEqual(summary.validQuestionCount, 30);
      assert.strictEqual(summary.rejectedQuestionCount, 0);
      assert.strictEqual(summary.savedToDbCount, 30);
      assert.strictEqual(summary.batches.length, 5);

      // Verify each dimension has 6 questions
      const expectedDims = [
        'logical_reasoning',
        'numerical_reasoning',
        'verbal_reasoning',
        'spatial_reasoning',
        'memory'
      ];

      for (let i = 0; i < expectedDims.length; i++) {
        const batch = summary.batches[i];
        assert.ok(batch);
        assert.strictEqual(batch.dimension, expectedDims[i]);
        assert.strictEqual(batch.requested, 6);
        assert.strictEqual(batch.valid, 6);
      }

      assert.ok(summary.totalDurationMs >= 0);
      assert.ok(summary.disclaimer.includes('proof of concept'));
    });

    // -----------------------------------------------------------------
    // Group 2: Database Storage & Draft Status Verification
    // -----------------------------------------------------------------
    console.log('\nGroup 2: Database Storage & Draft Status Verification:');

    await test('All 30 generated questions are saved strictly in "draft" status in MongoDB', async () => {
      const aiQuestions = await Question.find({
        questionCode: new RegExp(`^${TEST_AI_PREFIX}`, 'i')
      }).exec();
      assert.ok(aiQuestions.length >= 30);

      // Verify none are approved or published
      const unapproved = aiQuestions.every((q) => q.status === 'draft');
      assert.strictEqual(unapproved, true);

      // Verify audit notes contain POC experimental notice
      const audited = aiQuestions.every((q) =>
        q.reviewNotes?.includes('[AI-GENERATED POC - EXPERIMENTAL DRAFT]')
      );
      assert.strictEqual(audited, true);

      // Verify version counter is initialized to 1
      const versionOne = aiQuestions.every((q) => q.version === 1);
      assert.strictEqual(versionOne, true);
    });

    await test('Supports memory-only generation when saveToDb: false', async () => {
      // Clear previous generated test batch from database so prompts do not collide
      await Question.deleteMany({ questionCode: new RegExp(`^${TEST_AI_PREFIX}`, 'i') });

      const summary = await generateQuestionsPOC({
        totalQuestionCount: 5,
        dimensions: [{ dimension: 'memory', category: 'cognitive', count: 5 }],
        mockMode: true,
        saveToDb: false,
        codePrefix: TEST_AI_PREFIX
      });

      assert.strictEqual(summary.validQuestionCount, 5);
      assert.strictEqual(summary.savedToDbCount, 0);

      const countAfter = await Question.countDocuments({
        questionCode: new RegExp(`^${TEST_AI_PREFIX}`, 'i')
      });
      assert.strictEqual(countAfter, 0);
    });

    // -----------------------------------------------------------------
    // Group 3: Quality Checks & Answer Integrity
    // -----------------------------------------------------------------
    console.log('\nGroup 3: Quality Checks & Answer Integrity:');

    await test('QualityChecker detects and rejects exact duplicate question prompts', () => {
      const checker = new QualityChecker();

      const candidateA = {
        questionCode: 'TEST-AI-DUP-001',
        title: 'Original Question',
        instructions: 'Read and select.',
        assessmentType: 'test',
        category: 'logic',
        dimension: 'logical_reasoning',
        supportedAgeGroups: [{ minAge: 10, maxAge: 14 }],
        difficulty: 'medium',
        interactionType: 'multiple_choice',
        questionContent: {
          promptText: 'If all bloops are razzies and all razzies are lazzies, what is a bloop?',
          options: [
            { id: 'opt_a', text: 'A lazzie' },
            { id: 'opt_b', text: 'A snark' },
            { id: 'opt_c', text: 'Unknown' }
          ],
          explanation: 'Transitive syllogism deduction.'
        },
        expectedResponse: { correctOptionId: 'opt_a' },
        status: 'draft',
        version: 1
      };

      const resA = checker.evaluateQuestion(candidateA);
      assert.strictEqual(resA.isValid, true);

      // Submit identical prompt
      const candidateB = {
        ...candidateA,
        questionCode: 'TEST-AI-DUP-002',
        title: 'Duplicate Question'
      };

      const resB = checker.evaluateQuestion(candidateB);
      assert.strictEqual(resB.isValid, false);
      assert.ok(resB.report.qualityFlags.includes('EXACT_DUPLICATE'));
      assert.ok(resB.report.errors.some((e) => e.includes('Exact duplicate')));
    });

    await test('QualityChecker flags high lexical similarity with warnings', () => {
      const checker = new QualityChecker({
        existingPrompts: [
          'What is the next number in the arithmetic sequence 2, 5, 8, 11?'
        ],
        maxAllowedSimilarity: 0.6
      });

      const similarQuestion = {
        questionCode: 'TEST-AI-SIM-001',
        title: 'Similar Number Sequence',
        instructions: 'Find the next number.',
        assessmentType: 'test',
        category: 'quantitative',
        dimension: 'numerical_reasoning',
        supportedAgeGroups: [{ minAge: 10, maxAge: 14 }],
        difficulty: 'easy',
        interactionType: 'multiple_choice',
        questionContent: {
          promptText: 'What is the next number in the arithmetic sequence 3, 6, 9, 12?',
          options: [
            { id: 'opt_a', text: '15' },
            { id: 'opt_b', text: '18' },
            { id: 'opt_c', text: '21' }
          ],
          explanation: 'Step difference of 3.'
        },
        expectedResponse: { correctOptionId: 'opt_a' },
        status: 'draft',
        version: 1
      };

      const res = checker.evaluateQuestion(similarQuestion);
      // Valid structurally, but flagged with HIGH_SIMILARITY warning
      assert.strictEqual(res.isValid, true);
      assert.ok(res.report.qualityFlags.includes('HIGH_SIMILARITY'));
      assert.ok(res.report.warnings.some((w) => w.includes('High lexical similarity')));
    });

    await test('QualityChecker rejects multiple-choice questions with unmatched correctOptionId', () => {
      const checker = new QualityChecker();

      const invalidItem = {
        questionCode: 'TEST-AI-BAD-KEY',
        title: 'Broken Answer Key',
        instructions: 'Select the option.',
        assessmentType: 'test',
        category: 'logic',
        dimension: 'logical_reasoning',
        supportedAgeGroups: [{ minAge: 10, maxAge: 14 }],
        difficulty: 'medium',
        interactionType: 'multiple_choice',
        questionContent: {
          promptText: 'Which option is correct in this test item?',
          options: [
            { id: 'opt_1', text: 'First choice' },
            { id: 'opt_2', text: 'Second choice' },
            { id: 'opt_3', text: 'Third choice' }
          ]
        },
        expectedResponse: {
          correctOptionId: 'opt_non_existent' // Doesn't match opt_1, opt_2, opt_3!
        },
        status: 'draft',
        version: 1
      };

      const res = checker.evaluateQuestion(invalidItem);
      assert.strictEqual(res.isValid, false);
      assert.ok(res.report.qualityFlags.includes('UNMATCHED_ANSWER_REF'));
      assert.ok(
        res.report.errors.some((e) => e.includes('does not match any candidate option ID'))
      );
    });

    await test('QualityChecker rejects multiple-choice questions with fewer than 3 options', () => {
      const checker = new QualityChecker();

      const twoOptionItem = {
        questionCode: 'TEST-AI-FEW-OPTS',
        title: 'Two options only',
        instructions: 'Choose.',
        assessmentType: 'test',
        category: 'logic',
        dimension: 'logical_reasoning',
        supportedAgeGroups: [{ minAge: 10, maxAge: 14 }],
        difficulty: 'medium',
        interactionType: 'multiple_choice',
        questionContent: {
          promptText: 'Is this true or false?',
          options: [
            { id: 'opt_a', text: 'True' },
            { id: 'opt_b', text: 'False' }
          ]
        },
        expectedResponse: { correctOptionId: 'opt_a' },
        status: 'draft',
        version: 1
      };

      const res = checker.evaluateQuestion(twoOptionItem);
      assert.strictEqual(res.isValid, false);
      assert.ok(res.report.qualityFlags.includes('INVALID_OPTION_COUNT'));
    });

    // -----------------------------------------------------------------
    // Group 4: Error Handling, Malformed JSON & Failure Retries
    // -----------------------------------------------------------------
    console.log('\nGroup 4: Error Handling & Malformed Responses:');

    await test('Handles malformed JSON from Gemini gracefully without crashing', async () => {
      // Mock client that returns broken non-JSON text
      const brokenClient: IGeminiClient = {
        clientType: 'simulated',
        modelName: 'broken-json-mock',
        async generateBatch() {
          return 'I am an AI and here are your questions: [ { "title": broken json ...';
        }
      };

      const summary = await generateQuestionsPOC(
        {
          totalQuestionCount: 6,
          dimensions: [{ dimension: 'logical_reasoning', category: 'logic', count: 6 }],
          mockMode: false,
          saveToDb: false
        },
        brokenClient
      );

      assert.strictEqual(summary.generatedQuestionCount, 0);
      assert.strictEqual(summary.validQuestionCount, 0);
      assert.strictEqual(summary.batches.length, 1);
      assert.ok(summary.batches[0]!.errors.length > 0);
      assert.ok(summary.batches[0]!.errors[0]!.includes('Failed to parse Gemini JSON'));
    });

    await test('Handles upstream Gemini API failure with error capture in batch result', async () => {
      const failingClient: IGeminiClient = {
        clientType: 'simulated',
        modelName: 'failing-mock',
        async generateBatch() {
          throw new Error('Gemini API quota exceeded (HTTP 429 Resource Exhausted)');
        }
      };

      const summary = await generateQuestionsPOC(
        {
          totalQuestionCount: 6,
          dimensions: [{ dimension: 'spatial_reasoning', category: 'spatial', count: 6 }],
          saveToDb: false
        },
        failingClient
      );

      assert.strictEqual(summary.validQuestionCount, 0);
      assert.strictEqual(summary.batches[0]!.errors.length, 1);
      assert.ok(summary.batches[0]!.errors[0]!.includes('quota exceeded'));
    });

    await test('cleanJsonFences utility cleanly removes code block fences', () => {
      const fenced = '```json\n[{"test": 1}]\n```';
      assert.strictEqual(cleanJsonFences(fenced), '[{"test": 1}]');

      const plain = '[{"test": 2}]';
      assert.strictEqual(cleanJsonFences(plain), '[{"test": 2}]');
    });

    // -----------------------------------------------------------------
    // Group 5: Client Factory & Live Mode Safeguards
    // -----------------------------------------------------------------
    console.log('\nGroup 5: Client Factory & Live Mode Safeguards:');

    await test('LiveGeminiClient rejects empty API key with descriptive error', () => {
      assert.throws(
        () => new LiveGeminiClient(''),
        /LiveGeminiClient requires a valid, non-empty Gemini API key/
      );
    });

    await test('getGeminiClient configures model and client type based on options', () => {
      const client = getGeminiClient({ apiKey: 'dummy-test-key', model: 'gemini-3.8-flash' });
      assert.strictEqual(client.modelName, 'gemini-3.8-flash');
      assert.strictEqual(client.clientType, 'live');

      const mockClient = getGeminiClient({ forceMock: true });
      assert.strictEqual(mockClient.clientType, 'simulated');
    });

    await test('Throws clear actionable error when live mode is explicitly requested without API key', () => {
      assert.throws(
        () => getGeminiClient({ forceMock: false, apiKey: '' }),
        /Gemini API key is missing/
      );
    });

    await test('sanitizeApiErrorMessage redacts API key from error strings', () => {
      const sensitive = 'Failed at https://generativelanguage.googleapis.com with key AIzaSyTestKey123';
      const clean = sanitizeApiErrorMessage(sensitive, 'AIzaSyTestKey123');
      assert.strictEqual(clean.includes('AIzaSyTestKey123'), false);
      assert.strictEqual(
        clean,
        'Failed at https://generativelanguage.googleapis.com with key [REDACTED]'
      );
    });

    await test('generateQuestionsPOC applies custom codePrefix and preserves production AI- default', async () => {
      // 1. Custom prefix isolation (used by test suites)
      const summaryCustom = await generateQuestionsPOC({
        totalQuestionCount: 1,
        dimensions: [{ dimension: 'logical_reasoning', category: 'logic', count: 1 }],
        mockMode: true,
        saveToDb: false,
        codePrefix: TEST_AI_PREFIX
      });
      const customCode = summaryCustom.validationReport[0]!.questionCode;
      assert.ok(
        customCode.startsWith('TEST-AI-'),
        `Expected code starting with "TEST-AI-", received: "${customCode}"`
      );

      // 2. Production default prefix (when codePrefix is omitted)
      const summaryDefault = await generateQuestionsPOC({
        totalQuestionCount: 1,
        dimensions: [{ dimension: 'logical_reasoning', category: 'logic', count: 1 }],
        mockMode: true,
        saveToDb: false
      });
      const defaultCode = summaryDefault.validationReport[0]!.questionCode;
      assert.ok(
        defaultCode.startsWith('AI-'),
        `Expected production code starting with "AI-", received: "${defaultCode}"`
      );
      assert.strictEqual(
        defaultCode.startsWith('TEST-AI-'),
        false,
        'Production default must not use test prefix'
      );
    });
  } finally {
    // Isolated cleanup: target ONLY records generated with the test-only prefix
    console.log('\nCleaning up AI generated test questions from database...');
    try {
      const delResult = await Question.deleteMany({
        questionCode: new RegExp(`^${TEST_AI_PREFIX}`, 'i')
      });
      console.log(`Cleaned up ${delResult.deletedCount} AI test records (prefix: ${TEST_AI_PREFIX}).`);
    } catch (cleanupErr) {
      console.error('Failed to clean up test records:', cleanupErr);
    } finally {
      await disconnectDatabase();
    }
  }

  console.log('\n----------------------------------------------');
  console.log(`Results: ${passedCount} passed, ${failedCount} failed`);

  if (failedCount > 0) {
    process.exit(1);
  }
}

runAIGenerationTests().catch((fatal) => {
  console.error('Fatal test error:', fatal);
  process.exit(1);
});
