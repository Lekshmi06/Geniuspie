import assert from 'assert';
import { Types } from 'mongoose';
import { userSchema } from '@geniuspie/shared';
import { connectDatabase, disconnectDatabase } from '../src/config/database';
import { User } from '../src/models/user.model';
import {
  createUser,
  findUserById,
  findUserByEmail,
  toUserDTO,
  UserAlreadyExistsError,
  UserValidationError
} from '../src/services/user.service';

const TEST_DOMAIN = '@test-geniuspie.com';

async function runUserServiceTests(): Promise<void> {
  console.log('--- [GeniusPie User Model & Service Integration Tests] ---\n');
  let passedCount = 0;
  let failedCount = 0;

  async function test(name: string, fn: () => void | Promise<void>) {
    try {
      await fn();
      console.log(`  [PASS] ${name}`);
      passedCount++;
    } catch (err) {
      console.error(`  [FAIL] ${name}`);
      console.error(`         ${err instanceof Error ? err.message : err}`);
      failedCount++;
    }
  }

  // Connect to test database
  await connectDatabase();

  // Clean up any stale test users
  await User.deleteMany({ email: new RegExp(TEST_DOMAIN, 'i') });

  try {
    console.log('Group 1: User Creation & Normalization:');

    let createdUser1Id: string | undefined;

    await test('Creates a user with valid data and default values', async () => {
      const email = `student.one${TEST_DOMAIN}`;
      const user = await createUser({
        fullName: 'Jordan Lee',
        email
      });

      assert.ok(user._id);
      assert.strictEqual(user.fullName, 'Jordan Lee');
      assert.strictEqual(user.email, email.toLowerCase());
      assert.strictEqual(user.role, 'student');
      assert.strictEqual(user.status, 'pending_verification');
      assert.ok(user.createdAt instanceof Date);
      assert.ok(user.updatedAt instanceof Date);

      createdUser1Id = user._id.toString();
    });

    await test('Normalizes mixed-case and padded email on creation', async () => {
      const paddedEmail = `   ALEXIS.RIVERA${TEST_DOMAIN}   `;
      const expectedNormalized = `alexis.rivera${TEST_DOMAIN}`;

      const user = await createUser({
        fullName: 'Alexis Rivera',
        email: paddedEmail,
        role: 'college_student',
        status: 'active'
      });

      assert.strictEqual(user.email, expectedNormalized);
      assert.strictEqual(user.role, 'college_student');
      assert.strictEqual(user.status, 'active');
    });

    console.log('\nGroup 2: Duplicate Email & Error Handling:');

    await test('Rejects duplicate email with exact match', async () => {
      let threwDuplicateError = false;
      try {
        await createUser({
          fullName: 'Duplicate Jordan',
          email: `student.one${TEST_DOMAIN}`
        });
      } catch (err) {
        if (err instanceof UserAlreadyExistsError) {
          threwDuplicateError = true;
          assert.strictEqual(err.code, 'DUPLICATE_EMAIL');
        }
      }
      assert.strictEqual(threwDuplicateError, true);
    });

    await test('Rejects duplicate email with case variation and whitespace', async () => {
      let threwDuplicateError = false;
      try {
        await createUser({
          fullName: 'Another Alexis',
          email: `  Alexis.Rivera${TEST_DOMAIN}  `
        });
      } catch (err) {
        if (err instanceof UserAlreadyExistsError) {
          threwDuplicateError = true;
        }
      }
      assert.strictEqual(threwDuplicateError, true);
    });

    await test('Rejects creation when shared schema validation fails', async () => {
      let threwValidationError = false;
      try {
        await createUser({
          fullName: 'J', // Invalid: < 2 characters
          email: `invalid.name${TEST_DOMAIN}`
        });
      } catch (err) {
        if (err instanceof UserValidationError) {
          threwValidationError = true;
          assert.strictEqual(err.code, 'VALIDATION_ERROR');
        }
      }
      assert.strictEqual(threwValidationError, true);
    });

    console.log('\nGroup 3: Query & Retrieval Methods:');

    await test('Finds a user by valid MongoDB ObjectId', async () => {
      assert.ok(createdUser1Id);
      const found = await findUserById(createdUser1Id);
      assert.ok(found);
      assert.strictEqual(found._id.toString(), createdUser1Id);
      assert.strictEqual(found.fullName, 'Jordan Lee');
    });

    await test('Returns null when querying non-existent ObjectId', async () => {
      const nonExistentId = new Types.ObjectId().toString();
      const found = await findUserById(nonExistentId);
      assert.strictEqual(found, null);
    });

    await test('Returns null when querying malformed ObjectId string', async () => {
      const found = await findUserById('not-a-valid-object-id');
      assert.strictEqual(found, null);
    });

    await test('Finds user by normalized email query', async () => {
      const found = await findUserByEmail(`student.one${TEST_DOMAIN}`);
      assert.ok(found);
      assert.strictEqual(found.fullName, 'Jordan Lee');
    });

    await test('Finds user when email query contains uppercase letters and spaces', async () => {
      const unnormalizedQuery = `   STUDENT.ONE${TEST_DOMAIN}   `;
      const found = await findUserByEmail(unnormalizedQuery);
      assert.ok(found);
      assert.strictEqual(found.fullName, 'Jordan Lee');
    });

    await test('Returns null when querying non-existent email', async () => {
      const found = await findUserByEmail(`nobody${TEST_DOMAIN}`);
      assert.strictEqual(found, null);
    });

    console.log('\nGroup 4: UserDTO Serialization:');

    await test('Transforms Mongoose user document to canonical UserDTO', async () => {
      assert.ok(createdUser1Id);
      const user = await findUserById(createdUser1Id);
      assert.ok(user);

      const dto = toUserDTO(user);
      assert.strictEqual(dto.id, createdUser1Id);
      assert.strictEqual(dto.fullName, 'Jordan Lee');
      assert.strictEqual(dto.email, `student.one${TEST_DOMAIN}`);
      assert.strictEqual(dto.role, 'student');
      assert.strictEqual(dto.status, 'pending_verification');

      // Validate DTO against shared userSchema
      const parseResult = userSchema.safeParse(dto);
      assert.strictEqual(parseResult.success, true);
    });
  } finally {
    // Clean up test users
    console.log('\nCleaning up test users from database...');
    const deleteResult = await User.deleteMany({ email: new RegExp(TEST_DOMAIN, 'i') });
    console.log(`Cleaned up ${deleteResult.deletedCount} test records.`);

    await disconnectDatabase();
  }

  console.log('\n----------------------------------------------');
  console.log(`Results: ${passedCount} passed, ${failedCount} failed`);

  if (failedCount > 0) {
    process.exit(1);
  }
}

runUserServiceTests().catch((fatal) => {
  console.error('Fatal test execution error:', fatal);
  process.exit(1);
});
