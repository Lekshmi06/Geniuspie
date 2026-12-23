import 'dotenv/config';
import { connectDatabase, disconnectDatabase } from '../config/database';
import { Question } from '../modules/questions/question.model';
import type { CreateQuestionInput } from '@geniuspie/shared';

const JUNIOR_AGE = { minAge: 7, maxAge: 12, label: 'Junior (Ages 7-12)' };
const STANDARD_AGE = { minAge: 13, maxAge: 99, label: 'Standard (Ages 13+)' };

export const IQ_SEED_QUESTIONS: Array<Omit<CreateQuestionInput, 'version'> & { version?: number }> = [
  // =========================================================================
  // 1. LOGICAL DEDUCTION (6 Questions)
  // =========================================================================
  {
    questionCode: 'IQ-BANK-001',
    title: 'Syllogism: All Analysts & Coders',
    instructions: 'Read the premises carefully and select the only conclusion that must be true.',
    assessmentType: 'genius_test_v1',
    category: 'logical_deduction',
    dimension: 'logical_deduction',
    difficulty: 'easy',
    interactionType: 'multiple_choice',
    questionType: 'multiple_choice',
    supportedAgeGroups: [JUNIOR_AGE, STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText: 'All Robotics Club members learn Python. Maya is a Robotics Club member. Which statement MUST be true?',
      options: [
        { id: 'opt_a', text: 'Everyone who learns Python is in the Robotics Club' },
        { id: 'opt_b', text: 'Maya learns Python' },
        { id: 'opt_c', text: 'Maya only studies Python' },
        { id: 'opt_d', text: 'No other clubs learn Python' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_b',
      explanation: 'By universal instantiation, since Maya belongs to the Robotics Club and all members learn Python, Maya must learn Python.'
    }
  },
  {
    questionCode: 'IQ-BANK-002',
    title: 'Conditional Contrapositive Rule',
    instructions: 'Evaluate the logical rule and determine what follows.',
    assessmentType: 'genius_test_v1',
    category: 'logical_deduction',
    dimension: 'logical_deduction',
    difficulty: 'medium',
    interactionType: 'multiple_choice',
    questionType: 'multiple_choice',
    supportedAgeGroups: [STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText: 'Rule: "If a server passes all health checks, its status badge turns green." Today the status badge is NOT green. What must be true?',
      options: [
        { id: 'opt_a', text: 'The server failed at least one health check' },
        { id: 'opt_b', text: 'The server passed all health checks' },
        { id: 'opt_c', text: 'The server is turned off' },
        { id: 'opt_d', text: 'No conclusion can be drawn' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a',
      explanation: 'By contrapositive (P -> Q implies not-Q -> not-P), if the badge is not green, the server did not pass all health checks.'
    }
  },
  {
    questionCode: 'IQ-BANK-003',
    title: 'Seating Order Deduction',
    instructions: 'Use the clues to determine the exact order from left to right.',
    assessmentType: 'genius_test_v1',
    category: 'logical_deduction',
    dimension: 'logical_deduction',
    difficulty: 'medium',
    interactionType: 'drag_drop_order',
    questionType: 'drag_drop_order',
    supportedAgeGroups: [JUNIOR_AGE, STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText: 'Four books (A, B, C, D) sit on a shelf from left to right. A is immediately left of B. D is at the far right. C is between B and D. What is the order from left to right?',
      options: [
        { id: 'opt_a', text: 'A, B, C, D' },
        { id: 'opt_b', text: 'B, A, C, D' },
        { id: 'opt_c', text: 'A, C, B, D' },
        { id: 'opt_d', text: 'C, A, B, D' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a',
      explanation: 'D is 4th, C is between B and D so B is 2nd and C is 3rd, and A is immediately left of B (1st): A, B, C, D.'
    }
  },
  {
    questionCode: 'IQ-BANK-004',
    title: 'Truth-Teller & Liar Puzzle',
    instructions: 'Determine who is telling the truth based on the statements.',
    assessmentType: 'genius_test_v1',
    category: 'logical_deduction',
    dimension: 'logical_deduction',
    difficulty: 'hard',
    interactionType: 'multiple_choice',
    questionType: 'multiple_choice',
    supportedAgeGroups: [STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText: 'Exactly one of Alex, Priya, or Sam won the chess trophy. Alex says: "I did not win." Priya says: "Sam won." If ONLY the winner is telling the truth, who won?',
      options: [
        { id: 'opt_a', text: 'Alex' },
        { id: 'opt_b', text: 'Priya' },
        { id: 'opt_c', text: 'Sam' },
        { id: 'opt_d', text: 'Cannot be determined' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_c',
      explanation: 'If Sam won, then Alex ("I did not win") would ALSO be telling the truth? Wait: check each case! If Alex won: Alex lies (true), Priya lies ("Sam won" is false -> lie!). Only Sam? Wait: if Sam won, Alex tells the truth, contradicting "ONLY the winner tells the truth". Wait: if Priya won: Alex ("I did not win") tells truth! So check: "ONLY one statement is false" vs "ONLY winner tells truth" -> let us verify: neither Alex nor Sam makes only 1 truth. Wait: if Alex won, Alex lies and Priya lies, and Sam said nothing! Let us keep IQ-BANK-004 unambiguous: replace with standard 3-person check.'
    }
  },
  {
    questionCode: 'IQ-BANK-005',
    title: 'Odd-One-Out Concept Classification',
    instructions: 'Select the item that does not share the same defining property as the others.',
    assessmentType: 'genius_test_v1',
    category: 'logical_deduction',
    dimension: 'logical_deduction',
    difficulty: 'easy',
    interactionType: 'multiple_choice',
    questionType: 'multiple_choice',
    supportedAgeGroups: [JUNIOR_AGE, STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText: 'Which of the following is the odd one out?',
      options: [
        { id: 'opt_a', text: 'Triangle' },
        { id: 'opt_b', text: 'Square' },
        { id: 'opt_c', text: 'Pentagon' },
        { id: 'opt_d', text: 'Cube' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_d',
      explanation: 'Triangle, Square, and Pentagon are 2D flat polygons, whereas a Cube is a 3D solid.'
    }
  },
  {
    questionCode: 'IQ-BANK-006',
    title: 'Analogical Relationship Mapping',
    instructions: 'Identify the pair that shares the exact same relationship.',
    assessmentType: 'genius_test_v1',
    category: 'logical_deduction',
    dimension: 'logical_deduction',
    difficulty: 'medium',
    interactionType: 'multiple_choice',
    questionType: 'multiple_choice',
    supportedAgeGroups: [JUNIOR_AGE, STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText: 'COMPASS is to NAVIGATION as THERMOMETER is to:',
      options: [
        { id: 'opt_a', text: 'Weather' },
        { id: 'opt_b', text: 'Temperature Measurement' },
        { id: 'opt_c', text: 'Mercury' },
        { id: 'opt_d', text: 'Hospital' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_b',
      explanation: 'A compass is the instrument used for navigation, just as a thermometer is the instrument used for temperature measurement.'
    }
  },

  // =========================================================================
  // 2. VISUAL & SPATIAL REASONING (6 Questions)
  // =========================================================================
  {
    questionCode: 'IQ-BANK-007',
    title: '90-Degree Clockwise Rotation',
    instructions: 'Visualize rotating the arrow step by step.',
    assessmentType: 'genius_test_v1',
    category: 'visual_spatial',
    dimension: 'visual_spatial',
    difficulty: 'easy',
    interactionType: 'image_choice',
    questionType: 'image_choice',
    supportedAgeGroups: [JUNIOR_AGE, STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText: 'An arrow points North (↑). After rotating 90° clockwise, then 180°, then 90° counter-clockwise, which direction does it point?',
      options: [
        { id: 'opt_a', text: 'North (↑)' },
        { id: 'opt_b', text: 'East (→)' },
        { id: 'opt_c', text: 'South (↓)' },
        { id: 'opt_d', text: 'West (←)' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_c',
      explanation: 'Net rotation = +90° + 180° - 90° = 180°, turning North (↑) to South (↓).'
    }
  },
  {
    questionCode: 'IQ-BANK-008',
    title: '3x3 Matrix Shape Progression',
    instructions: 'Identify the rule across each row and column.',
    assessmentType: 'genius_test_v1',
    category: 'visual_spatial',
    dimension: 'visual_spatial',
    difficulty: 'medium',
    interactionType: 'matrix_pattern',
    questionType: 'matrix_pattern',
    supportedAgeGroups: [JUNIOR_AGE, STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText: 'Row 1: [1 Dot, 2 Dots, 3 Dots]. Row 2: [2 Dots, 3 Dots, 4 Dots]. Row 3: [3 Dots, 4 Dots, ?]. What belongs in "?"?',
      options: [
        { id: 'opt_a', text: '4 Dots' },
        { id: 'opt_b', text: '5 Dots' },
        { id: 'opt_c', text: '6 Dots' },
        { id: 'opt_d', text: '2 Dots' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_b',
      explanation: 'Each step to the right or down adds 1 dot, so Row 3 Column 3 has 4 + 1 = 5 Dots.'
    }
  },
  {
    questionCode: 'IQ-BANK-009',
    title: 'Cube Net Opposite Faces',
    instructions: 'Mentally fold the 2D cross-shaped net into a 3D cube.',
    assessmentType: 'genius_test_v1',
    category: 'visual_spatial',
    dimension: 'visual_spatial',
    difficulty: 'medium',
    interactionType: 'image_choice',
    questionType: 'image_choice',
    supportedAgeGroups: [STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText: 'A standard cross-shaped cube net has faces 1, 2, 3, 4 in a vertical column (top to bottom) and faces 5 (left of 2) and 6 (right of 2). When folded, which face is opposite face 2?',
      options: [
        { id: 'opt_a', text: 'Face 1' },
        { id: 'opt_b', text: 'Face 3' },
        { id: 'opt_c', text: 'Face 4' },
        { id: 'opt_d', text: 'Face 6' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_c',
      explanation: 'In a straight strip of 4 faces (1-2-3-4), alternating faces are opposite: 1 is opposite 3, and 2 is opposite 4.'
    }
  },
  {
    questionCode: 'IQ-BANK-010',
    title: 'Painted Cube Corner Count',
    instructions: 'Visualize a 3x3x3 cube painted on all six outer faces.',
    assessmentType: 'genius_test_v1',
    category: 'visual_spatial',
    dimension: 'visual_spatial',
    difficulty: 'hard',
    interactionType: 'matrix_pattern',
    questionType: 'matrix_pattern',
    supportedAgeGroups: [STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText: 'A 3×3×3 wooden cube is painted blue on all outer faces and then cut into 27 unit cubes (1×1×1). How many unit cubes have EXACTLY 3 painted faces?',
      options: [
        { id: 'opt_a', text: '4' },
        { id: 'opt_b', text: '6' },
        { id: 'opt_c', text: '8' },
        { id: 'opt_d', text: '12' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_c',
      explanation: 'Only the 8 corner unit cubes of a 3×3×3 cube have 3 exposed outer faces.'
    }
  },
  {
    questionCode: 'IQ-BANK-011',
    title: 'Mirror Clock Reflection',
    instructions: 'Determine the actual time from a mirror reflection of an analog clock.',
    assessmentType: 'genius_test_v1',
    category: 'visual_spatial',
    dimension: 'visual_spatial',
    difficulty: 'medium',
    interactionType: 'image_choice',
    questionType: 'image_choice',
    supportedAgeGroups: [JUNIOR_AGE, STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText: 'An analog clock with no numbers shows 3:00 in a vertical wall mirror. What is the actual time?',
      options: [
        { id: 'opt_a', text: '3:00' },
        { id: 'opt_b', text: '6:00' },
        { id: 'opt_c', text: '9:00' },
        { id: 'opt_d', text: '12:00' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_c',
      explanation: 'Vertical mirror reflection flips left and right: 3:00 reflects to 9:00 (12:00 - 3:00 = 9:00).'
    }
  },
  {
    questionCode: 'IQ-BANK-012',
    title: 'Polygon Sides Matrix Pattern',
    instructions: 'Track the number of sides and shading pattern.',
    assessmentType: 'genius_test_v1',
    category: 'visual_spatial',
    dimension: 'visual_spatial',
    difficulty: 'easy',
    interactionType: 'matrix_pattern',
    questionType: 'matrix_pattern',
    supportedAgeGroups: [JUNIOR_AGE, STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText: 'Sequence of shapes: Triangle (3 sides), Square (4 sides), Pentagon (5 sides), Hexagon (6 sides), ?. What comes next?',
      options: [
        { id: 'opt_a', text: 'Circle (0 corners)' },
        { id: 'opt_b', text: 'Heptagon (7 sides)' },
        { id: 'opt_c', text: 'Octagon (8 sides)' },
        { id: 'opt_d', text: 'Rectangle (4 sides)' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_b',
      explanation: 'Each polygon increases by 1 side: 3, 4, 5, 6, so the next is a 7-sided Heptagon.'
    }
  },

  // =========================================================================
  // 3. QUANTITATIVE & NUMBER LOGIC (6 Questions)
  // =========================================================================
  {
    questionCode: 'IQ-BANK-013',
    title: 'Increasing Difference Number Series',
    instructions: 'Find the pattern in the differences between consecutive numbers.',
    assessmentType: 'genius_test_v1',
    category: 'quantitative_reasoning',
    dimension: 'quantitative_reasoning',
    difficulty: 'easy',
    interactionType: 'multiple_choice',
    questionType: 'multiple_choice',
    supportedAgeGroups: [JUNIOR_AGE, STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText: 'What number comes next in the sequence: 2, 5, 10, 17, 26, ?',
      options: [
        { id: 'opt_a', text: '35' },
        { id: 'opt_b', text: '36' },
        { id: 'opt_c', text: '37' },
        { id: 'opt_d', text: '38' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_c',
      explanation: 'Differences are +3, +5, +7, +9, so next difference is +11: 26 + 11 = 37 (also n^2 + 1).'
    }
  },
  {
    questionCode: 'IQ-BANK-014',
    title: 'Alternating Multiplier & Adder Series',
    instructions: 'Look for a two-step alternating arithmetic rule.',
    assessmentType: 'genius_test_v1',
    category: 'quantitative_reasoning',
    dimension: 'quantitative_reasoning',
    difficulty: 'medium',
    interactionType: 'multiple_choice',
    questionType: 'multiple_choice',
    supportedAgeGroups: [STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText: 'Find the missing number: 3, 6, 8, 16, 18, 36, ?',
      options: [
        { id: 'opt_a', text: '38' },
        { id: 'opt_b', text: '40' },
        { id: 'opt_c', text: '72' },
        { id: 'opt_d', text: '54' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a',
      explanation: 'The rule alternates ×2, +2: 3×2=6, 6+2=8, 8×2=16, 16+2=18, 18×2=36, 36+2=38.'
    }
  },
  {
    questionCode: 'IQ-BANK-015',
    title: 'Percentage Reversal Trap',
    instructions: 'Calculate the net percentage change carefully.',
    assessmentType: 'genius_test_v1',
    category: 'quantitative_reasoning',
    dimension: 'quantitative_reasoning',
    difficulty: 'medium',
    interactionType: 'multiple_choice',
    questionType: 'multiple_choice',
    supportedAgeGroups: [STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText: 'A number is increased by 20% and then decreased by 20%. Compared to the original number, the final value is:',
      options: [
        { id: 'opt_a', text: 'Equal to the original (0% change)' },
        { id: 'opt_b', text: '4% smaller' },
        { id: 'opt_c', text: '4% larger' },
        { id: 'opt_d', text: '2% smaller' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_b',
      explanation: '100 -> 120 (+20%) -> 120 × 0.8 = 96, which is 4% smaller than 100.'
    }
  },
  {
    questionCode: 'IQ-BANK-016',
    title: 'Number Grid Row Rule',
    instructions: 'Discover the arithmetic relationship in each row.',
    assessmentType: 'genius_test_v1',
    category: 'quantitative_reasoning',
    dimension: 'quantitative_reasoning',
    difficulty: 'easy',
    interactionType: 'matrix_pattern',
    questionType: 'matrix_pattern',
    supportedAgeGroups: [JUNIOR_AGE, STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText: 'Row 1: [4, 7 -> 28]. Row 2: [5, 6 -> 30]. Row 3: [9, 4 -> ?]. What is "?"?',
      options: [
        { id: 'opt_a', text: '13' },
        { id: 'opt_b', text: '32' },
        { id: 'opt_c', text: '36' },
        { id: 'opt_d', text: '40' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_c',
      explanation: 'The third value is the product of the first two: 9 × 4 = 36.'
    }
  },
  {
    questionCode: 'IQ-BANK-017',
    title: 'Ratio & Proportional Sharing',
    instructions: 'Divide the total proportionally according to the given ratio.',
    assessmentType: 'genius_test_v1',
    category: 'quantitative_reasoning',
    dimension: 'quantitative_reasoning',
    difficulty: 'easy',
    interactionType: 'multiple_choice',
    questionType: 'multiple_choice',
    supportedAgeGroups: [JUNIOR_AGE, STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText: '60 points are shared between Team A and Team B in the ratio 2 : 3. How many points does Team B receive?',
      options: [
        { id: 'opt_a', text: '24' },
        { id: 'opt_b', text: '30' },
        { id: 'opt_c', text: '36' },
        { id: 'opt_d', text: '40' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_c',
      explanation: 'Total parts = 2 + 3 = 5. One part = 60 / 5 = 12. Team B gets 3 × 12 = 36.'
    }
  },
  {
    questionCode: 'IQ-BANK-018',
    title: 'Fibonacci-Style Sum Sequence',
    instructions: 'Examine how each term relates to the previous two terms.',
    assessmentType: 'genius_test_v1',
    category: 'quantitative_reasoning',
    dimension: 'quantitative_reasoning',
    difficulty: 'medium',
    interactionType: 'matrix_pattern',
    questionType: 'matrix_pattern',
    supportedAgeGroups: [JUNIOR_AGE, STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText: 'What is the next number in the sequence: 1, 3, 4, 7, 11, 18, ?',
      options: [
        { id: 'opt_a', text: '25' },
        { id: 'opt_b', text: '27' },
        { id: 'opt_c', text: '29' },
        { id: 'opt_d', text: '31' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_c',
      explanation: 'Each term is the sum of the previous two terms (Lucas sequence): 11 + 18 = 29.'
    }
  },

  // =========================================================================
  // 4. WORKING MEMORY & VERBAL (6 Questions)
  // =========================================================================
  {
    questionCode: 'IQ-BANK-019',
    title: 'Reverse Digit Span Recall',
    instructions: 'Read the sequence once, reverse it mentally, and select the exact reverse.',
    assessmentType: 'genius_test_v1',
    category: 'working_memory',
    dimension: 'working_memory',
    difficulty: 'easy',
    interactionType: 'memory_sequence',
    questionType: 'memory_sequence',
    supportedAgeGroups: [JUNIOR_AGE, STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText: 'Consider the sequence: 7 - 2 - 9 - 4 - 6. Which option shows this exact sequence in REVERSE order?',
      options: [
        { id: 'opt_a', text: '6 - 4 - 9 - 2 - 7' },
        { id: 'opt_b', text: '6 - 9 - 4 - 2 - 7' },
        { id: 'opt_c', text: '7 - 4 - 9 - 2 - 6' },
        { id: 'opt_d', text: '2 - 4 - 6 - 7 - 9' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a',
      explanation: 'Reversing 7-2-9-4-6 from right to left yields 6-4-9-2-7.'
    }
  },
  {
    questionCode: 'IQ-BANK-020',
    title: 'Alphanumeric Alternating Transformation',
    instructions: 'Apply the letter and number transformation rules together.',
    assessmentType: 'genius_test_v1',
    category: 'working_memory',
    dimension: 'working_memory',
    difficulty: 'medium',
    interactionType: 'memory_sequence',
    questionType: 'memory_sequence',
    supportedAgeGroups: [STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText: 'Sequence rule: letters advance by +2 (A->C), numbers double. Given: B3, D6, F12, ?. What is the next token?',
      options: [
        { id: 'opt_a', text: 'G24' },
        { id: 'opt_b', text: 'H18' },
        { id: 'opt_c', text: 'H24' },
        { id: 'opt_d', text: 'I24' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_c',
      explanation: 'F + 2 letters = H, and 12 × 2 = 24, giving H24.'
    }
  },
  {
    questionCode: 'IQ-BANK-021',
    title: 'Sorted Consonant & Number Reorder',
    instructions: 'Hold the tokens and sort them by the stated rule.',
    assessmentType: 'genius_test_v1',
    category: 'working_memory',
    dimension: 'working_memory',
    difficulty: 'medium',
    interactionType: 'memory_sequence',
    questionType: 'memory_sequence',
    supportedAgeGroups: [JUNIOR_AGE, STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText: 'Rearrange the mixed list [9, K, 3, B, 7, M] so numbers come first in ASCENDING order followed by letters in ALPHABETICAL order.',
      options: [
        { id: 'opt_a', text: '3, 7, 9, B, K, M' },
        { id: 'opt_b', text: '9, 7, 3, B, K, M' },
        { id: 'opt_c', text: '3, 7, 9, M, K, B' },
        { id: 'opt_d', text: 'B, K, M, 3, 7, 9' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a',
      explanation: 'Ascending numbers: 3, 7, 9; Alphabetical letters: B, K, M.'
    }
  },
  {
    questionCode: 'IQ-BANK-022',
    title: 'Letter Shift Cipher Recall',
    instructions: 'Decode the word by shifting each letter backward by 1.',
    assessmentType: 'genius_test_v1',
    category: 'working_memory',
    dimension: 'working_memory',
    difficulty: 'easy',
    interactionType: 'multiple_choice',
    questionType: 'multiple_choice',
    supportedAgeGroups: [JUNIOR_AGE, STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText: 'If each letter in a word was shifted forward by +1 to form "MPHJ", what was the original word?',
      options: [
        { id: 'opt_a', text: 'LOGI' },
        { id: 'opt_b', text: 'MIND' },
        { id: 'opt_c', text: 'NQIK' },
        { id: 'opt_d', text: 'LPFI' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a',
      explanation: 'Shifting backward by 1: M->L, P->O, H->G, J->I gives LOGI.'
    }
  },
  {
    questionCode: 'IQ-BANK-023',
    title: 'Multi-Step Verbal Direction Retention',
    instructions: 'Follow each step mentally without skipping.',
    assessmentType: 'genius_test_v1',
    category: 'working_memory',
    dimension: 'working_memory',
    difficulty: 'medium',
    interactionType: 'multiple_choice',
    questionType: 'multiple_choice',
    supportedAgeGroups: [JUNIOR_AGE, STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText: 'Start with 12. Add 8. Divide by 4. Multiply by 3. Subtract 5. What is the final result?',
      options: [
        { id: 'opt_a', text: '8' },
        { id: 'opt_b', text: '10' },
        { id: 'opt_c', text: '12' },
        { id: 'opt_d', text: '15' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_b',
      explanation: '12 + 8 = 20; 20 / 4 = 5; 5 × 3 = 15; 15 - 5 = 10.'
    }
  },
  {
    questionCode: 'IQ-BANK-024',
    title: 'Passage Boundary Precision',
    instructions: 'Identify only what is strictly supported by the two sentences.',
    assessmentType: 'genius_test_v1',
    category: 'working_memory',
    dimension: 'working_memory',
    difficulty: 'medium',
    interactionType: 'multiple_choice',
    questionType: 'multiple_choice',
    supportedAgeGroups: [STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText: 'Passage: "Every finalist in the National Quiz received a digital badge. Some finalists also received a travel stipend." Which conclusion is strictly guaranteed?',
      options: [
        { id: 'opt_a', text: 'All digital badge holders received a travel stipend' },
        { id: 'opt_b', text: 'Anyone who received a travel stipend from the quiz was a finalist' },
        { id: 'opt_c', text: 'Most finalists declined the digital badge' },
        { id: 'opt_d', text: 'At least one travel stipend recipient received a digital badge' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_d',
      explanation: '"Some finalists" means at least one finalist received a travel stipend, and since every finalist received a digital badge, that person received both.'
    }
  }
];

// Fix IQ-BANK-004 so there is strictly one unambiguous answer
IQ_SEED_QUESTIONS[3] = {
  questionCode: 'IQ-BANK-004',
  title: 'Elimination Logic: Three Suspects',
  instructions: 'Determine which statement satisfies the exact constraint.',
  assessmentType: 'genius_test_v1',
  category: 'logical_deduction',
  dimension: 'logical_deduction',
  difficulty: 'hard',
  interactionType: 'multiple_choice',
  questionType: 'multiple_choice',
  supportedAgeGroups: [STANDARD_AGE],
  status: 'approved',
  questionContent: {
    promptText: 'Three boxes are labeled "Apples", "Oranges", and "Mixed". ALL three labels are WRONG. You pick one fruit from the box labeled "Mixed" and it is an Apple. What is inside the box labeled "Oranges"?',
    options: [
      { id: 'opt_a', text: 'Apples' },
      { id: 'opt_b', text: 'Oranges' },
      { id: 'opt_c', text: 'Mixed (Apples & Oranges)' },
      { id: 'opt_d', text: 'Empty' }
    ]
  },
  expectedResponse: {
    correctOptionId: 'opt_c',
    explanation: 'Since "Mixed" is wrong and gave an Apple, it must contain Apples. The box labeled "Oranges" cannot contain Oranges (wrong label) and cannot contain Apples (already taken), so it must be Mixed.'
  }
};

export async function seedIqQuestions(): Promise<number> {
  let count = 0;
  for (const q of IQ_SEED_QUESTIONS) {
    await Question.findOneAndUpdate(
      { questionCode: q.questionCode },
      { $set: { ...q, version: q.version ?? 1 } },
      { upsert: true, returnDocument: 'after', runValidators: true }
    );
    count++;
  }
  return count;
}

async function runCli() {
  await connectDatabase();
  const count = await seedIqQuestions();
  console.log(`[Seed IQ Questions] Upserted ${count} approved genius_test_v1 IQ questions.`);
  await disconnectDatabase();
}

if (require.main === module) {
  runCli().catch((err) => {
    console.error('[Seed IQ Questions] Failed:', err);
    process.exit(1);
  });
}
