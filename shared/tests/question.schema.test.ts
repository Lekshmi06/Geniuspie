import assert from 'assert';
import {
  createQuestionSchema,
  updateQuestionSchema,
  updateQuestionStatusSchema,
  questionFilterSchema,
  questionSchema,
  QUESTION_DIFFICULTIES,
  QUESTION_INTERACTION_TYPES,
  QUESTION_STATUSES
} from '../src/index.js';

async function runSharedQuestionSchemaTests(): Promise<void> {
  console.log('--- [GeniusPie Shared Question Schema Validation Tests] ---\n');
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

  // Group 1: Valid Question Creation Payloads
  console.log('Group 1: Valid Question Creation:');

  test('Valid minimal question data applies default status and version', () => {
    const input = {
      questionCode: 'COG-SPAT-ROT-001',
      title: '3D Mental Cube Rotation',
      instructions: 'Select the cube that matches the target after a 90-degree clockwise rotation.',
      assessmentType: 'genius_test',
      category: 'spatial',
      dimension: 'spatial_rotation',
      supportedAgeGroups: [
        { minAge: 10, maxAge: 16, label: 'Middle & High School' }
      ],
      difficulty: 'medium',
      interactionType: 'multiple_choice',
      questionContent: {
        promptText: 'Which figure represents the rotated block?',
        stimulusSvg: '<svg viewBox="0 0 100 100"><rect width="80" height="80"/></svg>',
        options: [
          { id: 'opt_a', text: 'Option A - Rotated on Y-axis' },
          { id: 'opt_b', text: 'Option B - Rotated on X-axis' }
        ]
      }
    };

    const result = createQuestionSchema.safeParse(input);
    assert.strictEqual(result.success, true);
    if (result.success) {
      assert.strictEqual(result.data.questionCode, 'COG-SPAT-ROT-001');
      assert.strictEqual(result.data.status, 'draft');
      assert.strictEqual(result.data.version, 1);
      assert.strictEqual(result.data.supportedAgeGroups.length, 1);
      assert.strictEqual(result.data.supportedAgeGroups[0].minAge, 10);
      assert.strictEqual(result.data.supportedAgeGroups[0].maxAge, 16);
    }
  });

  test('Valid full question data preserves optional scoring, reviewNotes, and custom fields', () => {
    const input = {
      questionCode: 'VERB-AUD-FLU-007',
      title: 'Auditory Verbal Recall',
      instructions: 'Listen to the sequence of spoken words and verbally recite them in reverse order.',
      assessmentType: 'genius_early_kit',
      category: 'verbal',
      dimension: 'auditory_memory',
      supportedAgeGroups: [
        { minAge: 5, maxAge: 9, label: 'Early Primary' },
        { minAge: 10, maxAge: 12, label: 'Upper Elementary' }
      ],
      difficulty: 'easy',
      interactionType: 'audio_response',
      questionContent: {
        promptText: 'Click play to listen to the audio sequence.',
        audioUrl: 'https://cdn.geniuspie.internal/audio/seq_007.mp3',
        expectedWordCount: 4
      },
      expectedResponse: {
        targetWords: ['sun', 'river', 'mountain', 'cloud'],
        rubricId: 'RUBRIC-AUD-REC-V1'
      },
      scoringReference: 'RUBRIC-AUD-REC-V1',
      status: 'approved',
      version: 2,
      reviewNotes: 'Reviewed by psychometric consultant.'
    };

    const result = createQuestionSchema.safeParse(input);
    assert.strictEqual(result.success, true);
    if (result.success) {
      assert.strictEqual(result.data.status, 'approved');
      assert.strictEqual(result.data.version, 2);
      assert.strictEqual(result.data.supportedAgeGroups.length, 2);
      assert.strictEqual(result.data.scoringReference, 'RUBRIC-AUD-REC-V1');
    }
  });

  test('Supports all interaction types', () => {
    for (const it of QUESTION_INTERACTION_TYPES) {
      const result = createQuestionSchema.safeParse({
        questionCode: `TEST-TYPE-${it.toUpperCase()}`,
        title: `Test for ${it}`,
        instructions: 'Test instructions',
        assessmentType: 'test',
        category: 'cognitive',
        dimension: 'general',
        supportedAgeGroups: [{ minAge: 6, maxAge: 18 }],
        difficulty: 'medium',
        interactionType: it,
        questionContent: { dummy: true }
      });
      assert.strictEqual(result.success, true, `Failed for interactionType: ${it}`);
    }
  });

  test('Supports all difficulty levels and statuses', () => {
    for (const diff of QUESTION_DIFFICULTIES) {
      for (const stat of QUESTION_STATUSES) {
        const result = createQuestionSchema.safeParse({
          questionCode: `TEST-${diff}-${stat}`,
          title: 'Title',
          instructions: 'Instructions',
          assessmentType: 'test',
          category: 'cat',
          dimension: 'dim',
          supportedAgeGroups: [{ minAge: 8, maxAge: 14 }],
          difficulty: diff,
          interactionType: 'multiple_choice',
          questionContent: { active: true },
          status: stat
        });
        assert.strictEqual(result.success, true);
      }
    }
  });

  // Group 2: Invalid Question Payloads
  console.log('\nGroup 2: Invalid Question Payloads:');

  test('Rejects missing questionCode', () => {
    const result = createQuestionSchema.safeParse({
      title: 'Missing Code',
      instructions: 'Do this',
      assessmentType: 'genius',
      category: 'spatial',
      dimension: 'rot',
      supportedAgeGroups: [{ minAge: 10, maxAge: 15 }],
      difficulty: 'medium',
      interactionType: 'multiple_choice',
      questionContent: { a: 1 }
    });
    assert.strictEqual(result.success, false);
  });

  test('Rejects invalid questionCode with special characters', () => {
    const result = createQuestionSchema.safeParse({
      questionCode: 'INVALID CODE with spaces & $pecial!',
      title: 'Invalid Code',
      instructions: 'Do this',
      assessmentType: 'genius',
      category: 'spatial',
      dimension: 'rot',
      supportedAgeGroups: [{ minAge: 10, maxAge: 15 }],
      difficulty: 'medium',
      interactionType: 'multiple_choice',
      questionContent: { a: 1 }
    });
    assert.strictEqual(result.success, false);
  });

  test('Rejects age range when maxAge < minAge', () => {
    const result = createQuestionSchema.safeParse({
      questionCode: 'INVALID-AGE-RANGE',
      title: 'Invalid Age Range',
      instructions: 'Do this',
      assessmentType: 'genius',
      category: 'spatial',
      dimension: 'rot',
      supportedAgeGroups: [{ minAge: 16, maxAge: 10 }],
      difficulty: 'medium',
      interactionType: 'multiple_choice',
      questionContent: { a: 1 }
    });
    assert.strictEqual(result.success, false);
  });

  test('Rejects negative minAge or maxAge', () => {
    const result = createQuestionSchema.safeParse({
      questionCode: 'NEGATIVE-AGE',
      title: 'Negative Age',
      instructions: 'Do this',
      assessmentType: 'genius',
      category: 'spatial',
      dimension: 'rot',
      supportedAgeGroups: [{ minAge: -2, maxAge: 10 }],
      difficulty: 'medium',
      interactionType: 'multiple_choice',
      questionContent: { a: 1 }
    });
    assert.strictEqual(result.success, false);
  });

  test('Rejects empty supportedAgeGroups array', () => {
    const result = createQuestionSchema.safeParse({
      questionCode: 'NO-AGE-GROUPS',
      title: 'No Age Groups',
      instructions: 'Do this',
      assessmentType: 'genius',
      category: 'spatial',
      dimension: 'rot',
      supportedAgeGroups: [],
      difficulty: 'medium',
      interactionType: 'multiple_choice',
      questionContent: { a: 1 }
    });
    assert.strictEqual(result.success, false);
  });

  test('Rejects empty questionContent', () => {
    const result = createQuestionSchema.safeParse({
      questionCode: 'EMPTY-CONTENT',
      title: 'Empty Content',
      instructions: 'Do this',
      assessmentType: 'genius',
      category: 'spatial',
      dimension: 'rot',
      supportedAgeGroups: [{ minAge: 10, maxAge: 15 }],
      difficulty: 'medium',
      interactionType: 'multiple_choice',
      questionContent: {}
    });
    assert.strictEqual(result.success, false);
  });

  test('Rejects invalid interactionType', () => {
    const result = createQuestionSchema.safeParse({
      questionCode: 'INVALID-IT',
      title: 'Invalid IT',
      instructions: 'Do this',
      assessmentType: 'genius',
      category: 'spatial',
      dimension: 'rot',
      supportedAgeGroups: [{ minAge: 10, maxAge: 15 }],
      difficulty: 'medium',
      interactionType: 'telepathy_mind_read',
      questionContent: { ok: true }
    });
    assert.strictEqual(result.success, false);
  });

  // Group 3: Update Question Schema
  console.log('\nGroup 3: Update Question Schema:');

  test('Validates partial update', () => {
    const result = updateQuestionSchema.safeParse({
      title: 'Updated Title',
      difficulty: 'hard'
    });
    assert.strictEqual(result.success, true);
    if (result.success) {
      assert.strictEqual(result.data.title, 'Updated Title');
      assert.strictEqual(result.data.difficulty, 'hard');
    }
  });

  test('Rejects empty update object', () => {
    const result = updateQuestionSchema.safeParse({});
    assert.strictEqual(result.success, false);
  });

  // Group 4: Question Filter Query Schema
  console.log('\nGroup 4: Question Filter Query Schema:');

  test('Applies defaults for page (1) and limit (10)', () => {
    const result = questionFilterSchema.safeParse({});
    assert.strictEqual(result.success, true);
    if (result.success) {
      assert.strictEqual(result.data.page, 1);
      assert.strictEqual(result.data.limit, 10);
    }
  });

  test('Coerces age, page, limit and approvedOnly properly', () => {
    const result = questionFilterSchema.safeParse({
      age: '12',
      page: '3',
      limit: '25',
      approvedOnly: 'true',
      category: 'spatial',
      difficulty: 'hard'
    });
    assert.strictEqual(result.success, true);
    if (result.success) {
      assert.strictEqual(result.data.age, 12);
      assert.strictEqual(result.data.page, 3);
      assert.strictEqual(result.data.limit, 25);
      assert.strictEqual(result.data.approvedOnly, true);
      assert.strictEqual(result.data.category, 'spatial');
      assert.strictEqual(result.data.difficulty, 'hard');
    }
  });

  // Group 5: Update Status Schema
  console.log('\nGroup 5: Status Change Schema:');

  test('Validates status change to approved with review notes', () => {
    const result = updateQuestionStatusSchema.safeParse({
      status: 'approved',
      reviewNotes: 'Standardized and approved for assessment release.'
    });
    assert.strictEqual(result.success, true);
    if (result.success) {
      assert.strictEqual(result.data.status, 'approved');
      assert.strictEqual(
        result.data.reviewNotes,
        'Standardized and approved for assessment release.'
      );
    }
  });

  test('Rejects invalid status value', () => {
    const result = updateQuestionStatusSchema.safeParse({
      status: 'deleted'
    });
    assert.strictEqual(result.success, false);
  });

  // Group 6: Question DTO Schema
  console.log('\nGroup 6: Question DTO Schema:');

  test('Validates full QuestionDTO with date coercion', () => {
    const dto = {
      id: '6723b1234567890abcdef123',
      questionCode: 'COG-SPAT-ROT-001',
      title: '3D Mental Cube Rotation',
      instructions: 'Select the cube that matches.',
      assessmentType: 'genius_test',
      category: 'spatial',
      dimension: 'spatial_rotation',
      supportedAgeGroups: [{ minAge: 10, maxAge: 16 }],
      difficulty: 'medium',
      interactionType: 'multiple_choice',
      questionContent: { prompt: 'Choose' },
      status: 'approved',
      version: 1,
      createdAt: '2026-10-31T09:00:00.000Z',
      updatedAt: '2026-10-31T09:30:00.000Z'
    };

    const result = questionSchema.safeParse(dto);
    assert.strictEqual(result.success, true);
    if (result.success) {
      assert.ok(result.data.createdAt instanceof Date);
      assert.ok(result.data.updatedAt instanceof Date);
    }
  });

  console.log('\n----------------------------------------------');
  console.log(`Results: ${passedCount} passed, ${failedCount} failed`);

  if (failedCount > 0) {
    process.exit(1);
  }
}

runSharedQuestionSchemaTests().catch((fatal) => {
  console.error('Fatal test error:', fatal);
  process.exit(1);
});
