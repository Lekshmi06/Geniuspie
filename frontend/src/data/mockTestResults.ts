import { StaticTestResultsData } from '../types/testResults';

/**
 * Static mock data representing the Genius Test results report.
 * Strictly adheres to the demonstration parameters specified in the requirements:
 * - Overall score: 78/100 ("Good Performance")
 * - 30 Total, 28 Attempted, 22 Correct, 6 Incorrect, 2 Unanswered
 * - 6 Dimensions: Pattern Recognition (85), Classification (81), Sequences (80),
 *   Logical Deduction (76), Analogical Reasoning (74), Spatial Reasoning (72).
 *
 * This mock data can be swapped for a live scoring engine API response in future milestones.
 */
export const MOCK_GENIUS_TEST_RESULTS: StaticTestResultsData = {
  assessmentName: 'Genius Aptitude & Cognitive Diagnostic',
  assessmentVersion: 'v1.0 (Standard Cognitive Battery)',
  completionDate: new Date().toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  }),
  candidateName: 'Alex Rivera',
  overallScore: 78,
  maxScore: 100,
  performanceLabel: 'Good Performance',

  performanceSummary: {
    totalQuestions: 30,
    attempted: 28,
    correct: 22,
    incorrect: 6,
    unanswered: 2,
    attemptedRate: Math.round((28 / 30) * 100), // 93%
    accuracyRate: Math.round((22 / 28) * 100) // 79% of attempted questions
  },

  dimensions: [
    {
      id: 'pattern_recognition',
      name: 'Pattern Recognition',
      score: 85,
      maxScore: 100,
      level: 'Advanced',
      description: 'Ability to detect visual rules, matrix symmetries, and geometric progressions.'
    },
    {
      id: 'classification',
      name: 'Classification',
      score: 81,
      maxScore: 100,
      level: 'Advanced',
      description: 'Systematic grouping of entities by abstract properties and identifying odd-one-out sets.'
    },
    {
      id: 'number_letter_sequences',
      name: 'Number and Letter Sequences',
      score: 80,
      maxScore: 100,
      level: 'Advanced',
      description: 'Identifying algorithmic increments, alternating cycles, and alphanumeric progressions.'
    },
    {
      id: 'logical_deduction',
      name: 'Logical Deduction',
      score: 76,
      maxScore: 100,
      level: 'Proficient',
      description: 'Inferring definitive conclusions from multi-premise conditional logic constraints.'
    },
    {
      id: 'analogical_reasoning',
      name: 'Analogical Reasoning',
      score: 74,
      maxScore: 100,
      level: 'Proficient',
      description: 'Mapping relational dependencies across concepts and abstract operational pairs.'
    },
    {
      id: 'spatial_reasoning',
      name: 'Spatial Reasoning',
      score: 72,
      maxScore: 100,
      level: 'Proficient',
      description: 'Mental rotation, 2D-to-3D net folding, and orientation invariance in space.'
    }
  ],

  strengths: [
    {
      id: 'str_1',
      title: 'Strong pattern recognition.',
      context: 'Demonstrated rapid identification of geometric symmetries and matrix progressions with high precision.'
    },
    {
      id: 'str_2',
      title: 'Good ability to identify relationships.',
      context: 'Recognized underlying conceptual analogies and functional relational pairs efficiently.'
    },
    {
      id: 'str_3',
      title: 'Consistent performance in classification tasks.',
      context: 'Reliably identified shared category rules and anomalous outliers across diverse problem formats.'
    }
  ],

  areasForImprovement: [
    {
      id: 'imp_1',
      title: 'Improve multi-step logical reasoning.',
      action: 'Strengthen systematic deduction across complex syllogisms with 3 or more chained premises.'
    },
    {
      id: 'imp_2',
      title: 'Practise spatial rotation problems.',
      action: 'Enhance accuracy on 3D isometric projections and dual-axis mental transformations under timed pacing.'
    },
    {
      id: 'imp_3',
      title: 'Work on complex sequence identification.',
      action: 'Familiarize with multi-tiered geometric multipliers and non-linear polynomial sequence formulas.'
    }
  ],

  recommendations: [
    {
      id: 'rec_1',
      activity: 'Visual reasoning exercises.',
      focusArea: 'Pattern & Matrix Completion',
      description: 'Interactive 3x3 Raven-style grid workouts focusing on dual-attribute modifications.',
      difficulty: 'Intermediate'
    },
    {
      id: 'rec_2',
      activity: 'Number sequence challenges.',
      focusArea: 'Alphanumeric Series Logic',
      description: 'Daily puzzle sessions covering interleaved prime numbers, Fibonacci variants, and alternating series.',
      difficulty: 'Intermediate'
    },
    {
      id: 'rec_3',
      activity: 'Spatial puzzles.',
      focusArea: 'Mental Rotation & 3D Folding',
      description: 'Rotational symmetry exercises and unfoldable polyhedra visualization modules.',
      difficulty: 'Advanced'
    },
    {
      id: 'rec_4',
      activity: 'Logical deduction activities.',
      focusArea: 'Conditional Logic & Syllogisms',
      description: 'Formal logic case studies, truth-table puzzles, and deductive constraint-satisfaction games.',
      difficulty: 'Intermediate'
    }
  ],

  careerAlignments: [
    {
      domain: 'Computer Systems Architecture & Software Engineering',
      explorationCategory: 'General Exploration Suggestion',
      sampleRoles: ['Systems Engineer', 'Algorithm Specialist', 'Cloud Architect']
    },
    {
      domain: 'Applied Data Science & Quantitative Analytics',
      explorationCategory: 'General Exploration Suggestion',
      sampleRoles: ['Data Scientist', 'Machine Learning Researcher', 'Quantitative Analyst']
    },
    {
      domain: 'Robotics & Autonomous Systems Engineering',
      explorationCategory: 'General Exploration Suggestion',
      sampleRoles: ['Robotics Hardware Designer', 'Mechatronics Engineer', 'Control Systems Engineer']
    }
  ],

  disclaimer:
    'Demonstration Result Notice: This report presents simulated evaluation data designed to illustrate the GeniusPie cognitive diagnostic interface. All scores, dimension levels, performance interpretations, and suggested activities are illustrative mock demonstrations and do not represent validated psychological conclusions, psychometric calibrations, or clinical assessments.'
};

