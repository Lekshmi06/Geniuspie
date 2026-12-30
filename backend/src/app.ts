import express, { Application, NextFunction, Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { getEnvConfig } from './config/env';
import healthRouter from './routes/health.route';
import { questionRouter } from './modules/questions';
import { aiGenerationRouter } from './modules/ai-generation';
import { attemptsRouter, resultsRouter } from './modules/results';
import { adminRouter } from './modules/admin';
import { governanceRouter } from './modules/governance';
import { profileRouter, trackerRouter } from './modules/knowledge-graph';
import { opportunitiesMatchRouter, admissionsRouter } from './modules/matching';
import { aiCounselorRouter } from './modules/ai-counselor';
import { authRouter, optionalAuthMiddleware } from './modules/auth';
import { lmsRouter } from './modules/lms';
import { conciergeRouter } from './modules/concierge';
import { pretestRouter } from './modules/pretest';
import { reportsRouter } from './modules/reports';
import { counsellingRouter } from './modules/counselling';
import { postSelectionRouter } from './modules/post-selection';
import {
  generalApiLimiter,
  aiRateLimiter,
  liveSearchAiRateLimiter
} from './middleware/rate-limit';

export const createApp = (): Application => {
  const app = express();
  const env = getEnvConfig();

  // Security headers
  app.use(helmet());

  // Hardened CORS
  const allowedOrigins = new Set<string>(
    env.FRONTEND_URL
      ? env.FRONTEND_URL.split(',').map((o) => o.trim()).filter(Boolean)
      : []
  );
  if (env.NODE_ENV !== 'production') {
    allowedOrigins.add('http://localhost:5173');
    allowedOrigins.add('http://127.0.0.1:5173');
  }

  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow non-browser / same-origin requests without Origin header
        if (!origin) {
          callback(null, true);
          return;
        }
        if (allowedOrigins.has(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error(`CORS origin not allowed: ${origin}`));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Authorization', 'Content-Type', 'x-user-id', 'x-user-role']
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Tiered rate limiting & JWT extraction
  app.use('/api/v1', generalApiLimiter, optionalAuthMiddleware);
  app.use('/api/v1/ai', aiRateLimiter);

  // Routes
  app.use('/api/v1', healthRouter);
  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/questions', questionRouter);
  app.use('/api/v1/ai', aiGenerationRouter);
  app.use('/api/v1/attempts', attemptsRouter);
  app.use('/api/v1/results', resultsRouter);
  app.use('/api/v1/admin', adminRouter);
  app.use('/api/v1/admin', governanceRouter);
  app.use('/api/v1/profiles', profileRouter);
  app.use('/api/v1/tracker', trackerRouter);
  app.use('/api/v1/opportunities', liveSearchAiRateLimiter, opportunitiesMatchRouter);
  app.use('/api/v1/admissions', liveSearchAiRateLimiter, admissionsRouter);
  app.use('/api/v1/ai', aiCounselorRouter);
  app.use('/api/v1/lms', lmsRouter);
  app.use('/api/v1/concierge', conciergeRouter);
  app.use('/api/v1/pretest', pretestRouter);
  app.use('/api/v1/reports', reportsRouter);
  app.use('/api/v1/counselling', counsellingRouter);
  app.use('/api/v1/post-selection', postSelectionRouter);

  // Fallback 404 handler
  app.use((_req, res) => {
    res.status(404).json({
      success: false,
      data: null,
      error: {
        code: 'NOT_FOUND',
        message: 'The requested resource was not found on this server.'
      }
    });
  });

  // Global Express error handler
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const errObj = err as { status?: number; statusCode?: number; message?: string };
    if (err instanceof SyntaxError && errObj?.status === 400 && 'body' in err) {
      res.status(400).json({
        success: false,
        data: null,
        error: {
          code: 'INVALID_JSON',
          message: 'Malformed JSON request body.'
        }
      });
      return;
    }

    if (typeof errObj?.message === 'string' && errObj.message.includes('CORS')) {
      res.status(403).json({
        success: false,
        data: null,
        error: {
          code: 'CORS_NOT_ALLOWED',
          message: 'Origin is not allowed by CORS policy.'
        }
      });
      return;
    }

    console.error('[Express Global Error]', err);
    res.status(500).json({
      success: false,
      data: null,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected internal server error occurred.'
      }
    });
  });

  return app;
};
