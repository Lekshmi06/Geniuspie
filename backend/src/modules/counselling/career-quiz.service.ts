import type {
  CareerQuizPathDTO,
  CareerQuizQuestionDTO,
  CareerQuizReportDTO,
  CareerQuizTrait,
  SubmitCareerQuizInput
} from '@geniuspie/shared';
import { CareerQuizResultModel, ICareerQuizResultDocument } from './counselling.model';

export const CAREER_QUIZ_QUESTIONS_CATALOG: CareerQuizQuestionDTO[] = [
  {
    id: 'q-analytical',
    trait: 'Analytical',
    prompt: 'I enjoy breaking down complex data, spotting patterns, and solving logic puzzles.',
    options: [
      { label: 'Not really', score: 25 },
      { label: 'Somewhat', score: 55 },
      { label: 'Quite a bit', score: 80 },
      { label: 'Strongly agree', score: 95 }
    ]
  },
  {
    id: 'q-technical',
    trait: 'Technical',
    prompt: 'I like building software tools, experimenting with AI/hardware, or understanding how systems work.',
    options: [
      { label: 'Not really', score: 25 },
      { label: 'Somewhat', score: 55 },
      { label: 'Quite a bit', score: 80 },
      { label: 'Strongly agree', score: 95 }
    ]
  },
  {
    id: 'q-creative',
    trait: 'Creative',
    prompt: 'I am energized by visual design, storytelling, UX thinking, or inventing original concepts.',
    options: [
      { label: 'Not really', score: 25 },
      { label: 'Somewhat', score: 55 },
      { label: 'Quite a bit', score: 80 },
      { label: 'Strongly agree', score: 95 }
    ]
  },
  {
    id: 'q-business',
    trait: 'Business',
    prompt: 'I enjoy leading teams, analyzing market strategy, or pitching new product ideas.',
    options: [
      { label: 'Not really', score: 25 },
      { label: 'Somewhat', score: 55 },
      { label: 'Quite a bit', score: 80 },
      { label: 'Strongly agree', score: 95 }
    ]
  },
  {
    id: 'q-healthcare',
    trait: 'Healthcare',
    prompt: 'I care deeply about biology, medicine, public health, or improving patient outcomes.',
    options: [
      { label: 'Not really', score: 25 },
      { label: 'Somewhat', score: 55 },
      { label: 'Quite a bit', score: 80 },
      { label: 'Strongly agree', score: 95 }
    ]
  },
  {
    id: 'q-social',
    trait: 'Social',
    prompt: 'I find fulfillment in mentoring, teaching, policy impact, or helping communities thrive.',
    options: [
      { label: 'Not really', score: 25 },
      { label: 'Somewhat', score: 55 },
      { label: 'Quite a bit', score: 80 },
      { label: 'Strongly agree', score: 95 }
    ]
  }
];

interface CareerPathTemplate {
  title: string;
  primaryTrait: CareerQuizTrait;
  secondaryTrait: CareerQuizTrait;
  salaryDomestic: string;
  salaryAbroad: string;
  degreePathway: string;
  admissionsQuery: string;
  summary: string;
}

const CAREER_PATH_TEMPLATES: CareerPathTemplate[] = [
  {
    title: 'AI & Data Science Engineer',
    primaryTrait: 'Analytical',
    secondaryTrait: 'Technical',
    salaryDomestic: 'INR 9–18 LPA',
    salaryAbroad: 'EUR 58k–82k / yr',
    degreePathway: 'B.Tech / M.Sc. Computer Science & AI',
    admissionsQuery: 'Computer Science',
    summary: 'Ideal blend of quantitative problem-solving and high-growth software demand.'
  },
  {
    title: 'Quantitative & FinTech Analyst',
    primaryTrait: 'Analytical',
    secondaryTrait: 'Business',
    salaryDomestic: 'INR 10–20 LPA',
    salaryAbroad: 'USD 85k–120k / yr',
    degreePathway: 'M.Sc. Quantitative Finance / Data Analytics',
    admissionsQuery: 'Germany',
    summary: 'Applies statistical modeling to capital markets, risk, and financial products.'
  },
  {
    title: 'Cloud & Full-Stack Systems Architect',
    primaryTrait: 'Technical',
    secondaryTrait: 'Analytical',
    salaryDomestic: 'INR 8–16 LPA',
    salaryAbroad: 'EUR 55k–78k / yr',
    degreePathway: 'B.Tech / M.Eng. Software Engineering',
    admissionsQuery: 'Germany',
    summary: 'Hands-on systems engineering with strong global visa sponsorship demand.'
  },
  {
    title: 'UX / Product Design Lead',
    primaryTrait: 'Creative',
    secondaryTrait: 'Social',
    salaryDomestic: 'INR 7–14 LPA',
    salaryAbroad: 'GBP 42k–65k / yr',
    degreePathway: 'M.Des / M.Sc. Human-Computer Interaction',
    admissionsQuery: 'UK',
    summary: 'Combines visual storytelling, user research, and digital product craft.'
  },
  {
    title: 'Product Manager & Strategy Consultant',
    primaryTrait: 'Business',
    secondaryTrait: 'Analytical',
    salaryDomestic: 'INR 12–22 LPA',
    salaryAbroad: 'USD 95k–130k / yr',
    degreePathway: 'MBA / Master in Management (MiM)',
    admissionsQuery: 'MBA',
    summary: 'Steers product vision, unit economics, and go-to-market execution.'
  },
  {
    title: 'Biotech & Clinical Informatics Specialist',
    primaryTrait: 'Healthcare',
    secondaryTrait: 'Analytical',
    salaryDomestic: 'INR 6–12 LPA',
    salaryAbroad: 'USD 75k–105k / yr',
    degreePathway: 'M.Sc. Bioinformatics / Public Health',
    admissionsQuery: 'Canada',
    summary: 'Connects life sciences with data-driven healthcare innovation.'
  },
  {
    title: 'Public Policy & EdTech Impact Strategist',
    primaryTrait: 'Social',
    secondaryTrait: 'Business',
    salaryDomestic: 'INR 6–11 LPA',
    salaryAbroad: 'EUR 48k–68k / yr',
    degreePathway: 'Master of Public Policy / Education Leadership',
    admissionsQuery: 'UK',
    summary: 'Drives measurable social impact across education, governance, and NGOs.'
  }
];

function toReportDTO(doc: ICareerQuizResultDocument): CareerQuizReportDTO {
  return {
    id: doc._id.toString(),
    userId: doc.userId,
    traits: doc.traits,
    topPaths: doc.topPaths,
    uniformProfileNote: doc.uniformProfileNote ?? null,
    createdAt: doc.createdAt.toISOString()
  };
}

export async function submitCareerQuizForUser(
  userId: string,
  input: SubmitCareerQuizInput
): Promise<CareerQuizReportDTO> {
  const answerMap = new Map<string, number>();
  if (Array.isArray(input.answers)) {
    for (const item of input.answers) {
      answerMap.set(item.questionId, item.value);
    }
  } else {
    for (const [qId, val] of Object.entries(input.answers)) {
      answerMap.set(qId, val);
    }
  }

  const traitScoreMap = new Map<CareerQuizTrait, number>();
  const traits: Array<{ trait: CareerQuizTrait; score: number }> = CAREER_QUIZ_QUESTIONS_CATALOG.map(
    (q) => {
      const score = Math.round(answerMap.get(q.id) ?? 50);
      traitScoreMap.set(q.trait, score);
      return { trait: q.trait, score };
    }
  ).sort((a, b) => b.score - a.score);

  const scores = traits.map((t) => t.score);
  const maxScore = Math.max(...scores);
  const minScore = Math.min(...scores);
  const isUniform = maxScore - minScore <= 5;

  let uniformProfileNote: string | null = null;
  if (isUniform && maxScore <= 40) {
    uniformProfileNote =
      'Your scores are uniformly low across all 6 traits—try exploring hands-on projects or booking a Career Guidance session to discover what sparks your interest.';
  } else if (isUniform && minScore >= 80) {
    uniformProfileNote =
      'You rated all 6 traits uniformly high—consider which day-to-day work environment energizes you most to narrow your top choice.';
  } else if (isUniform) {
    uniformProfileNote =
      'Your trait scores are balanced across domains—compare the top pathways below by degree duration and work style.';
  }

  const scoredPaths: CareerQuizPathDTO[] = CAREER_PATH_TEMPLATES.map((tpl) => {
    const primary = traitScoreMap.get(tpl.primaryTrait) ?? 50;
    const secondary = traitScoreMap.get(tpl.secondaryTrait) ?? 50;
    const weighted = Math.round(primary * 0.7 + secondary * 0.3);
    const fitScore = Math.max(15, Math.min(99, weighted));
    const skillGapScore = Math.max(5, Math.min(90, 100 - weighted));
    return {
      title: tpl.title,
      fitScore,
      skillGapScore,
      salaryDomestic: tpl.salaryDomestic,
      salaryAbroad: tpl.salaryAbroad,
      degreePathway: tpl.degreePathway,
      admissionsQuery: tpl.admissionsQuery,
      summary: tpl.summary
    };
  }).sort((a, b) => b.fitScore - a.fitScore);

  const topPaths = scoredPaths.slice(0, 3);

  const doc = await CareerQuizResultModel.create({
    userId,
    traits,
    topPaths,
    uniformProfileNote
  });

  return toReportDTO(doc);
}

export async function getLatestCareerQuizForUser(
  userId: string
): Promise<CareerQuizReportDTO | null> {
  const doc = await CareerQuizResultModel.findOne({ userId }).sort({ createdAt: -1 });
  return doc ? toReportDTO(doc) : null;
}

export interface CareerQuizHistoryItem {
  id: string;
  topTrait: string;
  secondTrait: string;
  fitScore: number;
  skillGapScore: number;
  uniformProfileNote: string | null;
  createdAt: string;
}

export async function getCareerQuizHistoryForUser(
  userId: string
): Promise<CareerQuizHistoryItem[]> {
  const docs = await CareerQuizResultModel.find({ userId })
    .sort({ createdAt: -1 })
    .lean();

  return docs.map((doc) => {
    const sortedTraits = [...(doc.traits || [])].sort((a, b) => b.score - a.score);
    const topPath = doc.topPaths?.[0];
    return {
      id: doc._id.toString(),
      topTrait: sortedTraits[0]?.trait ?? 'Analytical',
      secondTrait: sortedTraits[1]?.trait ?? 'Technical',
      fitScore: topPath?.fitScore ?? 0,
      skillGapScore: topPath?.skillGapScore ?? 0,
      uniformProfileNote: doc.uniformProfileNote ?? null,
      createdAt: doc.createdAt.toISOString()
    };
  });
}
