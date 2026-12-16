import assert from 'assert';
import {
  aiQuestionGenerationConfigSchema,
  aiQuestionValidationItemReportSchema,
  aiBatchGenerationResultSchema,
  aiQuestionGenerationSummarySchema,
  DEFAULT_AI_GENERATION_DIMENSIONS
} from '../src/index.js';

async function runSharedAIGenerationSchemaTests(): Promise<void> {
  console.log('--- [GeniusPie Shared AI Generation Schema Validation Tests] ---\n');
  let passedCount = 0;
  let failedCount = 0;

  function test(name: string, fn: () => void) {
    try {
      fn();
      console.log(`  [PASS] ${name}`);
      passedCount++;
    } catch (err) {
      console.error(`  [FAIL] ${name}`);
      console.error(`         ${err instanceof Error ? err.message : err}`);
      failedCount++;
    }
  }

  // Group 1: Configuration Schema Defaults
  console.log('Group 1: AI Generation Config Defaults:');

  test('Valid default configuration applies 30 total questions across 5 dimensions', () => {
    const result = aiQuestionGenerationConfigSchema.safeParse({});
    assert.strictEqual(result.success, true);
    if (result.success) {
      assert.strictEqual(result.data.totalQuestionCount, 30);
      assert.strictEqual(result.data.dimensions.length, 5);
      assert.strictEqual(result.data.targetAgeRange.minAge, 10);
      assert.strictEqual(result.data.targetAgeRange.maxAge, 14);
      assert.strictEqual(result.data.language, 'en');
      assert.strictEqual(result.data.saveToDb, true);

      // Verify the 5 requested dimensions
      const dimNames = result.data.dimensions.map((d) => d.dimension);
      assert.deepStrictEqual(dimNames, [
        'logical_reasoning',
        'numerical_reasoning',
        'verbal_reasoning',
        'spatial_reasoning',
        'memory'
      ]);
    }
  });

  test('Accepts custom dimension counts and permitted interaction types', () => {
    const custom = {
      assessmentType: 'genius_explorer_kit',
      targetAgeRange: { minAge: 7, maxAge: 9, label: 'Elementary' },
      totalQuestionCount: 15,
      dimensions: [
        { dimension: 'spatial_reasoning', category: 'spatial', count: 5 },
        { dimension: 'logical_reasoning', category: 'logic', count: 5 },
        { dimension: 'memory', category: 'cognitive', count: 5 }
      ],
      permittedInteractionTypes: ['multiple_choice', 'sequence_recall'],
      saveToDb: false,
      mockMode: true,
      codePrefix: 'TEST-AI'
    };

    const result = aiQuestionGenerationConfigSchema.safeParse(custom);
    assert.strictEqual(result.success, true);
    if (result.success) {
      assert.strictEqual(result.data.totalQuestionCount, 15);
      assert.strictEqual(result.data.dimensions.length, 3);
      assert.strictEqual(result.data.saveToDb, false);
      assert.strictEqual(result.data.mockMode, true);
      assert.strictEqual(result.data.codePrefix, 'TEST-AI');
    }
  });

  test('Rejects invalid configuration (e.g. empty dimensions or invalid age range)', () => {
    const invalid = {
      totalQuestionCount: 0,
      dimensions: [],
      targetAgeRange: { minAge: 16, maxAge: 10 } // minAge > maxAge
    };

    const result = aiQuestionGenerationConfigSchema.safeParse(invalid);
    assert.strictEqual(result.success, false);
  });

  // Group 2: Validation Item Report Schema
  console.log('\nGroup 2: Validation Report Schemas:');

  test('Validates item report with errors, warnings and quality flags', () => {
    const reportItem = {
      questionCode: 'AI-GEN-LOGIC-001',
      dimension: 'logical_reasoning',
      isValid: false,
      errors: ['Expected response correctOptionId does not match any candidate option'],
      warnings: ['Prompt wording has high similarity (0.78) with item COG-SPAT-ROT-001'],
      qualityFlags: ['HIGH_SIMILARITY', 'UNMATCHED_ANSWER_REF'],
      similarityScore: 0.78
    };

    const result = aiQuestionValidationItemReportSchema.safeParse(reportItem);
    assert.strictEqual(result.success, true);
    if (result.success) {
      assert.strictEqual(result.data.isValid, false);
      assert.strictEqual(result.data.qualityFlags.length, 2);
    }
  });

  test('Validates batch generation result', () => {
    const batch = {
      batchIndex: 1,
      dimension: 'logical_reasoning',
      category: 'logic',
      requested: 6,
      generated: 6,
      valid: 6,
      rejected: 0,
      durationMs: 820,
      errors: []
    };

    const result = aiBatchGenerationResultSchema.safeParse(batch);
    assert.strictEqual(result.success, true);
  });

  test('Validates overall generation summary report', () => {
    const summary = {
      requestedQuestionCount: 30,
      generatedQuestionCount: 30,
      validQuestionCount: 29,
      rejectedQuestionCount: 1,
      savedToDbCount: 29,
      totalDurationMs: 3850,
      modelUsed: 'gemini-3.8-flash',
      batches: [
        {
          batchIndex: 1,
          dimension: 'logical_reasoning',
          category: 'logic',
          requested: 6,
          generated: 6,
          valid: 6,
          rejected: 0,
          durationMs: 700,
          errors: []
        }
      ],
      validationReport: [
        {
          questionCode: 'AI-LOGIC-001',
          dimension: 'logical_reasoning',
          isValid: true,
          errors: [],
          warnings: [],
          qualityFlags: []
        }
      ],
      disclaimer: 'This is an experimental POC.'
    };

    const result = aiQuestionGenerationSummarySchema.safeParse(summary);
    assert.strictEqual(result.success, true);
  });

  console.log('\n----------------------------------------------');
  console.log(`Results: ${passedCount} passed, ${failedCount} failed`);

  if (failedCount > 0) {
    process.exit(1);
  }
}

runSharedAIGenerationSchemaTests().catch((fatal) => {
  console.error('Fatal test error:', fatal);
  process.exit(1);
});
