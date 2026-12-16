import assert from 'assert';
import { validateEnv } from '../src/config/env';
import {
  connectDatabase,
  disconnectDatabase,
  getDatabaseStatus,
  pingDatabase
} from '../src/config/database';

async function runDatabaseTests(): Promise<void> {
  console.log('--- [GeniusPie Database Foundation Test Suite] ---\n');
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

  // Group 1: Environment Validation Tests
  console.log('Group 1: Environment Configuration & Validation:');

  await test('Valid configuration returns parsed EnvConfig', () => {
    const config = validateEnv({
      MONGODB_URI: 'mongodb://localhost:27017/testdb',
      PORT: '5001',
      NODE_ENV: 'test',
      FRONTEND_URL: 'http://localhost:3000'
    });
    assert.strictEqual(config.MONGODB_URI, 'mongodb://localhost:27017/testdb');
    assert.strictEqual(config.PORT, 5001);
    assert.strictEqual(config.NODE_ENV, 'test');
    assert.strictEqual(config.FRONTEND_URL, 'http://localhost:3000');
  });

  await test('Valid mongodb+srv:// connection string is accepted', () => {
    const config = validateEnv({
      MONGODB_URI: 'mongodb+srv://user:pass@cluster.mongodb.net/testdb'
    });
    assert.strictEqual(config.MONGODB_URI, 'mongodb+srv://user:pass@cluster.mongodb.net/testdb');
    assert.strictEqual(config.PORT, 5000); // Default port
    assert.strictEqual(config.NODE_ENV, 'development'); // Default env
  });

  await test('Throws error when MONGODB_URI is missing', () => {
    assert.throws(
      () => validateEnv({ MONGODB_URI: '' }),
      /MONGODB_URI is required/
    );
  });

  await test('Throws error when MONGODB_URI has invalid protocol', () => {
    assert.throws(
      () => validateEnv({ MONGODB_URI: 'postgres://localhost:5432/mydb' }),
      /must begin with "mongodb:\/\/" or "mongodb\+srv:\/\/"/
    );
  });

  await test('Throws error when PORT is invalid integer', () => {
    assert.throws(
      () => validateEnv({ MONGODB_URI: 'mongodb://localhost:27017/test', PORT: 'not-a-port' }),
      /PORT must be a valid integer/
    );
  });

  await test('Throws error when PORT is out of range (> 65535)', () => {
    assert.throws(
      () => validateEnv({ MONGODB_URI: 'mongodb://localhost:27017/test', PORT: '70000' }),
      /PORT must be a valid integer between 1 and 65535/
    );
  });

  await test('Throws error when NODE_ENV is unsupported value', () => {
    assert.throws(
      () => validateEnv({ MONGODB_URI: 'mongodb://localhost:27017/test', NODE_ENV: 'staging' }),
      /NODE_ENV must be one of "development", "production", or "test"/
    );
  });

  // Group 2: Database Connection & Lifecycle Tests
  console.log('\nGroup 2: Database Connection Lifecycle:');

  await test('Initial state reports disconnected when not connected', async () => {
    await disconnectDatabase();
    const status = getDatabaseStatus();
    assert.strictEqual(status.isConnected, false);
    assert.strictEqual(status.readyState, 0);
    assert.strictEqual(status.readyStateLabel, 'disconnected');
  });

  await test('Connects successfully to local MongoDB instance', async () => {
    const testUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/geniuspie_test';
    const conn = await connectDatabase(testUri);
    assert.ok(conn);

    const status = getDatabaseStatus();
    assert.strictEqual(status.isConnected, true);
    assert.strictEqual(status.readyState, 1);
    assert.strictEqual(status.readyStateLabel, 'connected');
    assert.ok(status.name);
  });

  await test('Live database ping succeeds when connected', async () => {
    const ping = await pingDatabase();
    assert.strictEqual(ping.ok, true);
    assert.ok(typeof ping.latencyMs === 'number');
    assert.ok(ping.latencyMs >= 0);
  });

  await test('Disconnects successfully and updates status', async () => {
    await disconnectDatabase();
    const status = getDatabaseStatus();
    assert.strictEqual(status.isConnected, false);
    assert.strictEqual(status.readyState, 0);
    assert.strictEqual(status.readyStateLabel, 'disconnected');
  });

  // Group 3: Failure Handling Tests
  console.log('\nGroup 3: Connection Failure & Non-Silent Rejection:');

  await test('Fails loudly and throws error when MongoDB host is unreachable', async () => {
    // Attempting connection to a non-existent port with 500ms timeout
    const unreachableUri = 'mongodb://127.0.0.1:59999/unreachable_db?serverSelectionTimeoutMS=500';
    let threwError = false;

    try {
      await connectDatabase(unreachableUri, { serverSelectionTimeoutMS: 500 });
    } catch (err) {
      threwError = true;
      assert.ok(err instanceof Error);
    }

    assert.strictEqual(
      threwError,
      true,
      'connectDatabase must throw when unable to connect, rather than silently succeeding'
    );

    const status = getDatabaseStatus();
    assert.strictEqual(status.isConnected, false);
  });

  console.log('\n----------------------------------------------');
  console.log(`Results: ${passedCount} passed, ${failedCount} failed`);

  if (failedCount > 0) {
    process.exit(1);
  }
}

runDatabaseTests().catch((fatal) => {
  console.error('Fatal test execution error:', fatal);
  process.exit(1);
});
