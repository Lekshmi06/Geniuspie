import assert from 'assert';
import {
  createUserSchema,
  userSchema,
  USER_ROLES,
  USER_STATUSES
} from '../src/index.js';

async function runSharedSchemaTests(): Promise<void> {
  console.log('--- [GeniusPie Shared User Schema Validation Tests] ---\n');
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

  // 1. Valid CreateUserInput tests
  console.log('Group 1: Valid User Inputs:');

  test('Valid minimal user data applies default role and status', () => {
    const result = createUserSchema.safeParse({
      fullName: 'Alex Rivera',
      email: 'alex.rivera@example.com'
    });
    assert.strictEqual(result.success, true);
    if (result.success) {
      assert.strictEqual(result.data.fullName, 'Alex Rivera');
      assert.strictEqual(result.data.email, 'alex.rivera@example.com');
      assert.strictEqual(result.data.role, 'student');
      assert.strictEqual(result.data.status, 'pending_verification');
    }
  });

  test('Email address is automatically trimmed and lowercased', () => {
    const result = createUserSchema.safeParse({
      fullName: '  Dr. Elena Rostova  ',
      email: '  ELENA.ROSTOVA@Domain.COM  ',
      role: 'counselor',
      status: 'active'
    });
    assert.strictEqual(result.success, true);
    if (result.success) {
      assert.strictEqual(result.data.fullName, 'Dr. Elena Rostova');
      assert.strictEqual(result.data.email, 'elena.rostova@domain.com');
      assert.strictEqual(result.data.role, 'counselor');
      assert.strictEqual(result.data.status, 'active');
    }
  });

  test('Supports all defined user roles', () => {
    for (const role of USER_ROLES) {
      const res = createUserSchema.safeParse({
        fullName: 'Test User',
        email: `test.${role}@example.com`,
        role
      });
      assert.strictEqual(res.success, true, `Expected role "${role}" to be valid`);
    }
  });

  test('Supports all defined user statuses', () => {
    for (const status of USER_STATUSES) {
      const res = createUserSchema.safeParse({
        fullName: 'Test User',
        email: `test.${status}@example.com`,
        status
      });
      assert.strictEqual(res.success, true, `Expected status "${status}" to be valid`);
    }
  });

  // 2. Invalid inputs tests
  console.log('\nGroup 2: Invalid User Inputs Rejection:');

  test('Rejects missing fullName', () => {
    const res = createUserSchema.safeParse({
      email: 'valid@example.com'
    });
    assert.strictEqual(res.success, false);
  });

  test('Rejects fullName with fewer than 2 characters', () => {
    const res = createUserSchema.safeParse({
      fullName: 'A',
      email: 'valid@example.com'
    });
    assert.strictEqual(res.success, false);
  });

  test('Rejects fullName with whitespace only', () => {
    const res = createUserSchema.safeParse({
      fullName: '     ',
      email: 'valid@example.com'
    });
    assert.strictEqual(res.success, false);
  });

  test('Rejects fullName exceeding 100 characters', () => {
    const res = createUserSchema.safeParse({
      fullName: 'A'.repeat(101),
      email: 'valid@example.com'
    });
    assert.strictEqual(res.success, false);
  });

  test('Rejects invalid email format without domain', () => {
    const res = createUserSchema.safeParse({
      fullName: 'Valid Name',
      email: 'not-an-email'
    });
    assert.strictEqual(res.success, false);
  });

  test('Rejects invalid email format with missing top-level domain', () => {
    const res = createUserSchema.safeParse({
      fullName: 'Valid Name',
      email: 'user@domain'
    });
    assert.strictEqual(res.success, false);
  });

  test('Rejects invalid role value', () => {
    const res = createUserSchema.safeParse({
      fullName: 'Valid Name',
      email: 'valid@example.com',
      role: 'super_admin_invalid'
    });
    assert.strictEqual(res.success, false);
  });

  test('Rejects invalid status value', () => {
    const res = createUserSchema.safeParse({
      fullName: 'Valid Name',
      email: 'valid@example.com',
      status: 'archived_invalid'
    });
    assert.strictEqual(res.success, false);
  });

  // 3. UserDTO and userSchema validation
  console.log('\nGroup 3: Full UserDTO Schema Validation:');

  test('Validates complete UserDTO with date coercion', () => {
    const res = userSchema.safeParse({
      id: '67222f77890123456789abcd',
      fullName: 'Marcus Chen',
      email: 'marcus.chen@example.com',
      role: 'counselor',
      status: 'active',
      createdAt: '2026-10-30T10:00:00.000Z',
      updatedAt: new Date('2026-10-30T12:00:00.000Z')
    });
    assert.strictEqual(res.success, true);
    if (res.success) {
      assert.strictEqual(res.data.id, '67222f77890123456789abcd');
      assert.ok(res.data.createdAt instanceof Date);
      assert.ok(res.data.updatedAt instanceof Date);
    }
  });

  test('Rejects UserDTO missing required id', () => {
    const res = userSchema.safeParse({
      fullName: 'Marcus Chen',
      email: 'marcus.chen@example.com',
      role: 'counselor',
      status: 'active',
      createdAt: new Date(),
      updatedAt: new Date()
    });
    assert.strictEqual(res.success, false);
  });

  console.log('\n----------------------------------------------');
  console.log(`Results: ${passedCount} passed, ${failedCount} failed`);

  if (failedCount > 0) {
    process.exit(1);
  }
}

runSharedSchemaTests().catch((fatal) => {
  console.error('Fatal test execution error:', fatal);
  process.exit(1);
});
