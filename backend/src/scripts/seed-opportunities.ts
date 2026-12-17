import 'dotenv/config';
import { connectDatabase, disconnectDatabase } from '../config/database';
import {
  Opportunity,
  UniversityProgram,
  RawOpportunityStaging
} from '../modules/knowledge-graph';
import { SourceRegistry } from '../modules/governance';
import { seedLmsCourses } from './seed-lms';

const SEED_SOURCES = [
  {
    sourceId: 'SRC-IN-NSP',
    name: 'National Scholarship Portal India',
    baseUrl: 'https://scholarships.gov.in',
    country: 'India',
    category: 'SCHOLARSHIP' as const,
    trustLevel: 'OFFICIAL_GOV' as const,
    enabled: true
  },
  {
    sourceId: 'SRC-IN-KL-DCE',
    name: 'Kerala Higher Education / DCE Scholarships',
    baseUrl: 'https://dcescholarship.kerala.gov.in',
    country: 'India',
    category: 'SCHOLARSHIP' as const,
    trustLevel: 'OFFICIAL_GOV' as const,
    enabled: true
  },
  {
    sourceId: 'SRC-JP-MEXT',
    name: 'MEXT Study in Japan',
    baseUrl: 'https://www.studyinjapan.go.jp',
    country: 'Japan',
    category: 'BOTH' as const,
    trustLevel: 'OFFICIAL_GOV' as const,
    enabled: true
  },
  {
    sourceId: 'SRC-DE-DAAD',
    name: 'DAAD Germany Scholarship Database',
    baseUrl: 'https://www.daad.de',
    country: 'Germany',
    category: 'BOTH' as const,
    trustLevel: 'OFFICIAL_GOV' as const,
    enabled: true
  },
  {
    sourceId: 'SRC-PL-NAWA',
    name: 'NAWA Poland Academic Exchange',
    baseUrl: 'https://nawa.gov.pl',
    country: 'Poland',
    category: 'BOTH' as const,
    trustLevel: 'OFFICIAL_GOV' as const,
    enabled: true
  },
  {
    sourceId: 'SRC-CA-EDUCANADA',
    name: 'EduCanada International Scholarships',
    baseUrl: 'https://www.educanada.ca',
    country: 'Canada',
    category: 'BOTH' as const,
    trustLevel: 'OFFICIAL_GOV' as const,
    enabled: true
  }
];

const SEED_OPPORTUNITIES = [
  {
    schemaVersion: 1,
    code: 'IN-KL-CM-KIDS-LSS-USS',
    source: 'Pareeksha Bhavan, Kerala',
    verifiedBy: 'seed-verifier',
    status: 'ACTIVE' as const,
    level: 'SCHOOL' as const,
    type: 'SCHOLARSHIP' as const,
    title: 'CM Kids Scholarship (LSS / USS — Pareeksha Bhavan)',
    provider: 'Government of Kerala / Pareeksha Bhavan',
    country: 'India',
    state: 'Kerala',
    deadline: '2026-12-31',
    applicationUrl: 'https://bpekerala.in',
    benefits: {
      summary: 'Annual merit cash award for Class 4 (LSS) and Class 7 (USS) toppers in Kerala schools.',
      amountText: 'INR 1,000 - 1,500 / year',
      currency: 'INR',
      coversTuition: false
    },
    eligibilityCriteria: [
      { field: 'state', operator: 'eq' as const, value: 'Kerala', isMandatory: true, label: 'Kerala School Student' },
      { field: 'age', operator: 'lte' as const, value: 13, isMandatory: true, label: 'Class 4 / Class 7 Student (Age <= 13)' }
    ],
    examRequirements: [
      { examName: 'LSS / USS Examination', minScore: '60%', isMandatory: true }
    ],
    documentRequirements: [
      { documentName: 'School Bonafide Certificate', isMandatory: true },
      { documentName: 'Bank Passbook Copy', isMandatory: true }
    ],
    applicationSteps: [
      { stepNumber: 1, title: 'School Registration', description: 'Register via Headmaster on Pareeksha Bhavan portal.' },
      { stepNumber: 2, title: 'Appear for LSS/USS Exam', description: 'Qualify in state-level objective & descriptive paper.' }
    ],
    tags: ['kerala', 'school', 'merit', 'lss', 'uss']
  },
  {
    schemaVersion: 1,
    code: 'IN-KL-VIDYASAMUNNATHI-MERIT',
    source: 'Kerala State Welfare Corporation for Forward Communities',
    verifiedBy: 'seed-verifier',
    status: 'ACTIVE' as const,
    level: 'UG' as const,
    type: 'SCHOLARSHIP' as const,
    title: 'Vidyasamunnathi Merit Scholarship (Kerala)',
    provider: 'KSWCFC, Government of Kerala',
    country: 'India',
    state: 'Kerala',
    deadline: '2026-11-30',
    applicationUrl: 'https://www.kswcfc.org',
    benefits: {
      summary: 'Financial assistance for meritorious students from economically weaker forward community families in Kerala.',
      amountText: 'INR 6,000 - 15,000 / year',
      currency: 'INR',
      coversTuition: false
    },
    eligibilityCriteria: [
      { field: 'state', operator: 'eq' as const, value: 'Kerala', isMandatory: true, label: 'Kerala Domicile' },
      { field: 'familyIncome', operator: 'lte' as const, value: 400000, isMandatory: true, label: 'Annual Family Income <= INR 4,00,000' },
      { field: 'academicPercentage', operator: 'gte' as const, value: 75, isMandatory: false, label: '75%+ in Qualifying Exam' }
    ],
    examRequirements: [],
    documentRequirements: [
      { documentName: 'Income Certificate', isMandatory: true },
      { documentName: 'Nativity Certificate', isMandatory: true },
      { documentName: 'Class 12 Marksheet', isMandatory: true }
    ],
    applicationSteps: [
      { stepNumber: 1, title: 'Create KSWCFC Profile', description: 'Register online at kswcfc.org.' },
      { stepNumber: 2, title: 'Upload Income & Nativity Certificates', description: 'Submit attested revenue certificates.' }
    ],
    tags: ['kerala', 'ug', 'merit', 'income-based']
  },
  {
    schemaVersion: 1,
    code: 'IN-KL-DCE-POST-MATRIC',
    source: 'Directorate of Collegiate Education, Kerala',
    verifiedBy: 'seed-verifier',
    status: 'ACTIVE' as const,
    level: 'UG' as const,
    type: 'SCHOLARSHIP' as const,
    title: 'DCE Kerala Post-Matric Scholarship',
    provider: 'Department of Collegiate Education, Kerala',
    country: 'India',
    state: 'Kerala',
    deadline: '2026-12-15',
    applicationUrl: 'https://dcescholarship.kerala.gov.in',
    benefits: {
      summary: 'State merit & post-matric support for undergraduate students in Kerala colleges.',
      amountText: 'INR 5,000 - 10,000 / year',
      currency: 'INR',
      coversTuition: false
    },
    eligibilityCriteria: [
      { field: 'state', operator: 'eq' as const, value: 'Kerala', isMandatory: true, label: 'Kerala Domicile' },
      { field: 'familyIncome', operator: 'lte' as const, value: 400000, isMandatory: true, label: 'Annual Family Income <= INR 4,00,000' },
      { field: 'academicPercentage', operator: 'gte' as const, value: 50, isMandatory: false, label: 'Minimum 50% Marks' }
    ],
    examRequirements: [],
    documentRequirements: [
      { documentName: 'Class 12 Marksheet', isMandatory: true },
      { documentName: 'Aadhaar Card', isMandatory: true },
      { documentName: 'Income Certificate', isMandatory: true }
    ],
    applicationSteps: [
      { stepNumber: 1, title: 'Apply on DCE Portal', description: 'Submit application via institutional verification.' }
    ],
    tags: ['kerala', 'dce', 'post-matric', 'ug']
  },
  {
    schemaVersion: 1,
    code: 'IN-NSP-CENTRAL-SECTOR',
    source: 'National Scholarship Portal (Ministry of Education, India)',
    verifiedBy: 'seed-verifier',
    status: 'ACTIVE' as const,
    level: 'UG' as const,
    type: 'SCHOLARSHIP' as const,
    title: 'NSP Central Sector Scheme of Scholarship for College and University Students',
    provider: 'Ministry of Education, Government of India',
    country: 'India',
    deadline: '2026-10-31',
    applicationUrl: 'https://scholarships.gov.in',
    benefits: {
      summary: 'Central merit scholarship for top 20th percentile Class 12 graduates pursuing regular UG/PG degrees.',
      amountText: 'INR 12,000 - 20,000 / year',
      currency: 'INR',
      coversTuition: false
    },
    eligibilityCriteria: [
      { field: 'nationality', operator: 'eq' as const, value: 'India', isMandatory: true, label: 'Indian Citizen' },
      { field: 'familyIncome', operator: 'lt' as const, value: 450000, isMandatory: true, label: 'Gross Parental Income < INR 4,50,000' },
      { field: 'academicPercentage', operator: 'gte' as const, value: 80, isMandatory: true, label: '80%+ in Class 12 Board Exam' }
    ],
    examRequirements: [],
    documentRequirements: [
      { documentName: 'Income Certificate', isMandatory: true, notes: 'Issued by competent Revenue Authority' },
      { documentName: 'Class 12 Marksheet', isMandatory: true },
      { documentName: 'Aadhaar Card', isMandatory: true }
    ],
    applicationSteps: [
      { stepNumber: 1, title: 'OTR Registration on NSP', description: 'Generate One-Time Registration ID on scholarships.gov.in.' },
      { stepNumber: 2, title: 'Institute Verification', description: 'Submit hardcopy documents to college nodal officer.' }
    ],
    tags: ['india', 'nsp', 'central-sector', 'ug', 'merit']
  },
  {
    schemaVersion: 1,
    code: 'IN-AICTE-PRAGATI-SAKSHAM',
    source: 'AICTE Official Portal',
    verifiedBy: 'seed-verifier',
    status: 'ACTIVE' as const,
    level: 'UG' as const,
    type: 'SCHOLARSHIP' as const,
    title: 'AICTE Pragati / Saksham Technical Scholarship',
    provider: 'All India Council for Technical Education (AICTE)',
    country: 'India',
    deadline: '2026-12-31',
    applicationUrl: 'https://scholarships.gov.in',
    benefits: {
      summary: 'Annual grant for students admitted to AICTE-approved technical/engineering degree & diploma courses.',
      amountText: 'INR 50,000 / year',
      currency: 'INR',
      coversTuition: true
    },
    eligibilityCriteria: [
      { field: 'nationality', operator: 'eq' as const, value: 'India', isMandatory: true, label: 'Indian Citizen' },
      { field: 'familyIncome', operator: 'lte' as const, value: 800000, isMandatory: true, label: 'Annual Family Income <= INR 8,00,000' },
      { field: 'stream', operator: 'eq' as const, value: 'Science', isMandatory: false, label: 'Technical / Engineering / Science Stream' }
    ],
    examRequirements: [],
    documentRequirements: [
      { documentName: 'Income Certificate', isMandatory: true },
      { documentName: 'Class 12 Marksheet', isMandatory: true },
      { documentName: 'Aadhaar Card', isMandatory: true }
    ],
    applicationSteps: [
      { stepNumber: 1, title: 'Apply via NSP AICTE Window', description: 'Upload technical college admission proof.' }
    ],
    tags: ['india', 'aicte', 'engineering', 'stem', 'ug']
  },
  {
    schemaVersion: 1,
    code: 'IN-DST-INSPIRE-SHE',
    source: 'Department of Science & Technology (DST), India',
    verifiedBy: 'seed-verifier',
    status: 'ACTIVE' as const,
    level: 'UG' as const,
    type: 'SCHOLARSHIP' as const,
    title: 'INSPIRE Scholarship for Higher Education (SHE)',
    provider: 'Department of Science & Technology, Government of India',
    country: 'India',
    deadline: '2026-11-30',
    applicationUrl: 'https://online-inspire.gov.in',
    benefits: {
      summary: 'Merit scholarship & summer research mentorship for top 1% Class 12 Science students pursuing Basic/Natural Sciences.',
      amountText: 'INR 80,000 / year',
      currency: 'INR',
      coversTuition: false
    },
    eligibilityCriteria: [
      { field: 'nationality', operator: 'eq' as const, value: 'India', isMandatory: true, label: 'Indian Citizen' },
      { field: 'stream', operator: 'eq' as const, value: 'Science', isMandatory: true, label: 'Science Stream' },
      { field: 'academicPercentage', operator: 'gte' as const, value: 85, isMandatory: true, label: 'Top 1% / 85%+ in Class 12' }
    ],
    examRequirements: [],
    documentRequirements: [
      { documentName: 'Class 12 Marksheet', isMandatory: true },
      { documentName: 'Endorsement Certificate', isMandatory: true }
    ],
    applicationSteps: [
      { stepNumber: 1, title: 'Register on INSPIRE Portal', description: 'Submit Class 12 board eligibility note.' }
    ],
    tags: ['india', 'inspire', 'stem', 'science', 'merit', 'ug']
  },
  {
    schemaVersion: 1,
    code: 'IN-RELIANCE-FOUNDATION-UG',
    source: 'Reliance Foundation Scholarships',
    verifiedBy: 'seed-verifier',
    status: 'ACTIVE' as const,
    level: 'UG' as const,
    type: 'SCHOLARSHIP' as const,
    title: 'Reliance Foundation Undergraduate Scholarship',
    provider: 'Reliance Foundation',
    country: 'India',
    deadline: '2026-10-15',
    applicationUrl: 'https://www.scholarships.reliancefoundation.org',
    benefits: {
      summary: 'Up to INR 2 Lakhs over the duration of an undergraduate degree across any stream in India.',
      amountText: 'Up to INR 2,00,000 total',
      currency: 'INR',
      coversTuition: true
    },
    eligibilityCriteria: [
      { field: 'nationality', operator: 'eq' as const, value: 'India', isMandatory: true, label: 'Resident Indian Citizen' },
      { field: 'familyIncome', operator: 'lt' as const, value: 1500000, isMandatory: true, label: 'Household Income < INR 15,00,000' },
      { field: 'academicPercentage', operator: 'gte' as const, value: 60, isMandatory: false, label: '60%+ in Class 12' }
    ],
    examRequirements: [{ examName: 'Reliance Foundation Aptitude Test', isMandatory: true }],
    documentRequirements: [
      { documentName: 'Class 12 Marksheet', isMandatory: true },
      { documentName: 'Income Certificate', isMandatory: true }
    ],
    applicationSteps: [
      { stepNumber: 1, title: 'Online Application & Aptitude Test', description: 'Complete profile and take online aptitude screening.' }
    ],
    tags: ['india', 'ug', 'merit', 'stem', 'engineering']
  },
  {
    schemaVersion: 1,
    code: 'IN-KL-EGRANTZ-POST-MATRIC',
    source: 'SC/ST/OBC Development Department, Kerala',
    verifiedBy: 'seed-verifier',
    status: 'ACTIVE' as const,
    level: 'UG' as const,
    type: 'SCHOLARSHIP' as const,
    title: 'Kerala e-Grantz Post-Matric Scheme',
    provider: 'Government of Kerala',
    country: 'India',
    state: 'Kerala',
    deadline: '2026-12-20',
    applicationUrl: 'https://egrantz.kerala.gov.in',
    benefits: {
      summary: 'Full tuition fee reimbursement and monthly lump-sum stipend for eligible Kerala post-matric students.',
      amountText: 'Full Tuition + Monthly Stipend',
      currency: 'INR',
      coversTuition: true
    },
    eligibilityCriteria: [
      { field: 'state', operator: 'eq' as const, value: 'Kerala', isMandatory: true, label: 'Kerala Domicile' },
      { field: 'familyIncome', operator: 'lte' as const, value: 400000, isMandatory: true, label: 'Annual Family Income <= INR 4,00,000' }
    ],
    examRequirements: [],
    documentRequirements: [
      { documentName: 'Income Certificate', isMandatory: true },
      { documentName: 'Aadhaar Card', isMandatory: true },
      { documentName: 'Class 12 Marksheet', isMandatory: true }
    ],
    applicationSteps: [
      { stepNumber: 1, title: 'Apply on e-Grantz 3.0 Portal', description: 'Link Aadhaar and bank account for DBT.' }
    ],
    tags: ['kerala', 'egrantz', 'ug', 'tuition-waiver']
  },
  {
    schemaVersion: 1,
    code: 'JP-MEXT-UG-2027',
    source: 'Embassy of Japan / MEXT Official',
    verifiedBy: 'seed-verifier',
    status: 'ACTIVE' as const,
    level: 'UG' as const,
    type: 'SCHOLARSHIP' as const,
    title: 'MEXT Undergraduate Scholarship (Japan)',
    provider: 'Ministry of Education, Culture, Sports, Science and Technology (Japan)',
    country: 'Japan',
    deadline: '2027-05-15',
    applicationUrl: 'https://www.studyinjapan.go.jp',
    benefits: {
      summary: 'Full tuition waiver, round-trip airfare, and monthly living stipend in Japan.',
      amountText: 'JPY 117,000 / month + Full Tuition',
      currency: 'JPY',
      coversTuition: true,
      stipendMonthly: 117000
    },
    eligibilityCriteria: [
      { field: 'age', operator: 'gte' as const, value: 17, isMandatory: true, label: 'Minimum Age 17' },
      { field: 'age', operator: 'lte' as const, value: 24, isMandatory: true, label: 'Maximum Age 24' },
      { field: 'academicPercentage', operator: 'gte' as const, value: 65, isMandatory: true, label: 'Strong High School Record (65%+)' }
    ],
    examRequirements: [
      { examName: 'MEXT Written Exam (Math, English, Japanese/Science)', isMandatory: true }
    ],
    documentRequirements: [
      { documentName: 'Academic Transcripts', isMandatory: true },
      { documentName: 'Recommendation Letter', isMandatory: true },
      { documentName: 'Medical Certificate', isMandatory: true }
    ],
    applicationSteps: [
      { stepNumber: 1, title: 'Embassy Screening Application', description: 'Apply via Embassy of Japan in New Delhi.' },
      { stepNumber: 2, title: 'Written Test & Interview', description: 'Appear for MEXT subject tests and embassy interview.' }
    ],
    tags: ['international', 'japan', 'mext', 'fully-funded', 'ug']
  },
  {
    schemaVersion: 1,
    code: 'JP-MEXT-RESEARCH-PG',
    source: 'Embassy of Japan / MEXT Official',
    verifiedBy: 'seed-verifier',
    status: 'ACTIVE' as const,
    level: 'PG' as const,
    type: 'SCHOLARSHIP' as const,
    title: 'MEXT Research / Postgraduate Scholarship (Japan)',
    provider: 'Ministry of Education, Culture, Sports, Science and Technology (Japan)',
    country: 'Japan',
    deadline: '2027-05-15',
    applicationUrl: 'https://www.studyinjapan.go.jp',
    benefits: {
      summary: 'Full tuition waiver, round-trip airfare, and monthly stipend of JPY 143,000–145,000 for Master/PhD research in Japan.',
      amountText: 'JPY 143,000 - 145,000 / month + Full Tuition',
      currency: 'JPY',
      coversTuition: true,
      stipendMonthly: 144000
    },
    eligibilityCriteria: [
      { field: 'educationLevel', operator: 'in' as const, value: ['UG', 'PG'], isMandatory: true, label: 'Bachelor Degree Holder' },
      { field: 'academicPercentage', operator: 'gte' as const, value: 70, isMandatory: true, label: 'Strong Academic Record (70%+)' }
    ],
    examRequirements: [
      { examName: 'MEXT Research Screening & Interview', isMandatory: true }
    ],
    documentRequirements: [
      { documentName: 'Academic Transcripts', isMandatory: true },
      { documentName: 'Research Proposal', isMandatory: true },
      { documentName: 'Recommendation Letter', isMandatory: true }
    ],
    applicationSteps: [
      { stepNumber: 1, title: 'Embassy Recommendation Application', description: 'Submit research plan and transcripts to Embassy of Japan.' }
    ],
    tags: ['international', 'japan', 'mext', 'fully-funded', 'pg', 'research']
  },
  {
    schemaVersion: 1,
    code: 'JP-JASSO-EXCHANGE-UG',
    source: 'JASSO Official Portal',
    verifiedBy: 'seed-verifier',
    status: 'ACTIVE' as const,
    level: 'UG' as const,
    type: 'SCHOLARSHIP' as const,
    title: 'JASSO Student Exchange Support Program (Japan)',
    provider: 'Japan Student Services Organization (JASSO)',
    country: 'Japan',
    deadline: '2027-03-15',
    applicationUrl: 'https://www.jasso.go.jp/en/',
    benefits: {
      summary: 'Monthly stipend of JPY 80,000 for international students accepted into Japanese university exchange programs.',
      amountText: 'JPY 80,000 / month',
      currency: 'JPY',
      coversTuition: false,
      stipendMonthly: 80000
    },
    eligibilityCriteria: [
      { field: 'academicPercentage', operator: 'gte' as const, value: 65, isMandatory: false, label: 'Good Academic Standing (65%+)' }
    ],
    examRequirements: [],
    documentRequirements: [
      { documentName: 'Academic Transcripts', isMandatory: true },
      { documentName: 'Host University Acceptance Letter', isMandatory: true }
    ],
    applicationSteps: [
      { stepNumber: 1, title: 'Apply via Japanese Host University', description: 'Host university nominates eligible exchange students to JASSO.' }
    ],
    tags: ['international', 'japan', 'jasso', 'ug', 'exchange']
  },
  {
    schemaVersion: 1,
    code: 'JP-ADB-JSP-PG',
    source: 'Asian Development Bank (ADB-JSP)',
    verifiedBy: 'seed-verifier',
    status: 'ACTIVE' as const,
    level: 'PG' as const,
    type: 'SCHOLARSHIP' as const,
    title: 'Asian Development Bank–Japan Scholarship Program (ADB-JSP)',
    provider: 'Asian Development Bank & Government of Japan',
    country: 'Japan',
    deadline: '2027-01-31',
    applicationUrl: 'https://www.adb.org/work-with-us/careers/japan-scholarship-program',
    benefits: {
      summary: 'Full tuition, monthly subsistence & housing allowance, books, medical insurance, and airfare for PG studies in Japan.',
      amountText: 'Full Tuition + Monthly Subsistence + Travel',
      currency: 'JPY',
      coversTuition: true
    },
    eligibilityCriteria: [
      { field: 'educationLevel', operator: 'in' as const, value: ['UG', 'PG'], isMandatory: true, label: 'Bachelor Degree Completed' },
      { field: 'academicPercentage', operator: 'gte' as const, value: 70, isMandatory: true, label: 'Superior Academic Record (70%+)' }
    ],
    examRequirements: [{ examName: 'IELTS / TOEFL', minScore: 'IELTS 6.5', isMandatory: true }],
    documentRequirements: [
      { documentName: 'Academic Transcripts', isMandatory: true },
      { documentName: 'Income Certificate', isMandatory: true }
    ],
    applicationSteps: [
      { stepNumber: 1, title: 'Apply to Designated Japanese Partner University', description: 'Request ADB-JSP consideration at least 6 months prior to intake.' }
    ],
    tags: ['international', 'japan', 'adb', 'pg', 'fully-funded']
  },
  {
    schemaVersion: 1,
    code: 'DE-DAAD-STUDY-PG-2027',
    source: 'DAAD Official Portal',
    verifiedBy: 'seed-verifier',
    status: 'ACTIVE' as const,
    level: 'PG' as const,
    type: 'SCHOLARSHIP' as const,
    title: 'DAAD Study Scholarships (Germany)',
    provider: 'German Academic Exchange Service (DAAD)',
    country: 'Germany',
    deadline: '2026-11-15',
    applicationUrl: 'https://www.daad.de/en/',
    benefits: {
      summary: 'Monthly stipend, travel allowance, and health insurance for Master studies in Germany.',
      amountText: 'EUR 934 / month + Travel & Insurance',
      currency: 'EUR',
      coversTuition: true,
      stipendMonthly: 934
    },
    eligibilityCriteria: [
      { field: 'educationLevel', operator: 'in' as const, value: ['UG', 'PG'], isMandatory: true, label: 'Bachelor Degree Completed or Final Year' },
      { field: 'academicPercentage', operator: 'gte' as const, value: 70, isMandatory: true, label: 'Upper Second Class / 70%+ GPA' }
    ],
    examRequirements: [
      { examName: 'IELTS / TOEFL (or TestDaF for German-taught)', minScore: 'IELTS 6.5', isMandatory: true }
    ],
    documentRequirements: [
      { documentName: 'Motivation Letter', isMandatory: true },
      { documentName: 'CV / Resume', isMandatory: true },
      { documentName: 'Academic Transcripts', isMandatory: true },
      { documentName: 'APS Certificate (India)', isMandatory: true }
    ],
    applicationSteps: [
      { stepNumber: 1, title: 'Shortlist German Master Programs', description: 'Select up to 3 eligible German universities.' },
      { stepNumber: 2, title: 'Submit DAAD Portal Application', description: 'Upload SOP, LORs, and APS/transcripts.' }
    ],
    tags: ['international', 'germany', 'daad', 'pg', 'fully-funded']
  },
  {
    schemaVersion: 1,
    code: 'DE-DAAD-WISE-UG-2027',
    source: 'DAAD India Official',
    verifiedBy: 'seed-verifier',
    status: 'ACTIVE' as const,
    level: 'UG' as const,
    type: 'FELLOWSHIP' as const,
    title: 'DAAD WISE — Working Internships in Science and Engineering (Germany)',
    provider: 'German Academic Exchange Service (DAAD)',
    country: 'Germany',
    deadline: '2026-11-01',
    applicationUrl: 'https://www.daad.in',
    benefits: {
      summary: 'Funded 2–3 month summer research internship at German universities for Indian STEM undergraduates.',
      amountText: 'EUR 934 / month + EUR 1,050 Travel Subsidy',
      currency: 'EUR',
      coversTuition: true,
      stipendMonthly: 934
    },
    eligibilityCriteria: [
      { field: 'nationality', operator: 'eq' as const, value: 'India', isMandatory: true, label: 'Enrolled at Indian Institution' },
      { field: 'stream', operator: 'eq' as const, value: 'Science', isMandatory: true, label: 'Science / Engineering Stream' },
      { field: 'academicPercentage', operator: 'gte' as const, value: 85, isMandatory: false, label: '8.5+ CGPA / 85%+' }
    ],
    examRequirements: [],
    documentRequirements: [
      { documentName: 'Academic Transcripts', isMandatory: true },
      { documentName: 'German Professor Invitation Letter', isMandatory: true }
    ],
    applicationSteps: [
      { stepNumber: 1, title: 'Secure German Host Lab', description: 'Obtain acceptance letter from a German university professor.' },
      { stepNumber: 2, title: 'Apply on DAAD Portal', description: 'Submit NOC, transcripts, and invitation letter.' }
    ],
    tags: ['international', 'germany', 'daad', 'stem', 'engineering', 'ug']
  },
  {
    schemaVersion: 1,
    code: 'UK-COMMONWEALTH-SHARED-PG',
    source: 'Commonwealth Scholarship Commission (UK)',
    verifiedBy: 'seed-verifier',
    status: 'ACTIVE' as const,
    level: 'PG' as const,
    type: 'SCHOLARSHIP' as const,
    title: 'Commonwealth Shared Scholarship (UK)',
    provider: 'Commonwealth Scholarship Commission (CSC)',
    country: 'United Kingdom',
    deadline: '2026-12-12',
    applicationUrl: 'https://cscuk.fcdo.gov.uk',
    benefits: {
      summary: 'Full UK tuition fees, airfare, and GBP 1,347+ monthly living allowance for Master degrees.',
      amountText: 'Full Tuition + GBP 1,347 / month',
      currency: 'GBP',
      coversTuition: true
    },
    eligibilityCriteria: [
      { field: 'educationLevel', operator: 'in' as const, value: ['UG', 'PG'], isMandatory: true, label: 'Undergraduate Degree Holder' },
      { field: 'academicPercentage', operator: 'gte' as const, value: 65, isMandatory: true, label: 'First / Upper Second Class Honours' }
    ],
    examRequirements: [{ examName: 'IELTS', minScore: '6.5', isMandatory: true }],
    documentRequirements: [
      { documentName: 'Academic Transcripts', isMandatory: true },
      { documentName: 'Recommendation Letter', isMandatory: true }
    ],
    applicationSteps: [
      { stepNumber: 1, title: 'Apply to Participating UK University', description: 'Submit CSC central application alongside UK course application.' }
    ],
    tags: ['international', 'uk', 'commonwealth', 'pg', 'fully-funded']
  },
  {
    schemaVersion: 1,
    code: 'UK-CHEVENING-PG-2027',
    source: 'UK Foreign, Commonwealth & Development Office',
    verifiedBy: 'seed-verifier',
    status: 'ACTIVE' as const,
    level: 'PG' as const,
    type: 'FELLOWSHIP' as const,
    title: 'Chevening Scholarship (UK)',
    provider: 'UK FCDO',
    country: 'United Kingdom',
    deadline: '2026-11-05',
    applicationUrl: 'https://www.chevening.org',
    benefits: {
      summary: 'Fully funded 1-year Master degree at any UK university including tuition, flights, and living stipend.',
      amountText: 'Full Tuition + Stipend + Airfare',
      currency: 'GBP',
      coversTuition: true
    },
    eligibilityCriteria: [
      { field: 'educationLevel', operator: 'in' as const, value: ['UG', 'PG'], isMandatory: true, label: 'Undergraduate Degree Completed' }
    ],
    examRequirements: [],
    documentRequirements: [
      { documentName: 'Academic Transcripts', isMandatory: true },
      { documentName: 'Recommendation Letter', isMandatory: true }
    ],
    applicationSteps: [
      { stepNumber: 1, title: 'Submit Chevening Online Application', description: 'Select 3 eligible UK Master courses.' }
    ],
    tags: ['international', 'uk', 'chevening', 'pg', 'fully-funded']
  },
  {
    schemaVersion: 1,
    code: 'AU-AUSTRALIA-AWARDS-2027',
    source: 'Department of Foreign Affairs and Trade (Australia)',
    verifiedBy: 'seed-verifier',
    status: 'ACTIVE' as const,
    level: 'UG' as const,
    type: 'SCHOLARSHIP' as const,
    title: 'Australia Awards Scholarship',
    provider: 'Government of Australia (DFAT)',
    country: 'Australia',
    deadline: '2027-04-30',
    applicationUrl: 'https://www.dfat.gov.au/people-to-people/australia-awards',
    benefits: {
      summary: 'Full tuition fees, return air travel, establishment allowance, and fortnightly living stipend in Australia.',
      amountText: 'Full Tuition + Living Allowance',
      currency: 'AUD',
      coversTuition: true
    },
    eligibilityCriteria: [
      { field: 'academicPercentage', operator: 'gte' as const, value: 65, isMandatory: false, label: 'Strong Academic Record (65%+)' }
    ],
    examRequirements: [{ examName: 'IELTS', minScore: '6.5', isMandatory: true }],
    documentRequirements: [
      { documentName: 'Academic Transcripts', isMandatory: true },
      { documentName: 'Passport', isMandatory: true }
    ],
    applicationSteps: [
      { stepNumber: 1, title: 'Apply via OASIS Portal', description: 'Submit academic transcripts and English score.' }
    ],
    tags: ['international', 'australia', 'ug', 'fully-funded']
  },
  {
    schemaVersion: 1,
    code: 'CA-UTORONTO-LESTER-PEARSON-UG',
    source: 'University of Toronto Admissions',
    verifiedBy: 'seed-verifier',
    status: 'ACTIVE' as const,
    level: 'UG' as const,
    type: 'SCHOLARSHIP' as const,
    title: 'Lester B. Pearson International Scholarship (University of Toronto, Canada)',
    provider: 'University of Toronto',
    country: 'Canada',
    deadline: '2026-11-30',
    applicationUrl: 'https://future.utoronto.ca/pearson/about/',
    benefits: {
      summary: 'Covers full tuition, books, incidental fees, and full residence support for 4 years at UofT.',
      amountText: 'Full 4-Year Tuition + Residence',
      currency: 'CAD',
      coversTuition: true
    },
    eligibilityCriteria: [
      { field: 'academicPercentage', operator: 'gte' as const, value: 85, isMandatory: true, label: 'Top High School Standing (85%+)' }
    ],
    examRequirements: [{ examName: 'IELTS', minScore: '6.5', isMandatory: true }],
    documentRequirements: [
      { documentName: 'School Nomination', isMandatory: true },
      { documentName: 'Class 12 Marksheet', isMandatory: true }
    ],
    applicationSteps: [
      { stepNumber: 1, title: 'School Nomination & OUAC Application', description: 'Be nominated by your high school and apply to UofT.' }
    ],
    tags: ['international', 'canada', 'utoronto', 'ug', 'fully-funded', 'merit']
  }
];

const SEED_UNIVERSITY_PROGRAMS = [
  {
    schemaVersion: 1,
    programCode: 'IN-KL-CUSAT-BTECH-CSE',
    source: 'CUSAT Admissions Portal',
    verifiedBy: 'seed-verifier',
    status: 'ACTIVE' as const,
    universityName: 'Cochin University of Science and Technology (CUSAT)',
    programName: 'B.Tech in Computer Science & Engineering',
    country: 'India',
    state: 'Kerala',
    degreeLevel: 'UG' as const,
    nriQuotaAvailable: true,
    intakeMonths: ['July', 'August'],
    tuitionFee: { amount: 65000, currency: 'INR', period: 'per_year' as const },
    applicationUrl: 'https://admissions.cusat.ac.in',
    eligibilityCriteria: [
      { field: 'academicPercentage', operator: 'gte' as const, value: 50, isMandatory: true, label: '50%+ in PCM Class 12' }
    ],
    examRequirements: [{ examName: 'CUSAT CAT', isMandatory: true }],
    documentRequirements: [
      { documentName: 'Class 12 Marksheet', isMandatory: true },
      { documentName: 'NRI Sponsorship Certificate (if NRI quota)', isMandatory: false }
    ]
  },
  {
    schemaVersion: 1,
    programCode: 'IN-KL-KAU-BSC-AGRI',
    source: 'KAU Academic Portal',
    verifiedBy: 'seed-verifier',
    status: 'ACTIVE' as const,
    universityName: 'Kerala Agricultural University (KAU)',
    programName: 'B.Sc. (Hons.) Agriculture',
    country: 'India',
    state: 'Kerala',
    degreeLevel: 'UG' as const,
    nriQuotaAvailable: true,
    intakeMonths: ['August'],
    tuitionFee: { amount: 42000, currency: 'INR', period: 'per_year' as const },
    applicationUrl: 'https://admissions.kau.in',
    eligibilityCriteria: [
      { field: 'academicPercentage', operator: 'gte' as const, value: 50, isMandatory: true, label: '50%+ in PCB Class 12' }
    ],
    examRequirements: [{ examName: 'KEAM / NEET', isMandatory: true }],
    documentRequirements: [{ documentName: 'Class 12 Marksheet', isMandatory: true }]
  },
  {
    schemaVersion: 1,
    programCode: 'CA-UTORONTO-BSC-CS',
    source: 'University of Toronto Admissions',
    verifiedBy: 'seed-verifier',
    status: 'ACTIVE' as const,
    universityName: 'University of Toronto',
    programName: 'Honours B.Sc. in Computer Science',
    country: 'Canada',
    state: 'Ontario',
    degreeLevel: 'UG' as const,
    nriQuotaAvailable: false,
    intakeMonths: ['September'],
    tuitionFee: { amount: 61720, currency: 'CAD', period: 'per_year' as const },
    applicationUrl: 'https://future.utoronto.ca',
    eligibilityCriteria: [
      { field: 'academicPercentage', operator: 'gte' as const, value: 85, isMandatory: true, label: '85%+ in Class 12' }
    ],
    examRequirements: [{ examName: 'IELTS', minScore: '6.5', isMandatory: true }],
    documentRequirements: [
      { documentName: 'Academic Transcripts', isMandatory: true },
      { documentName: 'English Proficiency Score', isMandatory: true }
    ]
  },
  {
    schemaVersion: 1,
    programCode: 'DE-TUM-MSC-INFORMATICS',
    source: 'Technical University of Munich (TUM)',
    verifiedBy: 'seed-verifier',
    status: 'ACTIVE' as const,
    universityName: 'Technical University of Munich (TUM)',
    programName: 'M.Sc. Informatics',
    country: 'Germany',
    state: 'Bavaria',
    degreeLevel: 'PG' as const,
    nriQuotaAvailable: false,
    intakeMonths: ['April', 'October'],
    tuitionFee: { amount: 4000, currency: 'EUR', period: 'per_semester' as const },
    applicationUrl: 'https://www.tum.de/en/studies',
    eligibilityCriteria: [
      { field: 'educationLevel', operator: 'eq' as const, value: 'UG', isMandatory: true, label: 'Relevant B.Tech / B.Sc. CS' }
    ],
    examRequirements: [
      { examName: 'GRE / GATE (recommended for India)', isMandatory: false },
      { examName: 'IELTS', minScore: '6.5', isMandatory: true }
    ],
    documentRequirements: [
      { documentName: 'VPD (uni-assist)', isMandatory: true },
      { documentName: 'APS Certificate (India)', isMandatory: true }
    ]
  },
  {
    schemaVersion: 1,
    programCode: 'JP-UTOKYO-PEAK-ENG',
    source: 'University of Tokyo Admissions',
    verifiedBy: 'seed-verifier',
    status: 'ACTIVE' as const,
    universityName: 'University of Tokyo',
    programName: 'B.Eng / M.Sc. Engineering (PEAK / IME)',
    country: 'Japan',
    state: 'Tokyo',
    degreeLevel: 'UG' as const,
    nriQuotaAvailable: false,
    intakeMonths: ['September'],
    tuitionFee: { amount: 535800, currency: 'JPY', period: 'per_year' as const },
    applicationUrl: 'https://peak.c.u-tokyo.ac.jp',
    eligibilityCriteria: [
      { field: 'academicPercentage', operator: 'gte' as const, value: 80, isMandatory: true, label: '80%+ in High School / Qualifying Exam' }
    ],
    examRequirements: [{ examName: 'SAT / ACT / IB + English Proficiency', isMandatory: true }],
    documentRequirements: [
      { documentName: 'Academic Transcripts', isMandatory: true },
      { documentName: 'Recommendation Letter', isMandatory: true }
    ]
  }
];

const SEED_STAGING_ITEMS = [
  {
    sourceName: 'Kerala e-Grantz Scraper',
    sourceUrl: 'https://egrantz.kerala.gov.in',
    rawPayload: { rawTitle: 'e-Grantz Post-Matric Scholarship Kerala 2026-27' },
    extractedOpportunity: {
      code: 'IN-KL-EGRANTZ-STAGING-01',
      source: 'SC/ST Development Department, Kerala',
      status: 'ACTIVE',
      level: 'UG',
      type: 'SCHOLARSHIP',
      title: 'Kerala e-Grantz Post-Matric Scholarship (2026-27 Renewal)',
      provider: 'Government of Kerala',
      country: 'India',
      state: 'Kerala',
      deadline: '2026-12-20',
      benefits: {
        summary: 'Full tuition fee reimbursement and monthly lump-sum grant for eligible Kerala students.',
        currency: 'INR',
        coversTuition: true
      },
      eligibilityCriteria: [
        { field: 'state', operator: 'eq', value: 'Kerala', isMandatory: true }
      ],
      documentRequirements: [
        { documentName: 'Income Certificate', isMandatory: true },
        { documentName: 'Caste / Community Certificate', isMandatory: true }
      ]
    },
    confidenceScore: 0.91,
    missingFields: [],
    reviewStatus: 'PENDING' as const
  },
  {
    sourceName: 'UK FCDO Scholarship Feed',
    sourceUrl: 'https://www.chevening.org',
    rawPayload: { rawTitle: 'Chevening Masters Scholarship UK 2027' },
    extractedOpportunity: {
      code: 'UK-CHEVENING-STAGING-01',
      source: 'UK FCDO',
      status: 'VERIFICATION_REQUIRED',
      level: 'PG',
      type: 'FELLOWSHIP',
      title: 'Chevening Scholarships (UK 2027 Intake)',
      provider: 'UK Foreign, Commonwealth & Development Office',
      country: 'United Kingdom',
      benefits: {
        summary: 'Full tuition fees, living stipend, and return airfare for 1-year Master degree in the UK.',
        currency: 'GBP',
        coversTuition: true
      }
    },
    confidenceScore: 0.72,
    missingFields: ['deadline'],
    reviewStatus: 'PENDING' as const
  }
];

export async function seedOpportunities(): Promise<void> {
  await connectDatabase();

  let oppUpserted = 0;
  for (const opp of SEED_OPPORTUNITIES) {
    await Opportunity.findOneAndUpdate(
      { code: opp.code },
      { $set: { ...opp, lastVerifiedAt: new Date() } },
      { upsert: true, returnDocument: 'after', runValidators: true }
    );
    oppUpserted += 1;
  }

  let progUpserted = 0;
  for (const prog of SEED_UNIVERSITY_PROGRAMS) {
    await UniversityProgram.findOneAndUpdate(
      { programCode: prog.programCode },
      { $set: { ...prog, lastVerifiedAt: new Date() } },
      { upsert: true, returnDocument: 'after', runValidators: true }
    );
    progUpserted += 1;
  }

  let stagingInserted = 0;
  for (const stg of SEED_STAGING_ITEMS) {
    const existing = await RawOpportunityStaging.findOne({
      'extractedOpportunity.code': stg.extractedOpportunity.code
    });
    if (!existing) {
      await RawOpportunityStaging.create(stg);
      stagingInserted += 1;
    }
  }

  let sourcesUpserted = 0;
  for (const src of SEED_SOURCES) {
    await SourceRegistry.findOneAndUpdate(
      { sourceId: src.sourceId },
      { $setOnInsert: { itemsDiscoveredCount: 0 }, $set: src },
      { upsert: true, returnDocument: 'after', runValidators: true }
    );
    sourcesUpserted += 1;
  }

  const lmsUpserted = await seedLmsCourses();

  console.log(
    `[Seed Opportunities] Complete: ${oppUpserted} Opportunities upserted, ${progUpserted} UniversityPrograms upserted, ${stagingInserted} new RawOpportunityStaging items created, ${sourcesUpserted} SourceRegistry portals upserted, ${lmsUpserted} LMS courses upserted.`
  );

  await disconnectDatabase();
}

if (require.main === module) {
  seedOpportunities().catch((err) => {
    console.error('[Seed Opportunities] Failed:', err);
    process.exit(1);
  });
}
