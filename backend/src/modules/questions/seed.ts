import { connectDatabase, disconnectDatabase } from '../../config/database';
import { Question } from './question.model';
import { CreateQuestionInput } from '@geniuspie/shared';

export const DEMO_QUESTIONS: CreateQuestionInput[] = [
  {
    questionCode: 'COG-SPAT-ROT-001',
    title: '[DEMO] 3D Mental Block Rotation',
    instructions:
      '[PROVISIONAL DEMONSTRATION ITEM - NOT CLINICALLY VALIDATED] Inspect the primary 3D block isometric figure and identify which of the four candidate figures depicts an identical structure after a 90-degree clockwise planar rotation along the vertical axis.',
    assessmentType: 'genius_test_v1',
    category: 'spatial',
    dimension: 'mental_rotation',
    supportedAgeGroups: [
      { minAge: 10, maxAge: 18, label: 'Middle & High School' },
      { minAge: 19, maxAge: 25, label: 'Higher Ed' }
    ],
    difficulty: 'medium',
    interactionType: 'multiple_choice',
    questionContent: {
      prompt: 'Which figure represents the target block structure after vertical rotation?',
      stimulusSvg: '<svg viewBox="0 0 100 100"><polygon points="30,10 70,10 90,40 50,40" fill="#6366f1"/></svg>',
      options: [
        { id: 'opt_a', text: 'Structure A: 90° clockwise vertical rotation' },
        { id: 'opt_b', text: 'Structure B: Inverted mirror reflection' },
        { id: 'opt_c', text: 'Structure C: Asymmetric axis tilt' },
        { id: 'opt_d', text: 'Structure D: 180° planar flip' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a'
    },
    scoringReference: 'RUBRIC-DEMO-SPAT-01',
    status: 'approved',
    version: 1,
    reviewNotes: 'Provisional demonstration item approved for technical preview.'
  },
  {
    questionCode: 'STEM-NUM-LCM-002',
    title: '[DEMO] Network Synchronous Cycle Periodicity',
    instructions:
      '[PROVISIONAL DEMONSTRATION ITEM - NOT CLINICALLY VALIDATED] Three automated sensor nodes broadcast diagnostic telemetry packets at fixed intervals of 4 seconds, 6 seconds, and 10 seconds respectively. If all three nodes synchronize and broadcast at time T = 0, calculate the elapsed time in seconds until all three nodes simultaneously broadcast together again.',
    assessmentType: 'genius_test_v1',
    category: 'quantitative',
    dimension: 'numerical_reasoning',
    supportedAgeGroups: [
      { minAge: 12, maxAge: 18, label: 'Secondary / High School' }
    ],
    difficulty: 'hard',
    interactionType: 'multiple_choice',
    questionContent: {
      prompt: 'After how many seconds will all three periodic nodes broadcast simultaneously?',
      intervals: [4, 6, 10],
      options: [
        { id: 'opt_a', text: '24 seconds' },
        { id: 'opt_b', text: '60 seconds' },
        { id: 'opt_c', text: '120 seconds' },
        { id: 'opt_d', text: '240 seconds' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_b',
      calculatedLcm: 60
    },
    scoringReference: 'RUBRIC-DEMO-NUM-02',
    status: 'approved',
    version: 1,
    reviewNotes: 'Provisional demonstration item approved for technical preview.'
  },
  {
    questionCode: 'VERB-ANA-CON-003',
    title: '[DEMO] Structural Taxonomy Analogy',
    instructions:
      '[PROVISIONAL DEMONSTRATION ITEM - NOT CLINICALLY VALIDATED] Complete the verbal conceptual relationship: ARCHITECT is to BLUEPRINT as COMPOSER is to: ____.',
    assessmentType: 'genius_test_v1',
    category: 'verbal',
    dimension: 'conceptual_analogy',
    supportedAgeGroups: [
      { minAge: 11, maxAge: 22, label: 'Adolescent & Young Adult' }
    ],
    difficulty: 'medium',
    interactionType: 'multiple_choice',
    questionContent: {
      prompt: 'Select the term that shares an identical structural relationship.',
      options: [
        { id: 'opt_a', text: 'Symphony' },
        { id: 'opt_b', text: 'Score' },
        { id: 'opt_c', text: 'Orchestra' },
        { id: 'opt_d', text: 'Conductor' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_b'
    },
    scoringReference: 'RUBRIC-DEMO-VERB-03',
    status: 'approved',
    version: 1,
    reviewNotes: 'Provisional demonstration item approved for technical preview.'
  },
  {
    questionCode: 'LOGIC-SYS-GATE-004',
    title: '[DEMO] Multi-Condition Logic Gate Propagation',
    instructions:
      '[PROVISIONAL DEMONSTRATION ITEM - NOT CLINICALLY VALIDATED] In an automated safety interlock system: Sensor X is ACTIVE. Relay Y is ACTIVE. Pressure Gate Z is INACTIVE. Emergency alert triggers IF AND ONLY IF (Sensor X AND Relay Y) AND (NOT Pressure Gate Z). Determine the state of the Emergency alert.',
    assessmentType: 'genius_test_v1',
    category: 'logic',
    dimension: 'deductive_logic',
    supportedAgeGroups: [
      { minAge: 13, maxAge: 25, label: 'Secondary & Higher Ed' }
    ],
    difficulty: 'hard',
    interactionType: 'multiple_choice',
    questionContent: {
      prompt: 'Will the emergency alert trigger under these active input conditions?',
      conditions: { sensorX: true, relayY: true, pressureGateZ: false },
      options: [
        { id: 'opt_a', text: 'ALERT TRIGGERS: Condition fully satisfied' },
        { id: 'opt_b', text: 'ALERT SUPPRESSED: Pressure Gate Z is inactive' },
        { id: 'opt_c', text: 'INTERMEDIATE: System awaits second verification cycle' },
        { id: 'opt_d', text: 'UNDEFINED: Insufficient sensor telemetries' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a'
    },
    scoringReference: 'RUBRIC-DEMO-LOGIC-04',
    status: 'approved',
    version: 1,
    reviewNotes: 'Provisional demonstration item approved for technical preview.'
  },
  {
    questionCode: 'PSY-VAL-SIT-005',
    title: '[DEMO] Project Trade-Off Prioritization',
    instructions:
      '[PROVISIONAL DEMONSTRATION ITEM - NOT CLINICALLY VALIDATED] You are leading an engineering sprint facing a 48-hour delivery deadline. An unexpected edge case introduces a potential 2% performance latency, but completely resolving it would delay launch by four days. Which strategy reflects your primary operational priority?',
    assessmentType: 'genius_test_v1',
    category: 'situational',
    dimension: 'work_values',
    supportedAgeGroups: [
      { minAge: 15, maxAge: 30, label: 'High School, College & Early Career' }
    ],
    difficulty: 'medium',
    interactionType: 'multiple_choice',
    questionContent: {
      prompt: 'Select your preferred course of action based on project values.',
      options: [
        { id: 'opt_a', text: 'Option A: Delay launch to achieve architectural perfection (Integrity focus)' },
        { id: 'opt_b', text: 'Option B: Ship on time with telemetry monitoring and issue immediate patch (Pragmatism focus)' },
        { id: 'opt_c', text: 'Option C: Escalate to stakeholders and present comparative risk matrix (Collaborative consensus focus)' },
        { id: 'opt_d', text: 'Option D: Reduce scope by temporarily disabling the affected edge feature (Adaptive agility focus)' }
      ]
    },
    scoringReference: 'RUBRIC-DEMO-VALUES-05',
    status: 'approved',
    version: 1,
    reviewNotes: 'Provisional demonstration item approved for technical preview.'
  },
  {
    questionCode: 'COG-VIS-MAT-006',
    title: '[DEMO] Primary Visual Matrix Reasoning',
    instructions:
      '[PROVISIONAL DEMONSTRATION ITEM - NOT CLINICALLY VALIDATED] Look at the 2x2 grid of colored shapes. Each row changes color from yellow to blue. Each column adds one extra corner. Select the picture that correctly completes the bottom-right corner.',
    assessmentType: 'genius_early_kit',
    category: 'spatial',
    dimension: 'matrix_reasoning',
    supportedAgeGroups: [
      { minAge: 6, maxAge: 11, label: 'Primary / Elementary' }
    ],
    difficulty: 'easy',
    interactionType: 'image_selection',
    questionContent: {
      promptText: 'Select the missing shape picture.',
      matrixGrid: [
        ['yellow_circle.svg', 'yellow_triangle.svg'],
        ['blue_circle.svg', 'MISSING_SLOT']
      ],
      candidateImages: [
        { id: 'img_a', url: '/assets/demo/blue_triangle.svg', altText: 'Blue Triangle' },
        { id: 'img_b', url: '/assets/demo/yellow_square.svg', altText: 'Yellow Square' },
        { id: 'img_c', url: '/assets/demo/red_circle.svg', altText: 'Red Circle' },
        { id: 'img_d', url: '/assets/demo/green_star.svg', altText: 'Green Star' }
      ]
    },
    expectedResponse: {
      correctImageId: 'img_a'
    },
    scoringReference: 'RUBRIC-DEMO-MAT-06',
    status: 'approved',
    version: 1,
    reviewNotes: 'Provisional demonstration item approved for technical preview.'
  },
  {
    questionCode: 'VERB-AUD-FLU-007',
    title: '[DEMO] Early Childhood Auditory Phoneme Recall',
    instructions:
      '[PROVISIONAL DEMONSTRATION ITEM - NOT CLINICALLY VALIDATED] Listen to the friendly animal sound and voice instruction. When the microphone turns green, say the name of the animal that makes that sound.',
    assessmentType: 'genius_early_kit',
    category: 'verbal',
    dimension: 'auditory_phoneme_recall',
    supportedAgeGroups: [
      { minAge: 3, maxAge: 7, label: 'Early Explorer (Ages 3-7)' }
    ],
    difficulty: 'easy',
    interactionType: 'audio_response',
    questionContent: {
      audioPromptUrl: 'https://cdn.geniuspie.internal/demo/audio/animal_sound_rooster.mp3',
      voiceoverTranscript: 'Listen carefully: Cock-a-doodle-doo! What animal said that?',
      recordingDurationLimitSec: 8
    },
    expectedResponse: {
      expectedKeywords: ['rooster', 'chicken', 'cock']
    },
    scoringReference: 'RUBRIC-DEMO-AUD-07',
    status: 'approved',
    version: 1,
    reviewNotes: 'Provisional demonstration item approved for technical preview.'
  },
  {
    questionCode: 'VERB-TXT-EXP-008',
    title: '[DEMO] Scientific Hypothesis Short Formulation',
    instructions:
      '[PROVISIONAL DEMONSTRATION ITEM - NOT CLINICALLY VALIDATED] In 2 to 3 sentences, hypothesize why deep-sea organisms living near hydrothermal vents do not rely on photosynthetic solar energy for survival.',
    assessmentType: 'genius_stem_diagnostic',
    category: 'science',
    dimension: 'scientific_inquiry',
    supportedAgeGroups: [
      { minAge: 14, maxAge: 20, label: 'High School & Early Undergraduate' }
    ],
    difficulty: 'medium',
    interactionType: 'text_response',
    questionContent: {
      promptText: 'Write your brief scientific explanation below.',
      minWordCount: 15,
      maxWordCount: 75
    },
    expectedResponse: {
      keyThemes: ['chemosynthesis', 'absence of sunlight', 'chemical energy from minerals']
    },
    scoringReference: 'RUBRIC-DEMO-TXT-08',
    status: 'under_review',
    version: 1,
    reviewNotes: 'Under psychometric review for keyword semantic scoring rubric.'
  },
  {
    questionCode: 'COG-MEM-SEQ-009',
    title: '[DEMO] Forward & Backward Working Memory Span',
    instructions:
      '[PROVISIONAL DEMONSTRATION ITEM - NOT CLINICALLY VALIDATED] A sequence of colored tiles will flash in order. Recall and click the tiles in the reverse sequence.',
    assessmentType: 'genius_cognitive_kit',
    category: 'cognitive',
    dimension: 'working_memory',
    supportedAgeGroups: [
      { minAge: 8, maxAge: 15, label: 'Upper Elementary & Middle School' }
    ],
    difficulty: 'medium',
    interactionType: 'sequence_recall',
    questionContent: {
      sequenceLength: 5,
      sequenceElements: ['RED', 'BLUE', 'GREEN', 'YELLOW', 'PURPLE']
    },
    expectedResponse: {
      reverseSequence: ['PURPLE', 'YELLOW', 'GREEN', 'BLUE', 'RED']
    },
    scoringReference: 'RUBRIC-DEMO-MEM-09',
    status: 'draft',
    version: 1,
    reviewNotes: 'Draft prototype sequence item for memory measurement.'
  },
  {
    questionCode: 'MOT-TRC-CURV-010',
    title: '[DEMO] Fine-Motor Guided Curve Tracing',
    instructions:
      '[PROVISIONAL DEMONSTRATION ITEM - NOT CLINICALLY VALIDATED] Use your finger or stylus to trace the dotted flight path of the butterfly without straying outside the safety guide corridor.',
    assessmentType: 'genius_early_kit',
    category: 'motor',
    dimension: 'fine_motor_control',
    supportedAgeGroups: [
      { minAge: 3, maxAge: 6, label: 'Early Explorer (Ages 3-6)' }
    ],
    difficulty: 'easy',
    interactionType: 'tracing',
    questionContent: {
      pathSvg: 'M 10 50 Q 50 10 90 50 T 170 50',
      tolerancePixels: 12
    },
    expectedResponse: {
      minimumAccuracyPercentage: 80
    },
    scoringReference: 'RUBRIC-DEMO-TRC-10',
    status: 'archived',
    version: 2,
    reviewNotes: 'Archived legacy version, replaced by updated canvas tracing format.'
  },
  {
    questionCode: 'PHY-SIM-BAL-011',
    title: '[DEMO] Interactive Fulcrum Balance Simulation',
    instructions:
      '[PROVISIONAL DEMONSTRATION ITEM - NOT CLINICALLY VALIDATED] Drag and place the 5kg weight onto the balance beam at the correct lever distance to balance the 15kg weight placed 2 units from the central fulcrum.',
    assessmentType: 'genius_test_v1',
    category: 'physics',
    dimension: 'mechanical_reasoning',
    supportedAgeGroups: [
      { minAge: 11, maxAge: 17, label: 'Middle & High School' }
    ],
    difficulty: 'medium',
    interactionType: 'interactive_activity',
    questionContent: {
      fixedLoadWeightKg: 15,
      fixedLoadDistanceUnits: 2,
      placedLoadWeightKg: 5,
      fulcrumPosition: 'center',
      beamUnitMarks: [-6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6]
    },
    expectedResponse: {
      balancedUnitPosition: 6,
      principle: 'Torque equilibrium (15kg * 2 = 5kg * 6)'
    },
    scoringReference: 'RUBRIC-DEMO-BAL-11',
    status: 'approved',
    version: 1,
    reviewNotes: 'Provisional demonstration item approved for technical preview.'
  }
];

export async function seedQuestions(): Promise<void> {
  console.log('--- [GeniusPie Question Bank Demonstration Seeder] ---\n');
  console.log('Notice: These records are provisional technical demonstration items only.');
  console.log('They are not clinically or psychometrically standardized assessment items.\n');

  await connectDatabase();

  try {
    let createdCount = 0;
    let updatedCount = 0;

    for (const item of DEMO_QUESTIONS) {
      const existing = await Question.findOne({ questionCode: item.questionCode });
      if (existing) {
        await Question.updateOne(
          { questionCode: item.questionCode },
          { $set: item, $inc: { version: 1 } }
        );
        updatedCount++;
        console.log(`  [UPDATE] ${item.questionCode} — ${item.title}`);
      } else {
        await Question.create(item);
        createdCount++;
        console.log(`  [INSERT] ${item.questionCode} — ${item.title}`);
      }
    }

    console.log(
      `\nSeeding completed: ${createdCount} inserted, ${updatedCount} updated. Total: ${DEMO_QUESTIONS.length} records.`
    );
  } finally {
    await disconnectDatabase();
  }
}

// Allow direct execution via CLI
if (require.main === module) {
  seedQuestions().catch((err) => {
    console.error('Fatal error during question bank seeding:', err);
    process.exit(1);
  });
}
