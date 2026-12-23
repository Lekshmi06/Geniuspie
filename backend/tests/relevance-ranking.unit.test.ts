import assert from 'assert';
import type { OpportunityMatchResult, UniversityProgramDTO } from '@geniuspie/shared';
import {
  normalizeDegreeLevel,
  normalizeCountry,
  expandFieldToken,
  extractQueryTopicTokens,
  scoreOpportunityRelevance,
  scoreProgramRelevance
} from '../src/modules/matching/relevance.helper';

console.log('--- [GeniusPie Relevance Ranking Unit Tests] ---\n');

// 1. Synonym normalization
assert.strictEqual(normalizeDegreeLevel('B.Tech'), 'UG');
assert.strictEqual(normalizeDegreeLevel('Bachelor'), 'UG');
assert.strictEqual(normalizeDegreeLevel('Class 12'), 'UG');
assert.strictEqual(normalizeDegreeLevel('MS'), 'PG');
assert.strictEqual(normalizeDegreeLevel('M.Tech'), 'PG');
assert.strictEqual(normalizeDegreeLevel('MBA'), 'PG');
assert.strictEqual(normalizeDegreeLevel('Doctoral'), 'PHD');

assert.strictEqual(normalizeCountry('IN'), 'india');
assert.strictEqual(normalizeCountry('India'), 'india');
assert.strictEqual(normalizeCountry('All'), 'global');
assert.strictEqual(normalizeCountry('Global'), 'global');
assert.strictEqual(normalizeCountry('USA'), 'united states');

const csSynonyms = expandFieldToken('CS');
assert.ok(csSynonyms.includes('computer science'), 'CS should expand to computer science');
const aiSynonyms = expandFieldToken('AI');
assert.ok(aiSynonyms.includes('artificial intelligence'), 'AI should expand to artificial intelligence');
console.log('  [PASS] Synonym normalization (degree, country, field)');

// 2. Neutral handling of missing metadata + Global inclusion for Indian students
function makeOppMatch(overrides: Partial<OpportunityMatchResult['opportunity']>): OpportunityMatchResult {
  return {
    opportunity: {
      id: 'opp-1',
      schemaVersion: 1,
      code: 'OPP-1',
      source: 'Official',
      lastVerifiedAt: new Date().toISOString(),
      status: 'ACTIVE',
      title: 'Test Scholarship',
      provider: 'Test Org',
      country: 'India',
      level: 'UG',
      type: 'SCHOLARSHIP',
      benefits: { summary: 'Tuition support' },
      eligibilityCriteria: [],
      examRequirements: [],
      documentRequirements: [],
      applicationSteps: [],
      tags: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      ...overrides
    },
    matchPercentage: 100,
    isFullyEligible: true,
    metCriteria: [],
    missingCriteria: [],
    missingDocuments: [],
    nextAction: { label: 'Apply Now', type: 'APPLY_EXTERNAL' }
  };
}

const indiaUg = makeOppMatch({ code: 'IN-UG', country: 'India', level: 'UG', tags: [] });
const globalUg = makeOppMatch({ code: 'GL-UG', country: 'Global', level: 'UG', tags: [] });
const closedInUg = makeOppMatch({ code: 'CL-UG', country: 'India', level: 'UG', status: 'CLOSED' });
const germanyPg = makeOppMatch({ code: 'DE-PG', country: 'Germany', level: 'PG' });

const sIndia = scoreOpportunityRelevance(indiaUg, { countries: ['IN'], degreeLevel: 'B.Tech' });
const sGlobal = scoreOpportunityRelevance(globalUg, { countries: ['IN'], degreeLevel: 'B.Tech' });
const sClosed = scoreOpportunityRelevance(closedInUg, { countries: ['IN'], degreeLevel: 'B.Tech' });
const sGermany = scoreOpportunityRelevance(germanyPg, { countries: ['IN'], degreeLevel: 'B.Tech' });

assert.strictEqual(sIndia.tier, 'primary');
assert.strictEqual(sGlobal.tier, 'primary', 'Global scholarship should be primary for Indian students');
assert.ok(sIndia.score > sGlobal.score, 'Exact country match should rank higher than Global');
assert.strictEqual(sClosed.tier, 'close', 'Closed cycle should fall into close tier');
assert.ok(sClosed.matchReason.length > 0, 'Close match should include concise matchReason');
assert.strictEqual(sGermany.tier, 'close', 'Different country+degree should fall into close tier');
console.log('  [PASS] Tiered opportunity scoring & Global visibility for India');

// 3. Program field synonym matching ("CS" -> "Computer Science & Engineering")
const csProgram: UniversityProgramDTO = {
  id: 'prog-1',
  schemaVersion: 1,
  programCode: 'TUM-CS-UG',
  source: 'TUM',
  lastVerifiedAt: new Date().toISOString(),
  status: 'ACTIVE',
  universityName: 'Technical University of Munich',
  programName: 'B.Sc. Computer Science & Engineering',
  country: 'Germany',
  degreeLevel: 'UG',
  nriQuotaAvailable: false,
  intakeMonths: ['October'],
  tuitionFee: { amount: 0, currency: 'EUR', period: 'per_semester' },
  eligibilityCriteria: [],
  examRequirements: [],
  documentRequirements: [],
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString()
};

const tokens = extractQueryTopicTokens('CS bachelor in Germany', ['Germany']);
const progRel = scoreProgramRelevance(csProgram, {
  countries: ['Germany'],
  degreeLevel: 'B.Tech',
  topicTokens: tokens
});
assert.strictEqual(progRel.tier, 'primary');
assert.ok(progRel.score >= 90, `Expected high relevance score for CS+Germany+UG, got ${progRel.score}`);
console.log('  [PASS] Program synonym matching (CS + B.Tech -> Computer Science & Engineering UG)');

console.log('\n=== All relevance ranking unit tests passed ===\n');
