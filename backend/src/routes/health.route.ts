import { Router, Request, Response } from 'express';
import { getDatabaseStatus, pingDatabase } from '../config/database';
import { getEnvConfig } from '../config/env';

const router = Router();

router.get('/health', async (_req: Request, res: Response) => {
  const env = getEnvConfig();
  const dbStatus = getDatabaseStatus();

  let latencyMs: number | undefined;
  if (dbStatus.isConnected) {
    const pingRes = await pingDatabase();
    if (pingRes.ok) {
      latencyMs = pingRes.latencyMs;
    }
  }

  const isHealthy = dbStatus.isConnected;
  const uptimeSeconds = Math.round(process.uptime());

  res.status(isHealthy ? 200 : 503).json({
    status: isHealthy ? 'ok' : 'error',
    dbState: dbStatus.isConnected ? 'connected' : 'disconnected',
    aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    uptimeSeconds,
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    environment: env.NODE_ENV,
    service: 'geniuspie-backend',
    version: '0.1.0',
    database: {
      status: dbStatus.readyStateLabel,
      connected: dbStatus.isConnected,
      name: dbStatus.name,
      latencyMs
    }
  });
});

export default router;
