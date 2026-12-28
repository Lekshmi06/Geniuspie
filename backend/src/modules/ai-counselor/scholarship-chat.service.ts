import {
  ChatHistoryMessage,
  ChatIntent,
  CriterionEvaluationResult,
  EligibilityCriterion,
  NextAction,
  OpportunityDTO,
  OpportunityLevel,
  OpportunityMatchResult,
  OpportunityType,
  RecommendedFilters,
  ScholarshipChatInput,
  ScholarshipChatResponse,
  UniversityProgramDTO,
  UpsertStudentProfileInput
} from '@geniuspie/shared';
import {
  getStudentProfileWithResult,
  upsertStudentProfile,
  UniversityProgram,
  IUniversityProgramDocument,
  RawOpportunityStaging
} from '../knowledge-graph';
import { MatchingService } from '../matching';
import {
  normalizeCountry,
  scoreProgramRelevance,
  extractQueryTopicTokens
} from '../matching/relevance.helper';
import { IAssessmentResultDocument } from '../results/result.model';
import {
  LiveGeminiClient,
  sanitizeApiErrorMessage
} from '../ai-generation/gemini.client';

export function detectChatIntent(message: string): ChatIntent {
  const lower = message.toLowerCase();
  const hasAdmissionsIntent =
    /\b(?:college|colleges|university|universities|admission|admissions|course|courses|b\.?tech|m\.?tech|nri(?:\s*quota)?|campus|degree)\b/i.test(
      lower
    );
  const hasScholarshipIntent =
    /\b(?:scholarship|scholarships|grant|grants|fellowship|stipend|financial\s*aid)\b/i.test(
      lower
    );

  if (hasAdmissionsIntent && hasScholarshipIntent) return 'BOTH';
  if (hasAdmissionsIntent) return 'ADMISSIONS';
  return 'SCHOLARSHIPS';
}

export function extractProfileFromMessage(
  message: string,
  conversationHistory: ChatHistoryMessage[] = []
): Partial<UpsertStudentProfileInput> {
  const extracted: Partial<UpsertStudentProfileInput> = {};
  const lower = message.toLowerCase().trim();
  const lastAssistantMsg =
    [...conversationHistory]
      .reverse()
      .find((m) => m.role === 'assistant')
      ?.content.toLowerCase() ?? '';

  const pctMatch = lower.match(/(\d{2,3}(?:\.\d+)?)\s*(?:%|percent)/i);
  if (pctMatch && pctMatch[1]) {
    const val = Number(pctMatch[1]);
    if (val >= 0 && val <= 100) {
      extracted.academicPercentage = val;
    }
  } else if (
    (lastAssistantMsg.includes('percentage') || lastAssistantMsg.includes('gpa')) &&
    /^\d{1,3}(?:\.\d+)?$/.test(lower)
  ) {
    const val = Number(lower);
    if (val >= 0 && val <= 100) {
      extracted.academicPercentage = val;
    }
  }

  const lakhMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:lakh|lakhs|lac|lacs|l\b)/i);
  if (lakhMatch && lakhMatch[1]) {
    extracted.familyIncome = Math.round(Number(lakhMatch[1]) * 100000);
  } else {
    const numIncomeMatch = lower.match(
      /(?:income|earn|earning|salary)[^0-9]{0,20}(?:rs\.?|inr|₹)?\s*([\d,]{5,9})/i
    );
    if (numIncomeMatch && numIncomeMatch[1]) {
      const cleaned = Number(numIncomeMatch[1].replace(/,/g, ''));
      if (!Number.isNaN(cleaned) && cleaned >= 0) {
        extracted.familyIncome = cleaned;
      }
    } else if (
      lastAssistantMsg.includes('income') &&
      /^[\d,]+(?:\.\d+)?$/.test(lower)
    ) {
      const val = Number(lower.replace(/,/g, ''));
      if (!Number.isNaN(val) && val >= 0) {
        extracted.familyIncome = val < 100 ? Math.round(val * 100000) : val;
      }
    }
  }

  const ageMatch = lower.match(/(?:age\s*(?:is)?\s*(\d{1,2})|(\d{1,2})\s*years?\s*old)/i);
  if (ageMatch) {
    const ageVal = Number(ageMatch[1] || ageMatch[2]);
    if (ageVal >= 3 && ageVal <= 100) {
      extracted.age = ageVal;
    }
  }

  const indianStates = [
    'Kerala',
    'Tamil Nadu',
    'Karnataka',
    'Maharashtra',
    'Delhi',
    'Andhra Pradesh',
    'Telangana',
    'Gujarat',
    'West Bengal',
    'Rajasthan',
    'Uttar Pradesh'
  ];
  for (const st of indianStates) {
    if (new RegExp(`\\b${st.toLowerCase()}\\b`, 'i').test(lower)) {
      extracted.state = st;
      extracted.nationality = 'India';
      break;
    }
  }
  if (/\bindia\b|\bindian\b/i.test(lower)) {
    extracted.nationality = 'India';
  }

  let detectedLevel: OpportunityLevel | undefined;
  const isClass12OrHighSchool = /\b(?:class\s*12|12th|plus\s*two|\+2|high\s*school)\b/i.test(lower);
  const isExplicitJuniorSchool = /\b(?:lss|uss|class\s*4|class\s*7)\b/i.test(lower);

  if (isClass12OrHighSchool || isExplicitJuniorSchool || /\b(?:school|class\s*10)\b/i.test(lower)) {
    detectedLevel = 'SCHOOL';
  } else if (/\b(?:b\.?tech|b\.?sc|bachelor|undergraduate|ug|college)\b/i.test(lower)) {
    detectedLevel = 'UG';
  } else if (/\b(?:m\.?tech|m\.?sc|master|postgraduate|pg|mba)\b/i.test(lower)) {
    detectedLevel = 'PG';
  } else if (/\b(?:phd|doctorate)\b/i.test(lower)) {
    detectedLevel = 'PHD';
  }
  if (detectedLevel) {
    extracted.educationLevel = detectedLevel;
  }

  if (
    /\b(?:for\s+ug|for\s+undergraduate|pursuing\s+ug|b\.?tech|b\.?sc|bachelor|engineering)\b/i.test(lower) ||
    (isClass12OrHighSchool && !isExplicitJuniorSchool)
  ) {
    extracted.targetLevel = 'UG';
  } else if (isExplicitJuniorSchool) {
    extracted.targetLevel = 'SCHOOL';
  } else if (/\b(?:for\s+pg|for\s+master|pursuing\s+pg|m\.?sc)\b/i.test(lower)) {
    extracted.targetLevel = 'PG';
  }

  if (/\b(?:science|pcm|pcb|computer\s*science|engineering|stem)\b/i.test(lower)) {
    extracted.stream = 'Science';
  } else if (/\b(?:commerce|accounting|finance|bba|b\.?com)\b/i.test(lower)) {
    extracted.stream = 'Commerce';
  } else if (/\b(?:arts|humanities)\b/i.test(lower)) {
    extracted.stream = 'Arts';
  }

  const countries: string[] = [];
  const countryMatchers: Array<{ regex: RegExp; canonical: string }> = [
    { regex: /\b(?:india|indian|kerala|nsp|aicte|vidyasamunnathi|egrantz)\b/i, canonical: 'India' },
    { regex: /\b(?:poland|polish)\b/i, canonical: 'Poland' },
    { regex: /\b(?:japan|japanese|mext|jasso|tokyo)\b/i, canonical: 'Japan' },
    { regex: /\b(?:germany|german|daad|tum|munich)\b/i, canonical: 'Germany' },
    { regex: /\b(?:canada|canadian|toronto)\b/i, canonical: 'Canada' },
    { regex: /\b(?:uk|united\s*kingdom|britain|british|chevening)\b/i, canonical: 'United Kingdom' },
    { regex: /\b(?:australia|australian)\b/i, canonical: 'Australia' },
    { regex: /\b(?:usa|united\s*states|america|american)\b/i, canonical: 'USA' },
    { regex: /\b(?:france|french)\b/i, canonical: 'France' },
    { regex: /\b(?:netherlands|dutch|holland)\b/i, canonical: 'Netherlands' },
    { regex: /\b(?:ireland|irish)\b/i, canonical: 'Ireland' },
    { regex: /\b(?:sweden|swedish)\b/i, canonical: 'Sweden' },
    { regex: /\b(?:italy|italian)\b/i, canonical: 'Italy' },
    { regex: /\b(?:spain|spanish)\b/i, canonical: 'Spain' },
    { regex: /\b(?:switzerland|swiss)\b/i, canonical: 'Switzerland' },
    { regex: /\b(?:singapore)\b/i, canonical: 'Singapore' },
    { regex: /\b(?:south\s*korea|korea|korean)\b/i, canonical: 'South Korea' },
    { regex: /\b(?:new\s*zealand)\b/i, canonical: 'New Zealand' },
    { regex: /\b(?:malaysia|malaysian)\b/i, canonical: 'Malaysia' },
    { regex: /\b(?:uae|united\s*arab\s*emirates|dubai)\b/i, canonical: 'UAE' }
  ];

  for (const matcher of countryMatchers) {
    if (matcher.regex.test(lower) && !countries.includes(matcher.canonical)) {
      countries.push(matcher.canonical);
    }
  }

  // Fallback parser for "study in <Country>" or "in <Country>" for unlisted destinations
  if (countries.length === 0) {
    const nonCountryWords = new Set([
      'science',
      'commerce',
      'arts',
      'engineering',
      'computer',
      'class',
      'school',
      'college',
      'university',
      'undergraduate',
      'postgraduate',
      'ug',
      'pg',
      'phd',
      'kerala',
      'english',
      'math',
      'biology',
      'physics',
      'chemistry',
      'lakh',
      'lakhs',
      'inr',
      'usd',
      'total',
      'general'
    ]);
    const inPhraseMatch = message.match(
      /\b(?:study\s+in|scholarships?\s+in|universities\s+in|colleges\s+in|in)\s+([A-Za-z][A-Za-z\s]{2,24}?)(?=\s+(?:for|with|and|or|to|at|on|under|above|below)\b|[.,;!?]|$)/i
    );
    if (inPhraseMatch && inPhraseMatch[1]) {
      const candidate = inPhraseMatch[1].trim();
      const firstWord = candidate.split(/\s+/)[0]?.toLowerCase() ?? '';
      if (candidate.length >= 3 && !nonCountryWords.has(firstWord)) {
        const titleCased = candidate
          .split(/\s+/)
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
          .join(' ');
        countries.push(titleCased);
      }
    }
  }

  if (countries.length > 0) {
    extracted.targetCountries = countries;
  }

  return extracted;
}

function toProgramDTO(doc: IUniversityProgramDocument): UniversityProgramDTO {
  const json = doc.toJSON() as Record<string, unknown>;
  return {
    ...(json as unknown as UniversityProgramDTO),
    id: doc._id.toString(),
    lastVerifiedAt:
      doc.lastVerifiedAt instanceof Date
        ? doc.lastVerifiedAt.toISOString()
        : String(doc.lastVerifiedAt),
    createdAt:
      doc.createdAt instanceof Date ? doc.createdAt.toISOString() : String(doc.createdAt),
    updatedAt:
      doc.updatedAt instanceof Date ? doc.updatedAt.toISOString() : String(doc.updatedAt)
  };
}

async function queryMatchedPrograms(
  message: string,
  extracted: Partial<UpsertStudentProfileInput>,
  profileJson: Record<string, unknown>
): Promise<UniversityProgramDTO[]> {
  const lower = message.toLowerCase();
  const docs = await UniversityProgram.find({ status: { $ne: 'EXPIRED' } }).sort({
    universityName: 1
  });
  const dtos = docs.map(toProgramDTO);

  const countries =
    extracted.targetCountries && extracted.targetCountries.length > 0
      ? extracted.targetCountries
      : Array.isArray(profileJson.targetCountries) && profileJson.targetCountries.length > 0
      ? (profileJson.targetCountries as string[])
      : [];
  const nriOnly = /\bnri\b/i.test(lower);
  const topicTokens = extractQueryTopicTokens(message, countries);

  const primary: UniversityProgramDTO[] = [];
  const close: UniversityProgramDTO[] = [];

  for (const dto of dtos) {
    const rel = scoreProgramRelevance(dto, {
      countries,
      degreeLevel: extracted.targetLevel,
      state: extracted.state,
      nriOnly,
      topicTokens
    });
    const enriched: UniversityProgramDTO = {
      ...dto,
      relevanceScore: rel.score,
      matchReason: rel.matchReason
    };
    if (rel.tier === 'primary') {
      primary.push(enriched);
    } else {
      close.push(enriched);
    }
  }

  primary.sort((a, b) => (b.relevanceScore ?? 0) - (a.relevanceScore ?? 0));
  close.sort((a, b) => (b.relevanceScore ?? 0) - (a.relevanceScore ?? 0));

  return primary.length > 0 ? primary : close.slice(0, 5);
}

function buildFollowUpQuestion(
  intent: ChatIntent,
  profile: Record<string, unknown>
): string | null {
  if (intent === 'ADMISSIONS') {
    return null;
  }
  if (profile.familyIncome === undefined || profile.familyIncome === null) {
    return 'What is your approximate annual family income (in INR) so I can check income-based scholarships like NSP, AICTE, and Vidyasamunnathi?';
  }
  if (profile.academicPercentage === undefined || profile.academicPercentage === null) {
    return 'What was your percentage or GPA in your most recent qualifying exam so I can narrow down your exact eligible scholarships?';
  }
  if (!profile.state && (!profile.nationality || profile.nationality === 'India')) {
    return 'Which state are you residing in (e.g., Kerala) so I can include state-level scholarships?';
  }
  if (!Array.isArray(profile.targetCountries) || profile.targetCountries.length === 0) {
    return 'Are you looking for scholarships in India only, or also abroad (such as Japan, Germany, UK, Canada, or Australia)?';
  }
  if (!profile.stream) {
    return 'Which academic stream are you in (e.g., Science, Commerce, or Arts) to check STEM-specific awards like INSPIRE and DAAD WISE?';
  }
  return null;
}

function buildGroundedAssistantMessage(
  intent: ChatIntent,
  matches: OpportunityMatchResult[],
  closeMatches: OpportunityMatchResult[],
  matchedPrograms: UniversityProgramDTO[],
  assessmentResult: IAssessmentResultDocument | null,
  followUpQuestion: string | null,
  targetCountries: string[] = []
): string {
  const parts: string[] = [];

  if (intent === 'ADMISSIONS' || intent === 'BOTH') {
    if (matchedPrograms.length > 0) {
      const progNames = matchedPrograms
        .slice(0, 4)
        .map(
          (p) =>
            `${p.universityName} — ${p.programName} (${p.tuitionFee.currency} ${p.tuitionFee.amount.toLocaleString()}/${p.tuitionFee.period.replace('per_', '')}${p.nriQuotaAvailable ? ', NRI Quota Available' : ''})`
        )
        .join('; ');
      parts.push(
        `I found ${matchedPrograms.length} verified university/college program(s) matching your request: ${progNames}.`
      );
    } else if (intent === 'ADMISSIONS') {
      parts.push(
        'I checked our university admissions catalog, and no active programs matched those exact filters. Try broadening the country or degree level.'
      );
    }
  }

  if (intent === 'SCHOLARSHIPS' || intent === 'BOTH') {
    if (matches.length > 0) {
      const topNames = matches
        .slice(0, 4)
        .map(
          (m) =>
            `${m.opportunity.title} (${m.opportunity.benefits.amountText || m.opportunity.benefits.summary})`
        )
        .join('; ');
      parts.push(
        `Great news! You are currently 100% eligible for ${matches.length} scholarship(s): ${topNames}.`
      );
    }

    if (closeMatches.length > 0) {
      const topNames = closeMatches
        .slice(0, 3)
        .map((m) => `${m.opportunity.title} (${m.matchPercentage}%)`)
        .join(', ');
      parts.push(
        `I also found ${closeMatches.length} possible scholarship(s) below (${topNames}) that depend on missing details or documents.`
      );
    } else if (matches.length === 0 && intent === 'SCHOLARSHIPS') {
      if (targetCountries.length > 0) {
        parts.push(
          `No offline scholarship records currently exist in our local database for ${targetCountries.join(', ')}. Live Gemini web search is required to discover real-time opportunities for ${targetCountries.join(', ')}.`
        );
      } else {
        parts.push(
          'I checked our scholarship catalog for your selected criteria, and I need a few more details to pinpoint matching awards.'
        );
      }
    }
  }

  if (assessmentResult && assessmentResult.topStrengths?.length > 0) {
    parts.push(
      `Your Genius Test strengths (${assessmentResult.topStrengths.slice(0, 2).join(', ')}) have been factored into your ranking.`
    );
  }

  if (followUpQuestion) {
    parts.push(followUpQuestion);
  }

  return parts.join(' ');
}

interface LiveWebScholarshipRaw {
  opportunityId?: string;
  title?: string;
  provider?: string;
  country?: string;
  state?: string;
  level?: string;
  type?: string;
  benefits?: {
    summary?: string;
    amountText?: string;
    currency?: string;
    coversTuition?: boolean;
  };
  deadline?: string;
  portalUrl?: string;
  eligibilityCriteria?: Array<{
    field?: string;
    operator?: string;
    value?: unknown;
    isMandatory?: boolean;
    label?: string;
  }>;
  documentRequirements?: Array<{
    documentName?: string;
    isMandatory?: boolean;
  }>;
}

interface LiveWebProgramRaw {
  programCode?: string;
  universityName?: string;
  institutionName?: string;
  programName?: string;
  country?: string;
  state?: string;
  degreeLevel?: string;
  nriQuotaAvailable?: boolean;
  intakeMonths?: string[];
  tuitionFee?: {
    amount?: number;
    currency?: string;
    period?: 'per_year' | 'per_semester' | 'total';
  };
  portalUrl?: string;
  duration?: string | null;
  studyMode?: 'ON_CAMPUS' | 'HYBRID' | 'ONLINE' | null;
  languageOfInstruction?: string | null;
  applicationFee?: { amount?: number; currency?: string } | null;
  qsRanking?: number | string | null;
  nirfRank?: number | null;
  overallRank?: string | number | null;
  courseRank?: string | null;
  institutionType?: string | null;
  accreditationLabel?: string | null;
  naacGrade?: string | null;
  hostelAvailable?: boolean | null;
  stream?: string | null;
  placementStats?: {
    avgPackage?: string;
    placementRate?: string;
    topRecruiters?: string[];
  } | null;
  meritVsManagement?: {
    meritFee?: string;
    managementFee?: string;
    entranceExam?: string;
  } | null;
  scholarshipOdds?: 'High' | 'Medium' | 'Low' | null;
  acceptanceRate?: string | null;
  estimatedLivingCost?: {
    amount?: number;
    currency?: string;
    period?: string;
  } | null;
  postStudyWorkVisa?: string | null;
  scholarshipsAvailable?: boolean;
  deadline?: string;
  examRequirements?: Array<{
    examName?: string;
    minScore?: string;
    isMandatory?: boolean;
  }>;
  documentRequirements?: Array<{
    documentName?: string;
    isMandatory?: boolean;
    notes?: string;
  }>;
}

interface LiveWebDiscoveryPayload {
  assistantMessage?: string;
  followUpQuestion?: string | null;
  missingInfo?: string[];
  clarifyingQuestion?: string | null;
  needsClarification?: boolean;
  recommendedFilters?: RecommendedFilters;
  scholarships?: LiveWebScholarshipRaw[];
  programs?: LiveWebProgramRaw[];
}

function computeMissingSlots(
  userMessage: string,
  conversationHistory: ChatHistoryMessage[],
  profileJson: Record<string, unknown>
): { missingInfo: string[]; clarifyingQuestion: string | null; needsClarification: boolean } {
  const combinedText = [
    ...conversationHistory.filter((m) => m.role === 'user').map((m) => m.content),
    userMessage
  ]
    .join(' ')
    .toLowerCase();

  const hasDegree =
    Boolean(profileJson.targetLevel) ||
    /\b(school|class 10|class 11|class 12|12th|\+2|ug|undergraduate|bachelor|b\.?tech|b\.?e|bsc|pg|postgraduate|master|m\.?tech|ms|mba|phd|doctoral)\b/i.test(
      combinedText
    );
  const hasCountries =
    (Array.isArray(profileJson.targetCountries) && profileJson.targetCountries.length > 0) ||
    /\b(india|kerala|germany|japan|uk|united kingdom|usa|united states|canada|australia|poland|ireland|france|abroad)\b/i.test(
      combinedText
    );
  const hasField =
    Boolean(profileJson.stream) ||
    /\b(cs|computer science|software|ai|ml|it|engineering|science|commerce|arts|business|management|mba|law|medicine|medical|biotech|stem)\b/i.test(
      combinedText
    );

  const missing: string[] = [];
  if (!hasDegree) missing.push('educationLevel');
  if (!hasCountries) missing.push('targetCountry');
  if (!hasField) missing.push('fieldOfStudy');
  if (
    typeof profileJson.familyIncome !== 'number' &&
    !/\b(income|lakh|lakhs|ctc|salary|ews|bpl)\b/i.test(combinedText)
  ) {
    missing.push('annualIncome');
  }
  if (
    !/\b(general|obc|sc|st|minority|ews|open category|reservation)\b/i.test(combinedText)
  ) {
    missing.push('category');
  }
  if (typeof profileJson.academicPercentage !== 'number') {
    missing.push('academicPercentage');
  }
  if (!/\b(exam|no exam|without exam|ielts|toefl|sat|gre|gate|cuet)\b/i.test(combinedText)) {
    missing.push('examPreference');
  }

  const needsClarification = !hasDegree || !hasCountries;
  const topMissing = missing.slice(0, 2);
  let clarifyingQuestion: string | null = null;
  if (!hasDegree && !hasCountries) {
    clarifyingQuestion =
      'Before I narrow down scholarships, what degree/education level (e.g., Class 12/UG, Masters, PhD) and destination country (e.g., India, Germany, Japan) are you targeting?';
  } else if (!hasDegree) {
    clarifyingQuestion =
      'Which education or degree level are you applying for (e.g., School, Bachelors/UG, Masters/PG, PhD)?';
  } else if (!hasCountries) {
    clarifyingQuestion =
      'Which destination country (e.g., India, Germany, Japan, UK, USA) are you targeting?';
  } else if (topMissing.includes('annualIncome') && topMissing.includes('category')) {
    clarifyingQuestion =
      'To unlock need-based and category scholarships, what is your approximate annual family income and category (e.g., General, OBC, SC/ST, Minority)?';
  } else if (topMissing.includes('annualIncome')) {
    clarifyingQuestion =
      'What is your approximate annual family income so I can filter income-capped scholarships accurately?';
  } else if (topMissing.includes('academicPercentage')) {
    clarifyingQuestion =
      'What is your latest academic percentage or GPA so I can check merit eligibility?';
  } else if (topMissing.includes('examPreference')) {
    clarifyingQuestion =
      'Are you open to scholarship entrance/language tests (like IELTS, GRE, or MEXT), or do you prefer no-exam scholarships?';
  }

  return { missingInfo: topMissing, clarifyingQuestion, needsClarification };
}

function sanitizeLiveDeadline(raw?: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return 'Check official portal for current cycle';
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    const parsed = new Date(trimmed);
    const todayStart = new Date();
    todayStart.setUTCHours(0, 0, 0, 0);
    if (!Number.isNaN(parsed.getTime()) && parsed.getTime() < todayStart.getTime()) {
      return 'Check official portal for current cycle';
    }
  }
  return trimmed;
}

function buildDeterministicRecommendedFilters(
  message: string,
  profileJson: Record<string, unknown>
): RecommendedFilters {
  const lower = message.toLowerCase();
  const filters: RecommendedFilters = {};

  const targetLevel = String(profileJson.targetLevel || '').toUpperCase();
  if (targetLevel === 'UG' || targetLevel === 'PG' || targetLevel === 'PHD') {
    filters.degree = targetLevel;
  } else if (/\bmba\b/i.test(lower)) {
    filters.degree = 'MBA';
  }

  if (/\b(cs|computer science|software|ai|ml|it)\b/i.test(lower)) {
    filters.field = 'Computer Science';
  } else if (/\bengineering|b\.?tech|m\.?tech\b/i.test(lower)) {
    filters.field = 'Engineering';
  } else if (/\b(business|management|mba|finance)\b/i.test(lower)) {
    filters.field = 'Business & Management';
  } else if (/\blaw|llb|llm\b/i.test(lower)) {
    filters.field = 'Law';
  } else if (/\b(medicine|medical|mbbs|healthcare|biotech)\b/i.test(lower)) {
    filters.field = 'Healthcare & Life Sciences';
  }

  const countries = Array.isArray(profileJson.targetCountries)
    ? (profileJson.targetCountries as string[])
    : [];
  if (countries.length > 0 && countries[0]) {
    filters.country = countries[0];
  }

  if (/\b(no exam|without exam)\b/i.test(lower)) {
    filters.examRequired = 'false';
  }
  if (/\b(full funding|fully funded|100%)\b/i.test(lower)) {
    filters.fundingType = 'full';
  } else if (/\b(tuition waiver|tuition only)\b/i.test(lower)) {
    filters.fundingType = 'tuition';
  }

  return filters;
}

function normalizeLevel(raw?: string): OpportunityLevel {
  const upper = (raw || 'UG').toUpperCase();
  if (['SCHOOL', 'UG', 'PG', 'PHD', 'FELLOWSHIP'].includes(upper)) {
    return upper as OpportunityLevel;
  }
  return 'UG';
}

function normalizeType(raw?: string): OpportunityType {
  const upper = (raw || 'SCHOLARSHIP').toUpperCase();
  if (['SCHOLARSHIP', 'GRANT', 'FELLOWSHIP', 'ADMISSION'].includes(upper)) {
    return upper as OpportunityType;
  }
  return 'SCHOLARSHIP';
}

function evaluateLiveCriterion(
  criterion: EligibilityCriterion,
  profile: Record<string, unknown>
): CriterionEvaluationResult {
  const actualValue = profile[criterion.field];
  const label = criterion.label || `${criterion.field} ${criterion.operator} ${String(criterion.value)}`;

  if (actualValue === undefined || actualValue === null || actualValue === '') {
    return {
      field: criterion.field,
      operator: criterion.operator,
      expectedValue: criterion.value,
      actualValue: null,
      isMandatory: criterion.isMandatory,
      isMet: false,
      label
    };
  }

  let isMet = false;
  const expected = criterion.value;
  const norm = (v: unknown) => String(v ?? '').trim().toLowerCase();

  switch (criterion.operator) {
    case 'lt':
      isMet = typeof actualValue === 'number' && typeof expected === 'number' && actualValue < expected;
      break;
    case 'lte':
      isMet = typeof actualValue === 'number' && typeof expected === 'number' && actualValue <= expected;
      break;
    case 'gt':
      isMet = typeof actualValue === 'number' && typeof expected === 'number' && actualValue > expected;
      break;
    case 'gte':
      isMet = typeof actualValue === 'number' && typeof expected === 'number' && actualValue >= expected;
      break;
    case 'eq':
      isMet =
        typeof actualValue === 'string' && typeof expected === 'string'
          ? norm(actualValue) === norm(expected)
          : actualValue === expected;
      break;
    case 'neq':
      isMet =
        typeof actualValue === 'string' && typeof expected === 'string'
          ? norm(actualValue) !== norm(expected)
          : actualValue !== expected;
      break;
    case 'in':
      if (Array.isArray(expected)) {
        isMet = new Set(expected.map(norm)).has(norm(actualValue));
      }
      break;
    case 'contains':
      if (Array.isArray(actualValue)) {
        isMet = new Set(actualValue.map(norm)).has(norm(expected));
      } else if (typeof actualValue === 'string') {
        isMet = norm(actualValue).includes(norm(expected));
      }
      break;
  }

  return {
    field: criterion.field,
    operator: criterion.operator,
    expectedValue: expected,
    actualValue,
    isMandatory: criterion.isMandatory,
    isMet,
    label
  };
}

function buildLiveOpportunityMatchResult(
  raw: LiveWebScholarshipRaw,
  index: number,
  profile: Record<string, unknown>,
  fallbackUrl?: string,
  sourceTag: 'LIVE_WEB_GROUNDED' | 'GEMINI_LIVE_KNOWLEDGE' = 'LIVE_WEB_GROUNDED'
): OpportunityMatchResult | null {
  if (!raw.title || !raw.country) return null;

  const nowIso = new Date().toISOString();
  const slug = (raw.opportunityId || `LIVE-${raw.country.slice(0, 2)}-${index + 1}`)
    .toUpperCase()
    .replace(/[^A-Z0-9-]+/g, '-')
    .slice(0, 60);

  const portalUrl = raw.portalUrl && raw.portalUrl.startsWith('http') ? raw.portalUrl : fallbackUrl;

  const criteria: EligibilityCriterion[] = (raw.eligibilityCriteria ?? [])
    .filter((c) => c.field && c.operator && c.value !== undefined)
    .map((c) => ({
      field: String(c.field),
      operator: (['lt', 'lte', 'gt', 'gte', 'eq', 'neq', 'in', 'contains'].includes(
        String(c.operator)
      )
        ? c.operator
        : 'eq') as EligibilityCriterion['operator'],
      value: c.value as EligibilityCriterion['value'],
      isMandatory: c.isMandatory ?? true,
      label: c.label
    }));

  const docReqs = (raw.documentRequirements ?? [])
    .filter((d) => d.documentName)
    .map((d) => ({
      documentName: String(d.documentName),
      isMandatory: d.isMandatory ?? true
    }));

  const uploadedSet = new Set(
    (Array.isArray(profile.uploadedDocuments) ? (profile.uploadedDocuments as string[]) : []).map(
      (d) => d.trim().toLowerCase()
    )
  );

  const metCriteria: CriterionEvaluationResult[] = [];
  const missingCriteria: CriterionEvaluationResult[] = [];
  for (const c of criteria) {
    const res = evaluateLiveCriterion(c, profile);
    if (res.isMet) metCriteria.push(res);
    else missingCriteria.push(res);
  }

  const missingDocuments = docReqs
    .map((d) => d.documentName)
    .filter((name) => !uploadedSet.has(name.trim().toLowerCase()));
  const missingMandatoryDocuments = docReqs
    .filter((d) => d.isMandatory)
    .map((d) => d.documentName)
    .filter((name) => !uploadedSet.has(name.trim().toLowerCase()));

  const totalChecks = criteria.length + docReqs.filter((d) => d.isMandatory).length;
  const metChecks =
    metCriteria.length + (docReqs.filter((d) => d.isMandatory).length - missingMandatoryDocuments.length);
  const matchPercentage = totalChecks === 0 ? 90 : Math.round((metChecks / totalChecks) * 100);

  const hasFailedMandatory = missingCriteria.some((c) => c.isMandatory);
  const isFullyEligible = !hasFailedMandatory && missingMandatoryDocuments.length === 0;

  let nextAction: NextAction;
  const missingField = missingCriteria.find(
    (c) => c.isMandatory && (c.actualValue === null || c.actualValue === undefined)
  );
  if (missingField) {
    nextAction = { label: 'Complete Income / Academic Details', type: 'COMPLETE_PROFILE' };
  } else if (missingMandatoryDocuments.length > 0) {
    nextAction = { label: `Upload ${missingMandatoryDocuments[0]}`, type: 'UPLOAD_DOCUMENT' };
  } else {
    nextAction = {
      label: portalUrl ? 'Apply Now' : 'Check Official Portal',
      type: 'APPLY_EXTERNAL',
      url: portalUrl
    };
  }

  const opportunity: OpportunityDTO = {
    id: slug,
    schemaVersion: 1,
    code: slug,
    source: sourceTag,
    lastVerifiedAt: nowIso,
    status: 'ACTIVE',
    level: normalizeLevel(raw.level),
    type: normalizeType(raw.type),
    title: raw.title,
    provider: raw.provider || raw.country,
    country: raw.country,
    state: raw.state,
    deadline: sanitizeLiveDeadline(raw.deadline),
    applicationUrl: portalUrl,
    benefits: {
      summary: raw.benefits?.summary || 'Live verified scholarship opportunity',
      amountText: raw.benefits?.amountText,
      currency: raw.benefits?.currency,
      coversTuition: raw.benefits?.coversTuition
    },
    eligibilityCriteria: criteria,
    examRequirements: [],
    documentRequirements: docReqs,
    applicationSteps: [],
    tags: ['live-web-grounded', raw.country.toLowerCase()],
    createdAt: nowIso,
    updatedAt: nowIso
  };

  return {
    opportunity,
    matchPercentage,
    isFullyEligible,
    metCriteria,
    missingCriteria,
    missingDocuments,
    nextAction
  };
}

function buildLiveProgramDTO(
  raw: LiveWebProgramRaw,
  index: number,
  fallbackUrl?: string,
  sourceTag: 'LIVE_WEB_GROUNDED' | 'GEMINI_LIVE_KNOWLEDGE' = 'LIVE_WEB_GROUNDED'
): UniversityProgramDTO | null {
  const universityName = raw.universityName || raw.institutionName;
  if (!universityName || !raw.programName || !raw.country) return null;

  const nowIso = new Date().toISOString();
  const code = (raw.programCode || `LIVE-UNI-${raw.country.slice(0, 2)}-${index + 1}`)
    .toUpperCase()
    .replace(/[^A-Z0-9-]+/g, '-')
    .slice(0, 60);
  const portalUrl = raw.portalUrl && raw.portalUrl.startsWith('http') ? raw.portalUrl : fallbackUrl;

  const examRequirements = Array.isArray(raw.examRequirements)
    ? raw.examRequirements
        .filter((e) => e && typeof e.examName === 'string' && e.examName.trim().length > 0)
        .map((e) => ({
          examName: String(e.examName).trim(),
          minScore: e.minScore ? String(e.minScore).trim() : undefined,
          isMandatory: e.isMandatory ?? true
        }))
    : [];

  const documentRequirements = Array.isArray(raw.documentRequirements)
    ? raw.documentRequirements
        .filter((d) => d && typeof d.documentName === 'string' && d.documentName.trim().length > 0)
        .map((d) => ({
          documentName: String(d.documentName).trim(),
          isMandatory: d.isMandatory ?? true,
          notes: d.notes ? String(d.notes).trim() : undefined
        }))
    : [];

  const validStudyMode =
    raw.studyMode && ['ON_CAMPUS', 'HYBRID', 'ONLINE'].includes(raw.studyMode)
      ? raw.studyMode
      : undefined;

  const validScholarshipOdds =
    raw.scholarshipOdds && ['High', 'Medium', 'Low'].includes(raw.scholarshipOdds)
      ? raw.scholarshipOdds
      : undefined;

  return {
    id: code,
    schemaVersion: 1,
    programCode: code,
    source: sourceTag,
    lastVerifiedAt: nowIso,
    status: 'ACTIVE',
    universityName,
    programName: raw.programName,
    country: raw.country,
    state: raw.state,
    degreeLevel: normalizeLevel(raw.degreeLevel),
    nriQuotaAvailable: Boolean(raw.nriQuotaAvailable),
    intakeMonths: Array.isArray(raw.intakeMonths) ? raw.intakeMonths : ['September'],
    tuitionFee: {
      amount: typeof raw.tuitionFee?.amount === 'number' ? raw.tuitionFee.amount : 0,
      currency: raw.tuitionFee?.currency || 'USD',
      period: raw.tuitionFee?.period || 'per_year'
    },
    ...(raw.duration ? { duration: raw.duration } : {}),
    ...(validStudyMode ? { studyMode: validStudyMode } : {}),
    ...(raw.languageOfInstruction ? { languageOfInstruction: raw.languageOfInstruction } : {}),
    ...(raw.applicationFee && typeof raw.applicationFee.amount === 'number'
      ? {
          applicationFee: {
            amount: raw.applicationFee.amount,
            currency: raw.applicationFee.currency || 'USD'
          }
        }
      : {}),
    ...(raw.qsRanking !== undefined ? { qsRanking: raw.qsRanking } : {}),
    ...(typeof raw.nirfRank === 'number' ? { nirfRank: raw.nirfRank } : {}),
    ...(raw.overallRank !== undefined ? { overallRank: raw.overallRank } : {}),
    ...(raw.courseRank ? { courseRank: raw.courseRank } : {}),
    ...(raw.institutionType ? { institutionType: raw.institutionType } : {}),
    ...(raw.accreditationLabel ? { accreditationLabel: raw.accreditationLabel } : {}),
    ...(raw.naacGrade ? { naacGrade: raw.naacGrade } : {}),
    ...(typeof raw.hostelAvailable === 'boolean' ? { hostelAvailable: raw.hostelAvailable } : {}),
    ...(raw.stream ? { stream: raw.stream } : {}),
    ...(raw.placementStats ? { placementStats: raw.placementStats } : {}),
    ...(raw.meritVsManagement ? { meritVsManagement: raw.meritVsManagement } : {}),
    ...(validScholarshipOdds ? { scholarshipOdds: validScholarshipOdds } : {}),
    ...(raw.acceptanceRate ? { acceptanceRate: raw.acceptanceRate } : {}),
    ...(raw.estimatedLivingCost && typeof raw.estimatedLivingCost.amount === 'number'
      ? {
          estimatedLivingCost: {
            amount: raw.estimatedLivingCost.amount,
            currency: raw.estimatedLivingCost.currency || 'USD',
            period: raw.estimatedLivingCost.period || 'per_year'
          }
        }
      : {}),
    ...(raw.postStudyWorkVisa ? { postStudyWorkVisa: raw.postStudyWorkVisa } : {}),
    ...(typeof raw.scholarshipsAvailable === 'boolean'
      ? { scholarshipsAvailable: raw.scholarshipsAvailable }
      : {}),
    ...(raw.deadline ? { deadline: raw.deadline } : {}),
    applicationUrl: portalUrl,
    officialUrl: portalUrl,
    eligibilityCriteria: [],
    examRequirements,
    documentRequirements,
    createdAt: nowIso,
    updatedAt: nowIso
  };
}

async function stageLiveProgramsInBackground(
  programs: UniversityProgramDTO[]
): Promise<void> {
  for (const prog of programs) {
    try {
      await RawOpportunityStaging.findOneAndUpdate(
        { 'extractedOpportunity.code': prog.programCode },
        {
          $setOnInsert: {
            sourceName: prog.source || 'GEMINI_LIVE_SEARCH',
            sourceUrl: prog.officialUrl || prog.applicationUrl,
            rawPayload: {
              kind: 'ADMISSION',
              discoveredAt: prog.lastVerifiedAt,
              universityName: prog.universityName,
              programName: prog.programName
            },
            extractedOpportunity: {
              code: prog.programCode,
              source: prog.source,
              status: prog.status,
              level: prog.degreeLevel,
              type: 'ADMISSION',
              title: `${prog.universityName} — ${prog.programName}`,
              provider: prog.universityName,
              country: prog.country,
              state: prog.state,
              deadline: prog.deadline,
              applicationUrl: prog.applicationUrl,
              officialUrl: prog.officialUrl,
              universityProgramMeta: prog
            },
            confidenceScore: 0.88,
            missingFields: prog.deadline ? [] : ['deadline'],
            reviewStatus: 'PENDING'
          }
        },
        { upsert: true }
      );
    } catch {
      // Non-blocking background audit
    }
  }
}

async function stageLiveOpportunitiesInBackground(
  opportunities: OpportunityDTO[]
): Promise<void> {
  for (const opp of opportunities) {
    try {
      await RawOpportunityStaging.findOneAndUpdate(
        { 'extractedOpportunity.code': opp.code },
        {
          $setOnInsert: {
            sourceName: opp.source || 'GEMINI_LIVE_SEARCH',
            sourceUrl: opp.applicationUrl,
            rawPayload: { discoveredAt: opp.lastVerifiedAt, title: opp.title },
            extractedOpportunity: opp,
            confidenceScore: 0.88,
            missingFields: opp.deadline === 'Check Official Portal' ? ['deadline'] : [],
            reviewStatus: 'PENDING'
          }
        },
        { upsert: true }
      );
    } catch {
      // Non-blocking background audit
    }
  }
}

export async function discoverLiveWebResults(
  userMessage: string,
  intent: ChatIntent,
  profileJson: Record<string, unknown>,
  assessmentResult: IAssessmentResultDocument | null,
  defaultFollowUp: string | null,
  conversationHistory: ChatHistoryMessage[] = []
): Promise<{
  result: {
    assistantMessage: string;
    followUpQuestion: string | null;
    missingInfo: string[];
    clarifyingQuestion: string | null;
    needsClarification: boolean;
    recommendedFilters?: RecommendedFilters;
    matches: OpportunityMatchResult[];
    closeMatches: OpportunityMatchResult[];
    matchedPrograms: UniversityProgramDTO[];
  } | null;
  fallbackReason: string | null;
}> {
  if (process.env.DISABLE_LIVE_GEMINI_WEB === 'true') {
    return { result: null, fallbackReason: 'Live web search disabled in offline test mode' };
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return { result: null, fallbackReason: 'GEMINI_API_KEY missing' };
  }

  const modelName = process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';
  const client = new LiveGeminiClient(apiKey, modelName);
  const todayIso = new Date().toISOString().slice(0, 10);
  const recentHistory = conversationHistory
    .slice(-6)
    .map((m) => `${m.role.toUpperCase()}: ${m.content.slice(0, 350)}`)
    .join('\n');

  const prompt = [
    `Current Date: ${todayIso}`,
    recentHistory ? `Recent Conversation History:\n${recentHistory}` : '',
    `Latest Student Message: "${userMessage}"`,
    `Detected Intent: ${intent}`,
    `Student Profile: ${JSON.stringify({
      educationLevel: profileJson.educationLevel,
      targetLevel: profileJson.targetLevel,
      stream: profileJson.stream,
      academicPercentage: profileJson.academicPercentage,
      familyIncome: profileJson.familyIncome,
      state: profileJson.state,
      nationality: profileJson.nationality,
      targetCountries: profileJson.targetCountries,
      uploadedDocuments: profileJson.uploadedDocuments
    })}`,
    `Genius Test Strengths: ${JSON.stringify(assessmentResult?.topStrengths ?? [])}`,
    `INSTRUCTIONS (STRICT CLARIFY-FIRST & NO-ASSUMPTION GUARDRAILS):
1. NEVER assume, infer, guess, or carry over unstated values for state, degree/educationLevel, fieldOfStudy, marks, familyIncome, category, country, or examPreference. Leave unstated fields null/empty in recommendedFilters.
2. ASK BEFORE ASSUMING: Whenever required details are missing or vague (e.g., "I want a scholarship" or "CS scholarship" with no level/country/income), set "needsClarification": true, populate "missingInfo" with the 1-2 highest-impact unstated fields (from: "educationLevel", "fieldOfStudy", "state", "annualIncome", "category", "targetCountry", "examPreference", "academicPercentage"), and write a clear "clarifyingQuestion" asking the user to provide them.
3. CONTINUE GUIDING AFTER ANSWERS: Even when returning initial matches, if annualIncome, category, or examPreference would unlock more scholarships, include a brief follow-up in "clarifyingQuestion" and list those slots in "missingInfo".
4. Answer the student's exact question conversationally and concisely using the conversation history.
5. NEVER fabricate or return stale/past deadlines (any date before ${todayIso}). Ground every deadline, amount, and document in verified records or Google Search; if a current/upcoming deadline is unavailable, set deadline to "Check official portal for current cycle".
6. Use Google Search to find REAL, currently active ${
      intent === 'ADMISSIONS'
        ? 'university/college programs'
        : intent === 'BOTH'
        ? 'scholarships AND university programs'
        : 'scholarships/grants/fellowships'
    } when enough context exists. Return ONLY valid JSON (no markdown fences):
{
  "assistantMessage": "Concise, helpful conversational reply answering the student's exact question",
  "followUpQuestion": ${defaultFollowUp ? JSON.stringify(defaultFollowUp) : 'null'},
  "needsClarification": false,
  "missingInfo": ["annualIncome", "category"],
  "clarifyingQuestion": "One concise follow-up question asking for the missing details, or null if profile is complete",
  "recommendedFilters": { "degree": "UG|PG|MBA|PHD or empty", "field": "Computer Science|Engineering|Business & Management|Law|Healthcare & Life Sciences or empty", "country": "Country or empty", "examRequired": "true|false or empty", "fundingType": "full|partial|tuition or empty" },
  "scholarships": ${
    intent === 'ADMISSIONS'
      ? '[]'
      : `[{
    "opportunityId": "LIVE-COUNTRY-SHORTNAME",
    "title": "Official Scholarship Name",
    "provider": "Official Organization / Ministry",
    "country": "Country Name",
    "level": "UG or PG or SCHOOL",
    "type": "SCHOLARSHIP",
    "benefits": { "summary": "...", "amountText": "...", "currency": "USD/JPY/INR/EUR", "coversTuition": true },
    "deadline": "YYYY-MM-DD (must be >= ${todayIso}) or Check official portal for current cycle",
    "portalUrl": "https://official-url",
    "eligibilityCriteria": [{ "field": "academicPercentage", "operator": "gte", "value": 75, "isMandatory": true, "label": "75%+ Academic Score" }],
    "documentRequirements": [{ "documentName": "Academic Transcripts", "isMandatory": true }]
  }]`
  },
  "programs": ${
    intent === 'SCHOLARSHIPS'
      ? '[]'
      : `[{
    "programCode": "LIVE-UNI-CODE",
    "universityName": "Official University Name",
    "programName": "Degree / Program Name",
    "country": "Country Name",
    "state": "State/City",
    "degreeLevel": "UG or PG or PHD",
    "nriQuotaAvailable": false,
    "intakeMonths": ["September"],
    "tuitionFee": { "amount": 0, "currency": "EUR/USD/INR", "period": "per_year" },
    "duration": "2 Years",
    "studyMode": "ON_CAMPUS",
    "qsRanking": 45,
    "nirfRank": null,
    "overallRank": "QS #45",
    "courseRank": "Top 30 CS",
    "institutionType": "Public University",
    "accreditationLabel": "ABET / NAAC A++",
    "naacGrade": null,
    "hostelAvailable": true,
    "stream": "Engineering & Tech",
    "estimatedLivingCost": { "amount": 12000, "currency": "EUR", "period": "per_year" },
    "postStudyWorkVisa": "18 Months Job Seeker Visa",
    "scholarshipsAvailable": true,
    "scholarshipOdds": "Medium",
    "placementStats": { "avgPackage": "EUR 58,000 / yr", "placementRate": "91%" },
    "deadline": "YYYY-MM-DD or Check official portal",
    "examRequirements": [{ "examName": "IELTS", "minScore": "6.5", "isMandatory": true }],
    "documentRequirements": [{ "documentName": "Academic Transcripts", "isMandatory": true }],
    "portalUrl": "https://official-university-url"
  }]`
  }
}`
  ]
    .filter(Boolean)
    .join('\n\n');

  const sysInstruction =
    'You are the GeniusPie Live Scholarship & Admissions Counselor. Return ONLY valid JSON with real, currently active programs and official URLs.';

  let payload: LiveWebDiscoveryPayload | null = null;
  let groundingUrls: string[] = [];
  let sourceTag: 'LIVE_WEB_GROUNDED' | 'GEMINI_LIVE_KNOWLEDGE' = 'LIVE_WEB_GROUNDED';

  // Attempt 1: Live Google Search Grounding (Paid tier)
  try {
    const grounded = await client.generateGroundedWebJson<LiveWebDiscoveryPayload>(
      prompt,
      sysInstruction
    );
    payload = grounded.data;
    groundingUrls = grounded.groundingUrls;
    sourceTag = 'LIVE_WEB_GROUNDED';
  } catch (err1) {
    const safeMsg1 = sanitizeApiErrorMessage(
      err1 instanceof Error ? err1.message : String(err1),
      apiKey
    );
    const shortReason1 = safeMsg1.split('\n')[0]?.slice(0, 140) || 'Grounded search failed';
    console.warn(`[AI Counselor] Grounded search failed (${shortReason1}), retrying standard live Gemini JSON...`);

    // Attempt 2: Standard Live Gemini JSON (Free tier compatible, no googleSearch tool)
    try {
      const rawJson = await client.generateBatch(prompt, sysInstruction);
      payload = JSON.parse(rawJson) as LiveWebDiscoveryPayload;
      sourceTag = 'GEMINI_LIVE_KNOWLEDGE';
    } catch (err2) {
      const safeMsg2 = sanitizeApiErrorMessage(
        err2 instanceof Error ? err2.message : String(err2),
        apiKey
      );
      const shortReason2 = safeMsg2.split('\n')[0]?.slice(0, 140) || 'Gemini live search error';
      console.warn(`[AI Counselor] Live Gemini fallback failed (${shortReason2})`);
      return { result: null, fallbackReason: shortReason2 };
    }
  }

  try {
    const data = payload || {};
    const fallbackUrl = groundingUrls[0];
    const evaluatedScholarships = (data.scholarships ?? [])
      .map((s, idx) => buildLiveOpportunityMatchResult(s, idx, profileJson, fallbackUrl, sourceTag))
      .filter((item): item is OpportunityMatchResult => item !== null);

    const matchedPrograms = (data.programs ?? [])
      .map((p, idx) => buildLiveProgramDTO(p, idx, fallbackUrl, sourceTag))
      .filter((item): item is UniversityProgramDTO => item !== null);

    const hasResults =
      (intent === 'ADMISSIONS' && matchedPrograms.length > 0) ||
      (intent === 'SCHOLARSHIPS' && evaluatedScholarships.length > 0) ||
      (intent === 'BOTH' && (evaluatedScholarships.length > 0 || matchedPrograms.length > 0));

    const hasConversationalAnswer =
      (conversationHistory.length > 0 || data.needsClarification === true) &&
      typeof data.assistantMessage === 'string' &&
      data.assistantMessage.trim().length > 10;

    if (!hasResults && !hasConversationalAnswer) {
      return {
        result: null,
        fallbackReason: 'Gemini returned no structured items'
      };
    }

    const matches = evaluatedScholarships.filter((m) => m.isFullyEligible);
    const closeMatches = evaluatedScholarships.filter((m) => !m.isFullyEligible);

    // Fire-and-forget staging audit so Admin Data Ops tracks live-discovered items
    if (evaluatedScholarships.length > 0) {
      void stageLiveOpportunitiesInBackground(
        evaluatedScholarships.map((m) => m.opportunity)
      );
    }
    if (matchedPrograms.length > 0) {
      void stageLiveProgramsInBackground(matchedPrograms);
    }

    const followUpQuestion =
      data.followUpQuestion !== undefined ? data.followUpQuestion : defaultFollowUp;
    const assistantMessage =
      data.assistantMessage && data.assistantMessage.trim().length > 10
        ? data.assistantMessage.trim()
        : buildGroundedAssistantMessage(
            intent,
            matches,
            closeMatches,
            matchedPrograms,
            assessmentResult,
            followUpQuestion,
            Array.isArray(profileJson.targetCountries)
              ? (profileJson.targetCountries as string[])
              : []
          );

    const recommendedFilters: RecommendedFilters = {
      ...buildDeterministicRecommendedFilters(userMessage, profileJson),
      ...(data.recommendedFilters ?? {})
    };

    const computedSlots = computeMissingSlots(userMessage, conversationHistory, profileJson);
    const missingInfo =
      Array.isArray(data.missingInfo) && data.missingInfo.length > 0
        ? data.missingInfo.slice(0, 3)
        : computedSlots.missingInfo;
    const clarifyingQuestion =
      data.clarifyingQuestion !== undefined
        ? data.clarifyingQuestion
        : computedSlots.clarifyingQuestion;
    const needsClarification =
      typeof data.needsClarification === 'boolean'
        ? data.needsClarification
        : computedSlots.needsClarification;

    return {
      result: {
        assistantMessage,
        followUpQuestion,
        missingInfo,
        clarifyingQuestion,
        needsClarification,
        recommendedFilters,
        matches,
        closeMatches,
        matchedPrograms
      },
      fallbackReason: null
    };
  } catch (err) {
    const safeMsg = sanitizeApiErrorMessage(
      err instanceof Error ? err.message : String(err),
      apiKey
    );
    const shortReason = safeMsg.split('\n')[0]?.slice(0, 140) || 'Gemini parse error';
    return { result: null, fallbackReason: shortReason };
  }
}

export async function runScholarshipChat(
  userId: string,
  input: ScholarshipChatInput
): Promise<ScholarshipChatResponse> {
  let effectiveMessage = (input.message ?? '').trim();
  let transcribedText: string | undefined;

  if (input.audioBase64) {
    const apiKey = process.env.GEMINI_API_KEY;
    const disableLive = process.env.DISABLE_LIVE_GEMINI_WEB === 'true';

    if (disableLive || !apiKey) {
      if (!effectiveMessage) {
        return {
          assistantMessage:
            'Voice transcription is unavailable because live Gemini AI is disabled or GEMINI_API_KEY is not configured. Please type your question instead.',
          extractedProfile: {},
          intent: 'SCHOLARSHIPS',
          matches: [],
          closeMatches: [],
          matchedPrograms: [],
          followUpQuestion:
            'Could you type your education level, country preference, and whether you are looking for scholarships or admissions?',
          missingInfo: [],
          clarifyingQuestion: null,
          needsClarification: false,
          requiresParentalConsent: false,
          aiMode: 'rule-fallback',
          aiFallbackReason: disableLive
            ? 'Live Gemini web search disabled (DISABLE_LIVE_GEMINI_WEB=true)'
            : 'GEMINI_API_KEY missing in backend/.env',
          assessmentSummary: null
        };
      }
    } else {
      try {
        const geminiClient = new LiveGeminiClient(apiKey);
        const transcript = await geminiClient.transcribeAudio(
          input.audioBase64,
          input.audioMimeType || 'audio/webm'
        );
        if (transcript) {
          transcribedText = transcript;
          effectiveMessage = effectiveMessage
            ? `${effectiveMessage} ${transcript}`
            : transcript;
        }
      } catch (err) {
        if (!effectiveMessage) {
          return {
            assistantMessage:
              'I could not transcribe that audio clip. Please try recording again in a quiet environment or type your question below.',
            extractedProfile: {},
            intent: 'SCHOLARSHIPS',
            matches: [],
            closeMatches: [],
            matchedPrograms: [],
            followUpQuestion:
              'Could you type what scholarship or university program you are looking for?',
            missingInfo: [],
            clarifyingQuestion: null,
            needsClarification: false,
            requiresParentalConsent: false,
            aiMode: 'rule-fallback',
            aiFallbackReason: sanitizeApiErrorMessage(
              err instanceof Error ? err.message : String(err)
            ),
            assessmentSummary: null
          };
        }
      }
    }
  }

  if (!effectiveMessage) {
    effectiveMessage = 'Find scholarships or university programs for my profile';
  }

  const intent: ChatIntent =
    input.scope === 'SCHOLARSHIPS'
      ? 'SCHOLARSHIPS'
      : input.scope === 'ADMISSIONS'
        ? 'ADMISSIONS'
        : detectChatIntent(effectiveMessage);

  // Step 1: Extract & merge profile attributes
  const existingBundle = await getStudentProfileWithResult(userId, input.attemptId);
  const extractedFromMessage = extractProfileFromMessage(
    effectiveMessage,
    input.conversationHistory ?? []
  );

  const mergedUpdates: Partial<UpsertStudentProfileInput> = {
    ...extractedFromMessage,
    ...(input.profileOverrides ?? {})
  };
  if (input.attemptId) {
    mergedUpdates.attemptId = input.attemptId;
  }

  const updatedBundle = await upsertStudentProfile(userId, mergedUpdates);
  const profileJson = updatedBundle.profile.toJSON() as Record<string, unknown>;
  const assessmentResult =
    updatedBundle.assessmentResult ?? existingBundle.assessmentResult;
  const defaultFollowUp = buildFollowUpQuestion(intent, profileJson);

  // Step 2: Live Google Search Grounding (primary when GEMINI_API_KEY is available)
  const { result: liveWebResult, fallbackReason } = await discoverLiveWebResults(
    effectiveMessage,
    intent,
    profileJson,
    assessmentResult,
    defaultFollowUp,
    input.conversationHistory ?? []
  );

  const assessmentSummary = assessmentResult
    ? {
        overallPercentage: assessmentResult.overallPercentage,
        overallTier: assessmentResult.overallTier,
        topStrengths: assessmentResult.topStrengths
      }
    : null;

  if (liveWebResult) {
    return {
      assistantMessage: liveWebResult.assistantMessage,
      transcribedText,
      extractedProfile: mergedUpdates,
      recommendedFilters: liveWebResult.recommendedFilters,
      intent,
      matches: intent === 'ADMISSIONS' ? [] : liveWebResult.matches,
      closeMatches: intent === 'ADMISSIONS' ? [] : liveWebResult.closeMatches,
      matchedPrograms:
        intent === 'SCHOLARSHIPS' ? [] : liveWebResult.matchedPrograms,
      followUpQuestion: liveWebResult.followUpQuestion,
      missingInfo: liveWebResult.missingInfo,
      clarifyingQuestion: liveWebResult.clarifyingQuestion,
      needsClarification: liveWebResult.needsClarification,
      requiresParentalConsent: updatedBundle.requiresParentalConsent,
      aiMode: 'gemini',
      aiFallbackReason: null,
      assessmentSummary
    };
  }

  // Step 3: Offline / MongoDB Fallback
  let matches: OpportunityMatchResult[] = [];
  let closeMatches: OpportunityMatchResult[] = [];

  if (intent === 'SCHOLARSHIPS' || intent === 'BOTH') {
    const allEvaluated = await MatchingService.evaluateOpportunities(
      profileJson,
      assessmentResult
    );

    const targetCountries = Array.isArray(profileJson.targetCountries)
      ? (profileJson.targetCountries as string[]).map(normalizeCountry).filter(Boolean)
      : [];
    const targetCountriesSet = new Set(targetCountries);

    const matchesCountryFilter = (oppCountry: string) => {
      if (targetCountriesSet.size === 0) return true;
      const norm = normalizeCountry(oppCountry);
      return norm === 'global' || targetCountriesSet.has(norm);
    };

    matches = allEvaluated.filter(
      (m) => m.isFullyEligible && matchesCountryFilter(m.opportunity.country)
    );

    closeMatches = allEvaluated.filter((m) => {
      if (m.isFullyEligible) return false;
      if (!matchesCountryFilter(m.opportunity.country)) return false;

      if (
        profileJson.targetLevel &&
        profileJson.targetLevel !== 'SCHOOL' &&
        m.opportunity.level === 'SCHOOL'
      ) {
        return false;
      }

      const hasHardCriterionFailure = m.missingCriteria.some(
        (c) => c.isMandatory && c.actualValue !== null && c.actualValue !== undefined
      );
      if (hasHardCriterionFailure) {
        return false;
      }

      return true;
    });
  }

  let matchedPrograms: UniversityProgramDTO[] = [];
  if (intent === 'ADMISSIONS' || intent === 'BOTH') {
    matchedPrograms = await queryMatchedPrograms(
      effectiveMessage,
      extractedFromMessage,
      profileJson
    );
  }

  const targetCountriesList = Array.isArray(profileJson.targetCountries)
    ? (profileJson.targetCountries as string[])
    : [];

  const assistantMessage = buildGroundedAssistantMessage(
    intent,
    matches,
    closeMatches,
    matchedPrograms,
    assessmentResult,
    defaultFollowUp,
    targetCountriesList
  );

  const fallbackSlots = computeMissingSlots(
    effectiveMessage,
    input.conversationHistory ?? [],
    profileJson
  );

  return {
    assistantMessage,
    transcribedText,
    extractedProfile: mergedUpdates,
    recommendedFilters: buildDeterministicRecommendedFilters(effectiveMessage, profileJson),
    intent,
    matches,
    closeMatches,
    matchedPrograms,
    followUpQuestion: defaultFollowUp,
    missingInfo: fallbackSlots.missingInfo,
    clarifyingQuestion: fallbackSlots.clarifyingQuestion,
    needsClarification: fallbackSlots.needsClarification,
    requiresParentalConsent: updatedBundle.requiresParentalConsent,
    aiMode: 'rule-fallback',
    aiFallbackReason: fallbackReason,
    assessmentSummary
  };
}
