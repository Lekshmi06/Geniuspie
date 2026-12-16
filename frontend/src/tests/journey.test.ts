import assert from 'assert';
import { calculateAgeFromDob, INITIAL_USER_PROFILE } from '../types/journey';
import { MOCK_GENIUS_TEST_RESULTS } from '../data/mockTestResults';

async function runJourneyTests(): Promise<void> {
  console.log('--- [GeniusPie Frontend Journey Unit Verification] ---\n');
  let passedCount = 0;
  let failedCount = 0;

  function test(name: string, fn: () => void) {
    try {
      fn();
      console.log(`  [PASS] ${name}`);
      passedCount++;
    } catch (err) {
      console.error(`  [FAIL] ${name}`);
      console.error(`         ${err instanceof Error ? err.message : err}`);
      failedCount++;
    }
  }

  // 1. Initial State verification
  console.log('Group 1: Initial State & Defaults:');

  test('Default user profile has valid initial values', () => {
    assert.strictEqual(INITIAL_USER_PROFILE.fullName, 'Alex Rivera');
    assert.strictEqual(INITIAL_USER_PROFILE.educationLevel, 'Grade 11 (Junior)');
    assert.strictEqual(INITIAL_USER_PROFILE.assessmentStatus, 'not_started');
    assert.strictEqual(INITIAL_USER_PROFILE.isProfileCompleted, false);
    assert.deepStrictEqual(INITIAL_USER_PROFILE.demoAnswers, {});
  });

  // 2. Age calculation verification
  console.log('\nGroup 2: Dynamic Age Calculation:');

  test('Calculates age correctly for adult', () => {
    const age = calculateAgeFromDob('2000-01-01');
    assert.ok(typeof age === 'number');
    assert.ok(age >= 26);
  });

  test('Calculates age correctly for high school student', () => {
    const age = calculateAgeFromDob('2008-04-15');
    assert.ok(typeof age === 'number');
    assert.ok(age >= 17 && age <= 19);
  });

  test('Returns null for invalid date string', () => {
    assert.strictEqual(calculateAgeFromDob('invalid-date'), null);
    assert.strictEqual(calculateAgeFromDob(''), null);
  });

  // 3. Static Test Results Data verification
  console.log('\nGroup 3: Static Genius Test Results Verification:');

  test('Validates overall score and performance label', () => {
    assert.strictEqual(MOCK_GENIUS_TEST_RESULTS.overallScore, 78);
    assert.strictEqual(MOCK_GENIUS_TEST_RESULTS.maxScore, 100);
    assert.strictEqual(MOCK_GENIUS_TEST_RESULTS.performanceLabel, 'Good Performance');
  });

  test('Validates assessment performance counts (30 total, 28 attempted, 22 correct, 6 incorrect, 2 unanswered)', () => {
    const summary = MOCK_GENIUS_TEST_RESULTS.performanceSummary;
    assert.strictEqual(summary.totalQuestions, 30);
    assert.strictEqual(summary.attempted, 28);
    assert.strictEqual(summary.correct, 22);
    assert.strictEqual(summary.incorrect, 6);
    assert.strictEqual(summary.unanswered, 2);
    assert.strictEqual(summary.attempted + summary.unanswered, summary.totalQuestions);
    assert.strictEqual(summary.correct + summary.incorrect, summary.attempted);
  });

  test('Validates all 6 cognitive dimension scores match specified targets', () => {
    const dims = MOCK_GENIUS_TEST_RESULTS.dimensions;
    assert.strictEqual(dims.length, 6);

    const scoreMap = Object.fromEntries(dims.map((d) => [d.name, d.score]));
    assert.strictEqual(scoreMap['Pattern Recognition'], 85);
    assert.strictEqual(scoreMap['Classification'], 81);
    assert.strictEqual(scoreMap['Number and Letter Sequences'], 80);
    assert.strictEqual(scoreMap['Logical Deduction'], 76);
    assert.strictEqual(scoreMap['Analogical Reasoning'], 74);
    assert.strictEqual(scoreMap['Spatial Reasoning'], 72);
  });

  test('Validates presence of strengths, improvement areas, recommendations, and disclaimers', () => {
    assert.strictEqual(MOCK_GENIUS_TEST_RESULTS.strengths.length, 3);
    assert.strictEqual(MOCK_GENIUS_TEST_RESULTS.areasForImprovement.length, 3);
    assert.strictEqual(MOCK_GENIUS_TEST_RESULTS.recommendations.length, 4);

    assert.ok(MOCK_GENIUS_TEST_RESULTS.disclaimer.length > 20);
    assert.ok(MOCK_GENIUS_TEST_RESULTS.strengths.some((s) => s.title.includes('pattern recognition')));
    assert.ok(MOCK_GENIUS_TEST_RESULTS.areasForImprovement.some((a) => a.title.includes('logical reasoning')));
    assert.ok(MOCK_GENIUS_TEST_RESULTS.recommendations.some((r) => r.activity.includes('Visual reasoning')));
  });

  console.log('\n----------------------------------------------');
  console.log(`Results: ${passedCount} passed, ${failedCount} failed`);

  if (failedCount > 0) {
    process.exit(1);
  }
}

runJourneyTests().catch((fatal) => {
  console.error('Fatal test execution error:', fatal);
  process.exit(1);
});
