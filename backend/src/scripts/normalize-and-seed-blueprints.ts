import dotenv from 'dotenv';
dotenv.config({ path: 'backend/.env' });

import { connectDatabase, disconnectDatabase } from '../config/database';
import { Question } from '../modules/questions/question.model';
import type { QuestionType, CreateQuestionInput } from '@geniuspie/shared';

interface NormalizationReport {
  totalExisting: number;
  questionTypeUpdated: number;
  ageGroupsUpdated: number;
  starterItemsCreated: number;
  starterItemsExisting: number;
}

/**
 * Maps legacy interactionType values to standardized questionType values.
 */
function mapInteractionToQuestionType(interactionType?: string): QuestionType {
  switch (interactionType) {
    case 'image_choice':
    case 'image_selection':
      return 'image_choice';
    case 'matrix_pattern':
      return 'matrix_pattern';
    case 'drag_drop_order':
      return 'drag_drop_order';
    case 'memory_sequence':
    case 'sequence_recall':
      return 'memory_sequence';
    case 'audio_listening':
    case 'audio_response':
      return 'audio_listening';
    case 'multiple_choice':
    default:
      return 'multiple_choice';
  }
}

/**
 * High-quality starter items covering every slot in the 7-12 and 13-plus blueprints.
 */
export const BLUEPRINT_STARTER_ITEMS: CreateQuestionInput[] = [
  // --- AGE 7-12 SLOTS ---
  // Slot 1: visual_spatial (image_choice, matrix_pattern)
  {
    questionCode: 'STARTER-VS-IMG-001',
    title: 'Visual Reflection Symmetry',
    instructions: 'Observe the shape on the left. Select the mirror image reflected across the vertical axis.',
    assessmentType: 'genius_test_v1',
    category: 'visual_spatial',
    dimension: 'visual_spatial',
    difficulty: 'easy',
    interactionType: 'image_choice',
    questionType: 'image_choice',
    supportedAgeGroups: [{ minAge: 7, maxAge: 12, label: 'Junior (Ages 7-12)' }],
    status: 'approved',
    questionContent: {
      promptText: 'Which figure represents the true horizontal mirror reflection?',
      options: [
        { id: 'opt_a', text: 'Option A: Exact inverted symmetry' },
        { id: 'opt_b', text: 'Option B: 90-degree rotated distortion' },
        { id: 'opt_c', text: 'Option C: Upside-down inversion' },
        { id: 'opt_d', text: 'Option D: Unchanged original figure' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a',
      explanation: 'Reflecting a figure across the vertical axis reverses its left-to-right orientation while preserving its vertical coordinates.'
    },
    scoringReference: 'RUBRIC-VS-IMG-7-12',
    version: 1
  },
  {
    questionCode: 'STARTER-VS-MAT-001',
    title: 'Color Matrix Cycle',
    instructions: 'Examine the 2x2 grid. Determine the missing square in the bottom-right corner based on row color transitions.',
    assessmentType: 'genius_test_v1',
    category: 'visual_spatial',
    dimension: 'visual_spatial',
    difficulty: 'medium',
    interactionType: 'matrix_pattern',
    questionType: 'matrix_pattern',
    supportedAgeGroups: [{ minAge: 7, maxAge: 12, label: 'Junior (Ages 7-12)' }],
    status: 'approved',
    questionContent: {
      promptText: 'Which element completes the color transformation matrix?',
      options: [
        { id: 'opt_a', text: 'Blue Circle' },
        { id: 'opt_b', text: 'Red Square' },
        { id: 'opt_c', text: 'Green Triangle' },
        { id: 'opt_d', text: 'Yellow Diamond' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a',
      explanation: 'Each row shifts the primary geometric fill from warm to cool, indicating a Blue Circle in the target position.'
    },
    scoringReference: 'RUBRIC-VS-MAT-7-12',
    version: 1
  },

  // Slot 2: logical_deduction (drag_drop_order)
  {
    questionCode: 'STARTER-LOG-DDO-001',
    title: 'Chronological Plant Growth Cycle',
    instructions: 'Arrange the developmental phases of a flowering plant in chronological order from earliest to latest.',
    assessmentType: 'genius_test_v1',
    category: 'logical_deduction',
    dimension: 'logical_deduction',
    difficulty: 'easy',
    interactionType: 'drag_drop_order',
    questionType: 'drag_drop_order',
    supportedAgeGroups: [{ minAge: 7, maxAge: 12, label: 'Junior (Ages 7-12)' }],
    status: 'approved',
    questionContent: {
      promptText: 'Place the biological stages in chronological growth sequence: [Seed, Sprout, Budding, Flower].',
      options: [
        { id: 'opt_seq', text: 'Seed -> Sprout -> Budding -> Flower' },
        { id: 'opt_rev', text: 'Flower -> Budding -> Sprout -> Seed' },
        { id: 'opt_rnd', text: 'Sprout -> Seed -> Flower -> Budding' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_seq',
      explanation: 'Botanical development begins with germination of the seed, emergence of the sprout, bud formation, and blooming flower.'
    },
    scoringReference: 'RUBRIC-LOG-DDO-7-12',
    version: 1
  },

  // Slot 3: working_memory (memory_sequence)
  {
    questionCode: 'STARTER-MEM-SEQ-001',
    title: 'Auditory Tonal Sequence Recall',
    instructions: 'Listen to the 4-tone pitch sequence and select the correct reverse recall pattern.',
    assessmentType: 'genius_test_v1',
    category: 'working_memory',
    dimension: 'working_memory',
    difficulty: 'medium',
    interactionType: 'memory_sequence',
    questionType: 'memory_sequence',
    supportedAgeGroups: [{ minAge: 7, maxAge: 12, label: 'Junior (Ages 7-12)' }],
    status: 'approved',
    questionContent: {
      promptText: 'Original Sequence: [Low, High, Mid, High]. Which option correctly reproduces the sequence backwards?',
      options: [
        { id: 'opt_a', text: 'High, Mid, High, Low' },
        { id: 'opt_b', text: 'Low, High, Mid, High' },
        { id: 'opt_c', text: 'High, High, Mid, Low' },
        { id: 'opt_d', text: 'Mid, Low, High, High' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a',
      explanation: 'Reversing [Low, High, Mid, High] yields [High, Mid, High, Low].'
    },
    scoringReference: 'RUBRIC-MEM-SEQ-7-12',
    version: 1
  },

  // Slot 4: verbal_auditory (multiple_choice, audio_listening)
  {
    questionCode: 'STARTER-VERB-MC-001',
    title: 'Semantic Habitat Association',
    instructions: 'Choose the word that has the same relationship to RIVER as DESERT has to OASIS.',
    assessmentType: 'genius_test_v1',
    category: 'verbal_auditory',
    dimension: 'verbal_auditory',
    difficulty: 'medium',
    interactionType: 'multiple_choice',
    questionType: 'multiple_choice',
    supportedAgeGroups: [{ minAge: 7, maxAge: 12, label: 'Junior (Ages 7-12)' }],
    status: 'approved',
    questionContent: {
      promptText: 'DESERT is to OASIS as OCEAN is to: ____?',
      options: [
        { id: 'opt_a', text: 'Island' },
        { id: 'opt_b', text: 'Wave' },
        { id: 'opt_c', text: 'Fish' },
        { id: 'opt_d', text: 'Sand' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a',
      explanation: 'An oasis is an isolated fertile spot of land within a dry desert; an island is an isolated piece of land within an ocean.'
    },
    scoringReference: 'RUBRIC-VERB-MC-7-12',
    version: 1
  },

  // --- AGE 13-PLUS SLOTS ---
  // Slot 1: logical_deduction (multiple_choice, drag_drop_order)
  {
    questionCode: 'STARTER-LOG-MC-002',
    title: 'Conditional Syllogistic Inference',
    instructions: 'Premise 1: All quantum computing algorithms require qubit superposition. Premise 2: Grover search is a quantum computing algorithm.',
    assessmentType: 'genius_test_v1',
    category: 'logical_deduction',
    dimension: 'logical_deduction',
    difficulty: 'hard',
    interactionType: 'multiple_choice',
    questionType: 'multiple_choice',
    supportedAgeGroups: [{ minAge: 13, maxAge: 99, label: 'Standard (Ages 13+)' }],
    status: 'approved',
    questionContent: {
      promptText: 'What logically follows with absolute necessity from the premises?',
      options: [
        { id: 'opt_a', text: 'Grover search requires qubit superposition.' },
        { id: 'opt_b', text: 'All algorithms requiring superposition are Grover search.' },
        { id: 'opt_c', text: 'Grover search cannot execute in polynomial time.' },
        { id: 'opt_d', text: 'Classical hardware can execute Grover search without qubits.' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a',
      explanation: 'Universal instantiation: If all members of set Q possess property S, and G is a member of Q, then G necessarily possesses property S.'
    },
    scoringReference: 'RUBRIC-LOG-MC-13-PLUS',
    version: 1
  },
  {
    questionCode: 'STARTER-LOG-DDO-002',
    title: 'Cryptographic Hash Verification Chain',
    instructions: 'Arrange the sequence of operations required to verify an asymmetric digital signature on a signed payload.',
    assessmentType: 'genius_test_v1',
    category: 'logical_deduction',
    dimension: 'logical_deduction',
    difficulty: 'hard',
    interactionType: 'drag_drop_order',
    questionType: 'drag_drop_order',
    supportedAgeGroups: [{ minAge: 13, maxAge: 99, label: 'Standard (Ages 13+)' }],
    status: 'approved',
    questionContent: {
      promptText: 'Order the verification steps logically: [Receive payload & signature, Hash incoming payload, Decrypt signature with public key, Compare calculated hash with decrypted hash].',
      options: [
        { id: 'opt_correct_chain', text: '1. Receive -> 2. Hash payload -> 3. Decrypt signature with public key -> 4. Compare hashes' },
        { id: 'opt_wrong_chain_1', text: '1. Decrypt signature -> 2. Receive payload -> 3. Hash payload -> 4. Compare hashes' },
        { id: 'opt_wrong_chain_2', text: '1. Compare hashes -> 2. Receive payload -> 3. Hash payload -> 4. Decrypt signature' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_correct_chain',
      explanation: 'The recipient first receives both artifacts, calculates the digest of the payload, decrypts the signature using the sender public key, and asserts equality.'
    },
    scoringReference: 'RUBRIC-LOG-DDO-13-PLUS',
    version: 1
  },

  // Slot 2: visual_spatial (matrix_pattern, image_choice, drag_drop_order)
  {
    questionCode: 'STARTER-VS-MAT-002',
    title: 'Progressive Isometric Rotation Matrix',
    instructions: 'Observe the 3x3 matrix. Each row rotates the 3D polygon 45 degrees clockwise and increases shade opacity by 25%.',
    assessmentType: 'genius_test_v1',
    category: 'visual_spatial',
    dimension: 'visual_spatial',
    difficulty: 'hard',
    interactionType: 'matrix_pattern',
    questionType: 'matrix_pattern',
    supportedAgeGroups: [{ minAge: 13, maxAge: 99, label: 'Standard (Ages 13+)' }],
    status: 'approved',
    questionContent: {
      promptText: 'Which candidate figure correctly completes Row 3, Column 3?',
      options: [
        { id: 'opt_a', text: 'Figure A: 135-degree rotation with 75% dark fill' },
        { id: 'opt_b', text: 'Figure B: 90-degree rotation with 50% hatch fill' },
        { id: 'opt_c', text: 'Figure C: 180-degree rotation with 100% solid fill' },
        { id: 'opt_d', text: 'Figure D: Unrotated polygon with 25% tint' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a',
      explanation: 'Following the double rule: Row 3 starts at 45 degrees and 25% opacity; cell 3 must reach 135 degrees and 75% opacity.'
    },
    scoringReference: 'RUBRIC-VS-MAT-13-PLUS',
    version: 1
  },

  // Slot 3: quantitative_reasoning (multiple_choice, matrix_pattern)
  {
    questionCode: 'STARTER-QUANT-MC-001',
    title: 'Compound Exponential Growth Invariance',
    instructions: 'A distributed caching cluster doubles its throughput every 18 months under invariant workload constraints. After 6 years, what is the throughput multiple?',
    assessmentType: 'genius_test_v1',
    category: 'quantitative_reasoning',
    dimension: 'quantitative_reasoning',
    difficulty: 'medium',
    interactionType: 'multiple_choice',
    questionType: 'multiple_choice',
    supportedAgeGroups: [{ minAge: 13, maxAge: 99, label: 'Standard (Ages 13+)' }],
    status: 'approved',
    questionContent: {
      promptText: 'Calculate the cumulative multiplier over 6 years (72 months / 18 months = 4 cycles):',
      options: [
        { id: 'opt_a', text: '8x' },
        { id: 'opt_b', text: '16x' },
        { id: 'opt_c', text: '32x' },
        { id: 'opt_d', text: '64x' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_b',
      explanation: '6 years equals 72 months. 72 / 18 = 4 doubling periods. 2^4 = 16x initial throughput.'
    },
    scoringReference: 'RUBRIC-QUANT-MC-13-PLUS',
    version: 1
  },
  {
    questionCode: 'STARTER-QUANT-MAT-001',
    title: 'Fibonacci Multiplicative Grid',
    instructions: 'Identify the numeric relationship across the 3x3 numeric matrix where row entries follow an additive recurrence relation.',
    assessmentType: 'genius_test_v1',
    category: 'quantitative_reasoning',
    dimension: 'quantitative_reasoning',
    difficulty: 'hard',
    interactionType: 'matrix_pattern',
    questionType: 'matrix_pattern',
    supportedAgeGroups: [{ minAge: 13, maxAge: 99, label: 'Standard (Ages 13+)' }],
    status: 'approved',
    questionContent: {
      promptText: 'Row 3: [13, 21, ?]. Determine the missing number.',
      options: [
        { id: 'opt_a', text: '34' },
        { id: 'opt_b', text: '32' },
        { id: 'opt_c', text: '42' },
        { id: 'opt_d', text: '29' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a',
      explanation: 'The series follows the standard Fibonacci recurrence F(n) = F(n-1) + F(n-2). 13 + 21 = 34.'
    },
    scoringReference: 'RUBRIC-QUANT-MAT-13-PLUS',
    version: 1
  },

  // Slot 4: working_memory (memory_sequence, multiple_choice)
  {
    questionCode: 'STARTER-MEM-SEQ-002',
    title: 'Dual N-Back Spatial Coordinate Recall',
    instructions: 'Track the 5-step path through a 4x4 coordinate plane: [A1, B2, C2, C3, D4]. Select the 3-back coordinate state.',
    assessmentType: 'genius_test_v1',
    category: 'working_memory',
    dimension: 'working_memory',
    difficulty: 'hard',
    interactionType: 'memory_sequence',
    questionType: 'memory_sequence',
    supportedAgeGroups: [{ minAge: 13, maxAge: 99, label: 'Standard (Ages 13+)' }],
    status: 'approved',
    questionContent: {
      promptText: 'At step 5 (D4), which coordinate was occupied 3 steps prior (step 2)?',
      options: [
        { id: 'opt_a', text: 'A1' },
        { id: 'opt_b', text: 'B2' },
        { id: 'opt_c', text: 'C2' },
        { id: 'opt_d', text: 'C3' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_b',
      explanation: 'Counting back 3 positions from step 5 (step 5=D4, step 4=C3, step 3=C2, step 2=B2) yields coordinate B2.'
    },
    scoringReference: 'RUBRIC-MEM-SEQ-13-PLUS',
    version: 1
  }
];

/**
 * Normalizes existing MongoDB questions and seeds structured starter items idempotently.
 */
export async function normalizeAndSeedBlueprints(): Promise<NormalizationReport> {
  const allQuestions = await Question.find({}).exec();
  let questionTypeUpdated = 0;
  let ageGroupsUpdated = 0;

  for (const doc of allQuestions) {
    let needsSave = false;

    // 1. Populate missing questionType
    if (!doc.questionType) {
      doc.questionType = mapInteractionToQuestionType(doc.interactionType);
      needsSave = true;
      questionTypeUpdated++;
    }

    // 2. Ensure supportedAgeGroups is populated
    if (!doc.supportedAgeGroups || doc.supportedAgeGroups.length === 0) {
      doc.supportedAgeGroups = [
        { minAge: 10, maxAge: 18, label: 'Secondary / Middle & High School' }
      ];
      needsSave = true;
      ageGroupsUpdated++;
    }

    if (needsSave) {
      await doc.save();
    }
  }

  // 3. Seed starter items idempotently
  let starterItemsCreated = 0;
  let starterItemsExisting = 0;

  for (const item of BLUEPRINT_STARTER_ITEMS) {
    const existing = await Question.findOne({ questionCode: item.questionCode }).exec();
    if (!existing) {
      await Question.create(item);
      starterItemsCreated++;
    } else {
      starterItemsExisting++;
    }
  }

  return {
    totalExisting: allQuestions.length,
    questionTypeUpdated,
    ageGroupsUpdated,
    starterItemsCreated,
    starterItemsExisting
  };
}

async function run(): Promise<void> {
  console.log('=== [GeniusPie] Blueprint Question Normalization & Seeding ===\n');
  await connectDatabase();

  try {
    const report = await normalizeAndSeedBlueprints();
    console.log(`[Normalization] Total Existing Questions: ${report.totalExisting}`);
    console.log(`[Normalization] questionType populated on: ${report.questionTypeUpdated} questions`);
    console.log(`[Normalization] supportedAgeGroups added on: ${report.ageGroupsUpdated} questions`);
    console.log(`[Seeding] Starter items created: ${report.starterItemsCreated}`);
    console.log(`[Seeding] Starter items already existing: ${report.starterItemsExisting}`);
    console.log('\nNormalization and seeding completed successfully.');
  } finally {
    await disconnectDatabase();
  }
}

// Execute standalone if called directly
if (require.main === module) {
  run().catch((err) => {
    console.error('[FATAL] Failed to normalize and seed blueprints:', err);
    process.exit(1);
  });
}
