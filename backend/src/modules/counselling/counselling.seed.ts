import { ExpertCounselorModel, PromoCodeModel } from './counselling.model';

const DEFAULT_SLOTS = ['4:30 PM', '5:15 PM', '6:00 PM', '7:00 PM'];

export const SEED_EXPERT_COUNSELORS = [
  {
    expertId: 'exp-priya',
    category: 'admissions' as const,
    name: 'Dr. Priya Nair',
    title: 'Senior Admissions Counselor',
    credential: 'MA Psychology, UCLA',
    affiliation: 'Ex-Admissions Panelist • US, UK & Europe',
    specializations: [
      'Abroad Admissions',
      'Scholarship Strategy',
      'SOP Review',
      'Visa Guidance',
      'Ivy League'
    ],
    languages: ['English', 'Malayalam', 'Hindi', 'Tamil'],
    rating: 4.9,
    ratingPercent: 98,
    reviewCount: 342,
    consultCount: 3420,
    mrpInr: 1699,
    feeInr: 999,
    discountPercent: 40,
    experienceYears: 12,
    nextAvailable: 'Next Available: Today, 4:30 PM',
    bio: 'Specializes in Ivy League & European admissions, SOP positioning, and full-tuition scholarship strategy.',
    avatarBg: 'bg-violet-100 text-violet-800',
    availableSlots: DEFAULT_SLOTS,
    isActive: true
  },
  {
    expertId: 'exp-1',
    category: 'admissions' as const,
    name: 'Dr. Aris Thorne',
    title: 'Principal Global Admissions Strategist',
    credential: 'PhD Education Policy, Oxford',
    affiliation: 'Ex-Admissions Reviewer • Germany & UK',
    specializations: [
      'Abroad Admissions',
      'Germany Public Unis',
      'Russell Group UK',
      'DAAD & Chevening',
      'SOP Review'
    ],
    languages: ['English', 'German'],
    rating: 4.9,
    ratingPercent: 97,
    reviewCount: 142,
    consultCount: 2150,
    mrpInr: 1499,
    feeInr: 899,
    discountPercent: 40,
    experienceYears: 10,
    nextAvailable: '⚡ Consult in 30 mins',
    bio: 'Specializes in tuition-free European public universities, Russell Group UK applications, and SOP positioning.',
    avatarBg: 'bg-indigo-100 text-indigo-800',
    availableSlots: DEFAULT_SLOTS,
    isActive: true
  },
  {
    expertId: 'exp-2',
    category: 'admissions' as const,
    name: 'Ananya Menon, M.Ed.',
    title: 'Kerala & National Higher-Ed Advisor',
    credential: 'M.Ed. Counseling, University of Kerala',
    affiliation: 'Former CUSAT & NIRF Placement Mentor',
    specializations: [
      'Domestic / Kerala Admissions',
      'Kerala / KEAM',
      'CUSAT CAT',
      'NRI Quota Seats',
      'CUET & Central Unis'
    ],
    languages: ['English', 'Malayalam', 'Hindi'],
    rating: 4.9,
    ratingPercent: 98,
    reviewCount: 118,
    consultCount: 1890,
    mrpInr: 999,
    feeInr: 399,
    discountPercent: 60,
    experienceYears: 9,
    nextAvailable: 'Next Available: Today, 6:00 PM',
    bio: 'Guides students through KEAM, CUSAT CAT, NRI Quota seats, and Central University CUET admissions.',
    avatarBg: 'bg-emerald-100 text-emerald-800',
    availableSlots: DEFAULT_SLOTS,
    isActive: true
  },
  {
    expertId: 'exp-3',
    category: 'admissions' as const,
    name: 'Elena Rostova',
    title: 'Global Scholarship & Funding Specialist',
    credential: 'MSc Public Policy, LSE',
    affiliation: 'Fulbright & DAAD Alum',
    specializations: [
      'Scholarship Strategy',
      'MEXT & DAAD',
      'Fulbright Grants',
      'Financial Aid Appeals'
    ],
    languages: ['English', 'French'],
    rating: 4.8,
    ratingPercent: 96,
    reviewCount: 98,
    consultCount: 1460,
    mrpInr: 1299,
    feeInr: 799,
    discountPercent: 38,
    experienceYears: 8,
    nextAvailable: 'Next Available: Tomorrow, 3:00 PM',
    bio: 'Helps applicants stack merit grants, MEXT/DAAD stipends, and need-based waivers to cut tuition by 70–100%.',
    avatarBg: 'bg-amber-100 text-amber-800',
    availableSlots: DEFAULT_SLOTS,
    isActive: true
  },
  {
    expertId: 'exp-adm-5',
    category: 'admissions' as const,
    name: 'Prof. Siddharth Nair',
    title: 'PhD & Research Admissions Advisor',
    credential: 'PhD Computer Science, ETH Zurich',
    affiliation: 'Research Mentor • US, Switzerland & Germany',
    specializations: [
      'Abroad Admissions',
      'PhD & Research',
      'SOP & LOR Review',
      'Funded Assistantships',
      'ETH & US Top 20'
    ],
    languages: ['English', 'Malayalam', 'German'],
    rating: 4.8,
    ratingPercent: 96,
    reviewCount: 126,
    consultCount: 1620,
    mrpInr: 1999,
    feeInr: 1199,
    discountPercent: 40,
    experienceYears: 15,
    nextAvailable: 'Next Available: Tomorrow, 11:00 AM',
    bio: 'Guides MS/PhD applicants on faculty outreach, research proposals, and fully funded RA/TA fellowships.',
    avatarBg: 'bg-indigo-100 text-indigo-800',
    availableSlots: DEFAULT_SLOTS,
    isActive: true
  },
  {
    expertId: 'exp-adm-6',
    category: 'admissions' as const,
    name: 'Meera Krishnan',
    title: 'Canada & Australia Visa Strategist',
    credential: 'MBA International Business, York Univ.',
    affiliation: 'Certified Education & Visa Counselor',
    specializations: [
      'Domestic / Kerala Admissions',
      'Visa Guidance',
      'Canada SDS & PR',
      'Australia Co-op',
      'SOP Review'
    ],
    languages: ['English', 'Malayalam', 'Tamil', 'Hindi'],
    rating: 4.7,
    ratingPercent: 95,
    reviewCount: 154,
    consultCount: 2040,
    mrpInr: 1299,
    feeInr: 699,
    discountPercent: 46,
    experienceYears: 7,
    nextAvailable: '⚡ Consult in 30 mins',
    bio: 'Helps students navigate Canada SDS, Australian Group of Eight admissions, GIC/financial proofs, and visa SOPs.',
    avatarBg: 'bg-teal-100 text-teal-800',
    availableSlots: DEFAULT_SLOTS,
    isActive: true
  },
  {
    expertId: 'exp-4',
    category: 'career' as const,
    name: 'Marcus Chen',
    title: 'Tech & Quant Career Pivot Coach',
    credential: 'MS Computer Science, Stanford',
    affiliation: 'Principal Systems & AI Advisor',
    specializations: [
      'Career Pivot',
      'AI & Data Science',
      'FinTech Roadmaps',
      'Portfolio Review'
    ],
    languages: ['English', 'Mandarin'],
    rating: 4.9,
    ratingPercent: 97,
    reviewCount: 164,
    consultCount: 2340,
    mrpInr: 1699,
    feeInr: 999,
    discountPercent: 40,
    experienceYears: 11,
    nextAvailable: '⚡ Consult in 30 mins',
    bio: 'Builds transition roadmaps into AI, Data Science, FinTech, and Product Management roles & degrees.',
    avatarBg: 'bg-sky-100 text-sky-800',
    availableSlots: DEFAULT_SLOTS,
    isActive: true
  },
  {
    expertId: 'exp-5',
    category: 'career' as const,
    name: 'Dr. Kavita Rao',
    title: 'Career & Aptitude Strategist',
    credential: 'PhD Organizational Psychology, TISS',
    affiliation: 'Certified Psychometric & Career Mentor',
    specializations: [
      'Aptitude Mapping',
      'Stream Selection',
      'Placement Readiness',
      'Skill-Gap Audit'
    ],
    languages: ['English', 'Hindi', 'Malayalam', 'Kannada'],
    rating: 4.9,
    ratingPercent: 99,
    reviewCount: 210,
    consultCount: 3180,
    mrpInr: 1299,
    feeInr: 699,
    discountPercent: 46,
    experienceYears: 14,
    nextAvailable: 'Next Available: Today, 5:15 PM',
    bio: 'Translates cognitive aptitude profiles into clear 12-month skill, internship, and degree roadmaps.',
    avatarBg: 'bg-purple-100 text-purple-800',
    availableSlots: DEFAULT_SLOTS,
    isActive: true
  },
  {
    expertId: 'exp-car-3',
    category: 'career' as const,
    name: 'Vikramaditya Joshi',
    title: 'Product Management & Strategy Mentor',
    credential: 'MBA, IIM Bangalore',
    affiliation: 'Ex-Group PM • FinTech & SaaS',
    specializations: [
      'Product Management',
      'APM Prep',
      'B-School & Tech',
      'Case Interviews'
    ],
    languages: ['English', 'Hindi', 'Marathi'],
    rating: 4.8,
    ratingPercent: 97,
    reviewCount: 175,
    consultCount: 2290,
    mrpInr: 1799,
    feeInr: 999,
    discountPercent: 44,
    experienceYears: 9,
    nextAvailable: 'Next Available: Today, 6:00 PM',
    bio: 'Coaches engineers and graduates into Product Management, strategy roles, and top-tier MBA pathways.',
    avatarBg: 'bg-amber-100 text-amber-800',
    availableSlots: DEFAULT_SLOTS,
    isActive: true
  },
  {
    expertId: 'exp-car-4',
    category: 'career' as const,
    name: 'Neha Deshpande',
    title: 'Campus Placement & Interview Coach',
    credential: 'B.Tech CS, NIT Surathkal',
    affiliation: 'Tech Hiring Panelist • 400+ Offers Mentored',
    specializations: [
      'Campus Placement',
      'DSA & System Design',
      'Resume Audit',
      'Mock Interviews'
    ],
    languages: ['English', 'Hindi', 'Kannada'],
    rating: 4.8,
    ratingPercent: 98,
    reviewCount: 289,
    consultCount: 3610,
    mrpInr: 999,
    feeInr: 499,
    discountPercent: 50,
    experienceYears: 8,
    nextAvailable: '⚡ Consult in 30 mins',
    bio: 'Prepares final-year students and freshers for SDE placements, ATS resumes, and structured coding interviews.',
    avatarBg: 'bg-emerald-100 text-emerald-800',
    availableSlots: DEFAULT_SLOTS,
    isActive: true
  },
  {
    expertId: 'exp-car-5',
    category: 'career' as const,
    name: 'Aarav Kulkarni',
    title: 'UI/UX & Design Careers Strategist',
    credential: 'M.Des, IIT Bombay',
    affiliation: 'Design Lead • HCI & Product Design',
    specializations: [
      'UI/UX & Design',
      'Portfolio Critique',
      'HCI Abroad',
      'Design Systems'
    ],
    languages: ['English', 'Hindi'],
    rating: 4.7,
    ratingPercent: 96,
    reviewCount: 112,
    consultCount: 1410,
    mrpInr: 1299,
    feeInr: 749,
    discountPercent: 42,
    experienceYears: 7,
    nextAvailable: 'Next Available: Tomorrow, 3:00 PM',
    bio: 'Reviews UX case studies and guides creatives into Product Design roles and global HCI Masters programs.',
    avatarBg: 'bg-rose-100 text-rose-800',
    availableSlots: DEFAULT_SLOTS,
    isActive: true
  },
  {
    expertId: 'exp-car-6',
    category: 'career' as const,
    name: 'Sonia Mathew',
    title: 'Healthcare, Biotech & Life Sciences Advisor',
    credential: 'MPH, Johns Hopkins University',
    affiliation: 'Clinical Research & MPH Career Mentor',
    specializations: [
      'Biotech & Healthcare',
      'MPH / MSc Tracks',
      'Clinical Research',
      'Career Pivot'
    ],
    languages: ['English', 'Malayalam'],
    rating: 4.8,
    ratingPercent: 97,
    reviewCount: 134,
    consultCount: 1780,
    mrpInr: 1399,
    feeInr: 799,
    discountPercent: 43,
    experienceYears: 10,
    nextAvailable: 'Next Available: Today, 7:00 PM',
    bio: 'Maps non-clinical and clinical careers in Public Health, Bioinformatics, Pharma Consulting, and Biotech.',
    avatarBg: 'bg-violet-100 text-violet-800',
    availableSlots: DEFAULT_SLOTS,
    isActive: true
  }
];

export const SEED_PROMO_CODES = [
  {
    code: 'FIRST100',
    type: 'FLAT' as const,
    value: 100,
    label: 'FIRST100 (₹100 Off)',
    isActive: true
  },
  {
    code: 'GENIUS20',
    type: 'PERCENT' as const,
    value: 20,
    label: 'GENIUS20 (20% Off)',
    isActive: true
  }
];

let seedPromise: Promise<void> | null = null;

export async function ensureCounsellingSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = (async () => {
      const [expertCount, promoCount] = await Promise.all([
        ExpertCounselorModel.countDocuments({}),
        PromoCodeModel.countDocuments({})
      ]);

      if (expertCount === 0) {
        for (const expert of SEED_EXPERT_COUNSELORS) {
          await ExpertCounselorModel.findOneAndUpdate(
            { expertId: expert.expertId },
            { $setOnInsert: expert },
            { upsert: true }
          );
        }
      }

      if (promoCount === 0) {
        for (const promo of SEED_PROMO_CODES) {
          await PromoCodeModel.findOneAndUpdate(
            { code: promo.code },
            { $setOnInsert: promo },
            { upsert: true }
          );
        }
      }
    })().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}
