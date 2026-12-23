import { Router } from 'express';
import { requireAdminRole } from '../admin/admin.middleware';
import { promoteStagingHandler } from '../admin/admin.controller';
import {
  getSourcesHandler,
  runIngestionHandler,
  sweepExpiredHandler,
  verifyLinksHandler,
  bulkApproveStagingHandler
} from './governance.controller';

const router = Router();
router.use(requireAdminRole);

router.get('/sources', getSourcesHandler);
router.post('/ingestion/run', runIngestionHandler);
router.post('/ingestion/sweep-expired', sweepExpiredHandler);
router.post('/ingestion/verify-links', verifyLinksHandler);
router.post('/staging/bulk-approve', bulkApproveStagingHandler);
router.post('/staging/:stagingId/approve', promoteStagingHandler);

export default router;
