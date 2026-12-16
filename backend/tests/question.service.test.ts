import assert from 'assert';
import { Types } from 'mongoose';
import { questionSchema } from '@geniuspie/shared';
import { connectDatabase, disconnectDatabase } from '../src/config/database';
import { Question } from '../src/models/question.model';
import {
  createQuestion,
  findQuestionById,
  findQuestionByCode,
  updateQuestion,
  updateQuestionStatus,
  listQuestions,
  getApprovedQuestions,
  toQuestionDTO,
  DuplicateQuestionCodeError,
  QuestionValidationError
} from '../src/services/question.service';

const TEST_CODE_PREFIX = 'TEST-Q-';

async function runQuestionServiceTests(): Promise<void> {
  console.log('--- [GeniusPie Question Bank Service & Model Integration Tests] ---\n');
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

  // Connect to test database
  await connectDatabase();

  // Clean up any stale test questions
  await Question.deleteMany({ questionCode: new RegExp(`^${TEST_CODE_PREFIX}`, 'i') });

  try {
    // -------------------------------------------------------------
    // Group 1: Question Creation & Duplicate Code Prevention
    // -------------------------------------------------------------
    console.log('Group 1: Question Creation & Duplicate Code Prevention:');

    let createdId1: string | undefined;

    await test('Creates a question with valid data and default values', async () => {
      const question = await createQuestion({
        questionCode: `${TEST_CODE_PREFIX}ROT-001`,
        title: 'Mental Cube Rotation Item',
        instructions: 'Select the cube that matches.',
        assessmentType: 'genius_diagnostic',
        category: 'spatial',
        dimension: 'spatial_rotation',
        supportedAgeGroups: [
          { minAge: 10, maxAge: 16, label: 'Middle / High School' }
        ],
        difficulty: 'medium',
        interactionType: 'multiple_choice',
        questionContent: {
          prompt: 'Which figure represents the rotated cube?',
          options: [
            { id: 'opt_1', text: 'Option 1' },
            { id: 'opt_2', text: 'Option 2' }
          ]
        },
        expectedResponse: { correctOptionId: 'opt_1' },
        scoringReference: 'RUBRIC-SPAT-ROT-01'
      });

      assert.ok(question._id);
      assert.strictEqual(question.questionCode, `${TEST_CODE_PREFIX}ROT-001`);
      assert.strictEqual(question.status, 'draft');
      assert.strictEqual(question.version, 1);
      assert.strictEqual(question.supportedAgeGroups.length, 1);
      assert.strictEqual(question.supportedAgeGroups[0].minAge, 10);
      assert.strictEqual(question.supportedAgeGroups[0].maxAge, 16);
      assert.ok(question.createdAt instanceof Date);
      assert.ok(question.updatedAt instanceof Date);

      createdId1 = question._id.toString();
    });

    await test('Normalizes lowercase/untrimmed question code on creation', async () => {
      const question = await createQuestion({
        questionCode: `  ${TEST_CODE_PREFIX.toLowerCase()}lcm-002   `,
        title: 'Number Cycle Problem',
        instructions: 'Find the cycle synchronization.',
        assessmentType: 'genius_diagnostic',
        category: 'quantitative',
        dimension: 'numerical_reasoning',
        supportedAgeGroups: [
          { minAge: 12, maxAge: 18, label: 'High School' }
        ],
        difficulty: 'hard',
        interactionType: 'multiple_choice',
        questionContent: {
          prompt: 'Calculate sync time',
          options: [{ id: 'a', text: '60' }, { id: 'b', text: '120' }]
        }
      });

      assert.strictEqual(question.questionCode, `${TEST_CODE_PREFIX}LCM-002`);
    });

    await test('Rejects duplicate question code with exact match', async () => {
      let threwDuplicateError = false;
      try {
        await createQuestion({
          questionCode: `${TEST_CODE_PREFIX}ROT-001`,
          title: 'Duplicate Item Code',
          instructions: 'Should fail',
          assessmentType: 'genius_diagnostic',
          category: 'spatial',
          dimension: 'spatial_rotation',
          supportedAgeGroups: [{ minAge: 10, maxAge: 16 }],
          difficulty: 'medium',
          interactionType: 'multiple_choice',
          questionContent: { prompt: 'Fail test' }
        });
      } catch (err) {
        if (err instanceof DuplicateQuestionCodeError) {
          threwDuplicateError = true;
          assert.strictEqual(err.code, 'DUPLICATE_QUESTION_CODE');
        }
      }
      assert.strictEqual(threwDuplicateError, true);
    });

    await test('Rejects duplicate question code with case/whitespace variations', async () => {
      let threwDuplicateError = false;
      try {
        await createQuestion({
          questionCode: `  ${TEST_CODE_PREFIX.toLowerCase()}rot-001  `,
          title: 'Duplicate variation',
          instructions: 'Should fail',
          assessmentType: 'genius_diagnostic',
          category: 'spatial',
          dimension: 'spatial_rotation',
          supportedAgeGroups: [{ minAge: 10, maxAge: 16 }],
          difficulty: 'medium',
          interactionType: 'multiple_choice',
          questionContent: { prompt: 'Fail test' }
        });
      } catch (err) {
        if (err instanceof DuplicateQuestionCodeError) {
          threwDuplicateError = true;
          assert.strictEqual(err.code, 'DUPLICATE_QUESTION_CODE');
        }
      }
      assert.strictEqual(threwDuplicateError, true);
    });

    // -------------------------------------------------------------
    // Group 2: Invalid Input Rejection
    // -------------------------------------------------------------
    console.log('\nGroup 2: Invalid Input Rejection:');

    await test('Rejects question missing mandatory fields (instructions, category)', async () => {
      let threwValidationError = false;
      try {
        await createQuestion({
          questionCode: `${TEST_CODE_PREFIX}INVALID-001`,
          title: 'Incomplete Item',
          instructions: '',
          assessmentType: 'test',
          category: '',
          dimension: 'dim',
          supportedAgeGroups: [{ minAge: 8, maxAge: 12 }],
          difficulty: 'easy',
          interactionType: 'multiple_choice',
          questionContent: { test: true }
        });
      } catch (err) {
        if (err instanceof QuestionValidationError) {
          threwValidationError = true;
          assert.strictEqual(err.code, 'VALIDATION_ERROR');
        }
      }
      assert.strictEqual(threwValidationError, true);
    });

    await test('Rejects question when supportedAgeGroups has minAge > maxAge', async () => {
      let threwValidationError = false;
      try {
        await createQuestion({
          questionCode: `${TEST_CODE_PREFIX}INVALID-AGE`,
          title: 'Invalid Age Item',
          instructions: 'Should fail',
          assessmentType: 'test',
          category: 'spatial',
          dimension: 'spatial_rotation',
          supportedAgeGroups: [{ minAge: 15, maxAge: 8 }],
          difficulty: 'easy',
          interactionType: 'multiple_choice',
          questionContent: { test: true }
        });
      } catch (err) {
        if (err instanceof QuestionValidationError) {
          threwValidationError = true;
        }
      }
      assert.strictEqual(threwValidationError, true);
    });

    // -------------------------------------------------------------
    // Group 3: Retrieval by ID and by QuestionCode
    // -------------------------------------------------------------
    console.log('\nGroup 3: Retrieval Operations:');

    await test('Retrieves question by valid MongoDB ObjectId', async () => {
      assert.ok(createdId1);
      const found = await findQuestionById(createdId1);
      assert.ok(found);
      assert.strictEqual(found._id.toString(), createdId1);
      assert.strictEqual(found.questionCode, `${TEST_CODE_PREFIX}ROT-001`);
    });

    await test('Returns null when querying non-existent or malformed ObjectId', async () => {
      const nonExistent = await findQuestionById(new Types.ObjectId().toString());
      assert.strictEqual(nonExistent, null);

      const malformed = await findQuestionById('invalid-mongo-id');
      assert.strictEqual(malformed, null);
    });

    await test('Retrieves question by normalized questionCode', async () => {
      const found = await findQuestionByCode(`  ${TEST_CODE_PREFIX.toLowerCase()}rot-001  `);
      assert.ok(found);
      assert.strictEqual(found.questionCode, `${TEST_CODE_PREFIX}ROT-001`);
    });

    await test('Returns null when querying non-existent questionCode', async () => {
      const notFound = await findQuestionByCode(`${TEST_CODE_PREFIX}NON-EXISTENT`);
      assert.strictEqual(notFound, null);
    });

    // -------------------------------------------------------------
    // Group 4: Question Updating & Status Transitions
    // -------------------------------------------------------------
    console.log('\nGroup 4: Question Updating & Status Transitions:');

    await test('Updates question properties and increments version counter', async () => {
      assert.ok(createdId1);
      const updated = await updateQuestion(createdId1, {
        title: 'Updated 3D Mental Cube Rotation',
        difficulty: 'hard',
        reviewNotes: 'Updated by reviewer'
      });

      assert.ok(updated);
      assert.strictEqual(updated.title, 'Updated 3D Mental Cube Rotation');
      assert.strictEqual(updated.difficulty, 'hard');
      assert.strictEqual(updated.version, 2);
      assert.strictEqual(updated.reviewNotes, 'Updated by reviewer');
    });

    await test('Updates question lifecycle status through draft -> under_review -> approved', async () => {
      assert.ok(createdId1);

      // Transition to under_review
      const underReview = await updateQuestionStatus(createdId1, {
        status: 'under_review',
        reviewNotes: 'Submitted for psychometric review.'
      });
      assert.ok(underReview);
      assert.strictEqual(underReview.status, 'under_review');

      // Transition to approved
      const approved = await updateQuestionStatus(createdId1, {
        status: 'approved',
        reviewNotes: 'Standardized and approved.'
      });
      assert.ok(approved);
      assert.strictEqual(approved.status, 'approved');
      assert.strictEqual(approved.reviewNotes, 'Standardized and approved.');
    });

    // -------------------------------------------------------------
    // Group 5: Advanced Filtering (Age, Category, Interaction, Status)
    // -------------------------------------------------------------
    console.log('\nGroup 5: Multi-Criteria & Age-Based Filtering:');

    // Create a batch of distinct test questions for filter verification
    await createQuestion({
      questionCode: `${TEST_CODE_PREFIX}EARLY-IMG-003`,
      title: 'Animal Picture Match',
      instructions: 'Select the matching animal.',
      assessmentType: 'genius_early_kit',
      category: 'visual',
      dimension: 'pattern_matching',
      supportedAgeGroups: [{ minAge: 3, maxAge: 6, label: 'Early Explorer' }],
      difficulty: 'easy',
      interactionType: 'image_selection',
      questionContent: { prompt: 'Match animal' },
      status: 'approved'
    });

    await createQuestion({
      questionCode: `${TEST_CODE_PREFIX}AUD-FLU-004`,
      title: 'Auditory Memory Recall',
      instructions: 'Listen and repeat words.',
      assessmentType: 'genius_early_kit',
      category: 'verbal',
      dimension: 'auditory_memory',
      supportedAgeGroups: [{ minAge: 4, maxAge: 8, label: 'Early Primary' }],
      difficulty: 'easy',
      interactionType: 'audio_response',
      questionContent: { audioUrl: 'test.mp3' },
      status: 'approved'
    });

    await createQuestion({
      questionCode: `${TEST_CODE_PREFIX}TXT-HYP-005`,
      title: 'Scientific Short Answer',
      instructions: 'Explain photosynthesis.',
      assessmentType: 'genius_stem',
      category: 'science',
      dimension: 'scientific_inquiry',
      supportedAgeGroups: [{ minAge: 13, maxAge: 17, label: 'High School' }],
      difficulty: 'medium',
      interactionType: 'text_response',
      questionContent: { prompt: 'Explain' },
      status: 'draft' // Deliberately draft
    });

    await createQuestion({
      questionCode: `${TEST_CODE_PREFIX}SEQ-MEM-006`,
      title: 'Tile Sequence Span',
      instructions: 'Remember tile order.',
      assessmentType: 'genius_cognitive',
      category: 'cognitive',
      dimension: 'working_memory',
      supportedAgeGroups: [{ minAge: 8, maxAge: 14, label: 'Middle School' }],
      difficulty: 'medium',
      interactionType: 'sequence_recall',
      questionContent: { seq: [1, 2, 3] },
      status: 'under_review' // Deliberately under_review
    });

    await createQuestion({
      questionCode: `${TEST_CODE_PREFIX}TRC-MOT-007`,
      title: 'Curve Finger Trace',
      instructions: 'Trace line.',
      assessmentType: 'genius_early_kit',
      category: 'motor',
      dimension: 'fine_motor',
      supportedAgeGroups: [{ minAge: 3, maxAge: 5 }],
      difficulty: 'easy',
      interactionType: 'tracing',
      questionContent: { path: 'svg-data' },
      status: 'archived' // Deliberately archived
    });

    await test('Filters questions by category', async () => {
      const result = await listQuestions({
        category: 'spatial',
        search: TEST_CODE_PREFIX
      });
      assert.ok(result.questions.length >= 1);
      assert.strictEqual(result.questions.every((q) => q.category === 'spatial'), true);
    });

    await test('Filters questions by interactionType', async () => {
      const result = await listQuestions({
        interactionType: 'image_selection',
        search: TEST_CODE_PREFIX
      });
      assert.strictEqual(result.questions.length, 1);
      assert.strictEqual(result.questions[0].questionCode, `${TEST_CODE_PREFIX}EARLY-IMG-003`);
    });

    await test('Age-based filtering: age=5 returns questions eligible for age 5 (3-6, 4-8, 3-5)', async () => {
      const result = await listQuestions({
        age: 5,
        search: TEST_CODE_PREFIX
      });

      // Age 5 should match: EARLY-IMG-003 (3-6), AUD-FLU-004 (4-8), TRC-MOT-007 (3-5)
      // Should NOT match ROT-001 (10-16), TXT-HYP-005 (13-17), SEQ-MEM-006 (8-14)
      const codes = result.questions.map((q) => q.questionCode);
      assert.ok(codes.includes(`${TEST_CODE_PREFIX}EARLY-IMG-003`));
      assert.ok(codes.includes(`${TEST_CODE_PREFIX}AUD-FLU-004`));
      assert.ok(codes.includes(`${TEST_CODE_PREFIX}TRC-MOT-007`));
      assert.strictEqual(codes.includes(`${TEST_CODE_PREFIX}ROT-001`), false);
      assert.strictEqual(codes.includes(`${TEST_CODE_PREFIX}TXT-HYP-005`), false);
    });

    await test('Age-based filtering: age=14 returns questions eligible for age 14 (10-16, 13-17, 8-14)', async () => {
      const result = await listQuestions({
        age: 14,
        search: TEST_CODE_PREFIX
      });

      const codes = result.questions.map((q) => q.questionCode);
      assert.ok(codes.includes(`${TEST_CODE_PREFIX}ROT-001`)); // 10-16
      assert.ok(codes.includes(`${TEST_CODE_PREFIX}TXT-HYP-005`)); // 13-17
      assert.ok(codes.includes(`${TEST_CODE_PREFIX}SEQ-MEM-006`)); // 8-14
      assert.strictEqual(codes.includes(`${TEST_CODE_PREFIX}EARLY-IMG-003`), false); // 3-6
    });

    // -------------------------------------------------------------
    // Group 6: Approved Questions Exclusion & Assessment Delivery
    // -------------------------------------------------------------
    console.log('\nGroup 6: Approved Questions Exclusion & Delivery:');

    await test('Excludes unapproved questions (draft, under_review, archived) when querying approved-only', async () => {
      const approvedOnly = await listQuestions({
        approvedOnly: true,
        search: TEST_CODE_PREFIX
      });

      assert.ok(approvedOnly.questions.length > 0);
      assert.strictEqual(
        approvedOnly.questions.every((q) => q.status === 'approved'),
        true
      );

      const approvedCodes = approvedOnly.questions.map((q) => q.questionCode);
      // ROT-001, EARLY-IMG-003, AUD-FLU-004 are approved
      assert.ok(approvedCodes.includes(`${TEST_CODE_PREFIX}ROT-001`));
      assert.ok(approvedCodes.includes(`${TEST_CODE_PREFIX}EARLY-IMG-003`));
      assert.ok(approvedCodes.includes(`${TEST_CODE_PREFIX}AUD-FLU-004`));

      // TXT-HYP-005 is draft -> MUST BE EXCLUDED
      assert.strictEqual(approvedCodes.includes(`${TEST_CODE_PREFIX}TXT-HYP-005`), false);
      // SEQ-MEM-006 is under_review -> MUST BE EXCLUDED
      assert.strictEqual(approvedCodes.includes(`${TEST_CODE_PREFIX}SEQ-MEM-006`), false);
      // TRC-MOT-007 is archived -> MUST BE EXCLUDED
      assert.strictEqual(approvedCodes.includes(`${TEST_CODE_PREFIX}TRC-MOT-007`), false);
    });

    await test('getApprovedQuestions delivery method returns only approved questions', async () => {
      const approvedDelivery = await getApprovedQuestions({
        search: TEST_CODE_PREFIX
      });

      assert.ok(approvedDelivery.length >= 3);
      assert.strictEqual(
        approvedDelivery.every((q) => q.status === 'approved'),
        true
      );
    });

    // -------------------------------------------------------------
    // Group 7: Pagination
    // -------------------------------------------------------------
    console.log('\nGroup 7: Pagination:');

    await test('Paginates questions correctly with limit and page offsets', async () => {
      const page1 = await listQuestions({
        search: TEST_CODE_PREFIX,
        page: 1,
        limit: 2
      });

      assert.strictEqual(page1.questions.length, 2);
      assert.strictEqual(page1.page, 1);
      assert.strictEqual(page1.limit, 2);
      assert.ok(page1.total >= 5);
      assert.ok(page1.totalPages >= 3);

      const page2 = await listQuestions({
        search: TEST_CODE_PREFIX,
        page: 2,
        limit: 2
      });

      assert.strictEqual(page2.questions.length, 2);
      assert.strictEqual(page2.page, 2);

      // Verify that page 1 and page 2 return distinct question records
      const page1Ids = page1.questions.map((q) => q._id.toString());
      const page2Ids = page2.questions.map((q) => q._id.toString());
      assert.strictEqual(page1Ids.some((id) => page2Ids.includes(id)), false);
    });

    // -------------------------------------------------------------
    // Group 8: DTO Serialization
    // -------------------------------------------------------------
    console.log('\nGroup 8: DTO Serialization:');

    await test('Transforms Mongoose Question document to canonical QuestionDTO', async () => {
      assert.ok(createdId1);
      const question = await findQuestionById(createdId1);
      assert.ok(question);

      const dto = toQuestionDTO(question);

      assert.strictEqual(dto.id, createdId1);
      assert.strictEqual(dto.questionCode, `${TEST_CODE_PREFIX}ROT-001`);
      assert.strictEqual(dto.difficulty, 'hard');
      assert.strictEqual(dto.status, 'approved');
      assert.strictEqual(dto.version, 2);
      assert.ok(dto.createdAt instanceof Date);
      assert.ok(dto.updatedAt instanceof Date);

      // Validate DTO against shared questionSchema
      const parseResult = questionSchema.safeParse(dto);
      assert.strictEqual(parseResult.success, true);
    });
  } finally {
    // Clean up test questions
    console.log('\nCleaning up test questions from database...');
    const deleteResult = await Question.deleteMany({
      questionCode: new RegExp(`^${TEST_CODE_PREFIX}`, 'i')
    });
    console.log(`Cleaned up ${deleteResult.deletedCount} test records.`);

    await disconnectDatabase();
  }

  console.log('\n----------------------------------------------');
  console.log(`Results: ${passedCount} passed, ${failedCount} failed`);

  if (failedCount > 0) {
    process.exit(1);
  }
}

runQuestionServiceTests().catch((fatal) => {
  console.error('Fatal test execution error:', fatal);
  process.exit(1);
});
