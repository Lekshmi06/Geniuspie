import 'dotenv/config';
import { connectDatabase, disconnectDatabase } from '../config/database';
import { runPortalIngestionJob } from '../modules/governance/ingestion-worker.service';

async function main() {
  const sourceId = process.argv[2]?.trim() || undefined;
  await connectDatabase();
  try {
    const summary = await runPortalIngestionJob('SCHEDULED', { sourceId });
    console.log('[Live Ingestion Summary]', JSON.stringify(summary, null, 2));
  } finally {
    await disconnectDatabase();
  }
}

main().catch((err) => {
  console.error('[Live Ingestion] Failed:', err);
  process.exit(1);
});
