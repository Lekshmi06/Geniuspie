export type CounsellingMode = 'ai' | 'expert' | 'career';

export type ExpertSpecialization =
  | 'All'
  | 'Abroad Admissions'
  | 'Domestic / Kerala Admissions'
  | 'Scholarship Strategy'
  | 'Career Pivot';

export type CareerTrait =
  | 'Analytical'
  | 'Creative'
  | 'Technical'
  | 'Business'
  | 'Healthcare'
  | 'Social';

export interface AiIntakePayload {
  interestField: string;
  budgetRange: string;
  studyMode: string;
  scope: 'Domestic' | 'Abroad';
  preferredLocation: string;
}

export interface AiClusterMatch {
  name: string;
  matchScore: number;
  summary: string;
}

export interface AiRecommendedCourse {
  id: string;
  title: string;
  university: string;
  location: string;
  tuition: string;
  whyFitsTags: string[];
  admissionsQuery: string;
}

export interface AiAnalyticsReport {
  generatedAt: string;
  intake: AiIntakePayload;
  clusters: AiClusterMatch[];
  roiComparison: {
    roiScore: number;
    tuitionIndex: number;
    jobDemandIndex: number;
    paybackYears: string;
    highlight: string;
  };
  recommendedCourses: AiRecommendedCourse[];
}

export interface ExpertDateSlot {
  dateLabel: string;
  times: string[];
}

export interface ExpertCounselor {
  id: string;
  category: 'admissions' | 'career';
  name: string;
  title: string;
  affiliation: string;
  experienceYears: number;
  credential: string;
  specialization: Exclude<ExpertSpecialization, 'All'>;
  specializationTags: string[];
  rating: string;
  starRating: number;
  reviews: number;
  ratingPercent: number;
  consultCount: number;
  languages: string[];
  mrp: number;
  price: number;
  discountPercent: number;
  nextAvailable: string;
  availableSlots: string[];
  dateSlots: ExpertDateSlot[];
  avatarBg?: string;
  bio: string;
}

export type ExpertBookingStatus = 'upcoming' | 'completed' | 'cancelled';

export interface ExpertBookingRecord {
  bookingId: string;
  expertId: string;
  expertName: string;
  expertRole: string;
  category: 'admissions' | 'career';
  dateLabel: string;
  timeSlot: string;
  mode: 'audio' | 'video';
  amountPaid: number;
  promoCode?: string;
  status: ExpertBookingStatus;
  createdAt: string;
}

export const SAVED_EXPERTS_STORAGE_KEY = 'geniuspie_saved_experts';
export const EXPERT_BOOKINGS_STORAGE_KEY = 'geniuspie_expert_bookings';

export function getUserScopedStorageKey(prefix: string, userId?: string | null): string {
  const safeId = typeof userId === 'string' && userId.trim().length > 0 ? userId.trim() : 'guest';
  return `${prefix}:${safeId}`;
}

export function loadSavedExpertIds(userId?: string | null): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(
      getUserScopedStorageKey(SAVED_EXPERTS_STORAGE_KEY, userId)
    );
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function saveSavedExpertIds(ids: string[], userId?: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      getUserScopedStorageKey(SAVED_EXPERTS_STORAGE_KEY, userId),
      JSON.stringify(ids)
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function loadExpertBookings(userId?: string | null): ExpertBookingRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(
      getUserScopedStorageKey(EXPERT_BOOKINGS_STORAGE_KEY, userId)
    );
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ExpertBookingRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveExpertBookings(bookings: ExpertBookingRecord[], userId?: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      getUserScopedStorageKey(EXPERT_BOOKINGS_STORAGE_KEY, userId),
      JSON.stringify(bookings)
    );
  } catch {
    // Ignore storage quota errors
  }
}

export interface PromoValidationResult {
  valid: boolean;
  code: string;
  discountAmount: number;
  label: string;
  error?: string;
}

export function validateMockPromoCode(
  rawCode: string,
  basePrice: number
): PromoValidationResult {
  const code = rawCode.trim().toUpperCase();
  if (!code) {
    return { valid: false, code: '', discountAmount: 0, label: '', error: 'Enter a promo code.' };
  }
  if (code === 'FIRST100') {
    const discountAmount = Math.min(100, Math.max(0, basePrice - 1));
    return {
      valid: true,
      code,
      discountAmount,
      label: 'FIRST100 (₹100 Off)'
    };
  }
  if (code === 'GENIUS20') {
    const discountAmount = Math.round(basePrice * 0.2);
    return {
      valid: true,
      code,
      discountAmount,
      label: 'GENIUS20 (20% Off)'
    };
  }
  return {
    valid: false,
    code,
    discountAmount: 0,
    label: '',
    error: 'Invalid code. Try FIRST100 or GENIUS20.'
  };
}

export interface GapAnalysisItem {
  pillar: 'Academics' | 'Exams' | 'Budget' | 'SOP / Docs';
  score: number;
  status: 'Strong' | 'Needs Focus' | 'Action Required';
  note: string;
}

export interface ActionPlanItem {
  id: string;
  timeframe: string;
  task: string;
  priority: 'High' | 'Medium';
  completed: boolean;
}

export interface PostSessionAnalyticsReport {
  counselorName: string;
  counselorTitle: string;
  bookedSlot: string;
  readinessScore: number;
  readinessLabel: string;
  gaps: GapAnalysisItem[];
  actionPlan: ActionPlanItem[];
}

export interface CareerQuizQuestion {
  id: string;
  trait: CareerTrait;
  prompt: string;
  options: Array<{ label: string; score: number }>;
}

export interface CareerPathRecommendation {
  title: string;
  fitScore: number;
  skillGapScore: number;
  salaryDomestic: string;
  salaryAbroad: string;
  degreePathway: string;
  admissionsQuery: string;
  summary: string;
}

export interface CareerAnalyticsReport {
  traits: Array<{ trait: CareerTrait; score: number }>;
  topPaths: CareerPathRecommendation[];
}

export const EXPERT_SPECIALIZATIONS: ExpertSpecialization[] = [
  'All',
  'Abroad Admissions',
  'Domestic / Kerala Admissions',
  'Scholarship Strategy',
  'Career Pivot'
];

const DEFAULT_DATE_SLOTS: ExpertDateSlot[] = [
  { dateLabel: 'Today, 28 Dec', times: ['4:30 PM', '5:15 PM', '6:00 PM', '7:00 PM'] },
  { dateLabel: 'Tomorrow, 29 Dec', times: ['11:00 AM', '3:00 PM', '5:30 PM', '7:30 PM'] },
  { dateLabel: 'Wed, 30 Dec', times: ['10:30 AM', '2:00 PM', '4:30 PM', '6:30 PM'] },
  { dateLabel: 'Thu, 31 Dec', times: ['11:30 AM', '4:00 PM', '6:00 PM'] },
  { dateLabel: 'Fri, 1 Jan', times: ['10:00 AM', '3:30 PM', '5:00 PM'] }
];

export const MOCK_EXPERT_COUNSELORS: ExpertCounselor[] = [
  {
    id: 'exp-priya',
    category: 'admissions',
    name: 'Dr. Priya Nair',
    title: 'Senior Admissions Counselor',
    affiliation: 'Ex-Admissions Panelist • US, UK & Europe',
    experienceYears: 12,
    credential: 'MA Psychology, UCLA',
    specialization: 'Abroad Admissions',
    specializationTags: [
      'Abroad Admissions',
      'Scholarship Strategy',
      'SOP Review',
      'Visa Guidance',
      'Ivy League'
    ],
    rating: '4.98',
    starRating: 4.9,
    reviews: 342,
    ratingPercent: 98,
    consultCount: 3420,
    languages: ['English', 'Malayalam', 'Hindi', 'Tamil'],
    mrp: 1699,
    price: 999,
    discountPercent: 40,
    nextAvailable: 'Next Available: Today, 4:30 PM',
    availableSlots: ['Today, 4:30 PM', 'Tomorrow, 3:00 PM', 'Wed, 4:30 PM'],
    dateSlots: DEFAULT_DATE_SLOTS,
    avatarBg: 'bg-violet-100 text-violet-800',
    bio: 'Specializes in Ivy League & European admissions, SOP positioning, and full-tuition scholarship strategy.'
  },
  {
    id: 'exp-1',
    category: 'admissions',
    name: 'Dr. Aris Thorne',
    title: 'Principal Global Admissions Strategist',
    affiliation: 'Ex-Admissions Reviewer • Germany & UK',
    experienceYears: 10,
    credential: 'PhD Education Policy, Oxford',
    specialization: 'Abroad Admissions',
    specializationTags: [
      'Germany Public Unis',
      'Russell Group UK',
      'DAAD & Chevening',
      'SOP Review'
    ],
    rating: '4.98',
    starRating: 4.9,
    reviews: 142,
    ratingPercent: 97,
    consultCount: 2150,
    languages: ['English', 'German'],
    mrp: 1499,
    price: 899,
    discountPercent: 40,
    nextAvailable: '⚡ Consult in 30 mins',
    availableSlots: ['Today, 5:15 PM', 'Tomorrow, 3:00 PM', 'Thu, 5:30 PM'],
    dateSlots: DEFAULT_DATE_SLOTS,
    avatarBg: 'bg-indigo-100 text-indigo-800',
    bio: 'Specializes in tuition-free European public universities, Russell Group UK applications, and SOP positioning.'
  },
  {
    id: 'exp-2',
    category: 'admissions',
    name: 'Ananya Menon, M.Ed.',
    title: 'Kerala & National Higher-Ed Advisor',
    affiliation: 'Former CUSAT & NIRF Placement Mentor',
    experienceYears: 9,
    credential: 'M.Ed. Counseling, University of Kerala',
    specialization: 'Domestic / Kerala Admissions',
    specializationTags: [
      'Kerala / KEAM',
      'CUSAT CAT',
      'NRI Quota Seats',
      'CUET & Central Unis'
    ],
    rating: '4.96',
    starRating: 4.9,
    reviews: 118,
    ratingPercent: 98,
    consultCount: 1890,
    languages: ['English', 'Malayalam', 'Hindi'],
    mrp: 999,
    price: 399,
    discountPercent: 60,
    nextAvailable: 'Next Available: Today, 6:00 PM',
    availableSlots: ['Today, 6:00 PM', 'Tomorrow, 11:00 AM', 'Fri, 4:00 PM'],
    dateSlots: DEFAULT_DATE_SLOTS,
    avatarBg: 'bg-emerald-100 text-emerald-800',
    bio: 'Guides students through KEAM, CUSAT CAT, NRI Quota seats, and Central University CUET admissions.'
  },
  {
    id: 'exp-3',
    category: 'admissions',
    name: 'Elena Rostova',
    title: 'Global Scholarship & Funding Specialist',
    affiliation: 'Fulbright & DAAD Alum',
    experienceYears: 8,
    credential: 'MSc Public Policy, LSE',
    specialization: 'Scholarship Strategy',
    specializationTags: [
      'Scholarship Strategy',
      'MEXT & DAAD',
      'Fulbright Grants',
      'Financial Aid Appeals'
    ],
    rating: '4.95',
    starRating: 4.8,
    reviews: 98,
    ratingPercent: 96,
    consultCount: 1460,
    languages: ['English', 'French'],
    mrp: 1299,
    price: 799,
    discountPercent: 38,
    nextAvailable: 'Next Available: Tomorrow, 3:00 PM',
    availableSlots: ['Tomorrow, 3:00 PM', 'Fri, 5:00 PM'],
    dateSlots: DEFAULT_DATE_SLOTS,
    avatarBg: 'bg-amber-100 text-amber-800',
    bio: 'Helps applicants stack merit grants, MEXT/DAAD stipends, and need-based waivers to cut tuition by 70–100%.'
  },
  {
    id: 'exp-4',
    category: 'career',
    name: 'Marcus Chen',
    title: 'Tech & Quant Career Pivot Coach',
    affiliation: 'Principal Systems & AI Advisor',
    experienceYears: 11,
    credential: 'MS Computer Science, Stanford',
    specialization: 'Career Pivot',
    specializationTags: [
      'Career Pivot',
      'AI & Data Science',
      'FinTech Roadmaps',
      'Portfolio Review'
    ],
    rating: '4.94',
    starRating: 4.9,
    reviews: 164,
    ratingPercent: 97,
    consultCount: 2340,
    languages: ['English', 'Mandarin'],
    mrp: 1699,
    price: 999,
    discountPercent: 40,
    nextAvailable: '⚡ Consult in 30 mins',
    availableSlots: ['Today, 4:30 PM', 'Thu, 6:00 PM', 'Sun, 11:30 AM'],
    dateSlots: DEFAULT_DATE_SLOTS,
    avatarBg: 'bg-sky-100 text-sky-800',
    bio: 'Builds transition roadmaps into AI, Data Science, FinTech, and Product Management roles & degrees.'
  },
  {
    id: 'exp-5',
    category: 'career',
    name: 'Dr. Kavita Rao',
    title: 'Career & Aptitude Strategist',
    affiliation: 'Certified Psychometric & Career Mentor',
    experienceYears: 14,
    credential: 'PhD Organizational Psychology, TISS',
    specialization: 'Career Pivot',
    specializationTags: [
      'Aptitude Mapping',
      'Stream Selection',
      'Placement Readiness',
      'Skill-Gap Audit'
    ],
    rating: '4.97',
    starRating: 4.9,
    reviews: 210,
    ratingPercent: 99,
    consultCount: 3180,
    languages: ['English', 'Hindi', 'Malayalam', 'Kannada'],
    mrp: 1299,
    price: 699,
    discountPercent: 46,
    nextAvailable: 'Next Available: Today, 5:15 PM',
    availableSlots: ['Today, 5:15 PM', 'Tomorrow, 11:00 AM', 'Wed, 4:30 PM'],
    dateSlots: DEFAULT_DATE_SLOTS,
    avatarBg: 'bg-purple-100 text-purple-800',
    bio: 'Translates cognitive aptitude profiles into clear 12-month skill, internship, and degree roadmaps.'
  },
  {
    id: 'exp-adm-5',
    category: 'admissions',
    name: 'Prof. Siddharth Nair',
    title: 'PhD & Research Admissions Advisor',
    affiliation: 'Research Mentor • US, Switzerland & Germany',
    experienceYears: 15,
    credential: 'PhD Computer Science, ETH Zurich',
    specialization: 'Abroad Admissions',
    specializationTags: [
      'PhD & Research',
      'SOP & LOR Review',
      'Funded Assistantships',
      'ETH & US Top 20'
    ],
    rating: '4.91',
    starRating: 4.8,
    reviews: 126,
    ratingPercent: 96,
    consultCount: 1620,
    languages: ['English', 'Malayalam', 'German'],
    mrp: 1999,
    price: 1199,
    discountPercent: 40,
    nextAvailable: 'Next Available: Tomorrow, 11:00 AM',
    availableSlots: ['Tomorrow, 11:00 AM', 'Thu, 4:00 PM', 'Fri, 5:00 PM'],
    dateSlots: DEFAULT_DATE_SLOTS,
    avatarBg: 'bg-indigo-100 text-indigo-800',
    bio: 'Guides MS/PhD applicants on faculty outreach, research proposals, and fully funded RA/TA fellowships.'
  },
  {
    id: 'exp-adm-6',
    category: 'admissions',
    name: 'Meera Krishnan',
    title: 'Canada & Australia Visa Strategist',
    affiliation: 'Certified Education & Visa Counselor',
    experienceYears: 7,
    credential: 'MBA International Business, York Univ.',
    specialization: 'Domestic / Kerala Admissions',
    specializationTags: [
      'Visa Guidance',
      'Canada SDS & PR',
      'Australia Co-op',
      'SOP Review'
    ],
    rating: '4.82',
    starRating: 4.7,
    reviews: 154,
    ratingPercent: 95,
    consultCount: 2040,
    languages: ['English', 'Malayalam', 'Tamil', 'Hindi'],
    mrp: 1299,
    price: 699,
    discountPercent: 46,
    nextAvailable: '⚡ Consult in 30 mins',
    availableSlots: ['Today, 4:30 PM', 'Tomorrow, 3:00 PM', 'Wed, 6:30 PM'],
    dateSlots: DEFAULT_DATE_SLOTS,
    avatarBg: 'bg-teal-100 text-teal-800',
    bio: 'Helps students navigate Canada SDS, Australian Group of Eight admissions, GIC/financial proofs, and visa SOPs.'
  },
  {
    id: 'exp-car-3',
    category: 'career',
    name: 'Vikramaditya Joshi',
    title: 'Product Management & Strategy Mentor',
    affiliation: 'Ex-Group PM • FinTech & SaaS',
    experienceYears: 9,
    credential: 'MBA, IIM Bangalore',
    specialization: 'Career Pivot',
    specializationTags: [
      'Product Management',
      'APM Prep',
      'B-School & Tech',
      'Case Interviews'
    ],
    rating: '4.88',
    starRating: 4.8,
    reviews: 175,
    ratingPercent: 97,
    consultCount: 2290,
    languages: ['English', 'Hindi', 'Marathi'],
    mrp: 1799,
    price: 999,
    discountPercent: 44,
    nextAvailable: 'Next Available: Today, 6:00 PM',
    availableSlots: ['Today, 6:00 PM', 'Tomorrow, 5:30 PM', 'Fri, 3:30 PM'],
    dateSlots: DEFAULT_DATE_SLOTS,
    avatarBg: 'bg-amber-100 text-amber-800',
    bio: 'Coaches engineers and graduates into Product Management, strategy roles, and top-tier MBA pathways.'
  },
  {
    id: 'exp-car-4',
    category: 'career',
    name: 'Neha Deshpande',
    title: 'Campus Placement & Interview Coach',
    affiliation: 'Tech Hiring Panelist • 400+ Offers Mentored',
    experienceYears: 8,
    credential: 'B.Tech CS, NIT Surathkal',
    specialization: 'Career Pivot',
    specializationTags: [
      'Campus Placement',
      'DSA & System Design',
      'Resume Audit',
      'Mock Interviews'
    ],
    rating: '4.85',
    starRating: 4.8,
    reviews: 289,
    ratingPercent: 98,
    consultCount: 3610,
    languages: ['English', 'Hindi', 'Kannada'],
    mrp: 999,
    price: 499,
    discountPercent: 50,
    nextAvailable: '⚡ Consult in 30 mins',
    availableSlots: ['Today, 5:15 PM', 'Tomorrow, 11:00 AM', 'Thu, 6:00 PM'],
    dateSlots: DEFAULT_DATE_SLOTS,
    avatarBg: 'bg-emerald-100 text-emerald-800',
    bio: 'Prepares final-year students and freshers for SDE placements, ATS resumes, and structured coding interviews.'
  },
  {
    id: 'exp-car-5',
    category: 'career',
    name: 'Aarav Kulkarni',
    title: 'UI/UX & Design Careers Strategist',
    affiliation: 'Design Lead • HCI & Product Design',
    experienceYears: 7,
    credential: 'M.Des, IIT Bombay',
    specialization: 'Career Pivot',
    specializationTags: [
      'UI/UX & Design',
      'Portfolio Critique',
      'HCI Abroad',
      'Design Systems'
    ],
    rating: '4.78',
    starRating: 4.7,
    reviews: 112,
    ratingPercent: 96,
    consultCount: 1410,
    languages: ['English', 'Hindi'],
    mrp: 1299,
    price: 749,
    discountPercent: 42,
    nextAvailable: 'Next Available: Tomorrow, 3:00 PM',
    availableSlots: ['Tomorrow, 3:00 PM', 'Wed, 4:30 PM', 'Fri, 5:00 PM'],
    dateSlots: DEFAULT_DATE_SLOTS,
    avatarBg: 'bg-rose-100 text-rose-800',
    bio: 'Reviews UX case studies and guides creatives into Product Design roles and global HCI Masters programs.'
  },
  {
    id: 'exp-car-6',
    category: 'career',
    name: 'Sonia Mathew',
    title: 'Healthcare, Biotech & Life Sciences Advisor',
    affiliation: 'Clinical Research & MPH Career Mentor',
    experienceYears: 10,
    credential: 'MPH, Johns Hopkins University',
    specialization: 'Career Pivot',
    specializationTags: [
      'Biotech & Healthcare',
      'MPH / MSc Tracks',
      'Clinical Research',
      'Career Pivot'
    ],
    rating: '4.86',
    starRating: 4.8,
    reviews: 134,
    ratingPercent: 97,
    consultCount: 1780,
    languages: ['English', 'Malayalam'],
    mrp: 1399,
    price: 799,
    discountPercent: 43,
    nextAvailable: 'Next Available: Today, 7:00 PM',
    availableSlots: ['Today, 7:00 PM', 'Tomorrow, 5:30 PM', 'Thu, 11:30 AM'],
    dateSlots: DEFAULT_DATE_SLOTS,
    avatarBg: 'bg-violet-100 text-violet-800',
    bio: 'Maps non-clinical and clinical careers in Public Health, Bioinformatics, Pharma Consulting, and Biotech.'
  }
];

export const CAREER_QUIZ_QUESTIONS: CareerQuizQuestion[] = [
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
    prompt: 'I feel energized when designing interfaces, writing stories, or creating visual concepts.',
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
    prompt: 'I enjoy leading teams, analyzing markets, and pitching new product or startup ideas.',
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
    prompt: 'I am drawn to biology, clinical research, or improving patient health and wellbeing.',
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
    prompt: 'I find fulfillment in mentoring peers, teaching, public policy, or community impact.',
    options: [
      { label: 'Not really', score: 25 },
      { label: 'Somewhat', score: 55 },
      { label: 'Quite a bit', score: 80 },
      { label: 'Strongly agree', score: 95 }
    ]
  }
];

export function buildMockAiAnalyticsReport(intake: AiIntakePayload): AiAnalyticsReport {
  const isAbroad = intake.scope === 'Abroad';
  const field = intake.interestField || 'Computer Science & AI';
  const loc = intake.preferredLocation || (isAbroad ? 'Germany / UK' : 'Kerala / Bengaluru');

  const clusters: AiClusterMatch[] = [
    {
      name: `${field} & Applied Systems`,
      matchScore: 92,
      summary: `Strong alignment with your ${intake.studyMode.toLowerCase()} preference and ${intake.budgetRange} budget.`
    },
    {
      name: 'Data Analytics & Quantitative Strategy',
      matchScore: 84,
      summary: 'High global employability with strong scholarship and assistantship availability.'
    },
    {
      name: 'Product & Technology Management',
      matchScore: 76,
      summary: 'Balanced technical + leadership pathway ideal for cross-functional roles.'
    }
  ];

  const courses: AiRecommendedCourse[] = isAbroad
    ? [
        {
          id: 'ai-rec-1',
          title: `M.Sc. / B.Sc. in ${field}`,
          university: 'Technical University of Munich (TUM)',
          location: 'Munich, Germany',
          tuition: 'EUR 0 / semester (Public)',
          whyFitsTags: ['Matches Budget', loc, 'High Job Demand'],
          admissionsQuery: `${field} Germany`
        },
        {
          id: 'ai-rec-2',
          title: `B.Eng. / M.Sc. ${field} (English Track)`,
          university: 'University of Tokyo (PEAK / IME)',
          location: 'Tokyo, Japan',
          tuition: 'JPY 535,800 / year',
          whyFitsTags: ['MEXT Eligible', 'Research Excellence'],
          admissionsQuery: `${field} Japan`
        },
        {
          id: 'ai-rec-3',
          title: `Honours Degree in ${field}`,
          university: 'University of Toronto',
          location: 'Toronto, Canada',
          tuition: 'CAD 42,000 / year',
          whyFitsTags: ['3-Year PGWP Visa', 'Co-op Option'],
          admissionsQuery: `${field} Canada`
        },
        {
          id: 'ai-rec-4',
          title: `M.Sc. Advanced ${field}`,
          university: 'Trinity College Dublin',
          location: 'Dublin, Ireland',
          tuition: 'EUR 21,500 / year',
          whyFitsTags: ['2-Year Stay Back', 'EU Tech Hub'],
          admissionsQuery: `${field} Ireland`
        }
      ]
    : [
        {
          id: 'ai-rec-in-1',
          title: `B.Tech / M.Tech in ${field}`,
          university: 'Cochin University of Science & Technology (CUSAT)',
          location: 'Kochi, Kerala',
          tuition: 'INR 65,000 / year',
          whyFitsTags: ['Matches Budget', 'NRI Quota Option', 'Strong Placements'],
          admissionsQuery: 'India'
        },
        {
          id: 'ai-rec-in-2',
          title: `B.S. / M.S. in ${field} & Data Science`,
          university: 'IIT Madras (Hybrid / Campus)',
          location: 'Chennai, India',
          tuition: 'INR 1,00,000 / year',
          whyFitsTags: [intake.studyMode, 'Top NIRF Rank'],
          admissionsQuery: 'India'
        },
        {
          id: 'ai-rec-in-3',
          title: `Integrated Master of ${field}`,
          university: 'Kerala Agricultural & Tech Consortium',
          location: 'Thrissur, Kerala',
          tuition: 'INR 48,000 / year',
          whyFitsTags: ['State Scholarship Eligible', 'Low Tuition'],
          admissionsQuery: 'India'
        }
      ];

  return {
    generatedAt: new Date().toISOString(),
    intake,
    clusters,
    roiComparison: {
      roiScore: isAbroad ? 86 : 91,
      tuitionIndex: isAbroad ? 58 : 28,
      jobDemandIndex: 90,
      paybackYears: isAbroad ? '1.8 – 2.5 Years' : '1.0 – 1.5 Years',
      highlight: isAbroad
        ? 'Targeting public European/Japanese programs keeps tuition low while unlocking international starting salaries.'
        : 'High domestic ROI with low tuition outlay and strong campus recruitment demand.'
    },
    recommendedCourses: courses
  };
}

export function buildMockPostSessionReport(
  counselor: ExpertCounselor,
  bookedSlot: string
): PostSessionAnalyticsReport {
  return {
    counselorName: counselor.name,
    counselorTitle: counselor.title,
    bookedSlot,
    readinessScore: 74,
    readinessLabel: 'Good — Ready for Targeted Shortlisting',
    gaps: [
      {
        pillar: 'Academics',
        score: 84,
        status: 'Strong',
        note: 'Transcripts and GPA meet cut-offs for top public & tier-1 universities.'
      },
      {
        pillar: 'Exams',
        score: 65,
        status: 'Needs Focus',
        note: 'Schedule IELTS (target 7.0+) or GRE/GATE within the next 6 weeks.'
      },
      {
        pillar: 'Budget',
        score: 78,
        status: 'Strong',
        note: 'Combine tuition-waiver programs with merit scholarships to cut net cost.'
      },
      {
        pillar: 'SOP / Docs',
        score: 68,
        status: 'Action Required',
        note: 'Finalize 2 academic LORs and tailor your Statement of Purpose per intake.'
      }
    ],
    actionPlan: [
      {
        id: 'ap-1',
        timeframe: 'Week 1–2',
        task: 'Shortlist 5 target programs in Admissions & lock upcoming intake deadlines.',
        priority: 'High',
        completed: false
      },
      {
        id: 'ap-2',
        timeframe: 'Week 3–4',
        task: 'Draft tailored SOP v1 and request 2 faculty/employer Recommendation Letters.',
        priority: 'High',
        completed: false
      },
      {
        id: 'ap-3',
        timeframe: 'Week 5–6',
        task: 'Complete IELTS / entrance mock tests inside LMS & Coaching.',
        priority: 'Medium',
        completed: false
      },
      {
        id: 'ap-4',
        timeframe: 'Week 7–8',
        task: 'Submit scholarship applications alongside university portals.',
        priority: 'High',
        completed: false
      }
    ]
  };
}

export function buildMockCareerReport(
  answers: Record<string, number>
): CareerAnalyticsReport {
  const traits: Array<{ trait: CareerTrait; score: number }> = CAREER_QUIZ_QUESTIONS.map((q) => ({
    trait: q.trait,
    score: answers[q.id] ?? 60
  })).sort((a, b) => b.score - a.score);

  const topTrait = traits[0]?.trait ?? 'Analytical';
  const secondTrait = traits[1]?.trait ?? 'Technical';

  const pathCatalog: Record<CareerTrait, CareerPathRecommendation[]> = {
    Analytical: [
      {
        title: 'AI & Data Science Engineer',
        fitScore: 93,
        skillGapScore: 22,
        salaryDomestic: 'INR 9–18 LPA',
        salaryAbroad: 'EUR 58k–82k / yr',
        degreePathway: 'B.Tech / M.Sc. Computer Science & AI',
        admissionsQuery: 'Computer Science',
        summary: 'Ideal blend of quantitative problem-solving and high-growth software demand.'
      },
      {
        title: 'Quantitative & FinTech Analyst',
        fitScore: 87,
        skillGapScore: 28,
        salaryDomestic: 'INR 10–20 LPA',
        salaryAbroad: 'USD 85k–120k / yr',
        degreePathway: 'M.Sc. Quantitative Finance / Data Analytics',
        admissionsQuery: 'Germany',
        summary: 'Applies statistical modeling to capital markets, risk, and financial products.'
      }
    ],
    Technical: [
      {
        title: 'Cloud & Full-Stack Systems Architect',
        fitScore: 91,
        skillGapScore: 24,
        salaryDomestic: 'INR 8–16 LPA',
        salaryAbroad: 'EUR 55k–78k / yr',
        degreePathway: 'B.Tech / M.Eng. Software Engineering',
        admissionsQuery: 'Germany',
        summary: 'Hands-on systems engineering with strong global visa sponsorship demand.'
      }
    ],
    Creative: [
      {
        title: 'UX / Product Design Lead',
        fitScore: 89,
        skillGapScore: 26,
        salaryDomestic: 'INR 7–14 LPA',
        salaryAbroad: 'GBP 42k–65k / yr',
        degreePathway: 'M.Des / M.Sc. Human-Computer Interaction',
        admissionsQuery: 'UK',
        summary: 'Combines visual storytelling, user research, and digital product craft.'
      }
    ],
    Business: [
      {
        title: 'Product Manager & Strategy Consultant',
        fitScore: 90,
        skillGapScore: 25,
        salaryDomestic: 'INR 12–22 LPA',
        salaryAbroad: 'USD 95k–130k / yr',
        degreePathway: 'MBA / Master in Management (MiM)',
        admissionsQuery: 'MBA',
        summary: 'Steers product vision, unit economics, and go-to-market execution.'
      }
    ],
    Healthcare: [
      {
        title: 'Biotech & Clinical Informatics Specialist',
        fitScore: 88,
        skillGapScore: 30,
        salaryDomestic: 'INR 6–12 LPA',
        salaryAbroad: 'USD 75k–105k / yr',
        degreePathway: 'M.Sc. Bioinformatics / Public Health',
        admissionsQuery: 'Canada',
        summary: 'Connects life sciences with data-driven healthcare innovation.'
      }
    ],
    Social: [
      {
        title: 'Public Policy & EdTech Impact Strategist',
        fitScore: 86,
        skillGapScore: 27,
        salaryDomestic: 'INR 6–11 LPA',
        salaryAbroad: 'EUR 48k–68k / yr',
        degreePathway: 'Master of Public Policy / Education Leadership',
        admissionsQuery: 'UK',
        summary: 'Drives measurable social impact across education, governance, and NGOs.'
      }
    ]
  };

  const candidates = [
    ...(pathCatalog[topTrait] ?? []),
    ...(pathCatalog[secondTrait] ?? []),
    ...pathCatalog.Analytical,
    ...pathCatalog.Business
  ];

  const seen = new Set<string>();
  const topPaths: CareerPathRecommendation[] = [];
  for (const p of candidates) {
    if (!seen.has(p.title)) {
      seen.add(p.title);
      topPaths.push(p);
    }
    if (topPaths.length === 3) break;
  }

  return { traits, topPaths };
}
