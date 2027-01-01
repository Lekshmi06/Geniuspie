import assert from 'assert';
import http from 'http';
import {
  registerSchema,
  upsertStudentProfileSchema,
  createApplicationTrackerSchema,
  scholarshipChatInputSchema,
  refreshLiveProgramInputSchema,
  saveAttemptAnswersInputSchema,
  submitAttemptInputSchema,
  testSubmissionInputSchema,
  mockSubmitSchema
} from '@geniuspie/shared';
import { createApp } from '../src/app';
import { formatZodError } from '../src/modules/questions/response.helper';
import { refreshLiveProgramHandler } from '../src/modules/matching/matching.controller';

process.env.NODE_ENV = 'test';

async function postJson(baseUrl: string, path: string, body: unknown) {
  const res = await fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const json = (await res.json()) as {
    success: boolean;
    data: unknown;
    error?: { code?: string; message?: string; details?: Array<{ field: string; message: string }> };
  };
  return { status: res.status, body: json };
}

async function run() {
  console.log('--- [GeniusPie Zod Validation Error Unit Tests] ---\n');

  // 1. Direct formatZodError test for fullName: null
  const direct = registerSchema.safeParse({
    fullName: null,
    email: 'valid@example.com',
    mobileNumber: '+919876543210',
    password: 'Password@123'
  });
  assert.strictEqual(direct.success, false);
  if (!direct.success) {
    const formatted = formatZodError(direct.error);
    assert.ok(
      formatted.message.startsWith('fullName:'),
      `Expected message to start with "fullName:", got "${formatted.message}"`
    );
    assert.strictEqual(formatted.details[0]?.field, 'fullName');
  }
  console.log('  [PASS] formatZodError prefixes exact field path on fullName: null');

  const server = http.createServer(createApp());
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    // 2. POST /api/v1/auth/register with fullName: null
    const resNull = await postJson(baseUrl, '/api/v1/auth/register', {
      fullName: null,
      email: 'alex@example.com',
      mobileNumber: '+919876543210',
      password: 'Password@123'
    });
    assert.strictEqual(resNull.status, 400);
    assert.strictEqual(resNull.body.success, false);
    assert.strictEqual(resNull.body.error?.code, 'VALIDATION_ERROR');
    assert.ok(
      String(resNull.body.error?.message).includes('fullName:'),
      `Expected error.message to include "fullName:", got "${resNull.body.error?.message}"`
    );
    assert.ok(
      Array.isArray(resNull.body.error?.details) &&
        resNull.body.error.details.some((d) => d.field === 'fullName'),
      'Expected error.details to contain field "fullName"'
    );
    console.log('  [PASS] POST /api/v1/auth/register returns field-prefixed error for fullName: null');

    // 3. POST /api/v1/auth/register with missing fields
    const resMissing = await postJson(baseUrl, '/api/v1/auth/register', {});
    assert.strictEqual(resMissing.status, 400);
    assert.strictEqual(resMissing.body.error?.code, 'VALIDATION_ERROR');
    assert.ok(
      String(resMissing.body.error?.message).includes('fullName:'),
      `Expected missing fields message to include "fullName:", got "${resMissing.body.error?.message}"`
    );
    assert.ok(
      Array.isArray(resMissing.body.error?.details) && resMissing.body.error.details.length >= 3,
      'Expected multiple field details for empty register body'
    );
    console.log('  [PASS] POST /api/v1/auth/register returns multi-field summary & details for empty body');

    // 4. POST /api/v1/auth/login with missing identifier & password: null
    const resLogin = await postJson(baseUrl, '/api/v1/auth/login', {
      identifier: '',
      password: null
    });
    assert.strictEqual(resLogin.status, 400);
    assert.strictEqual(resLogin.body.error?.code, 'VALIDATION_ERROR');
    assert.ok(
      String(resLogin.body.error?.message).includes('identifier:') &&
        String(resLogin.body.error?.message).includes('password:'),
      `Expected login error message to include identifier and password, got "${resLogin.body.error?.message}"`
    );
    console.log('  [PASS] POST /api/v1/auth/login returns field-prefixed error for invalid fields');

    // 5. POST /api/v1/admissions/programs/live/refresh requires auth
    const resRefreshUnauth = await postJson(baseUrl, '/api/v1/admissions/programs/live/refresh', {});
    assert.strictEqual(resRefreshUnauth.status, 401);
    console.log('  [PASS] POST /api/v1/admissions/programs/live/refresh rejects unauthenticated requests (401)');

    // 6. refreshLiveProgramHandler returns field-prefixed VALIDATION_ERROR for missing required fields
    let capturedStatus = 0;
    let capturedPayload: {
      success?: boolean;
      error?: { code?: string; message?: string; details?: Array<{ field: string; message: string }> };
    } = {};
    const mockRes = {
      status(code: number) {
        capturedStatus = code;
        return this;
      },
      json(payload: typeof capturedPayload) {
        capturedPayload = payload;
        return this;
      }
    };
    await refreshLiveProgramHandler(
      { body: { universityName: '', programName: '', country: '' } } as never,
      mockRes as never
    );
    assert.strictEqual(capturedStatus, 400);
    assert.strictEqual(capturedPayload.success, false);
    assert.strictEqual(capturedPayload.error?.code, 'VALIDATION_ERROR');
    assert.ok(
      String(capturedPayload.error?.message).includes('universityName') &&
        String(capturedPayload.error?.message).includes('programName') &&
        String(capturedPayload.error?.message).includes('country'),
      `Expected refresh validation message to include universityName, programName, and country, got "${capturedPayload.error?.message}"`
    );
    assert.ok(
      Array.isArray(capturedPayload.error?.details) && capturedPayload.error.details.length >= 3,
      'Expected details array with >= 3 field entries'
    );
    console.log('  [PASS] refreshLiveProgramHandler returns field-prefixed VALIDATION_ERROR & details');

    // 7. registerSchema succeeds without dateOfBirth
    const regWithoutDob = registerSchema.safeParse({
      fullName: 'Alex Morgan',
      email: 'alex.morgan@example.com',
      mobileNumber: '+919876543210',
      password: 'Password@123'
    });
    assert.strictEqual(regWithoutDob.success, true);
    console.log('  [PASS] registerSchema allows registration without dateOfBirth');

    // 8. upsertStudentProfileSchema accepts valid dateOfBirth and rejects invalid format with field prefix
    const validProfileDob = upsertStudentProfileSchema.safeParse({
      userId: 'user-123',
      dateOfBirth: '2005-06-15'
    });
    assert.strictEqual(validProfileDob.success, true);
    const invalidProfileDob = upsertStudentProfileSchema.safeParse({
      userId: 'user-123',
      dateOfBirth: '2026-02-30'
    });
    assert.strictEqual(invalidProfileDob.success, false);
    if (!invalidProfileDob.success) {
      const formattedDobErr = formatZodError(invalidProfileDob.error);
      assert.ok(formattedDobErr.message.includes('dateOfBirth'));
      assert.strictEqual(formattedDobErr.details[0]?.field, 'dateOfBirth');
    }
    const futureProfileDob = upsertStudentProfileSchema.safeParse({
      userId: 'user-123',
      dateOfBirth: '2099-01-01'
    });
    assert.strictEqual(futureProfileDob.success, false);
    console.log('  [PASS] upsertStudentProfileSchema validates real calendar dateOfBirth and rejects invalid/future dates');

    // 9. POST /api/v1/auth/register rejects unexpected dateOfBirth (.strict()) and invalid mobileNumber
    const resUnexpectedDob = await postJson(baseUrl, '/api/v1/auth/register', {
      fullName: 'Alex Morgan',
      email: 'alex.morgan@example.com',
      mobileNumber: 'invalid-phone',
      password: 'Password@123',
      dateOfBirth: '2005-05-10'
    });
    assert.strictEqual(resUnexpectedDob.status, 400);
    assert.strictEqual(resUnexpectedDob.body.error?.code, 'VALIDATION_ERROR');
    assert.ok(
      String(resUnexpectedDob.body.error?.message).includes('mobileNumber:'),
      `Expected mobileNumber error, got "${resUnexpectedDob.body.error?.message}"`
    );
    const resShortPhone = await postJson(baseUrl, '/api/v1/auth/register', {
      fullName: 'Alex Morgan',
      email: 'alex.morgan@example.com',
      mobileNumber: '12345',
      password: 'Password@123'
    });
    assert.strictEqual(resShortPhone.status, 400);
    assert.strictEqual(resShortPhone.body.error?.code, 'VALIDATION_ERROR');
    assert.ok(
      String(resShortPhone.body.error?.message).includes('mobileNumber:'),
      `Expected short mobileNumber error, got "${resShortPhone.body.error?.message}"`
    );
    console.log('  [PASS] POST /api/v1/auth/register enforces strict fields & 10-15 digit mobileNumber format');

    // 10. POST /api/v1/auth/register rejects weak password missing symbol/uppercase with field details
    const resWeakPw = await postJson(baseUrl, '/api/v1/auth/register', {
      fullName: 'Alex Morgan',
      email: 'alex.morgan@example.com',
      mobileNumber: '+919876543210',
      password: 'password123'
    });
    assert.strictEqual(resWeakPw.status, 400);
    assert.strictEqual(resWeakPw.body.error?.code, 'VALIDATION_ERROR');
    assert.ok(
      String(resWeakPw.body.error?.message).includes('Password') &&
        String(resWeakPw.body.error?.message).includes('uppercase') &&
        String(resWeakPw.body.error?.message).includes('symbol'),
      `Expected password error, got "${resWeakPw.body.error?.message}"`
    );
    assert.ok(
      Array.isArray(resWeakPw.body.error?.details) &&
        resWeakPw.body.error.details.some((d) => d.field === 'password'),
      'Expected details to contain password field error'
    );
    console.log('  [PASS] POST /api/v1/auth/register rejects weak password with exact password details');

    // 11. Malformed JSON returns 400 INVALID_JSON envelope from global Express error handler
    const malformedRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{bad-json'
    });
    assert.strictEqual(malformedRes.status, 400);
    const malformedBody = (await malformedRes.json()) as {
      success: boolean;
      error?: { code?: string };
    };
    assert.strictEqual(malformedBody.success, false);
    assert.strictEqual(malformedBody.error?.code, 'INVALID_JSON');
    console.log('  [PASS] Malformed JSON body returns 400 INVALID_JSON envelope');

    // 12. Strict write schemas reject unexpected keys via formatZodError
    for (const [label, result] of [
      [
        'scholarshipChatInputSchema',
        scholarshipChatInputSchema.safeParse({ message: 'hi', unexpectedKey: true })
      ],
      [
        'refreshLiveProgramInputSchema',
        refreshLiveProgramInputSchema.safeParse({
          universityName: 'MIT',
          programName: 'CS',
          country: 'USA',
          extraField: 123
        })
      ],
      [
        'createApplicationTrackerSchema',
        createApplicationTrackerSchema.safeParse({
          userId: 'u1',
          opportunityId: 'OPP-1',
          extraField: 'bad'
        })
      ],
      [
        'upsertStudentProfileSchema',
        upsertStudentProfileSchema.safeParse({ userId: 'u1', unknownFlag: true })
      ],
      [
        'saveAttemptAnswersInputSchema',
        saveAttemptAnswersInputSchema.safeParse({
          answers: [{ questionId: 'q1', selectedOptionId: 'a' }],
          extraField: true
        })
      ],
      [
        'submitAttemptInputSchema',
        submitAttemptInputSchema.safeParse({ isQaReviewMode: true })
      ],
      [
        'testSubmissionInputSchema',
        testSubmissionInputSchema.safeParse({
          assessmentId: 'genius-test-v1',
          ageGroup: '13-plus',
          answers: [{ questionId: 'q1', selectedOptionId: 'a' }],
          candidateId: 'spoofed-id'
        })
      ],
      [
        'mockSubmitSchema',
        mockSubmitSchema.safeParse({
          answers: [{ questionId: 'q1', selectedIndex: 0 }],
          extraField: 'bad'
        })
      ]
    ] as const) {
      assert.strictEqual(result.success, false, `${label} should reject unknown keys`);
      const formatted = formatZodError(result.error);
      assert.ok(formatted.message.length > 0 && formatted.details.length > 0);
    }
    console.log('  [PASS] Strict write schemas reject unknown keys with formatZodError details');

    // 13. Unauthenticated Genius Test, Attempts & Results endpoints return 401 UNAUTHORIZED
    for (const [method, path, body] of [
      ['GET', '/api/v1/questions/candidate-session', undefined],
      ['POST', '/api/v1/questions/submit-session', { assessmentId: 'genius-test-v1', ageGroup: '13-plus', answers: [] }],
      ['PATCH', '/api/v1/attempts/att-1/answers', { answers: [{ questionId: 'q1', selectedOptionId: 'a' }] }],
      ['POST', '/api/v1/attempts/att-1/submit', {}],
      ['GET', '/api/v1/results/latest', undefined],
      ['GET', '/api/v1/results/att-1', undefined]
    ] as const) {
      const res = await fetch(`${baseUrl}${path}`, {
        method,
        headers: body ? { 'Content-Type': 'application/json' } : undefined,
        body: body ? JSON.stringify(body) : undefined
      });
      assert.strictEqual(res.status, 401, `${method} ${path} should return 401 when unauthenticated`);
      const json = (await res.json()) as { success: boolean; error?: { code?: string } };
      assert.strictEqual(json.success, false);
      assert.strictEqual(json.error?.code, 'UNAUTHORIZED');
    }
    console.log('  [PASS] Genius Test, Attempts & Results endpoints return 401 UNAUTHORIZED without token');
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve()))
    );
  }

  console.log('\n=== All validation error unit tests passed ===\n');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
