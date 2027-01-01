import assert from 'assert';
import {
  attemptAnswerItemSchema,
  normalizeAttemptAnswer,
  validateTypedQuestionPayload
} from '../src';

console.log('--- [GeniusPie Polymorphic Question & Typed Answer Tests] ---\n');

// 1. Legacy-compatible MCQ validation
const legacyRes = validateTypedQuestionPayload(
  'drag_drop_order',
  {
    promptText: 'Order A, B, C, D',
    options: [
      { id: 'opt_a', text: 'A, B, C, D' },
      { id: 'opt_b', text: 'B, A, C, D' }
    ]
  },
  { correctOptionId: 'opt_a', explanation: 'Legacy explanation' }
);
assert.strictEqual(legacyRes.valid, true);
assert.strictEqual(legacyRes.isInteractive, false);
console.log('  [PASS] Legacy-compatible question passes with isInteractive=false');

// 2. All 6 interactive content schemas + cross-checks
const mc = validateTypedQuestionPayload(
  'multiple_choice',
  {
    promptText: 'Pick one',
    options: [
      { id: 'opt_a', text: 'One' },
      { id: 'opt_b', text: 'Two' }
    ]
  },
  { correctOptionId: 'opt_b' }
);
assert.strictEqual(mc.valid, true);

const img = validateTypedQuestionPayload(
  'image_choice',
  {
    promptText: 'Pick the rotated cube',
    options: [
      { id: 'img_1', text: 'A', media: { url: 'https://cdn.geniuspie.com/a.png', altText: 'Cube A' } },
      { id: 'img_2', text: 'B', media: { url: '/assets/b.png', altText: 'Cube B' } }
    ]
  },
  { correctOptionId: 'img_1' }
);
assert.strictEqual(img.valid, true);
assert.strictEqual(img.isInteractive, true);

const matrix = validateTypedQuestionPayload(
  'matrix_pattern',
  {
    promptText: 'Complete the 2x2 matrix',
    matrix: {
      rows: 2,
      cols: 2,
      cells: [
        { row: 0, col: 0, label: 'Circle' },
        { row: 0, col: 1, label: 'Square' },
        { row: 1, col: 0, label: 'Triangle' },
        { row: 1, col: 1, isMissing: true }
      ]
    },
    options: [
      { id: 'm1', text: 'Hexagon' },
      { id: 'm2', text: 'Pentagon' }
    ]
  },
  { correctOptionId: 'm1' }
);
assert.strictEqual(matrix.valid, true);
assert.strictEqual(matrix.isInteractive, true);

const dnd = validateTypedQuestionPayload(
  'drag_drop_order',
  {
    promptText: 'Arrange from earliest to latest',
    items: [
      { id: 'i1', text: 'Design' },
      { id: 'i2', text: 'Code' },
      { id: 'i3', text: 'Test' }
    ],
    orientation: 'vertical'
  },
  { expectedOrder: ['i1', 'i2', 'i3'] }
);
assert.strictEqual(dnd.valid, true);
assert.strictEqual(dnd.isInteractive, true);

const mem = validateTypedQuestionPayload(
  'memory_sequence',
  {
    promptText: 'Recall the sequence in reverse',
    stimulusItems: [
      { id: 's1', label: '4' },
      { id: 's2', label: '9' },
      { id: 's3', label: '2' }
    ],
    presentationConfig: { displayDurationMs: 2500, itemIntervalMs: 500, allowReplay: false },
    recallConfig: {
      mode: 'reverse_sequence',
      candidatePool: [
        { id: 's1', label: '4' },
        { id: 's2', label: '9' },
        { id: 's3', label: '2' },
        { id: 's4', label: '7' }
      ]
    }
  },
  { expectedSequence: ['s3', 's2', 's1'] }
);
assert.strictEqual(mem.valid, true);
assert.strictEqual(mem.isInteractive, true);

const audio = validateTypedQuestionPayload(
  'audio_listening',
  {
    promptText: 'Listen and choose the correct instruction',
    audioMedia: { url: 'https://cdn.geniuspie.com/clip.mp3', altText: 'Audio prompt', durationSeconds: 12 },
    playbackConfig: { maxPlays: 2, autoPlay: false },
    options: [
      { id: 'a1', text: 'Blue folder' },
      { id: 'a2', text: 'Green notebook' }
    ]
  },
  { correctOptionId: 'a1' }
);
assert.strictEqual(audio.valid, true);
assert.strictEqual(audio.isInteractive, true);
console.log('  [PASS] All 6 interactive question schemas validate cleanly');

// 3. Reject invalid media URL, duplicate IDs, and mismatched expectedOrder
const badMedia = validateTypedQuestionPayload('audio_listening', {
  promptText: 'Listen',
  audioMedia: { url: 'javascript:alert(1)', altText: 'Bad' },
  options: [
    { id: 'a1', text: 'A' },
    { id: 'a2', text: 'B' }
  ]
});
assert.strictEqual(badMedia.valid, false);

const badOrder = validateTypedQuestionPayload(
  'drag_drop_order',
  {
    promptText: 'Order',
    items: [
      { id: 'i1', text: 'A' },
      { id: 'i2', text: 'B' }
    ]
  },
  { expectedOrder: ['i1', 'unknown_id'] }
);
assert.strictEqual(badOrder.valid, false);
console.log('  [PASS] Invalid media URLs and mismatched expected responses are rejected');

// 4. Typed answer payloads, normalization & conflict detection
const legacyAns = attemptAnswerItemSchema.parse({ questionId: 'q1', selectedOptionId: 'opt_a' });
assert.strictEqual(normalizeAttemptAnswer(legacyAns).responseType, 'single_choice');
assert.strictEqual(normalizeAttemptAnswer(legacyAns).selectedOptionId, 'opt_a');

const typedMcq = attemptAnswerItemSchema.parse({
  questionId: 'q1',
  answerPayload: { responseType: 'single_choice', selectedOptionId: 'opt_b' }
});
assert.strictEqual(normalizeAttemptAnswer(typedMcq).selectedOptionId, 'opt_b');

const typedOrder = attemptAnswerItemSchema.parse({
  questionId: 'q2',
  answerPayload: { responseType: 'ordered_sequence', orderedItemIds: ['i1', 'i2'] }
});
assert.strictEqual(normalizeAttemptAnswer(typedOrder).responseType, 'ordered_sequence');

const conflict1 = attemptAnswerItemSchema.safeParse({
  questionId: 'q1',
  selectedOptionId: 'opt_a',
  answerPayload: { responseType: 'single_choice', selectedOptionId: 'opt_b' }
});
assert.strictEqual(conflict1.success, false);

const conflict2 = attemptAnswerItemSchema.safeParse({
  questionId: 'q1',
  selectedOptionId: 'opt_a',
  answerPayload: { responseType: 'ordered_sequence', orderedItemIds: ['i1', 'i2'] }
});
assert.strictEqual(conflict2.success, false);
console.log('  [PASS] Typed answer payloads normalize cleanly and reject conflicting formats');
