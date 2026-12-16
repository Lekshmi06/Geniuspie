import { getEnvConfig } from './config/env';
import { connectDatabase, disconnectDatabase } from './config/database';
import { createApp } from './app';
import { runPortalIngestionJob } from './modules/governance';
import type { Server } from 'http';

async function bootstrap(): Promise<void> {
  // 1. Validate environment configuration
  let env;
  try {
    env = getEnvConfig();
    console.log(`[GeniusPie Backend] Environment: ${env.NODE_ENV}`);
  } catch (envError) {
    console.error(
      `[GeniusPie Backend] Startup aborted due to configuration error:`,
      envError instanceof Error ? envError.message : envError
    );
    process.exit(1);
  }

  // 2. Connect to Database (must succeed before starting HTTP server)
  try {
    await connectDatabase();
  } catch (dbError) {
    console.error(
      `[GeniusPie Backend] Fatal: Failed to connect to MongoDB. Application will not start.`,
      dbError instanceof Error ? dbError.message : dbError
    );
    process.exit(1);
  }

  // 3. Initialize Express app and start HTTP server
  const app = createApp();
  const PORT = env.PORT;

  const server: Server = app.listen(PORT, () => {
    console.log(`[GeniusPie Backend] Server running on http://localhost:${PORT}`);
    console.log(`[GeniusPie Backend] Health check available at http://localhost:${PORT}/api/v1/health`);
  });

  // Optional periodic ingestion & health audit scheduler (default disabled)
  let ingestionTimer: NodeJS.Timeout | null = null;
  if (process.env.ENABLE_INGESTION_SCHEDULER === 'true' && env.NODE_ENV !== 'test') {
    const intervalMs = 6 * 60 * 60 * 1000; // Every 6 hours
    ingestionTimer = setInterval(() => {
      runPortalIngestionJob('SCHEDULED').catch((err) => {
        console.error('[Ingestion Scheduler] Failed:', err);
      });
    }, intervalMs);
    ingestionTimer.unref();
    console.log('[GeniusPie Backend] Portal ingestion scheduler enabled (6h interval).');
  }

  // 4. Graceful shutdown handling
  let isShuttingDown = false;

  const gracefulShutdown = async (signal: string) => {
    if (isShuttingDown) {
      return;
    }
    isShuttingDown = true;
    if (ingestionTimer) {
      clearInterval(ingestionTimer);
    }
    console.log(`\n[GeniusPie Backend] Received ${signal}. Initiating graceful shutdown...`);

    // Stop accepting new HTTP connections
    server.close(async (err) => {
      if (err) {
        console.error('[GeniusPie Backend] Error while closing HTTP server:', err);
      } else {
        console.log('[GeniusPie Backend] HTTP server closed.');
      }

      // Close MongoDB connection
      try {
        await disconnectDatabase();
        console.log('[GeniusPie Backend] Graceful shutdown completed.');
        process.exit(0);
      } catch (disconnectErr) {
        console.error('[GeniusPie Backend] Error while disconnecting from MongoDB:', disconnectErr);
        process.exit(1);
      }
    });

    // Force exit if shutdown hangs after 10s
    setTimeout(() => {
      console.error('[GeniusPie Backend] Forcefully terminating after shutdown timeout.');
      process.exit(1);
    }, 10000).unref();
  };

  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
}

bootstrap().catch((fatal) => {
  console.error('[GeniusPie Backend] Unhandled bootstrap error:', fatal);
  process.exit(1);
});
