import assert from 'assert';
import {
  scholarshipChatInputSchema,
  scholarshipChatResponseSchema
} from '../src';

console.log('Running matching.schema.test.ts...');

// 1. Accepts text message without audio
const textOnly = scholarshipChatInputSchema.safeParse({
  message: 'Find scholarships in Germany',
  scope: 'SCHOLARSHIPS'
});
assert.strictEqual(textOnly.success, true, 'Should accept text-only chat input with scope');

// 2. Accepts audioBase64 without message
const audioOnly = scholarshipChatInputSchema.safeParse({
  audioBase64: 'UklGRiQAAABXQVZFZm10IBAAAAABAAEA',
  audioMimeType: 'audio/webm'
});
assert.strictEqual(audioOnly.success, true, 'Should accept audio-only chat input');
if (audioOnly.success) {
  assert.strictEqual(audioOnly.data.message, '');
  assert.strictEqual(audioOnly.data.audioMimeType, 'audio/webm');
}

// 3. Rejects empty input (neither message nor audioBase64)
const emptyInput = scholarshipChatInputSchema.safeParse({});
assert.strictEqual(emptyInput.success, false, 'Should reject empty chat input');

const whitespaceOnly = scholarshipChatInputSchema.safeParse({ message: '   ' });
assert.strictEqual(whitespaceOnly.success, false, 'Should reject whitespace-only input without audio');

// 4. Response schema accepts transcribedText, missingInfo & clarifyingQuestion
const validResponse = scholarshipChatResponseSchema.safeParse({
  assistantMessage: 'Here are scholarships in Germany.',
  transcribedText: 'Find scholarships in Germany',
  extractedProfile: {},
  matches: [],
  closeMatches: [],
  followUpQuestion: null,
  missingInfo: ['familyIncome', 'category'],
  clarifyingQuestion: 'What is your annual family income?',
  needsClarification: true
});
assert.strictEqual(validResponse.success, true, 'Response schema should allow transcribedText and slot-filling fields');

console.log('PASS: matching.schema.test.ts\n');
