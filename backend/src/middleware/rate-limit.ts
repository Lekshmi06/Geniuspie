import rateLimit from 'express-rate-limit';
import type { Request } from 'express';

const isTestEnv = () => process.env.NODE_ENV === 'test';

/**
 * General API rate limiter: 200 requests / 15 minutes per IP (skipped in test mode).
 */
export const generalApiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => isTestEnv(),
  message: {
    success: false,
    data: null,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many requests from this IP. Please try again in 15 minutes.'
    }
  }
});

/**
 * AI & Live Search rate limiter: 20 requests / 15 minutes per IP (skipped in test mode).
 * Protects Gemini API quota from abuse.
 */
export const aiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => isTestEnv(),
  message: {
    success: false,
    data: null,
    error: {
      code: 'AI_RATE_LIMIT_EXCEEDED',
      message: 'AI search rate limit reached (20 requests per 15 minutes). Please try again shortly.'
    }
  }
});

/**
 * Applies the 20 req / 15 min AI limiter only when a matching/admissions request
 * includes a live search query (`?q=...`, `?country=...`, or `?live=true`).
 */
export const liveSearchAiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req: Request) => {
    if (isTestEnv()) return true;
    const isLive =
      req.query.live === 'true' ||
      Boolean(req.query.q) ||
      Boolean(req.query.country);
    return !isLive;
  },
  message: {
    success: false,
    data: null,
    error: {
      code: 'AI_RATE_LIMIT_EXCEEDED',
      message: 'Live AI search rate limit reached (20 requests per 15 minutes).'
    }
  }
});
