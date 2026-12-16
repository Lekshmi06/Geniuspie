import mongoose, { ConnectOptions } from 'mongoose';
import { getEnvConfig } from './env';

export interface DatabaseStatus {
  isConnected: boolean;
  readyState: number;
  readyStateLabel: 'disconnected' | 'connected' | 'connecting' | 'disconnecting' | 'unknown';
  host?: string;
  port?: number;
  name?: string;
}

const READY_STATE_MAP: Record<number, DatabaseStatus['readyStateLabel']> = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting'
};

let listenersRegistered = false;

/**
 * Registers Mongoose connection event listeners once to log state transitions.
 */
function registerConnectionEventListeners(): void {
  if (listenersRegistered) {
    return;
  }

  mongoose.connection.on('connected', () => {
    console.log('[MongoDB] Connection successfully established.');
  });

  mongoose.connection.on('error', (err: Error) => {
    console.error('[MongoDB] Connection error encountered:', err.message);
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('[MongoDB] Connection disconnected.');
  });

  mongoose.connection.on('reconnected', () => {
    console.log('[MongoDB] Connection re-established.');
  });

  listenersRegistered = true;
}

/**
 * Connects to MongoDB using validated environment configuration or explicitly supplied parameters.
 * Throws an error on failure to ensure the caller does not proceed under false assumptions.
 */
export async function connectDatabase(
  customUri?: string,
  customOptions?: ConnectOptions
): Promise<typeof mongoose> {
  // If already connected, return immediately
  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }

  const env = getEnvConfig();
  const targetUri = customUri || env.MONGODB_URI;

  if (!targetUri) {
    throw new Error('[MongoDB] Connection aborted: No MONGODB_URI configured.');
  }

  const defaultOptions: ConnectOptions = {
    serverSelectionTimeoutMS: 5000, // Timeout early if server unreachable
    autoIndex: env.NODE_ENV !== 'production',
    dbName: env.MONGODB_DB_NAME
  };

  const mergedOptions: ConnectOptions = {
    ...defaultOptions,
    ...customOptions
  };

  registerConnectionEventListeners();

  try {
    console.log(`[MongoDB] Attempting to connect to MongoDB...`);
    const conn = await mongoose.connect(targetUri, mergedOptions);
    const dbName = mongoose.connection.name || 'default';
    const host = mongoose.connection.host || 'unknown';
    console.log(`[MongoDB] Connected successfully to database "${dbName}" on ${host}`);
    return conn;
  } catch (error) {
    console.error('[MongoDB] Connection failed:', error instanceof Error ? error.message : error);
    // Explicitly rethrow so the application fails to start rather than running without a DB
    throw error;
  }
}

/**
 * Closes the active MongoDB connection cleanly during graceful shutdown.
 */
export async function disconnectDatabase(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    console.log('[MongoDB] Closing database connection...');
    await mongoose.disconnect();
    console.log('[MongoDB] Database connection closed.');
  }
}

/**
 * Returns current connection state metadata for diagnostics and health monitoring.
 */
export function getDatabaseStatus(): DatabaseStatus {
  const readyState = mongoose.connection.readyState;
  const isConnected = readyState === 1;

  return {
    isConnected,
    readyState,
    readyStateLabel: READY_STATE_MAP[readyState] || 'unknown',
    host: mongoose.connection.host || undefined,
    port: mongoose.connection.port || undefined,
    name: mongoose.connection.name || undefined
  };
}

/**
 * Performs a live ping check against the active database.
 */
export async function pingDatabase(): Promise<{ ok: boolean; latencyMs?: number; error?: string }> {
  if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
    return { ok: false, error: 'Database is not currently connected' };
  }

  const start = performance.now();
  try {
    await mongoose.connection.db.admin().ping();
    const latencyMs = Math.round(performance.now() - start);
    return { ok: true, latencyMs };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Ping command failed'
    };
  }
}
