import type { OpportunityMatchResult, UniversityProgramDTO } from '@geniuspie/shared';

export type NormalizedDegree = 'SCHOOL' | 'UG' | 'PG' | 'PHD' | 'DIPLOMA';

const DEGREE_SYNONYMS: Record<string, NormalizedDegree> = {
  school: 'SCHOOL',
  'class 10': 'SCHOOL',
  'class 11': 'SCHOOL',
  'high school': 'SCHOOL',
  secondary: 'SCHOOL',
  ug: 'UG',
  undergraduate: 'UG',
  bachelor: 'UG',
  bachelors: 'UG',
  "bachelor's": 'UG',
  'b.tech': 'UG',
  btech: 'UG',
  'b.e': 'UG',
  be: 'UG',
  bsc: 'UG',
  'b.sc': 'UG',
  ba: 'UG',
  'b.a': 'UG',
  bcom: 'UG',
  'b.com': 'UG',
  bba: 'UG',
  'class 12': 'UG',
  '12th': 'UG',
  '+2': 'UG',
  pg: 'PG',
  postgraduate: 'PG',
  master: 'PG',
  masters: 'PG',
  "master's": 'PG',
  'm.tech': 'PG',
  mtech: 'PG',
  ms: 'PG',
  'm.s': 'PG',
  msc: 'PG',
  'm.sc': 'PG',
  mba: 'PG',
  ma: 'PG',
  'm.a': 'PG',
  mcom: 'PG',
  phd: 'PHD',
  'ph.d': 'PHD',
  doctoral: 'PHD',
  doctorate: 'PHD',
  fellowship: 'PHD',
  diploma: 'DIPLOMA',
  certificate: 'DIPLOMA'
};

const COUNTRY_SYNONYMS: Record<string, string> = {
  in: 'india',
  india: 'india',
  bharat: 'india',
  us: 'united states',
  usa: 'united states',
  'u.s.': 'united states',
  'u.s.a.': 'united states',
  'united states': 'united states',
  'united states of america': 'united states',
  america: 'united states',
  uk: 'united kingdom',
  'u.k.': 'united kingdom',
  'united kingdom': 'united kingdom',
  britain: 'united kingdom',
  'great britain': 'united kingdom',
  england: 'united kingdom',
  uae: 'uae',
  'united arab emirates': 'uae',
  dubai: 'uae',
  de: 'germany',
  germany: 'germany',
  jp: 'japan',
  japan: 'japan',
  ca: 'canada',
  canada: 'canada',
  au: 'australia',
  australia: 'australia',
  pl: 'poland',
  poland: 'poland',
  all: 'global',
  global: 'global',
  worldwide: 'global',
  international: 'global',
  any: 'global'
};

const FIELD_SYNONYM_GROUPS: string[][] = [
  [
    'cs',
    'cse',
    'computer science',
    'computer science & engineering',
    'computing',
    'software',
    'software engineering',
    'it',
    'information technology',
    'ai',
    'artificial intelligence',
    'ml',
    'machine learning',
    'data science'
  ],
  ['ece', 'electronics', 'electrical', 'eee', 'electrical engineering'],
  ['mech', 'mechanical', 'mechanical engineering'],
  ['civil', 'civil engineering'],
  ['biotech', 'biotechnology', 'bioinformatics', 'life sciences'],
  ['med', 'medicine', 'mbbs', 'healthcare', 'medical'],
  ['biz', 'business', 'management', 'mba', 'finance', 'economics']
];

const GENERIC_QUERY_STOPWORDS = new Set([
  'in',
  'for',
  'the',
  'and',
  'with',
  'to',
  'of',
  'at',
  'on',
  'scholarship',
  'scholarships',
  'program',
  'programs',
  'undergraduate',
  'postgraduate',
  'graduate',
  'fully',
  'funded',
  'university',
  'universities',
  'college',
  'colleges',
  'public',
  'private',
  'top',
  'best',
  'study',
  'do',
  'looking',
  'show',
  'find',
  'me'
]);

export function normalizeDegreeLevel(raw?: string | null): NormalizedDegree | null {
  if (!raw) return null;
  const cleaned = raw.trim().toLowerCase();
  if (DEGREE_SYNONYMS[cleaned]) return DEGREE_SYNONYMS[cleaned];
  for (const [key, value] of Object.entries(DEGREE_SYNONYMS)) {
    if (cleaned.includes(key)) return value;
  }
  return null;
}

export function normalizeCountry(raw?: string | null): string {
  if (!raw) return '';
  const cleaned = raw.trim().toLowerCase();
  return COUNTRY_SYNONYMS[cleaned] ?? cleaned;
}

export function expandFieldToken(token: string): string[] {
  const lower = token.trim().toLowerCase();
  if (!lower) return [];
  for (const group of FIELD_SYNONYM_GROUPS) {
    if (group.some((term) => term === lower || term.includes(lower))) {
      return group;
    }
  }
  return [lower];
}

export function extractQueryTopicTokens(q: string, countries: string[] = []): string[] {
  const countryTokens = new Set(
    countries.flatMap((c) => [
      ...c.toLowerCase().split(/\s+/),
      ...normalizeCountry(c).split(/\s+/)
    ])
  );
  return q
    .toLowerCase()
    .split(/[^a-z0-9.+]+/)
    .filter(
      (t) =>
        t.length >= 2 &&
        !GENERIC_QUERY_STOPWORDS.has(t) &&
        !countryTokens.has(t)
    );
}

export interface ScoredRelevance {
  score: number;
  tier: 'primary' | 'close';
  matchReason: string;
}

export function scoreOpportunityRelevance(
  item: OpportunityMatchResult,
  criteria: {
    countries?: string[];
    degreeLevel?: string;
    topicTokens?: string[];
  }
): ScoredRelevance {
  const opp = item.opportunity;
  const reasons: string[] = [];
  let score = 0;

  // 1. Status weight (EXPIRED is filtered out before scoring)
  const status = (opp.status || 'ACTIVE').toUpperCase();
  if (status === 'ACTIVE') {
    score += 20;
  } else if (status === 'UPCOMING') {
    score += 12;
    reasons.push('Upcoming cycle');
  } else {
    score += 2;
    reasons.push('Closed cycle — check next intake');
  }

  // 2. Country weight (neutral if missing)
  const targetCountries = (criteria.countries ?? []).map(normalizeCountry).filter(Boolean);
  const oppCountry = normalizeCountry(opp.country);
  let countryMismatch = false;
  if (targetCountries.length > 0 && oppCountry) {
    if (targetCountries.includes(oppCountry)) {
      score += 40;
      reasons.push(`Matches ${opp.country}`);
    } else if (oppCountry === 'global') {
      score += 28;
      reasons.push('Global / open to international students');
    } else {
      score -= 15;
      countryMismatch = true;
      reasons.push(`Location: ${opp.country}`);
    }
  }

  // 3. Degree level weight (neutral if missing)
  const targetDegree = normalizeDegreeLevel(criteria.degreeLevel);
  const oppDegree = normalizeDegreeLevel(opp.level);
  let degreeMismatch = false;
  if (targetDegree && oppDegree) {
    if (targetDegree === oppDegree) {
      score += 30;
      reasons.push(`Level: ${opp.level}`);
    } else if (
      opp.level === 'FELLOWSHIP' &&
      (targetDegree === 'PG' || targetDegree === 'PHD')
    ) {
      score += 15;
      reasons.push('Fellowship pathway');
    } else {
      score -= 10;
      degreeMismatch = true;
      reasons.push(`Level: ${opp.level}`);
    }
  }

  // 4. Field / topic synonym weight (neutral if missing)
  const topicTokens = criteria.topicTokens ?? [];
  if (topicTokens.length > 0) {
    const hay = [
      opp.title,
      opp.provider,
      opp.country,
      opp.level,
      opp.benefits?.summary ?? '',
      ...(opp.tags ?? []),
      ...(opp.eligibility?.fieldsOfStudy ?? [])
    ]
      .join(' ')
      .toLowerCase();

    let topicHits = 0;
    for (const tok of topicTokens) {
      const expanded = expandFieldToken(tok);
      if (expanded.some((syn) => hay.includes(syn))) {
        topicHits += 1;
      }
    }
    if (topicHits > 0) {
      score += Math.min(45, topicHits * 15);
      reasons.push('Matches search topic');
    }
  }

  const hasActiveFilter =
    targetCountries.length > 0 || Boolean(targetDegree) || topicTokens.length > 0;
  const isOpen = status === 'ACTIVE' || status === 'UPCOMING';
  const isPrimary =
    isOpen &&
    !countryMismatch &&
    !degreeMismatch &&
    (!hasActiveFilter || score >= 25);

  return {
    score,
    tier: isPrimary ? 'primary' : 'close',
    matchReason: reasons.join(' • ') || (isOpen ? 'Active opportunity' : 'Related match')
  };
}

export function scoreProgramRelevance(
  prog: UniversityProgramDTO,
  criteria: {
    countries?: string[];
    degreeLevel?: string;
    state?: string;
    nriOnly?: boolean;
    topicTokens?: string[];
  }
): ScoredRelevance {
  const reasons: string[] = [];
  let score = 0;

  const status = (prog.status || 'ACTIVE').toUpperCase();
  if (status === 'ACTIVE') {
    score += 20;
  } else if (status === 'UPCOMING') {
    score += 12;
    reasons.push('Upcoming intake');
  } else {
    score += 2;
    reasons.push('Check next intake cycle');
  }

  const targetCountries = (criteria.countries ?? []).map(normalizeCountry).filter(Boolean);
  const progCountry = normalizeCountry(prog.country);
  let countryMismatch = false;
  if (targetCountries.length > 0 && progCountry) {
    if (targetCountries.includes(progCountry)) {
      score += 40;
      reasons.push(`Matches ${prog.country}`);
    } else if (progCountry === 'global') {
      score += 28;
      reasons.push('Global / international program');
    } else {
      score -= 15;
      countryMismatch = true;
      reasons.push(`Location: ${prog.country}`);
    }
  }

  if (criteria.state && prog.state) {
    if (prog.state.trim().toLowerCase() === criteria.state.trim().toLowerCase()) {
      score += 15;
      reasons.push(`State: ${prog.state}`);
    }
  }

  const targetDegree = normalizeDegreeLevel(criteria.degreeLevel);
  const progDegree = normalizeDegreeLevel(prog.degreeLevel);
  let degreeMismatch = false;
  if (targetDegree && progDegree) {
    if (targetDegree === progDegree) {
      score += 30;
      reasons.push(`Degree: ${prog.degreeLevel}`);
    } else {
      score -= 10;
      degreeMismatch = true;
      reasons.push(`Degree: ${prog.degreeLevel}`);
    }
  }

  if (criteria.nriOnly) {
    if (prog.nriQuotaAvailable) {
      score += 25;
      reasons.push('NRI Quota Available');
    } else {
      score -= 15;
    }
  }

  const topicTokens = criteria.topicTokens ?? [];
  if (topicTokens.length > 0) {
    const hay = [
      prog.universityName,
      prog.programName,
      prog.country,
      prog.state ?? '',
      prog.degreeLevel
    ]
      .join(' ')
      .toLowerCase();

    let topicHits = 0;
    for (const tok of topicTokens) {
      const expanded = expandFieldToken(tok);
      if (expanded.some((syn) => hay.includes(syn))) {
        topicHits += 1;
      }
    }
    if (topicHits > 0) {
      score += Math.min(45, topicHits * 15);
      reasons.push('Matches field of study');
    }
  }

  const hasActiveFilter =
    targetCountries.length > 0 ||
    Boolean(targetDegree) ||
    Boolean(criteria.nriOnly) ||
    topicTokens.length > 0;
  const isOpen = status === 'ACTIVE' || status === 'UPCOMING';
  const isPrimary =
    isOpen &&
    !countryMismatch &&
    !degreeMismatch &&
    (!hasActiveFilter || score >= 25);

  return {
    score,
    tier: isPrimary ? 'primary' : 'close',
    matchReason: reasons.join(' • ') || 'Active program'
  };
}
