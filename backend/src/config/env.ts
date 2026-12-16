import dotenv from 'dotenv';
import path from 'path';

// Load .env from CWD first, then fallback to backend/.env regardless of CWD
dotenv.config();
if (!process.env.MONGODB_URI || !process.env.GEMINI_API_KEY) {
  dotenv.config({ path: path.resolve(__dirname, '../../.env') });
}

export interface EnvConfig {
  PORT: number;
  NODE_ENV: 'development' | 'production' | 'test';
  FRONTEND_URL: string;
  MONGODB_URI: string;
  MONGODB_DB_NAME?: string;
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
}

/**
 * Validates and extracts required environment variables.
 * Throws a descriptive error if any required variable is missing or malformed.
 */
export function validateEnv(source: Record<string, string | undefined> = process.env): EnvConfig {
  const errors: string[] = [];

  // MONGODB_URI validation
  const rawMongoUri = source.MONGODB_URI?.trim();
  if (!rawMongoUri) {
    errors.push('MONGODB_URI is required. Please provide a valid MongoDB connection string in .env (e.g. mongodb://localhost:27017/geniuspie)');
  } else if (!rawMongoUri.startsWith('mongodb://') && !rawMongoUri.startsWith('mongodb+srv://')) {
    errors.push(`MONGODB_URI must begin with "mongodb://" or "mongodb+srv://". Received: "${rawMongoUri}"`);
  }

  // PORT validation
  let port = 5000;
  if (source.PORT !== undefined && source.PORT.trim() !== '') {
    const parsedPort = Number(source.PORT);
    if (!Number.isInteger(parsedPort) || parsedPort <= 0 || parsedPort > 65535) {
      errors.push(`PORT must be a valid integer between 1 and 65535. Received: "${source.PORT}"`);
    } else {
      port = parsedPort;
    }
  }

  // NODE_ENV validation
  let nodeEnv: EnvConfig['NODE_ENV'] = 'development';
  if (source.NODE_ENV) {
    const normalizedEnv = source.NODE_ENV.toLowerCase().trim();
    if (normalizedEnv === 'production' || normalizedEnv === 'test' || normalizedEnv === 'development') {
      nodeEnv = normalizedEnv;
    } else {
      errors.push(`NODE_ENV must be one of "development", "production", or "test". Received: "${source.NODE_ENV}"`);
    }
  }

  // FRONTEND_URL validation
  const frontendUrl = source.FRONTEND_URL?.trim() || 'http://localhost:5173';

  // GEMINI_API_KEY (optional for PoC with mock fallback)
  const geminiApiKey = source.GEMINI_API_KEY?.trim() || undefined;
  const geminiModel = source.GEMINI_MODEL?.trim() || 'gemini-3.8-flash';

  if (errors.length > 0) {
    throw new Error(
      `[GeniusPie Config Error] Invalid environment configuration:\n  - ${errors.join('\n  - ')}`
    );
  }

  return {
    PORT: port,
    NODE_ENV: nodeEnv,
    FRONTEND_URL: frontendUrl,
    MONGODB_URI: rawMongoUri!,
    MONGODB_DB_NAME: source.MONGODB_DB_NAME?.trim() || undefined,
    GEMINI_API_KEY: geminiApiKey,
    GEMINI_MODEL: geminiModel
  };
}

let cachedConfig: EnvConfig | null = null;

/**
 * Retrieves the validated environment configuration singleton.
 */
export function getEnvConfig(): EnvConfig {
  if (!cachedConfig) {
    cachedConfig = validateEnv();
  }
  return cachedConfig;
}

/**
 * Resets the cached configuration (primarily for unit tests).
 */
export function resetEnvConfigCache(): void {
  cachedConfig = null;
}
