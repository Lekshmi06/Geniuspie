import dotenv from 'dotenv';
dotenv.config({ path: 'backend/.env' });
dotenv.config();

import type { CreateQuestionInput } from '@geniuspie/shared';
import { connectDatabase, disconnectDatabase } from '../config/database';
import { Question } from '../modules/questions/question.model';
import { getCandidateSessionQuestions } from '../modules/questions/question.service';
import { TestAttempt } from '../modules/results/attempt.model';
import { IQ_SEED_QUESTIONS } from './seed-iq-questions';

const JUNIOR_AGE = { minAge: 7, maxAge: 12, label: 'Junior (Ages 7-12)' };
const STANDARD_AGE = { minAge: 13, maxAge: 99, label: 'Standard (Ages 13+)' };

type SeedQuestion = Omit<CreateQuestionInput, 'version'> & { version?: number };

export const EXTENDED_BANK_QUESTIONS: SeedQuestion[] = [
  // =========================================================================
  // LOGICAL DEDUCTION (Multiple Choice & Drag-Drop Order)
  // =========================================================================
  {
    questionCode: 'GP-BANK-025',
    title: 'Class Schedule Ordering Puzzle',
    instructions: 'Read the clues carefully and determine the exact order of classes.',
    assessmentType: 'genius_test_v1',
    category: 'logical_deduction',
    dimension: 'logical_deduction',
    difficulty: 'easy',
    interactionType: 'drag_drop_order',
    questionType: 'drag_drop_order',
    supportedAgeGroups: [JUNIOR_AGE, STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText:
        'A student has 4 classes: Math, Art, Science, and History. Art is first. Science is immediately after Math. History is last. What is the order from first to last?',
      options: [
        { id: 'opt_a', text: 'Art, Math, Science, History' },
        { id: 'opt_b', text: 'Art, Science, Math, History' },
        { id: 'opt_c', text: 'Math, Art, Science, History' },
        { id: 'opt_d', text: 'Art, Math, History, Science' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a',
      explanation: 'Art is 1st and History is 4th. Since Science comes immediately after Math, Math must be 2nd and Science 3rd.'
    }
  },
  {
    questionCode: 'GP-BANK-026',
    title: 'Race Finish Line Deduction',
    instructions: 'Determine the finishing order from 1st to 4th place.',
    assessmentType: 'genius_test_v1',
    category: 'logical_deduction',
    dimension: 'logical_deduction',
    difficulty: 'easy',
    interactionType: 'drag_drop_order',
    questionType: 'drag_drop_order',
    supportedAgeGroups: [JUNIOR_AGE, STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText:
        'Four runners (Liam, Noah, Zara, Aria) finished a race. Zara finished ahead of Noah. Liam finished immediately behind Aria. Aria finished in 1st place. Who finished in 1st, 2nd, 3rd, and 4th?',
      options: [
        { id: 'opt_a', text: 'Aria, Liam, Zara, Noah' },
        { id: 'opt_b', text: 'Aria, Zara, Liam, Noah' },
        { id: 'opt_c', text: 'Aria, Liam, Noah, Zara' },
        { id: 'opt_d', text: 'Zara, Aria, Liam, Noah' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a',
      explanation: 'Aria is 1st, so Liam (immediately behind Aria) is 2nd. Zara finished ahead of Noah, so Zara is 3rd and Noah is 4th.'
    }
  },
  {
    questionCode: 'GP-BANK-027',
    title: 'Tower Floor Assignment',
    instructions: 'Order the offices from bottom floor (1) to top floor (4).',
    assessmentType: 'genius_test_v1',
    category: 'logical_deduction',
    dimension: 'logical_deduction',
    difficulty: 'medium',
    interactionType: 'drag_drop_order',
    questionType: 'drag_drop_order',
    supportedAgeGroups: [JUNIOR_AGE, STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText:
        'A 4-story building houses Design, Finance, HR, and Tech. HR is on Floor 1. Tech is higher than Finance. Design is immediately below Finance. What is the order from Floor 1 to Floor 4?',
      options: [
        { id: 'opt_a', text: 'HR, Design, Finance, Tech' },
        { id: 'opt_b', text: 'HR, Finance, Design, Tech' },
        { id: 'opt_c', text: 'Design, HR, Finance, Tech' },
        { id: 'opt_d', text: 'HR, Design, Tech, Finance' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a',
      explanation: 'HR is Floor 1. Tech > Finance > Design places Design on Floor 2, Finance on Floor 3, and Tech on Floor 4.'
    }
  },
  {
    questionCode: 'GP-BANK-028',
    title: 'Set Membership & Overlap Logic',
    instructions: 'Identify the statement that must be true based on the rules.',
    assessmentType: 'genius_test_v1',
    category: 'logical_deduction',
    dimension: 'logical_deduction',
    difficulty: 'medium',
    interactionType: 'multiple_choice',
    questionType: 'multiple_choice',
    supportedAgeGroups: [JUNIOR_AGE, STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText:
        'Every violin player in the school orchestra can read sheet music. No one who dislikes practice stays in the orchestra. Arjun plays violin in the orchestra. Which must be true?',
      options: [
        { id: 'opt_a', text: 'Arjun can read sheet music and does not dislike practice' },
        { id: 'opt_b', text: 'Everyone who reads sheet music plays the violin' },
        { id: 'opt_c', text: 'Arjun only plays the violin' },
        { id: 'opt_d', text: 'Arjun teaches sheet music to others' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a',
      explanation: 'Being in the orchestra as a violin player satisfies both universal rules: reading sheet music and not disliking practice.'
    }
  },
  {
    questionCode: 'GP-BANK-029',
    title: 'Necessary vs. Sufficient Condition',
    instructions: 'Analyze the scholarship eligibility statement carefully.',
    assessmentType: 'genius_test_v1',
    category: 'logical_deduction',
    dimension: 'logical_deduction',
    difficulty: 'hard',
    interactionType: 'multiple_choice',
    questionType: 'multiple_choice',
    supportedAgeGroups: [STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText:
        'Rule: "Only students who score at least 85% AND submit an essay qualify for the Merit Grant." Priya scored 92% and submitted an essay. Rohan scored 88% and did not submit an essay. Who definitely satisfies the stated requirements?',
      options: [
        { id: 'opt_a', text: 'Priya satisfies the requirements; Rohan does not' },
        { id: 'opt_b', text: 'Both Priya and Rohan satisfy the requirements' },
        { id: 'opt_c', text: 'Neither Priya nor Rohan satisfies the requirements' },
        { id: 'opt_d', text: 'Rohan satisfies the requirements; Priya does not' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a',
      explanation: 'Both conditions (score >= 85% AND essay submitted) are required. Priya meets both; Rohan missed the essay.'
    }
  },
  {
    questionCode: 'GP-BANK-030',
    title: 'Chronological Project Milestones',
    instructions: 'Arrange the software release steps in valid dependency order.',
    assessmentType: 'genius_test_v1',
    category: 'logical_deduction',
    dimension: 'logical_deduction',
    difficulty: 'medium',
    interactionType: 'drag_drop_order',
    questionType: 'drag_drop_order',
    supportedAgeGroups: [JUNIOR_AGE, STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText:
        'Four tasks (Test, Design, Deploy, Code) must happen in sequence. Design happens before Code. Test happens after Code. Deploy is last. What is the correct order?',
      options: [
        { id: 'opt_a', text: 'Design, Code, Test, Deploy' },
        { id: 'opt_b', text: 'Code, Design, Test, Deploy' },
        { id: 'opt_c', text: 'Design, Test, Code, Deploy' },
        { id: 'opt_d', text: 'Test, Design, Code, Deploy' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a',
      explanation: 'Design precedes Code, Test follows Code, and Deploy is final: Design -> Code -> Test -> Deploy.'
    }
  },
  {
    questionCode: 'GP-BANK-031',
    title: 'Verbal Analogy: Tool to Purpose',
    instructions: 'Select the pair that shares the exact same relationship.',
    assessmentType: 'genius_test_v1',
    category: 'logical_deduction',
    dimension: 'logical_deduction',
    difficulty: 'easy',
    interactionType: 'multiple_choice',
    questionType: 'multiple_choice',
    supportedAgeGroups: [JUNIOR_AGE, STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText: 'COMPASS is to NAVIGATION as THERMOMETER is to:',
      options: [
        { id: 'opt_a', text: 'Temperature' },
        { id: 'opt_b', text: 'Weathercock' },
        { id: 'opt_c', text: 'Mercury' },
        { id: 'opt_d', text: 'Glass' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a',
      explanation: 'A compass is an instrument used for navigation; a thermometer is an instrument used to measure temperature.'
    }
  },
  {
    questionCode: 'GP-BANK-032',
    title: 'Three-Friend Seating Circle',
    instructions: 'Use directional clues to order the friends around a bench.',
    assessmentType: 'genius_test_v1',
    category: 'logical_deduction',
    dimension: 'logical_deduction',
    difficulty: 'easy',
    interactionType: 'drag_drop_order',
    questionType: 'drag_drop_order',
    supportedAgeGroups: [JUNIOR_AGE, STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText:
        'Kiran, Dev, Tara, and Nina sit in a row facing north. Dev is at the far left. Tara is next to Dev. Nina is at the far right. What is the order from left to right?',
      options: [
        { id: 'opt_a', text: 'Dev, Tara, Kiran, Nina' },
        { id: 'opt_b', text: 'Dev, Kiran, Tara, Nina' },
        { id: 'opt_c', text: 'Tara, Dev, Kiran, Nina' },
        { id: 'opt_d', text: 'Dev, Tara, Nina, Kiran' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a',
      explanation: 'Dev is 1st (far left), Tara is 2nd (next to Dev), Nina is 4th (far right), leaving Kiran in 3rd.'
    }
  },

  // =========================================================================
  // VISUAL & SPATIAL (Image Choice, Matrix Pattern, Drag-Drop Order)
  // =========================================================================
  {
    questionCode: 'GP-BANK-033',
    title: 'Grid Coordinate Translation',
    instructions: 'Track the final grid position after each movement.',
    assessmentType: 'genius_test_v1',
    category: 'visual_spatial',
    dimension: 'visual_spatial',
    difficulty: 'easy',
    interactionType: 'image_choice',
    questionType: 'image_choice',
    supportedAgeGroups: [JUNIOR_AGE, STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText:
        'On a grid starting at (0, 0), a rover moves 3 units East (+x), 4 units North (+y), and then 1 unit West (-x). What are its final coordinates?',
      options: [
        { id: 'opt_a', text: '(2, 4)' },
        { id: 'opt_b', text: '(4, 4)' },
        { id: 'opt_c', text: '(2, 3)' },
        { id: 'opt_d', text: '(3, 2)' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a',
      explanation: 'x = 0 + 3 - 1 = 2; y = 0 + 4 = 4, giving (2, 4).'
    }
  },
  {
    questionCode: 'GP-BANK-034',
    title: 'Painted Cube Faces Count',
    instructions: 'Visualize a 3x3x3 cube painted on all outer faces.',
    assessmentType: 'genius_test_v1',
    category: 'visual_spatial',
    dimension: 'visual_spatial',
    difficulty: 'medium',
    interactionType: 'image_choice',
    questionType: 'image_choice',
    supportedAgeGroups: [JUNIOR_AGE, STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText:
        'A large cube is painted blue on all 6 outer faces and then sliced into 27 smaller identical 1x1x1 cubes. How many small cubes have ZERO painted faces?',
      options: [
        { id: 'opt_a', text: '1' },
        { id: 'opt_b', text: '6' },
        { id: 'opt_c', text: '8' },
        { id: 'opt_d', text: '12' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a',
      explanation: 'Only the single center cube inside the 3x3x3 structure does not touch any outer face.'
    }
  },
  {
    questionCode: 'GP-BANK-035',
    title: 'Shape Progression Matrix (Sides & Shading)',
    instructions: 'Identify the rule governing both shape sides and fill across the sequence.',
    assessmentType: 'genius_test_v1',
    category: 'visual_spatial',
    dimension: 'visual_spatial',
    difficulty: 'easy',
    interactionType: 'matrix_pattern',
    questionType: 'matrix_pattern',
    supportedAgeGroups: [JUNIOR_AGE, STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText:
        'Sequence of tiles: [Triangle - Solid], [Square - Hollow], [Pentagon - Solid], [Hexagon - Hollow], [ ? ]. What comes next?',
      options: [
        { id: 'opt_a', text: 'Heptagon (7 sides) - Solid' },
        { id: 'opt_b', text: 'Heptagon (7 sides) - Hollow' },
        { id: 'opt_c', text: 'Octagon (8 sides) - Solid' },
        { id: 'opt_d', text: 'Pentagon (5 sides) - Hollow' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a',
      explanation: 'Sides increase by 1 each step (3, 4, 5, 6 -> 7) while fill alternates Solid, Hollow, Solid, Hollow -> Solid.'
    }
  },
  {
    questionCode: 'GP-BANK-036',
    title: '2x2 Matrix Dot Rotation',
    instructions: 'Determine the missing bottom-right cell in the pattern.',
    assessmentType: 'genius_test_v1',
    category: 'visual_spatial',
    dimension: 'visual_spatial',
    difficulty: 'medium',
    interactionType: 'matrix_pattern',
    questionType: 'matrix_pattern',
    supportedAgeGroups: [JUNIOR_AGE, STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText:
        'In a square frame, a dot moves clockwise to the next corner each step: Step 1 = Top-Left, Step 2 = Top-Right, Step 3 = Bottom-Right. Where is the dot in Step 4?',
      options: [
        { id: 'opt_a', text: 'Bottom-Left' },
        { id: 'opt_b', text: 'Top-Left' },
        { id: 'opt_c', text: 'Center' },
        { id: 'opt_d', text: 'Top-Right' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a',
      explanation: 'Continuing clockwise from Bottom-Right brings the dot to Bottom-Left.'
    }
  },
  {
    questionCode: 'GP-BANK-037',
    title: 'Compass Heading After Turns',
    instructions: 'Track your facing direction after each 90-degree turn.',
    assessmentType: 'genius_test_v1',
    category: 'visual_spatial',
    dimension: 'visual_spatial',
    difficulty: 'easy',
    interactionType: 'image_choice',
    questionType: 'image_choice',
    supportedAgeGroups: [JUNIOR_AGE, STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText:
        'You are facing North. You turn 90 degrees right, then 180 degrees around, and finally 90 degrees left. Which direction are you facing now?',
      options: [
        { id: 'opt_a', text: 'North' },
        { id: 'opt_b', text: 'South' },
        { id: 'opt_c', text: 'East' },
        { id: 'opt_d', text: 'West' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_b',
      explanation: 'Facing North -> 90° right faces East -> 180° turn faces West -> 90° left from West faces South.'
    }
  },
  {
    questionCode: 'GP-BANK-038',
    title: 'Net Folding: Cube Opposite Faces',
    instructions: 'Mentally fold the cross-shaped paper net into a closed cube.',
    assessmentType: 'genius_test_v1',
    category: 'visual_spatial',
    dimension: 'visual_spatial',
    difficulty: 'hard',
    interactionType: 'image_choice',
    questionType: 'image_choice',
    supportedAgeGroups: [STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText:
        'In a standard cross-shaped cube net, the vertical strip has 4 squares labeled Top-to-Bottom: 1, 2, 3, 4. Square 2 has square 5 on its left and square 6 on its right. Which number is opposite to 2?',
      options: [
        { id: 'opt_a', text: '4' },
        { id: 'opt_b', text: '1' },
        { id: 'opt_c', text: '5' },
        { id: 'opt_d', text: '3' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a',
      explanation: 'Along a 4-square strip (1-2-3-4), alternating squares are opposite: 1 is opposite 3, and 2 is opposite 4.'
    }
  },
  {
    questionCode: 'GP-BANK-039',
    title: 'Clock Hand Mirror Reflection',
    instructions: 'Visualize the analog clock face reflected in a vertical mirror.',
    assessmentType: 'genius_test_v1',
    category: 'visual_spatial',
    dimension: 'visual_spatial',
    difficulty: 'medium',
    interactionType: 'image_choice',
    questionType: 'image_choice',
    supportedAgeGroups: [JUNIOR_AGE, STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText:
        'An analog clock shows exactly 3:00. What time does it appear to show when viewed in a vertical mirror?',
      options: [
        { id: 'opt_a', text: '9:00' },
        { id: 'opt_b', text: '3:00' },
        { id: 'opt_c', text: '6:00' },
        { id: 'opt_d', text: '12:00' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a',
      explanation: 'A vertical mirror flips left and right: the minute hand stays at 12, while the hour hand flips from 3 to 9.'
    }
  },
  {
    questionCode: 'GP-BANK-040',
    title: 'Polygon Perimeter Growth Sequence',
    instructions: 'Order the shapes from smallest perimeter to largest perimeter.',
    assessmentType: 'genius_test_v1',
    category: 'visual_spatial',
    dimension: 'visual_spatial',
    difficulty: 'easy',
    interactionType: 'drag_drop_order',
    questionType: 'drag_drop_order',
    supportedAgeGroups: [JUNIOR_AGE, STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText:
        'Four shapes all have side length 4 cm: Square (4 sides), Triangle (3 sides), Hexagon (6 sides), Pentagon (5 sides). Order them from smallest perimeter to largest.',
      options: [
        { id: 'opt_a', text: 'Triangle, Square, Pentagon, Hexagon' },
        { id: 'opt_b', text: 'Square, Triangle, Pentagon, Hexagon' },
        { id: 'opt_c', text: 'Hexagon, Pentagon, Square, Triangle' },
        { id: 'opt_d', text: 'Triangle, Pentagon, Square, Hexagon' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a',
      explanation: 'With equal side lengths (4 cm), perimeter grows with side count: 12 cm, 16 cm, 20 cm, 24 cm.'
    }
  },

  // =========================================================================
  // QUANTITATIVE REASONING (Multiple Choice & Matrix Pattern)
  // =========================================================================
  {
    questionCode: 'GP-BANK-041',
    title: 'Ratio & Proportion: Study Group Mix',
    instructions: 'Calculate the exact count using the given ratio.',
    assessmentType: 'genius_test_v1',
    category: 'quantitative_reasoning',
    dimension: 'quantitative_reasoning',
    difficulty: 'easy',
    interactionType: 'multiple_choice',
    questionType: 'multiple_choice',
    supportedAgeGroups: [JUNIOR_AGE, STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText:
        'A coding bootcamp has a ratio of 3 mentors to 15 students. If there are 45 students enrolled, how many mentors are needed to keep the same ratio?',
      options: [
        { id: 'opt_a', text: '9 mentors' },
        { id: 'opt_b', text: '6 mentors' },
        { id: 'opt_c', text: '12 mentors' },
        { id: 'opt_d', text: '15 mentors' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a',
      explanation: '3:15 simplifies to 1 mentor per 5 students. For 45 students, 45 / 5 = 9 mentors.'
    }
  },
  {
    questionCode: 'GP-BANK-042',
    title: 'Successive Percentage Change',
    instructions: 'Compute the net price after both changes.',
    assessmentType: 'genius_test_v1',
    category: 'quantitative_reasoning',
    dimension: 'quantitative_reasoning',
    difficulty: 'medium',
    interactionType: 'multiple_choice',
    questionType: 'multiple_choice',
    supportedAgeGroups: [STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText:
        'A laptop priced at $1,000 is discounted by 20%, and then a 10% sales tax is added to the discounted price. What is the final price?',
      options: [
        { id: 'opt_a', text: '$880' },
        { id: 'opt_b', text: '$900' },
        { id: 'opt_c', text: '$860' },
        { id: 'opt_d', text: '$920' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a',
      explanation: 'After 20% discount: $1,000 * 0.80 = $800. Adding 10% tax: $800 * 1.10 = $880.'
    }
  },
  {
    questionCode: 'GP-BANK-043',
    title: 'Average Speed Round Trip',
    instructions: 'Use total distance divided by total time.',
    assessmentType: 'genius_test_v1',
    category: 'quantitative_reasoning',
    dimension: 'quantitative_reasoning',
    difficulty: 'hard',
    interactionType: 'multiple_choice',
    questionType: 'multiple_choice',
    supportedAgeGroups: [STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText:
        'A train travels 120 km to a city at 60 km/h and returns the same 120 km at 40 km/h. What is its average speed for the entire round trip?',
      options: [
        { id: 'opt_a', text: '48 km/h' },
        { id: 'opt_b', text: '50 km/h' },
        { id: 'opt_c', text: '45 km/h' },
        { id: 'opt_d', text: '52 km/h' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a',
      explanation: 'Total distance = 240 km. Total time = (120/60) + (120/40) = 2 + 3 = 5 hours. Average speed = 240 / 5 = 48 km/h.'
    }
  },
  {
    questionCode: 'GP-BANK-044',
    title: 'Alternating Number Matrix',
    instructions: 'Find the missing value that completes the numerical rule.',
    assessmentType: 'genius_test_v1',
    category: 'quantitative_reasoning',
    dimension: 'quantitative_reasoning',
    difficulty: 'medium',
    interactionType: 'matrix_pattern',
    questionType: 'matrix_pattern',
    supportedAgeGroups: [JUNIOR_AGE, STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText: 'Complete the numerical sequence: 3, 6, 12, 24, 48, [ ? ]',
      options: [
        { id: 'opt_a', text: '96' },
        { id: 'opt_b', text: '72' },
        { id: 'opt_c', text: '84' },
        { id: 'opt_d', text: '108' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a',
      explanation: 'Each term doubles the previous term: 48 * 2 = 96.'
    }
  },
  {
    questionCode: 'GP-BANK-045',
    title: 'Second-Order Difference Sequence',
    instructions: 'Look at the differences between consecutive numbers.',
    assessmentType: 'genius_test_v1',
    category: 'quantitative_reasoning',
    dimension: 'quantitative_reasoning',
    difficulty: 'medium',
    interactionType: 'matrix_pattern',
    questionType: 'matrix_pattern',
    supportedAgeGroups: [STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText: 'Find the next number in the sequence: 4, 7, 12, 19, 28, [ ? ]',
      options: [
        { id: 'opt_a', text: '39' },
        { id: 'opt_b', text: '37' },
        { id: 'opt_c', text: '41' },
        { id: 'opt_d', text: '35' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a',
      explanation: 'The differences are +3, +5, +7, +9, so the next difference is +11: 28 + 11 = 39.'
    }
  },
  {
    questionCode: 'GP-BANK-046',
    title: 'Data Table Interpretation: Lab Output',
    instructions: 'Read the values carefully and compute the percentage.',
    assessmentType: 'genius_test_v1',
    category: 'quantitative_reasoning',
    dimension: 'quantitative_reasoning',
    difficulty: 'easy',
    interactionType: 'multiple_choice',
    questionType: 'multiple_choice',
    supportedAgeGroups: [JUNIOR_AGE, STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText:
        'A school library has 200 books: 80 Science, 50 History, 40 Literature, and 30 Art. What percentage of the books are Science?',
      options: [
        { id: 'opt_a', text: '40%' },
        { id: 'opt_b', text: '25%' },
        { id: 'opt_c', text: '50%' },
        { id: 'opt_d', text: '35%' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a',
      explanation: '80 / 200 = 0.40 = 40%.'
    }
  },
  {
    questionCode: 'GP-BANK-047',
    title: 'Work & Combined Rate Problem',
    instructions: 'Calculate how quickly two printers finish the job together.',
    assessmentType: 'genius_test_v1',
    category: 'quantitative_reasoning',
    dimension: 'quantitative_reasoning',
    difficulty: 'hard',
    interactionType: 'multiple_choice',
    questionType: 'multiple_choice',
    supportedAgeGroups: [STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText:
        'Printer A prints a report batch in 6 hours. Printer B prints the same batch in 3 hours. Working together, how many hours will both printers take?',
      options: [
        { id: 'opt_a', text: '2 hours' },
        { id: 'opt_b', text: '4.5 hours' },
        { id: 'opt_c', text: '1.5 hours' },
        { id: 'opt_d', text: '3 hours' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a',
      explanation: 'Combined rate = 1/6 + 1/3 = 3/6 = 1/2 batch per hour, so together they take 2 hours.'
    }
  },
  {
    questionCode: 'GP-BANK-048',
    title: '3x3 Row-Sum Number Matrix',
    instructions: 'Discover the row rule and find the missing number.',
    assessmentType: 'genius_test_v1',
    category: 'quantitative_reasoning',
    dimension: 'quantitative_reasoning',
    difficulty: 'medium',
    interactionType: 'matrix_pattern',
    questionType: 'matrix_pattern',
    supportedAgeGroups: [JUNIOR_AGE, STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText:
        'Each row has the same sum: Row 1 = [8, 5, 7], Row 2 = [6, 9, 5], Row 3 = [11, 4, ? ]. What is the missing number?',
      options: [
        { id: 'opt_a', text: '5' },
        { id: 'opt_b', text: '6' },
        { id: 'opt_c', text: '4' },
        { id: 'opt_d', text: '7' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a',
      explanation: 'Row 1 sums to 20 and Row 2 sums to 20. In Row 3, 11 + 4 + 5 = 20.'
    }
  },

  // =========================================================================
  // WORKING MEMORY & VERBAL AUDITORY (Memory Sequence, Multiple Choice, Audio)
  // =========================================================================
  {
    questionCode: 'GP-BANK-049',
    title: 'Reverse Digit Span Recall',
    instructions: 'Mentally reverse the given sequence and select the exact result.',
    assessmentType: 'genius_test_v1',
    category: 'working_memory',
    dimension: 'working_memory',
    difficulty: 'easy',
    interactionType: 'memory_sequence',
    questionType: 'memory_sequence',
    supportedAgeGroups: [JUNIOR_AGE, STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText:
        'Read the digit sequence: 4 - 9 - 2 - 7 - 5. What is this exact sequence in REVERSE order?',
      options: [
        { id: 'opt_a', text: '5 - 7 - 2 - 9 - 4' },
        { id: 'opt_b', text: '5 - 7 - 9 - 2 - 4' },
        { id: 'opt_c', text: '4 - 9 - 2 - 7 - 5' },
        { id: 'opt_d', text: '7 - 5 - 2 - 9 - 4' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a',
      explanation: 'Reversing 4-9-2-7-5 from right to left yields 5-7-2-9-4.'
    }
  },
  {
    questionCode: 'GP-BANK-050',
    title: 'Alphanumeric Sort Under Rule',
    instructions: 'Hold the list in mind, separate numbers and letters, and sort.',
    assessmentType: 'genius_test_v1',
    category: 'working_memory',
    dimension: 'working_memory',
    difficulty: 'medium',
    interactionType: 'memory_sequence',
    questionType: 'memory_sequence',
    supportedAgeGroups: [JUNIOR_AGE, STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText:
        'Given the mixed sequence [ K, 7, B, 2, M, 5 ], place the NUMBERS first in ascending order followed by the LETTERS in alphabetical order:',
      options: [
        { id: 'opt_a', text: '2 - 5 - 7 - B - K - M' },
        { id: 'opt_b', text: '7 - 5 - 2 - B - K - M' },
        { id: 'opt_c', text: '2 - 5 - 7 - K - B - M' },
        { id: 'opt_d', text: 'B - K - M - 2 - 5 - 7' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a',
      explanation: 'Numbers ascending: 2, 5, 7. Letters alphabetically: B, K, M.'
    }
  },
  {
    questionCode: 'GP-BANK-051',
    title: 'Multi-Step Mental Arithmetic Chain',
    instructions: 'Track the running total step by step without writing.',
    assessmentType: 'genius_test_v1',
    category: 'working_memory',
    dimension: 'working_memory',
    difficulty: 'medium',
    interactionType: 'multiple_choice',
    questionType: 'multiple_choice',
    supportedAgeGroups: [JUNIOR_AGE, STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText:
        'Start with 14. Add 9. Subtract 5. Double the result. Divide by 6. What number do you end with?',
      options: [
        { id: 'opt_a', text: '6' },
        { id: 'opt_b', text: '9' },
        { id: 'opt_c', text: '12' },
        { id: 'opt_d', text: '4' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a',
      explanation: '14 + 9 = 23 -> 23 - 5 = 18 -> 18 * 2 = 36 -> 36 / 6 = 6.'
    }
  },
  {
    questionCode: 'GP-BANK-052',
    title: 'Cipher Word Shift Tracking',
    instructions: 'Apply the letter-shift rule consistently across the whole word.',
    assessmentType: 'genius_test_v1',
    category: 'working_memory',
    dimension: 'working_memory',
    difficulty: 'hard',
    interactionType: 'memory_sequence',
    questionType: 'memory_sequence',
    supportedAgeGroups: [STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText:
        'Shift every letter in the word "DATA" forward by 2 positions in the alphabet (e.g., A -> C). What is the resulting code?',
      options: [
        { id: 'opt_a', text: 'FCVC' },
        { id: 'opt_b', text: 'ECUB' },
        { id: 'opt_c', text: 'FDVC' },
        { id: 'opt_d', text: 'GBWD' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a',
      explanation: 'D+2=F, A+2=C, T+2=V, A+2=C -> FCVC.'
    }
  },
  {
    questionCode: 'GP-BANK-053',
    title: 'Vowel Filtering in Memory',
    instructions: 'Remove vowels while preserving the exact order of remaining letters.',
    assessmentType: 'genius_test_v1',
    category: 'working_memory',
    dimension: 'working_memory',
    difficulty: 'easy',
    interactionType: 'memory_sequence',
    questionType: 'memory_sequence',
    supportedAgeGroups: [JUNIOR_AGE, STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText:
        'Take the letter string: P - A - R - E - N - T - I - S. Remove all vowels (A, E, I, O, U) and keep the remaining letters in order:',
      options: [
        { id: 'opt_a', text: 'P - R - N - T - S' },
        { id: 'opt_b', text: 'P - R - T - N - S' },
        { id: 'opt_c', text: 'P - A - R - N - T' },
        { id: 'opt_d', text: 'R - P - N - T - S' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a',
      explanation: 'Removing A, E, I leaves P-R-N-T-S.'
    }
  },
  {
    questionCode: 'GP-BANK-054',
    title: 'N-Back Match Detection',
    instructions: 'Identify which position repeats the item from 2 steps earlier.',
    assessmentType: 'genius_test_v1',
    category: 'working_memory',
    dimension: 'working_memory',
    difficulty: 'hard',
    interactionType: 'memory_sequence',
    questionType: 'memory_sequence',
    supportedAgeGroups: [STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText:
        'Look at this 6-step stream: (1) Red, (2) Blue, (3) Green, (4) Blue, (5) Yellow, (6) Red. At which step number does an item match the item shown 2 steps earlier?',
      options: [
        { id: 'opt_a', text: 'Step 4' },
        { id: 'opt_b', text: 'Step 3' },
        { id: 'opt_c', text: 'Step 5' },
        { id: 'opt_d', text: 'Step 6' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a',
      explanation: 'Step 4 (Blue) matches Step 2 (Blue), which is 2 steps earlier.'
    }
  },
  {
    questionCode: 'GP-BANK-055',
    title: 'Dual-Constraint Instruction Retention',
    instructions: 'Hold both rules in mind to filter the list.',
    assessmentType: 'genius_test_v1',
    category: 'working_memory',
    dimension: 'working_memory',
    difficulty: 'easy',
    interactionType: 'multiple_choice',
    questionType: 'multiple_choice',
    supportedAgeGroups: [JUNIOR_AGE, STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText:
        'Rule: Pick the number that is EVEN, GREATER than 15, and LESS than 30, and is NOT divisible by 4. Which option fits?',
      options: [
        { id: 'opt_a', text: '22' },
        { id: 'opt_b', text: '24' },
        { id: 'opt_c', text: '19' },
        { id: 'opt_d', text: '28' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a',
      explanation: '22 is even, between 15 and 30, and 22 / 4 leaves a remainder (not divisible by 4). 24 and 28 are divisible by 4.'
    }
  },
  {
    questionCode: 'GP-BANK-056',
    title: 'Verbal Comprehension: Main Idea Recall',
    instructions: 'Read the short announcement and answer from memory.',
    assessmentType: 'genius_test_v1',
    category: 'verbal_auditory',
    dimension: 'verbal_auditory',
    difficulty: 'easy',
    interactionType: 'multiple_choice',
    questionType: 'multiple_choice',
    supportedAgeGroups: [JUNIOR_AGE, STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText:
        'Announcement: "Due to Wednesday’s science fair setup in the main gym, all indoor basketball practices will move to the North Court from 3:30 PM to 5:00 PM." Where and when is basketball practice?',
      options: [
        { id: 'opt_a', text: 'North Court, 3:30 PM to 5:00 PM' },
        { id: 'opt_b', text: 'Main Gym, 3:30 PM to 5:00 PM' },
        { id: 'opt_c', text: 'North Court, 5:00 PM to 6:30 PM' },
        { id: 'opt_d', text: 'Practice is cancelled' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a',
      explanation: 'Practices moved to the North Court from 3:30 PM to 5:00 PM.'
    }
  },
  {
    questionCode: 'GP-BANK-057',
    title: 'Auditory-Style Instruction Sequence',
    instructions: 'Follow the spoken-style directions step by step.',
    assessmentType: 'genius_test_v1',
    category: 'verbal_auditory',
    dimension: 'verbal_auditory',
    difficulty: 'easy',
    interactionType: 'audio_listening',
    questionType: 'audio_listening',
    supportedAgeGroups: [JUNIOR_AGE, STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText:
        'Prompt: "First place the blue folder on the desk, next put the green notebook inside the backpack, and finally place the ruler on top of the blue folder." Where is the ruler?',
      options: [
        { id: 'opt_a', text: 'On top of the blue folder' },
        { id: 'opt_b', text: 'Inside the backpack' },
        { id: 'opt_c', text: 'Under the green notebook' },
        { id: 'opt_d', text: 'Under the desk' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a',
      explanation: 'The final instruction places the ruler on top of the blue folder.'
    }
  },
  {
    questionCode: 'GP-BANK-058',
    title: 'Contextual Vocabulary Inference',
    instructions: 'Choose the closest meaning based on the sentence.',
    assessmentType: 'genius_test_v1',
    category: 'verbal_auditory',
    dimension: 'verbal_auditory',
    difficulty: 'easy',
    interactionType: 'multiple_choice',
    questionType: 'multiple_choice',
    supportedAgeGroups: [JUNIOR_AGE, STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText:
        'Sentence: "Even though the instructions looked daunting at first, breaking them into small steps made the project easy." What does "daunting" most likely mean?',
      options: [
        { id: 'opt_a', text: 'Intimidating or overwhelming' },
        { id: 'opt_b', text: 'Colorful and decorative' },
        { id: 'opt_c', text: 'Completely finished' },
        { id: 'opt_d', text: 'Too short to read' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a',
      explanation: 'The contrast with "made the project easy" shows daunting means intimidating or overwhelming.'
    }
  },
  {
    questionCode: 'GP-BANK-059',
    title: 'Junior Memory: Symbol Pair Recall',
    instructions: 'Match the final pairing after reading the list.',
    assessmentType: 'genius_test_v1',
    category: 'working_memory',
    dimension: 'working_memory',
    difficulty: 'easy',
    interactionType: 'memory_sequence',
    questionType: 'memory_sequence',
    supportedAgeGroups: [JUNIOR_AGE, STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText:
        'Remember these 4 code pairs: Star = 3, Moon = 8, Sun = 5, Cloud = 1. What is the sum of (Moon + Sun)?',
      options: [
        { id: 'opt_a', text: '13' },
        { id: 'opt_b', text: '11' },
        { id: 'opt_c', text: '9' },
        { id: 'opt_d', text: '14' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a',
      explanation: 'Moon (8) + Sun (5) = 13.'
    }
  },
  {
    questionCode: 'GP-BANK-060',
    title: 'Junior Visual: Odd Shape Out',
    instructions: 'Identify which item does not belong to the group.',
    assessmentType: 'genius_test_v1',
    category: 'visual_spatial',
    dimension: 'visual_spatial',
    difficulty: 'easy',
    interactionType: 'image_choice',
    questionType: 'image_choice',
    supportedAgeGroups: [JUNIOR_AGE, STANDARD_AGE],
    status: 'approved',
    questionContent: {
      promptText:
        'Which 3D solid is the odd one out because it has NO flat faces?',
      options: [
        { id: 'opt_a', text: 'Sphere' },
        { id: 'opt_b', text: 'Cube' },
        { id: 'opt_c', text: 'Pyramid' },
        { id: 'opt_d', text: 'Rectangular Prism' }
      ]
    },
    expectedResponse: {
      correctOptionId: 'opt_a',
      explanation: 'A sphere has a single curved surface and zero flat faces, unlike a cube, pyramid, or prism.'
    }
  }
];

async function printSummaryTable() {
  const rows = await Question.aggregate([
    { $match: { status: 'approved', assessmentType: 'genius_test_v1' } },
    {
      $project: {
        dimension: 1,
        questionType: { $ifNull: ['$questionType', '$interactionType'] },
        hasJunior: {
          $gt: [
            {
              $size: {
                $filter: {
                  input: '$supportedAgeGroups',
                  as: 'ag',
                  cond: {
                    $and: [{ $lte: ['$$ag.minAge', 12] }, { $gte: ['$$ag.maxAge', 7] }]
                  }
                }
              }
            },
            0
          ]
        },
        hasStandard: {
          $gt: [
            {
              $size: {
                $filter: {
                  input: '$supportedAgeGroups',
                  as: 'ag',
                  cond: {
                    $and: [{ $lte: ['$$ag.minAge', 99] }, { $gte: ['$$ag.maxAge', 13] }]
                  }
                }
              }
            },
            0
          ]
        }
      }
    },
    {
      $group: {
        _id: { dimension: '$dimension', questionType: '$questionType' },
        total: { $sum: 1 },
        juniorEligible: { $sum: { $cond: ['$hasJunior', 1, 0] } },
        standardEligible: { $sum: { $cond: ['$hasStandard', 1, 0] } }
      }
    },
    { $sort: { '_id.dimension': 1, '_id.questionType': 1 } }
  ]);

  console.log('\n--- Seeded Question Bank Summary (Blueprint x Dimension x Question Type) ---');
  console.table(
    rows.map((r) => ({
      Dimension: r._id.dimension,
      QuestionType: r._id.questionType,
      Total: r.total,
      Junior_7_12: r.juniorEligible,
      Standard_13_Plus: r.standardEligible
    }))
  );
}

async function runSeedAndVerify() {
  await connectDatabase();

  try {
    const beforeTotal = await Question.countDocuments({});
    const beforeApproved = await Question.countDocuments({
      status: 'approved',
      assessmentType: 'genius_test_v1'
    });
    console.log(
      `[Before Seed] Total questions: ${beforeTotal} | Approved genius_test_v1: ${beforeApproved}`
    );

    const allSeedQuestions: SeedQuestion[] = [...IQ_SEED_QUESTIONS, ...EXTENDED_BANK_QUESTIONS];
    let upserted = 0;

    for (const q of allSeedQuestions) {
      await Question.findOneAndUpdate(
        { questionCode: q.questionCode },
        { $set: { ...q, version: q.version ?? 1 } },
        { upsert: true, returnDocument: 'after', runValidators: true }
      );
      upserted++;
    }

    console.log(`[Seed Complete] Upserted ${upserted} approved genius_test_v1 questions.`);
    await printSummaryTable();

    // Verify candidate-session selection for both blueprints
    const verifyUserId = `seed-verify-${Date.now()}`;
    const [standardSession, juniorSession] = await Promise.all([
      getCandidateSessionQuestions({ ageGroup: '13-plus', limit: 30 }, verifyUserId),
      getCandidateSessionQuestions({ ageGroup: '7-12', limit: 30 }, verifyUserId)
    ]);

    console.log(
      `[Verify 13-plus] Returned ${standardSession.questions.length} questions (attemptId=${standardSession.attemptId})`
    );
    console.log(
      `[Verify 7-12]    Returned ${juniorSession.questions.length} questions (attemptId=${juniorSession.attemptId})`
    );

    // Clean up temporary verification attempts
    await TestAttempt.deleteMany({ candidateId: verifyUserId });
  } finally {
    await disconnectDatabase();
  }
}

runSeedAndVerify().catch((err) => {
  console.error('[Seed Questions] Failed:', err);
  process.exit(1);
});
